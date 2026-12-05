import type { Ingredient } from '../types/recipe';
import { nutritionFromSchema, nutritionFromText } from '../utils/nutrition';
import { convertImperialMeasures } from '../utils/imperialUnits';
import { cleanSectionHeading, dropLoneSection, isIngredientSubheading, parseIngredientLine, splitCombinedIngredientLine } from '../utils/ingredientParser';
import { DEFAULT_SUBCATEGORIES } from '../data/categories';
import { parseRecipeTimeString } from '../utils/formatters';
import { detectCategory, detectSubcategories } from '../utils/categoryDetector';
import type { ScrapedRecipe } from './scraper/types';
import { cleanHtmlText, safeParseJson, isAntiBotBlockPage, cleanRecipeTitle, isSpaFallbackHtml } from './scraper/pageText';
import { extractImageUrl, parseServings, extractServingsFromDom, extractBestCoverImageFromDom, isValidDescription, extractDescriptionFromDom, extractCookingTimeFromDom, extractDifficultyFromDom, pageTitle } from './scraper/pageDetails';
import { extractInstructionsFromJsonLd } from './scraper/steps';
import { extractInstructionsFromDom, extractIngredientsFromDom, findRecipeInJsonLd } from './scraper/domRecipe';
import { parseMarkdownRecipe } from './scraper/markdownRecipe';
import { parsePageAsText, recipeScore } from './scraper/recipeFromText';
import { GENERIC_LIST_HEADING, sectionsFromPage, sectionsFromPageData } from './scraper/sections';
export type { ScrapedRecipe } from './scraper/types';

function parseJsonLdRecipe(schema: any, sourceUrl: string, doc: Document, engineName = 'JSON-LD'): ScrapedRecipe | null {
  const rawTitle = cleanHtmlText(schema.name || schema.headline || doc.title || 'Hämtat webbrecept');
  const title = cleanRecipeTitle(rawTitle);
  let description = cleanHtmlText(schema.description || '');

  // If JSON-LD description is missing, too short, or generic, enhance with DOM / meta tags
  if (!isValidDescription(description, title)) {
    const domDesc = extractDescriptionFromDom(doc, title);
    if (domDesc) {
      description = domDesc;
    }
  }
  const coverImageUrl =
    extractImageUrl(schema.image) ||
    extractBestCoverImageFromDom(doc) ||
    '';

  const servings = parseServings(schema.recipeYield) || extractServingsFromDom(doc) || 4;
  const parsedTotal = parseRecipeTimeString(schema.totalTime || schema.performTime);
  const parsedCook = parseRecipeTimeString(schema.cookTime);
  const parsedPrep = parseRecipeTimeString(schema.prepTime);
  const domTime = extractCookingTimeFromDom(doc);
  const prepTimeMinutes = 0;
  // 0 when the page gives no time; the form then keeps its own value
  // With no total, the time to prepare and the time to cook together
  const prepAndCook = parsedPrep && parsedCook ? parsedPrep + parsedCook : undefined;
  const cookTimeMinutes = parsedTotal || prepAndCook || parsedCook || domTime || parsedPrep || 0;

  const rawCat = Array.isArray(schema.recipeCategory)
    ? schema.recipeCategory[0]
    : schema.recipeCategory;
  // The site's own category ("Bakning", "Huvudrätt") is often too wide, so the name counts too
  const keywordText = Array.isArray(schema.keywords) ? schema.keywords.join(' ') : (schema.keywords || '');
  const category = detectCategory([rawCat, title, keywordText].filter(Boolean).join(' '));

  // 1. Parse Ingredients from JSON-LD
  let ingredients: Ingredient[] = [];
  const rawIngredients = schema.recipeIngredient || schema.ingredients || [];

  if (Array.isArray(rawIngredients)) {
    const lines = rawIngredients
      .filter((item: unknown): item is string => typeof item === 'string')
      // All the ingredients in one text with line breaks ("500 g nötfärs\n1 ägg")
      .flatMap((item: string) => item.split(/\s*(?:\r?\n|<br\s*\/?>)\s*/i))
      .map((item: string) => cleanHtmlText(item))
      .filter(Boolean);
    let section: string | undefined;
    const plain = (t: string) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    // The recipe's own name, or the start of it, over its list ("Annas saftiga lussebullar") is no
    // ingredient, and "Ingredienser" over the first part is no part of its own
    const isListHeading = (t: string) =>
      !/\d/.test(t) &&
      ((plain(t).includes(' ') && plain(title).startsWith(plain(t))) || (GENERIC_LIST_HEADING.test(t) && t.length <= 30));
    lines.forEach((cleaned: string, idx: number) => {
      if (isListHeading(cleaned)) {
        section = undefined;
        return;
      }
      // Sub-headings like "Deg", "Fyllning:" or "Till pensling" are not ingredients, but the
      // heading of the ingredients after them
      if (isIngredientSubheading(cleaned, lines[idx + 1] || '')) {
        section = cleanSectionHeading(cleaned) || undefined;
        return;
      }
      // "6 dl vatten + 1 buljongtärning" is two things
      for (const part of splitCombinedIngredientLine(cleaned)) {
        const parsed = parseIngredientLine(part);
        if (parsed) {
          if (section) parsed.section = section;
          ingredients.push(parsed);
        }
      }
    });
    dropLoneSection(ingredients);
    // The recipe data has no headings, but the page shows the ingredients in lists under headings
    // ("Hoisin-köttfärs", "Chilimajonnäs")
    const ingredientLines = lines.filter((l) => !isListHeading(l));
    if (!ingredients.some((i) => i.section)) sectionsFromPage(doc, ingredientLines, ingredients);
    // ... or keeps the parts in data for its own script (Arla: "title": "Kyckling:", "ingredients": [...])
    if (!ingredients.some((i) => i.section)) sectionsFromPageData(doc, ingredientLines, ingredients);
  }

  // Fallback to DOM ingredients if JSON-LD had none or too few (e.g. Brinken Bakar, blogs with empty schema)
  if (ingredients.length < 2) {
    const domIngredients = extractIngredientsFromDom(doc);
    if (domIngredients.length > ingredients.length) {
      ingredients = domIngredients;
    }
  }

  // 2. Parse Instructions from JSON-LD
  let instructions = extractInstructionsFromJsonLd(schema.recipeInstructions);

  // If JSON-LD gave too few steps, check DOM elements
  if (instructions.length <= 1) {
    const domInstructions = extractInstructionsFromDom(doc);
    if (domInstructions.length >= 2) {
      instructions = domInstructions;
    }
  }

  // If JSON-LD is essentially empty, return null so DOM/Markdown fallbacks can run. A short recipe
  // such as a drink (one ingredient and one step) is still a recipe when the page says it is one.
  if (ingredients.length === 0 || instructions.length === 0) {
    if (ingredients.length < 2 && instructions.length < 2) return null;
  }

  const deducedSubcats = detectSubcategories(
    title,
    category,
    ingredients,
    description,
    Array.isArray(schema.keywords) ? schema.keywords.join(' ') : (schema.keywords || '')
  );
  let finalSubcategories = [...deducedSubcats];
  if (schema.recipeCuisine) {
    const cuisine = Array.isArray(schema.recipeCuisine) ? schema.recipeCuisine[0] : schema.recipeCuisine;
    // Only when it is one of the app's own subcategories, so "Svensk" or "Internationell" do not pile up
    const known = Object.values(DEFAULT_SUBCATEGORIES).flat().find((sub) => sub.toLowerCase() === String(cuisine).toLowerCase());
    if (known) {
      if (!finalSubcategories.includes(known)) {
        finalSubcategories.unshift(known);
      }
    }
  }

  return {
    title,
    description: description.trim(),
    coverImageUrl,
    servings,
    category,
    subcategory: finalSubcategories.join(', '),
    subcategories: finalSubcategories,
    prepTimeMinutes,
    cookTimeMinutes,
    ingredients,
    instructions,
    difficulty: extractDifficultyFromDom(doc),
    sourceUrl,
    engineUsed: engineName,
    nutrition: nutritionFromSchema(schema.nutrition) || nutritionFromText(doc.body?.textContent || '') || undefined,
  };
}

/**
 * Fallback parser using HTML microdata, OpenGraph tags, and DOM queries
 */
function parseHtmlFallback(doc: Document, sourceUrl: string, engineName = 'DOM Parser'): ScrapedRecipe | null {
  const title = pageTitle(doc);
  if (!title || title.length < 2) {
    return null;
  }
  const description = extractDescriptionFromDom(doc, title);
  const coverImageUrl =
    extractBestCoverImageFromDom(doc) ||
    '';

  const ingredients = extractIngredientsFromDom(doc);
  const instructions = extractInstructionsFromDom(doc);
  const category = detectCategory(title);
  const subcategories = detectSubcategories(title, category, ingredients, description);

  const domTime = extractCookingTimeFromDom(doc);
  const domServings = extractServingsFromDom(doc);

  return {
    title,
    description,
    coverImageUrl,
    servings: domServings || 4,
    category,
    subcategory: subcategories.join(', '),
    subcategories,
    prepTimeMinutes: 0,
    cookTimeMinutes: domTime || 0,
    ingredients,
    instructions,
    difficulty: extractDifficultyFromDom(doc),
    sourceUrl,
    engineUsed: engineName,
    nutrition: nutritionFromText(doc.body?.textContent || '') || undefined,
  };
}

export function parseHtmlRecipe(html: string, targetUrl: string, engineName: string): ScrapedRecipe | null {
  if (!html || html.length < 200 || isSpaFallbackHtml(html) || isAntiBotBlockPage(html)) return null;

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, 'text/html');

  // Try JSON-LD parsing first (Most reliable across Swedish and international sites)
  const jsonLdScripts = doc.querySelectorAll('script[type="application/ld+json"]');
  for (const script of Array.from(jsonLdScripts)) {
    try {
      const content = script.textContent;
      if (content) {
        const json = safeParseJson(content);
        const found = json ? findRecipeInJsonLd(json) : null;
        if (found) {
          const parsed = parseJsonLdRecipe(found, targetUrl, doc, engineName);
          if (
            parsed &&
            (parsed.ingredients.length >= 2 ||
              parsed.instructions.length >= 2 ||
              (parsed.ingredients.length >= 1 && parsed.instructions.length >= 1))
          ) {
            return withMetricSteps(parsed);
          }
        }
      }
    } catch {
      // Continue searching other scripts
    }
  }

  // Without recipe data: the page's lists and headings, or the page read as text, whichever looks right
  const fallback = parseHtmlFallback(doc, targetUrl, engineName);
  const usable =
    fallback && fallback.title && fallback.title.length >= 2 && (fallback.ingredients.length >= 2 || fallback.instructions.length >= 2)
      ? fallback
      : null;
  const asText = parsePageAsText(html, doc, targetUrl, engineName);
  const best = recipeScore(asText) > recipeScore(usable) ? asText : usable;
  return best ? withMetricSteps(best) : null;
}

/** The steps with American measures and °F as Swedish ones (the ingredients are done as they are read) */
function withMetricSteps(recipe: ScrapedRecipe): ScrapedRecipe {
  return { ...recipe, instructions: recipe.instructions.map((s) => ({ ...s, text: convertImperialMeasures(s.text) })) };
}

/**
 * Main Scraper: Fetches and parses recipe data across local dev, serverless, and static hosting.
 * Employs a multi-tier proxy pipeline:
 * Tier 1: Local / Serverless /api/fetch-recipe (with anti-bot & SPA-fallback protection)
 * Tier 2: Jina AI Web Reader (bypasses CORS & anti-bot Cloudflare)
 * Tier 3: CodeTabs CORS Proxy
 * Tier 4: AllOrigins JSON API
 * Tier 5: CorsProxy.io
 */
/**
 * The page from the reader service r.jina.ai. When the phone cannot reach it (a content blocker,
 * a slow network or the service refusing the phone's address), the app's server asks instead.
 */
async function fetchThroughReader(
  targetUrl: string,
  format: 'markdown' | 'html',
  headers: Record<string, string>,
  timeoutMs: number
): Promise<Response | null> {
  try {
    const res = await fetch(`https://r.jina.ai/${targetUrl}`, { headers, signal: AbortSignal.timeout(timeoutMs) });
    if (res.ok) return res;
  } catch {
    // the server tries below
  }
  try {
    const res = await fetch(`/api/fetch-recipe?reader=${format}&url=${encodeURIComponent(targetUrl)}`, {
      signal: AbortSignal.timeout(11000),
    });
    return res.ok ? res : null;
  } catch {
    return null;
  }
}

export async function scrapeRecipeFromUrl(
  rawUrl: string,
  onProgress?: (percent: number, status: string) => void
): Promise<ScrapedRecipe> {
  onProgress?.(15, 'Hämtar sidan');
  let targetUrl = rawUrl.trim();
  // A link shared from another app often comes with text around it ("Kolla in det här https://…")
  const linkInText = targetUrl.match(/https?:\/\/[^\s<>"']+/i);
  if (linkInText) {
    targetUrl = linkInText[0].replace(/[).,!?]+$/, '');
  } else {
    const domainInText = targetUrl.match(/(?:www\.)?[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:se|com|nu|net|org|dk|no|fi)(?:\/[^\s<>"']*)?/i);
    if (domainInText) targetUrl = domainInText[0].replace(/[).,!?]+$/, '');
  }
  if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
    targetUrl = `https://${targetUrl}`;
  }

  // Strip common tracking query parameters that can break external proxies
  try {
    const urlObj = new URL(targetUrl);
    const trackingParams = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'fbclid', 'gclid', 'ref', 'source'];
    for (const p of trackingParams) {
      urlObj.searchParams.delete(p);
    }
    targetUrl = urlObj.toString();
  } catch {}

  // Engine 1: Check Local / Serverless API route with timeout
  try {
    onProgress?.(25, 'Hämtar sidan');
    const res = await fetch(`/api/fetch-recipe?url=${encodeURIComponent(targetUrl)}`, {
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const text = await res.text();
      // Ensure it is NOT the SPA index.html or an anti-bot blocked page
      if (!isSpaFallbackHtml(text) && !isAntiBotBlockPage(text)) {
        onProgress?.(70, 'Läser receptet');
        const parsed = parseHtmlRecipe(text, targetUrl, 'Server API Proxy');
        if (parsed) {
          onProgress?.(100, 'Klart');
          return parsed;
        }
      }
    }
  } catch {
    // Continue to proxy pipeline
  }

  // Engine 2: Jina AI Web Reader
  // Engineered to bypass Cloudflare, bot protections, and CORS
  try {
    onProgress?.(45, 'Hämtar sidan på ett annat sätt');
    const isCoop = targetUrl.toLowerCase().includes('coop.se');

    // For Coop, HTML format preserves the complete JSON-LD and shopping-cart ingredients that markdown strips
    const returnFormat = isCoop ? 'html' : 'markdown';
    const res = await fetchThroughReader(targetUrl, returnFormat, {
      'Accept': isCoop ? 'text/html, text/plain' : 'text/plain',
      'X-Return-Format': returnFormat,
      'X-Timeout': '12',
    }, 13000);

    if (res?.ok) {
      const content = await res.text();
      if (!isAntiBotBlockPage(content)) {
        onProgress?.(75, 'Läser receptet');
        if (isCoop || content.includes('<script type="application/ld+json">') || content.includes('itemprop="recipeIngredient"')) {
          const parsedHtml = parseHtmlRecipe(content, targetUrl, 'Jina AI Reader (HTML)');
          if (parsedHtml && parsedHtml.ingredients.length > 0) {
            onProgress?.(100, 'Klart');
            return parsedHtml;
          }
        }

        const parsedMd = parseMarkdownRecipe(content, targetUrl);
        if (parsedMd && parsedMd.ingredients.length > 0) {
          onProgress?.(100, 'Klart');
          return withMetricSteps(parsedMd);
        }

        // If markdown yielded no ingredients, try HTML format once
        if (!isCoop && returnFormat === 'markdown') {
          try {
            const htmlRes = await fetchThroughReader(targetUrl, 'html', { 'X-Return-Format': 'html', 'X-Timeout': '10' }, 10000);
            if (htmlRes?.ok) {
              const htmlText = await htmlRes.text();
              const parsed = parseHtmlRecipe(htmlText, targetUrl, 'Jina AI Reader (HTML)');
              if (parsed && parsed.ingredients.length > 0) {
                onProgress?.(100, 'Klart');
                return parsed;
              }
            }
          } catch {}
        }
      }
    }
  } catch (jinaErr) {
    console.warn('Jina reader failed, trying CORS proxies:', jinaErr);
  }

  // Engine 3: CodeTabs Proxy (HTML)
  try {
    onProgress?.(82, 'Försöker på ett annat sätt');
    const codeTabsUrl = `https://api.codetabs.com/v1/proxy?quest=${encodeURIComponent(targetUrl)}`;
    const res = await fetch(codeTabsUrl, {
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const html = await res.text();
      if (!isAntiBotBlockPage(html)) {
        const parsed = parseHtmlRecipe(html, targetUrl, 'CodeTabs Proxy');
        if (parsed) return parsed;
      }
    }
  } catch {
    // Continue
  }

  // Engine 4: AllOrigins JSON API (JSON unwrapper)
  try {
    onProgress?.(88, 'Försöker på ett annat sätt');
    const allOriginsUrl = `https://api.allorigins.win/get?url=${encodeURIComponent(targetUrl)}`;
    const res = await fetch(allOriginsUrl, {
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const data = await res.json();
      if (data?.contents && !isAntiBotBlockPage(data.contents)) {
        const parsed = parseHtmlRecipe(data.contents, targetUrl, 'AllOrigins Proxy');
        if (parsed) return parsed;
      }
    }
  } catch {
    // Continue
  }

  // Engine 5: AllOrigins Raw Proxy
  try {
    const allOriginsRawUrl = `https://api.allorigins.win/raw?url=${encodeURIComponent(targetUrl)}`;
    const res = await fetch(allOriginsRawUrl, {
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const html = await res.text();
      if (!isAntiBotBlockPage(html)) {
        const parsed = parseHtmlRecipe(html, targetUrl, 'AllOrigins Raw');
        if (parsed) return parsed;
      }
    }
  } catch {
    // Continue
  }

  // Engine 6: CorsProxy.io
  try {
    onProgress?.(95, 'Sista försöket');
    const corsProxyUrl = `https://corsproxy.io/?url=${encodeURIComponent(targetUrl)}`;
    const res = await fetch(corsProxyUrl, {
      signal: AbortSignal.timeout(3500),
    });
    if (res.ok) {
      const html = await res.text();
      if (!isAntiBotBlockPage(html)) {
        const parsed = parseHtmlRecipe(html, targetUrl, 'CorsProxy');
        if (parsed) return parsed;
      }
    }
  } catch {
    // Continue
  }

  throw new Error(
    'Sidan gick inte att hämta.'
  );
}
