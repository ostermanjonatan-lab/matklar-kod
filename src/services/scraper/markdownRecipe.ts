/** A recipe from a page as the reader service gives it back, in Markdown. */
import type { Ingredient, Instruction } from '../../types/recipe';
import { nutritionFromText } from '../../utils/nutrition';
import { parseIngredientLine, parseRawRecipeText } from '../../utils/ingredientParser';
import { parseRecipeTimeString } from '../../utils/formatters';
import { detectCategory, detectSubcategory } from '../../utils/categoryDetector';
import type { ScrapedRecipe } from './types';
import { isAntiBotBlockPage, cleanRecipeTitle, cleanMarkdownText } from './pageText';
import { isValidDescription } from './pageDetails';
import { cleanLeadingStepNumber } from './steps';
import { isPotentialIngredientLine } from './domRecipe';
import { markdownTitle, parseMarkdownAsText, recipeScore } from './recipeFromText';

/**
 * Extracts introductory recipe description from markdown lines between title and ingredients.
 * Searches high up on the page for the ingress paragraph.
 */
function extractDescriptionFromMarkdown(lines: string[], title?: string): string {
  // 1. Check top-level frontmatter or metadata (Jina often outputs Description: ...)
  for (let i = 0; i < Math.min(lines.length, 20); i++) {
    const l = lines[i];
    const descMatch = l.match(/^(?:Description|Beskrivning|Ingress|Sammanfattning|Preamble):\s*(.+)$/i);
    if (descMatch) {
      const cleaned = cleanMarkdownText(descMatch[1]);
      if (isValidDescription(cleaned, title)) {
        return cleaned;
      }
    }
  }

  let pastTitle = false;
  const collectedLines: string[] = [];

  for (let i = 0; i < lines.length; i++) {
    const rawLine = lines[i].trim();
    if (!rawLine) {
      if (collectedLines.length > 0) {
        const fullDesc = collectedLines.join(' ');
        if (isValidDescription(fullDesc, title)) {
          return fullDesc;
        }
      }
      continue;
    }

    // Skip Jina URL Source, Published Time, Markdown Content
    if (/^(?:URL Source|Published Time|Markdown Content|Time):\s*/i.test(rawLine)) {
      continue;
    }

    // Detect title (Title: ..., # Title, ## Title, or matching title string)
    if (!pastTitle) {
      if (
        rawLine.startsWith('# ') ||
        rawLine.startsWith('## ') ||
        /^Title:\s*/i.test(rawLine) ||
        (title && rawLine.toLowerCase() === title.toLowerCase())
      ) {
        pastTitle = true;
        continue;
      }
      // If we are past line 5 and haven't found a title marker, start looking anyway
      if (i >= 5) {
        pastTitle = true;
      } else {
        continue;
      }
    }

    const lower = rawLine.toLowerCase();

    // Stop once we hit ingredients or instructions heading
    const isSectionHeading =
      (rawLine.startsWith('#') &&
        (lower.includes('ingrediens') ||
          lower.includes('gör så här') ||
          lower.includes('tillagning') ||
          lower.includes('instruktion') ||
          lower.includes('du behöver') ||
          lower.includes('innehåll'))) ||
      /^(?:##+\s*)?(?:ingredienser|du behöver|innehåll|det här behöver du|så här gör du|gör så här|gör såhär|tillagning|instruktioner):?$/i.test(
        lower
      );

    if (isSectionHeading) {
      if (collectedLines.length > 0) {
        const fullDesc = collectedLines.join(' ');
        if (isValidDescription(fullDesc, title)) {
          return fullDesc;
        }
      }
      break;
    }

    // Filter out images, headings, author credits, ratings, badges
    if (rawLine.startsWith('!') || rawLine.startsWith('#')) continue;
    if (
      /^(?:foto|av|från|betyg|tid|antal|kock|skribent|nyhet|populärt|sponsrat|publicerad|kategori)[:\s]/i.test(
        rawLine
      )
    ) {
      continue;
    }
    if (/^\[.*?\]\(.*?\)$/.test(rawLine)) continue; // Single link line
    if (/^\(?[0-9]+\)?$/.test(rawLine)) continue;
    if (/^[★☆\d\.,\s\(\)\/]+$/.test(rawLine)) continue; // Star ratings
    if (/^(?:ca\s*)?\d+[\s\-–\d]*(?:min|tim|portion|port|st|bitar|bit|pers)\b/i.test(rawLine)) {
      continue;
    }

    // Clean markdown formatting
    const cleaned = cleanMarkdownText(rawLine);

    if (isValidDescription(cleaned, title)) {
      collectedLines.push(cleaned);
      if (cleaned.length > 100) {
        return cleaned;
      }
    }
  }

  if (collectedLines.length > 0) {
    const fullDesc = collectedLines.join(' ');
    if (isValidDescription(fullDesc, title)) {
      return fullDesc;
    }
  }

  return '';
}

/**
 * Parses Markdown output from Jina AI Reader (https://r.jina.ai/) into structured recipe data
 */
export function parseMarkdownRecipe(markdown: string, sourceUrl: string): ScrapedRecipe | null {
  if (!markdown || markdown.length < 50 || isAntiBotBlockPage(markdown)) return null;

  const lines = markdown.split(/\r?\n/).map((l) => l.trim());

  let title = '';
  let description = '';
  let coverImageUrl = '';
  let servings = 4;
  let prepTimeMinutes: number | undefined = undefined;
  let cookTimeMinutes: number | undefined = undefined;

  const ingredients: Ingredient[] = [];
  const instructions: Instruction[] = [];

  // 1. Extract title (Title: header or first # / ## Heading)
  for (const line of lines) {
    if (/^Title:\s*/i.test(line) && !title) {
      const cleanTitle = line
        .replace(/^Title:\s*/i, '')
        .replace(/!\[.*?\]\(.*?\)/g, '')
        .replace(/\[(.*?)\]\(.*?\)/g, '$1')
        .replace(/\s*\|.*$/, '')
        .trim();
      if (cleanTitle && !cleanTitle.startsWith('http')) {
        title = cleanRecipeTitle(cleanTitle);
        break;
      }
    }
    if ((line.startsWith('# ') || line.startsWith('## ')) && !title) {
      const cleanTitle = line
        .replace(/^#+\s*/, '')
        .replace(/!\[.*?\]\(.*?\)/g, '')
        .replace(/\[(.*?)\]\(.*?\)/g, '$1')
        .replace(/\s*\|.*$/, '')
        .trim();
      if (cleanTitle) {
        title = cleanRecipeTitle(cleanTitle);
        break;
      }
    }
  }

  // 2. Extract cover image from main body BEFORE footer/recommendations like "Liknande recept"
  const mainContent = markdown.split(/##+\s*(?:liknande recept|relaterade|relaterat|du kanske|andra recept|rekommenderat)/i)[0];
  const allImgMatches = [...mainContent.matchAll(/!\[(.*?)\]\((https?:\/\/[^\s)]+)\)/gi)];
  const validImages: { alt: string; url: string }[] = [];

  for (const m of allImgMatches) {
    const alt = (m[1] || '').trim();
    let rawUrl = m[2].replace(/%20\d+w.*$/, '').replace(/\s+\d+w.*$/, '').trim();
    const low = rawUrl.toLowerCase();

    // Must NOT be the source URL itself, an internal API route, or an HTML webpage
    if (rawUrl.replace(/\/$/, '') === sourceUrl.replace(/\/$/, '')) continue;
    if (rawUrl.startsWith('blob:') || rawUrl.includes('/api/')) continue;

    // Filter icons, svgs, logos, UI badges, avatars, ratings, checkmarks
    if (
      low.endsWith('.svg') ||
      low.includes('/svg/') ||
      low.includes('/icon') ||
      low.includes('logo') ||
      low.includes('button') ||
      low.includes('avatar') ||
      low.includes('rating') ||
      low.includes('checkmark') ||
      low.includes('close') ||
      low.includes('share') ||
      low.includes('print')
    ) {
      continue;
    }

    // Must look like a real image URL
    const hasImageExt = /\.(jpe?g|png|webp|avif|gif)(\?.*)?$/i.test(low);
    const isImageCdn = /img\.koket\.se|images\.unsplash\.com|images\.arla\.com|assets\.ica\.se|res\.cloudinary\.com|images\.ctfassets\.net|cdn\.sanity\.io/i.test(
      low
    );

    if (hasImageExt || isImageCdn) {
      if (rawUrl.includes('img.koket.se/')) {
        rawUrl = rawUrl.replace(/\/(?:standard|square|wide)-mini\//, '/standard-mega/');
      }
      validImages.push({ alt, url: rawUrl });
    }
  }

  if (validImages.length > 0) {
    const titleMatch = title
      ? validImages.find(
          (img) =>
            img.alt &&
            img.alt.length > 3 &&
            title.toLowerCase().includes(img.alt.toLowerCase().slice(0, 12))
        )
      : null;
    const heroMatch = validImages.find((img) =>
      /standard-mega|large|hero|main|full/i.test(img.url)
    );
    coverImageUrl = titleMatch?.url || heroMatch?.url || validImages[0].url;
  }

  // Extract description (introductory paragraph high up on the page between title and ingredients)
  description = extractDescriptionFromMarkdown(lines, title);

  let currentSection: 'header' | 'ingredients' | 'instructions' = 'header';

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (!line) continue;
    const lower = line.toLowerCase();

    // Servings detection
    if (/(\d+)\s*(?:port|portion|bitar|bit|pers|personer|st|pannkakor|klubbor)/i.test(line)) {
      const match = line.match(/(\d+)\s*(?:port|portion|bitar|bit|pers|personer|st|pannkakor|klubbor)/i);
      if (match) {
        servings = parseInt(match[1], 10);
      }
    }

    // Time detection: ONLY detect from header / metadata lines before ingredients and instructions begin!
    if (currentSection === 'header' && !cookTimeMinutes) {
      if (
        lower.includes('min') ||
        lower.includes('tim') ||
        lower.includes('tid') ||
        lower.includes('time') ||
        lower.includes('⏱') ||
        lower.includes('⏰') ||
        lower.includes('hour')
      ) {
        const parsedTime = parseRecipeTimeString(line);
        if (parsedTime && parsedTime > 0 && parsedTime <= 720) {
          cookTimeMinutes = parsedTime;
        }
      }
    }

    // Cleaned heading representation to match regardless of Markdown bolding/headings
    const cleanHeadingLine = line
      .replace(/^[\s#*_\->•]+/, '')
      .replace(/[*_#`~]+$/, '')
      .trim();
    const cleanHeadingLower = cleanHeadingLine.toLowerCase();

    const isInstructionHeading =
      cleanHeadingLower.includes('gör så här') ||
      cleanHeadingLower.includes('gör såhär') ||
      cleanHeadingLower.includes('så här gör du') ||
      cleanHeadingLower.includes('så gör du') ||
      cleanHeadingLower.includes('tillagning') ||
      cleanHeadingLower.includes('instruktion') ||
      cleanHeadingLower.includes('steg för steg') ||
      cleanHeadingLower.includes('tillredning') ||
      cleanHeadingLower.includes('beredning') ||
      cleanHeadingLower.includes('arbetsgång') ||
      cleanHeadingLower.startsWith('metod') ||
      cleanHeadingLower.startsWith('directions') ||
      cleanHeadingLower.startsWith('instructions') ||
      cleanHeadingLower.startsWith('method');

    const isIngredientHeading =
      cleanHeadingLower.includes('ingrediens') ||
      // "Innehåll" as a heading, not "Hoppa till sidans innehåll" at the top of a page
      cleanHeadingLower.startsWith('innehåll') ||
      cleanHeadingLower.includes('vad du behöver') ||
      cleanHeadingLower.includes('du behöver') ||
      cleanHeadingLower.includes('det här behöver du') ||
      cleanHeadingLower.includes('detta behöver du') ||
      cleanHeadingLower.includes('det behöver du') ||
      cleanHeadingLower.includes('ingredients');

    const isHeaderLine =
      line.startsWith('#') ||
      line.startsWith('**') ||
      line.startsWith('__') ||
      cleanHeadingLine.endsWith(':') ||
      cleanHeadingLine.length < 50;

    // Check section header transitions
    if (isIngredientHeading && isHeaderLine) {
      currentSection = 'ingredients';
      continue;
    }

    if (isInstructionHeading && (isHeaderLine || line.includes(':'))) {
      currentSection = 'instructions';
      // If line contains instruction text right after colon (e.g. "**Gör såhär:**Börja med att...")
      const colonIdx = line.indexOf(':');
      if (colonIdx !== -1 && colonIdx < line.length - 10) {
        const remainder = cleanLeadingStepNumber(line.slice(colonIdx + 1).replace(/^[*_\s]+/, '').trim());
        if (remainder.length > 5) {
          instructions.push({
            stepNumber: instructions.length + 1,
            text: remainder,
          });
        }
      }
      continue;
    }

    // Heuristic start for blogs without explicit "Ingredienser" heading (e.g. Zeinas Kitchen starting directly with portion and items)
    if (currentSection === 'header' && !isInstructionHeading) {
      if (isPotentialIngredientLine(line)) {
        const parsed = parseIngredientLine(line);
        // Only trigger section start if the line has an explicit amount or fraction
        if (parsed && parsed.amount !== null) {
          let nextParses = false;
          for (let j = i + 1; j < Math.min(lines.length, i + 5); j++) {
            if (lines[j] && isPotentialIngredientLine(lines[j])) {
              nextParses = true;
              break;
            }
          }
          if (nextParses) {
            currentSection = 'ingredients';
          }
        }
      }
    }

    // Process ingredients
    if (currentSection === 'ingredients') {
      // Check if we hit instructions section
      if (isInstructionHeading) {
        currentSection = 'instructions';
        const colonIdx = line.indexOf(':');
        if (colonIdx !== -1 && colonIdx < line.length - 10) {
          const remainder = cleanLeadingStepNumber(line.slice(colonIdx + 1).replace(/^[*_\s]+/, '').trim());
          if (remainder.length > 5) {
            instructions.push({
              stepNumber: instructions.length + 1,
              text: remainder,
            });
          }
        }
        continue;
      }

      // If it's a subhead within ingredients (e.g. "### Garnering:", "**Pajdeg:**", "Kyckling & buljong**"), stay in ingredients
      if (
        line.startsWith('#') ||
        (line.startsWith('**') && line.endsWith('**') && line.length < 35) ||
        (line.endsWith('**') && line.length < 35)
      ) {
        continue;
      }

      // Discard markdown table separators like | --- | --- |
      if (/^\|?[\s\-:|]+\|?$/.test(line)) {
        continue;
      }

      // 1. Strip markdown images: ![alt](url)
      let cleaned = line.replace(/!\[.*?\]\(.*?\)/g, '');
      // 2. Strip HTML tags
      cleaned = cleaned.replace(/<[^>]+>/g, '');
      // 3. Strip markdown links keeping text: [text](url) -> text
      cleaned = cleaned.replace(/\[(.*?)\]\(.*?\)/g, '$1');
      // 4. Strip checkbox markers: [ ] or [x] anywhere, and leading bullets
      cleaned = cleaned
        .replace(/^[•\-*+–—\s]*\[[ xX✓✔☑☐\s]*\]\s*/g, '')
        .replace(/\[[ xX✓✔☑☐\s]*\]/g, '')
        .replace(/^[•\-*+–—]\s*/, '')
        .replace(/^\d{1,2}[.)]\s+/, '')
        .trim();

      // Discard empty lines, subheadings, UI toggles ("Håll skärmen tänd"), or lines ending with colon
      const cleanLow = cleaned.toLowerCase();
      if (
        cleaned.length > 1 &&
        !cleaned.endsWith(':') &&
        !cleaned.startsWith('#') &&
        !cleaned.startsWith('http') &&
        !/^(foto|bild|skribent|fotograf|annons|källa)[:\s]/i.test(cleaned) &&
        !cleanLow.includes('håll skärmen') &&
        !cleanLow.includes('skärmen tänd') &&
        !cleanLow.includes('matlagningsläge') &&
        !cleanLow.includes('inköpslista') &&
        !/^(?:ca|cirka)?\s*\d+[\s\-–\d]*\s*(?:portion|portioner|port|bitar|bit|pers|personer|satser|sats)\.?$/i.test(cleanLow)
      ) {
        if (isPotentialIngredientLine(cleaned)) {
          const parsed = parseIngredientLine(cleaned);
          if (parsed) {
            ingredients.push(parsed);
          }
        }
      }
    }

    // Process instructions
    else if (currentSection === 'instructions') {
      const stopKeywords = [
        'var receptet gott',
        'vad tyckte du',
        'kommentera',
        'tipsa eller fråga',
        'betygsätt',
        'fler recept',
        'liknande recept',
        'relaterade recept',
        'relaterade inlägg',
        'om författaren',
        'lämna en kommentar',
        'dela recept',
        'publicerad i',
        'kategorier',
        'skriv ut',
        'foto:',
        'fotograf:',
        'annons',
        'publicerad',
        'skribent:',
        'har du lagat receptet',
        'markera receptet',
        'jag har lagat',
        'sätt betyg',
        'spara ditt betyg',
        'skapa anteckning',
        'näringsvärde',
        'klimatguide',
        'om ditt dataskydd',
        'vi bryr oss om din integritet',
        'populärt',
        'sponsrat',
        'artiklar',
      ];
      if (stopKeywords.some((k) => cleanHeadingLower.includes(k))) {
        if (instructions.length >= 2) break;
      }
      // A tips heading after the steps ends them, so the tip does not become a step
      if (/^(?:tips|kocktips|tips och tricks|tips & tricks):?$/.test(cleanHeadingLower) && instructions.length >= 1) break;

      // Major blog section heading (## Kommentarer, ## Fler recept, ### Lämna kommentar) ends instructions
      if (/^#{1,3}\s+/.test(line) && !isInstructionHeading) {
        const hTitle = line.replace(/^#+\s*/, '').trim();
        // If it starts with a step number like "### 1. Skär äpplena", it's a step header!
        if (/^\d+[.)]/.test(hTitle)) {
          instructions.push({
            stepNumber: instructions.length + 1,
            text: cleanLeadingStepNumber(hTitle),
          });
          continue;
        }
        if (instructions.length >= 2) break;
      }

      // Strip markdown (pictures, links, checkboxes like "- [x]", bold), then leading numbers and bullets
      const cleaned = cleanLeadingStepNumber(
        line
          .replace(/!\[.*?\]\(.*?\)/g, '')
          .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
          .replace(/^[•\-*+–—\s]*\[[ xX✓✔☑☐]?\]\s*/, '')
          .replace(/\*\*|__/g, '')
          .replace(/\s{2,}/g, ' ')
          // "Sås:Skala och hacka" once the bold around "Sås:" is gone
          .replace(/^(\s*[^\s:]{2,25}):(?=[A-ZÅÄÖ])/, '$1: ')
      );

      const ignorePhrases = [
        'håll skärmen tänd',
        'skriv ut',
        'spara',
        'spara recept',
        'spara ditt betyg',
        'stäng',
        'stäng annonsen',
        'dela',
        'dela recept',
        'skicka',
        'ladda ner',
        'starta timer',
        'har du lagat receptet',
        'markera receptet',
        'sätt betyg',
        'betygsätt gärna',
        'skapa anteckning',
        'tips',
        'tips:',
        'kocktips',
        'läs mer',
        'öppna matlagningsläget',
        'matlagningsläge',
        'steg för steg',
      ];
      const cleanedLower = cleaned.toLowerCase();
      if (
        ignorePhrases.some(
          (p) => cleanedLower === p || (cleanedLower.startsWith(p) && cleaned.length < 35)
        ) ||
        /^\d{1,2}:\d{2}(?::\d{2})?$/.test(cleaned) || // timers like 00:10:00
        /^[1-5]$/.test(cleaned) // star ratings 1, 2, 3, 4, 5
      ) {
        continue;
      }

      if (
        cleaned.length > 4 &&
        !cleaned.endsWith(':') &&
        !/^\d{1,2}[.)]?$/.test(cleaned) &&
        !cleaned.startsWith('#')
      ) {
        instructions.push({
          stepNumber: instructions.length + 1,
          text: cleaned,
        });
      }
    }
  }

  // Without clear headings, the text is read as a pasted recipe
  if (ingredients.length < 2 || instructions.length < 2) {
    try {
      const fallbackParsed = parseRawRecipeText(markdown);
      if (fallbackParsed) {
        if (ingredients.length < 2 && fallbackParsed.ingredients.length >= 2) {
          ingredients.length = 0;
          ingredients.push(...fallbackParsed.ingredients);
        }
        if (instructions.length < 2 && fallbackParsed.instructions.length >= 2) {
          instructions.length = 0;
          instructions.push(...fallbackParsed.instructions);
        }
        if (fallbackParsed.servings && fallbackParsed.servings !== 4) {
          servings = fallbackParsed.servings;
        }
      }
    } catch {}
  }

  // If title was not found, deduce from host or reject
  const host = new URL(sourceUrl).hostname.replace('www.', '');
  if (ingredients.length < 2 && instructions.length < 2) {
    return parseMarkdownAsText(markdown, sourceUrl);
  }
  if (!title) title = `Recept från ${host}`;

  const headingTitle = markdownTitle(markdown);
  if (headingTitle && title.toLowerCase().includes(headingTitle.toLowerCase())) title = cleanRecipeTitle(headingTitle);
  const fromSections: ScrapedRecipe = {
    title,
    description: description.trim(),
    coverImageUrl: coverImageUrl || '',
    servings: servings || 4,
    category: detectCategory(title),
    subcategory: detectSubcategory(title, detectCategory(title), ingredients, description),
    prepTimeMinutes: 0,
    cookTimeMinutes: cookTimeMinutes || prepTimeMinutes || 0,
    ingredients,
    instructions,
    sourceUrl,
    engineUsed: 'Jina AI Reader (Markdown)',
    nutrition: nutritionFromText(markdown) || undefined,
  };
  // The page read as text, when that looks more right (blogs and small sites)
  const asText = parseMarkdownAsText(markdown, sourceUrl);
  // (Clearly more right: the reading by sections is made for these pages)
  if (!asText || recipeScore(asText) <= recipeScore(fromSections) + 2) return fromSections;
  return {
    ...asText,
    description: asText.description || fromSections.description,
    coverImageUrl: fromSections.coverImageUrl,
    cookTimeMinutes: asText.cookTimeMinutes || fromSections.cookTimeMinutes,
  };
}
