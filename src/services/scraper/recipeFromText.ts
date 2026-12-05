/** A recipe read from the page's text, line by line, as for a pasted recipe. For blogs and small sites without recipe data. */
import type { Ingredient } from '../../types/recipe';
import { nutritionFromText } from '../../utils/nutrition';
import { parseRawRecipeText, startsWithStepVerb } from '../../utils/ingredientParser';
import type { ScrapedRecipe } from './types';
import { cleanHtmlText, cleanRecipeTitle } from './pageText';
import { extractServingsFromDom, extractBestCoverImageFromDom, extractCookingTimeFromDom, extractDifficultyFromDom, pageTitle } from './pageDetails';

const BLOCK_TAGS = new Set([
  'p', 'div', 'li', 'ul', 'ol', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'table', 'tbody', 'thead', 'section', 'article', 'main',
  'blockquote', 'dd', 'dt', 'dl', 'figure', 'figcaption', 'pre', 'header', 'footer',
]);
/** Parts of a page around the recipe: menus, comments, other posts, sharing and sign-up boxes */
const AROUND_RECIPE = /comment|kommentar|related|relaterad|share|dela|sidebar|widget|newsletter|nyhetsbrev|cookie|menu|meny|breadcrumb|footer|social|author-box|popular|senaste/i;

/** The text of a part of a page, one line per paragraph, list item, table row or line break. */
function pageLines(root: Element): string[] {
  const out: string[] = [];
  let current = '';
  const flush = () => {
    const t = current.replace(/\s+/g, ' ').trim();
    if (t) out.push(t);
    current = '';
  };
  const walk = (node: Node) => {
    if (node.nodeType === 3) {
      current += node.textContent || '';
      return;
    }
    if (node.nodeType !== 1) return;
    const el = node as Element;
    const tag = el.tagName.toLowerCase();
    if (['script', 'style', 'noscript', 'nav', 'aside', 'form', 'iframe', 'svg', 'button', 'select'].includes(tag)) return;
    if (AROUND_RECIPE.test(`${el.getAttribute('class') || ''} ${el.getAttribute('id') || ''}`)) return;
    if (tag === 'br') {
      flush();
      return;
    }
    // A row of a table is one line: "800 g | laxfilé" -> "800 g laxfilé"
    if (tag === 'tr') {
      flush();
      current = Array.from(el.children)
        .map((c) => (c.textContent || '').replace(/\s+/g, ' ').trim())
        .filter(Boolean)
        .join(' ');
      flush();
      return;
    }
    const block = BLOCK_TAGS.has(tag);
    if (block) flush();
    for (const child of Array.from(el.childNodes)) walk(child);
    if (block) flush();
  };
  walk(root);
  flush();
  return out;
}

/**
 * Reads a page without recipe data as text, the way pasted text is read: blogs and small sites
 * that write the recipe in paragraphs, with line breaks, in a table or in one long text.
 */
export function parsePageAsText(html: string, doc: Document, sourceUrl: string, engineName: string): ScrapedRecipe | null {
  let page: Document;
  try {
    page = new DOMParser().parseFromString(html, 'text/html');
  } catch {
    return null;
  }
  const title = pageTitle(doc);
  if (!title) return null;
  // The part of the page that holds the post, when the page marks it out
  const amountLine = /^(?:[-–•*]\s*)?(?:ca\.?\s*)?[\d½¼¾⅓⅔]/;
  const roots = ['.entry-content', '.post-body', '.post-content', '.article-content', '.recipe', 'article', 'main', '[role="main"]']
    .map((sel) => page.querySelector(sel))
    .filter((el): el is Element => Boolean(el));
  const root =
    roots.find((el) => pageLines(el).filter((l) => amountLine.test(l)).length >= 2) || page.body || page.documentElement;
  return recipeFromLines(title, pageLines(root), sourceUrl, `${engineName} (text)`, doc);
}

/** What comes after the recipe on a page: other recipes, or the same recipe in another language */
const AFTER_RECIPE =
  /^(?:in english|english version|english|recipe in english|på engelska)\s*:?$|^(?:fler recept|fler liknande|liknande recept|du kanske (?:också )?gillar|relaterade|läs också|läs mer|andra recept|mer från|populära recept|senaste inläggen|dela (?:receptet|inlägget)|\d+\s+kommentarer|kommentarer|lämna en kommentar|skriv en kommentar)/i;

/** A recipe from the lines of a page's text, read the way pasted text is read. */
function recipeFromLines(title: string, rawLines: string[], sourceUrl: string, engineName: string, doc?: Document): ScrapedRecipe | null {
  const titleKey = title.toLowerCase();
  let lines = rawLines.filter((l) => l.toLowerCase() !== titleKey);
  const after = lines.findIndex((l, i) => i > 3 && l.length <= 60 && AFTER_RECIPE.test(l));
  if (after > 0) lines = lines.slice(0, after);
  if (lines.length < 3) return null;

  const parsed = parseRawRecipeText([title, ...lines].join('\n'));
  if (parsed.ingredients.length < 2 || parsed.instructions.length < 1) return null;
  return {
    title,
    description: parsed.description,
    coverImageUrl: (doc && extractBestCoverImageFromDom(doc)) || '',
    servings: (doc && extractServingsFromDom(doc)) || parsed.servings || 4,
    category: parsed.category,
    subcategory: parsed.subcategory,
    subcategories: parsed.subcategories,
    prepTimeMinutes: 0,
    cookTimeMinutes: parsed.cookingTimeMinutes || (doc && extractCookingTimeFromDom(doc)) || 0,
    ingredients: parsed.ingredients,
    instructions: parsed.instructions,
    difficulty: parsed.difficulty || (doc ? extractDifficultyFromDom(doc) : undefined),
    sourceUrl,
    engineUsed: engineName,
    nutrition: nutritionFromText(doc ? doc.body?.textContent || '' : rawLines.join('\n')) || undefined,
  };
}

/**
 * The heading of a page from the reader service that is also in the page's title, so the site's
 * name after it is left out ("Krämig laxpasta – Mat med Maja" has the heading "Krämig laxpasta").
 */
export function markdownTitle(markdown: string): string | null {
  const tab = cleanHtmlText((markdown.match(/^Title:\s*(.+)$/m) || [])[1] || '').toLowerCase();
  if (!tab) return null;
  for (const m of markdown.matchAll(/^#{1,6}\s+(.+)$/gm)) {
    const h = cleanHtmlText(m[1].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*\*|__/g, ''));
    if (h.length >= 3 && tab.includes(h.toLowerCase())) return h;
  }
  return null;
}

/**
 * A page from the reader service (markdown) read as text: the name is the heading that is also in
 * the page's title, and links, pictures, bold text and table signs are taken away.
 */
export function parseMarkdownAsText(markdown: string, sourceUrl: string): ScrapedRecipe | null {
  const tabTitle = cleanHtmlText((markdown.match(/^Title:\s*(.+)$/m) || [])[1] || '');
  const body = markdown.includes('Markdown Content:') ? markdown.slice(markdown.indexOf('Markdown Content:') + 17) : markdown;
  const lines: string[] = [];
  const headings: string[] = [];
  for (const raw of body.split(/\r?\n/)) {
    if (/^\s*\|?\s*:?-{3,}/.test(raw)) continue;
    let l = raw
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
      .replace(/\*\*|__/g, '')
      .trim();
    if (/^\|.*\|$/.test(l)) l = l.slice(1, -1).split('|').map((c) => c.trim()).filter(Boolean).join(' ');
    const heading = l.match(/^#{1,6}\s+(.+)$/);
    if (heading) {
      l = heading[1].trim();
      headings.push(l);
    }
    l = l.replace(/\s{2,}/g, ' ').trim();
    if (l) lines.push(l);
  }
  const title = cleanRecipeTitle(markdownTitle(markdown) || headings[0] || tabTitle);
  if (!title) return null;
  // Start at the name: the menus of the site come before it
  const start = lines.findIndex((l) => l.toLowerCase() === title.toLowerCase());
  return recipeFromLines(title, start >= 0 ? lines.slice(start + 1) : lines, sourceUrl, 'Jina AI Reader (text)');
}

/** Links of a site's menu that end up among the ingredients */
const MENU_WORD = /^(?:hem|start|startsida|recept|om mig|om oss|kontakt|blogg|meny|sök|logga in|arkiv|kategorier|instagram|facebook|pinterest|prenumerera|nyhetsbrev)$/i;

/**
 * How much a read recipe looks right: ingredients with an amount and steps that say what to do
 * count, and lines in the wrong list count against it: "3 dl socker" or a heading as a step, a
 * sentence or a menu link as an ingredient, a comment or a question to the reader as a step.
 */
export function recipeScore(r: ScrapedRecipe | null): number {
  if (!r) return -Infinity;
  const words = (t: string) => t.split(/\s+/).length;
  const isBadIngredient = (i: Ingredient) =>
    /[.!?]$/.test(i.name) ||
    words(i.name) > 8 ||
    (i.amount === null && MENU_WORD.test(i.name.trim())) ||
    // A rating or a number from the page ("Betyg 5 av 5", "750567 st")
    (i.amount !== null && i.amount > 5000) ||
    /betyg|röstat|röster|recension|kommentar|godaste/i.test(i.name);
  const badIngredients = r.ingredients.filter(isBadIngredient).length;
  const withAmount = r.ingredients.filter((i) => i.amount !== null && !isBadIngredient(i) && words(i.name) <= 6).length;
  let steps = 0;
  let badSteps = 0;
  for (const { text } of r.instructions) {
    if (
      (/^[\d½¼¾⅓⅔]/.test(text) && words(text) <= 5 && !/[.!?]$/.test(text)) ||
      /:$/.test(text) ||
      /^#/.test(text) ||
      // A word or two without a full stop is a link or a heading, not a step
      (words(text) <= 2 && !/[.!?]$/.test(text)) ||
      // A question or a comment from a reader ("Kan man byta grädden?", "Så gott! /Anna")
      /\?$/.test(text) ||
      /\s\/\s?\p{Lu}\p{L}+$/u.test(text) ||
      (!startsWithStepVerb(text) && /(?<!\p{L})(?:jag|mig|vi|oss|hej)(?!\p{L})/iu.test(text))
    )
      badSteps++;
    else steps += startsWithStepVerb(text) ? 1.5 : 0.5;
  }
  return withAmount * 2 + (r.ingredients.length - badIngredients) + Math.min(steps, 20) - 3 * (badIngredients + badSteps);
}
