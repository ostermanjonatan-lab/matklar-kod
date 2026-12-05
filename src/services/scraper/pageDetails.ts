/** The details around the recipe on a page: picture, portions, description, time and difficulty. */
import { parseRecipeTimeString } from '../../utils/formatters';
import { cleanHtmlText, cleanRecipeTitle } from './pageText';

/**
 * Extract an image URL from various schema.org image structures
 */
export function extractImageUrl(image: any): string | null {
  if (!image) return null;
  if (typeof image === 'string') {
    if (image.startsWith('//')) return `https:${image}`;
    if (image.startsWith('http')) return image;
  }
  if (Array.isArray(image) && image.length > 0) {
    return extractImageUrl(image[0]);
  }
  if (typeof image === 'object') {
    if (image.url && typeof image.url === 'string') return extractImageUrl(image.url);
    if (image['@id'] && typeof image['@id'] === 'string') return extractImageUrl(image['@id']);
  }
  return null;
}

/**
 * Parse servings number from string, number, or array.
 * Supports ranges ("4-6 portioner" -> 5), and items ("ca 20 st" -> 20).
 */
export function parseServings(yieldVal: any): number {
  if (!yieldVal) return 4;
  if (typeof yieldVal === 'number') return Math.max(1, Math.min(yieldVal, 100));
  if (Array.isArray(yieldVal) && yieldVal.length > 0) {
    return parseServings(yieldVal[0]);
  }
  if (typeof yieldVal === 'string') {
    const rangeMatch = yieldVal.match(/(\d+)\s*(?:-|–|till)\s*(\d+)/);
    if (rangeMatch) {
      return Math.round((parseInt(rangeMatch[1], 10) + parseInt(rangeMatch[2], 10)) / 2);
    }
    const match = yieldVal.match(/(\d+)/);
    if (match) return Math.max(1, Math.min(parseInt(match[1], 10), 100));
  }
  return 4;
}

/**
 * Extracts servings from DOM elements or meta tags.
 */
export function extractServingsFromDom(doc: Document): number {
  const selectors = [
    '[itemprop="recipeYield"]',
    '.wprm-recipe-servings',
    '.tasty-recipes-yield',
    '.pwl-recipe-yield',
    '.recipe-servings',
    '[class*="servings"]',
    '[class*="recipe-yield"]',
    '[data-test="recipe-servings"]',
  ];
  for (const sel of selectors) {
    try {
      const el = doc.querySelector(sel);
      if (el) {
        const text = el.getAttribute('content') || el.textContent;
        if (text) {
          const parsed = parseServings(text);
          if (parsed > 0) return parsed;
        }
      }
    } catch {}
  }

  // Check header text or article intro for portion statements (e.g. "6 port", "4 portioner")
  try {
    const candidateElements = doc.querySelectorAll('header p, header span, .recipe-header p, .meta span, article p:first-of-type, .entry-content p:first-of-type');
    for (const el of Array.from(candidateElements)) {
      const text = el.textContent?.trim();
      if (text && text.length < 100 && /(?:\b\d+\s*(?:port|portion|bitar|bit|pers|personer|st|pannkakor|klubbor)\b)/i.test(text)) {
        const parsed = parseServings(text);
        if (parsed > 0) return parsed;
      }
    }
  } catch {}

  return 4;
}

/**
 * Extracts the best high-resolution cover image from DOM, checking plugin selectors and article figures.
 */
export function extractBestCoverImageFromDom(doc: Document): string | null {
  // 1. Check og:image or twitter:image
  const metaImages = [
    doc.querySelector('meta[property="og:image:secure_url"]')?.getAttribute('content'),
    doc.querySelector('meta[property="og:image"]')?.getAttribute('content'),
    doc.querySelector('meta[name="twitter:image"]')?.getAttribute('content'),
  ].filter(Boolean) as string[];

  for (const imgUrl of metaImages) {
    const low = imgUrl.toLowerCase();
    if (!low.includes('logo') && !low.includes('favicon') && !low.includes('default') && !low.includes('banner')) {
      return imgUrl;
    }
  }

  // 2. Check recipe plugin images
  const pluginImgSelectors = [
    '.wprm-recipe-image img',
    '.tasty-recipes-image img',
    '.pwl-recipe-image img',
    '.mv-create-image img',
    '[itemprop="image"]',
  ];
  for (const sel of pluginImgSelectors) {
    try {
      const el = doc.querySelector(sel);
      if (el) {
        const src = el.getAttribute('src') || el.getAttribute('data-src') || el.getAttribute('data-orig-file') || el.getAttribute('content');
        if (src && src.startsWith('http')) return src;
      }
    } catch {}
  }

  // 3. Check high-resolution images in article / entry-content / figure
  try {
    const contentImages = doc.querySelectorAll('article img, .entry-content img, .post-content img, figure.wp-block-image img, main img');
    for (const img of Array.from(contentImages)) {
      const src =
        img.getAttribute('data-orig-file') ||
        img.getAttribute('data-large-file') ||
        img.getAttribute('data-src') ||
        img.getAttribute('src');
      if (!src || !src.startsWith('http')) continue;

      const low = src.toLowerCase();
      if (
        low.includes('avatar') ||
        low.includes('logo') ||
        low.includes('icon') ||
        low.includes('banner') ||
        low.includes('badge') ||
        low.endsWith('.svg')
      ) {
        continue;
      }

      return src;
    }
  } catch {}

  if (metaImages.length > 0) return metaImages[0];
  return null;
}

/**
 * Validates whether a candidate string looks like a legitimate recipe description/preamble.
 */
export function isValidDescription(text?: string | null, title?: string): boolean {
  if (!text || typeof text !== 'string') return false;
  const trimmed = text.trim();
  if (trimmed.length < 15 || trimmed.length > 800) return false;

  const lower = trimmed.toLowerCase();

  // If text is just the title repeated, it's not a real description
  if (title && lower === title.trim().toLowerCase()) return false;

  // Filter out web noise, cookies, UI controls, generic site taglines
  const noisePhrases = [
    'håll skärmen',
    'skärmen tänd',
    'skärmen vaken',
    'ladda ner appen',
    'spara recept',
    'öppna i app',
    'handla recept',
    'lägg i varukorg',
    'betygsätt receptet',
    'vi använder cookies',
    'om cookies',
    'cookie-inställningar',
    'alla rättigheter förbehållna',
    'hitta butik',
    'logga in',
    'mina sidor',
    'se fler klipp',
    'bästa priserna på',
    'här hittar du recept',
    'sök bland tusentals recept',
    'recept på köket.se: här hittar du',
  ];

  if (noisePhrases.some((p) => lower.includes(p))) {
    return false;
  }

  // Filter out pure metadata strings like "4 portioner • 30 minuter • Lätt"
  if (/^(?:ca\s*)?\d+[\s\-–\d]*(?:min|tim|portion|port|bitar|pers)\b/i.test(trimmed)) {
    return false;
  }
  if (/^[★☆\d\.,\s\(\)\/]+$/.test(trimmed)) {
    return false;
  }

  return true;
}

/**
 * The recipe's description from the page itself: its ingress or preamble, a text by the
 * headings, or the meta tags.
 */
export function extractDescriptionFromDom(doc: Document, title?: string): string {
  // 1. High-priority recipe preamble and ingress CSS selectors
  const prioritySelectors = [
    // Swedish recipe sites (ICA, Köket, Tasteline, Arla, Coop, Recept.se, etc.)
    '[data-test="recipe-description"]',
    '[data-test="recipe-ingress"]',
    '[data-test="ingress"]',
    '[data-testid="recipe-description"]',
    '[data-testid="recipe-ingress"]',
    '[data-testid="ingress"]',
    '.recipe-ingress',
    '.recipe__ingress',
    '.recipeIngress',
    '.recipe-body__ingress',
    '.c-recipe__preamble',
    '.c-recipe__lead',
    '.recipe-preamble',
    '.recipe__preamble',
    '.recipePreamble',
    '.recipe-description',
    '.recipe__description',
    '.recipeDescription',
    '.recipe-header__description',
    '.recipe-intro',
    '.recipe__intro',
    '.recipeIntro',
    '.article-lead',
    '.lead-text',
    '.wprm-recipe-summary',
    '.tasty-recipes-description',
    '.recipe-summary',
    '[itemprop="description"]',
    '.ingress',
    '.preamble',
    '.lead',
  ];

  for (const sel of prioritySelectors) {
    try {
      const el = doc.querySelector(sel);
      if (el) {
        const text = cleanHtmlText(el.textContent || '');
        if (isValidDescription(text, title)) {
          return text;
        }
      }
    } catch {}
  }

  // 2. High-up structural paragraphs right below or next to the main recipe heading <h1>
  try {
    const h1 = doc.querySelector('h1');
    if (h1) {
      let next = h1.nextElementSibling;
      let count = 0;
      while (next && count < 4) {
        if (next.tagName.toLowerCase() === 'p') {
          const text = cleanHtmlText(next.textContent || '');
          if (isValidDescription(text, title)) {
            return text;
          }
        }
        const innerP = next.querySelector('p');
        if (innerP) {
          const text = cleanHtmlText(innerP.textContent || '');
          if (isValidDescription(text, title)) {
            return text;
          }
        }
        next = next.nextElementSibling;
        count++;
      }
    }
  } catch {}

  // 3. Header / Article intro paragraphs
  const introSelectors = [
    'header p',
    '.recipe-header p',
    'article > p:first-of-type',
    '.entry-content > p:first-of-type',
  ];
  for (const sel of introSelectors) {
    try {
      const el = doc.querySelector(sel);
      if (el) {
        const text = cleanHtmlText(el.textContent || '');
        if (isValidDescription(text, title)) {
          return text;
        }
      }
    } catch {}
  }

  // 4. Meta tags (OpenGraph, Twitter, Description)
  const metaSelectors = [
    'meta[property="og:description"]',
    'meta[name="twitter:description"]',
    'meta[name="description"]',
  ];
  for (const sel of metaSelectors) {
    try {
      const content = doc.querySelector(sel)?.getAttribute('content');
      if (content) {
        const text = cleanHtmlText(content);
        if (isValidDescription(text, title)) {
          return text;
        }
      }
    } catch {}
  }

  return '';
}

/**
 * How long a blog post takes to read ("3 min läsning", "Lästid 4 min", "5 min read"), which blogs
 * show at the top of the post. It is never the time to cook.
 */
const READING_TIME = /läsning|lästid|läs\s*tid|att läsa|\bread(ing)?\b|\bläs\b/i;

export function extractCookingTimeFromDom(doc: Document): number | undefined {
  // 1. Check meta tags
  const metaSelectors = [
    'meta[property="recipe:duration"]',
    'meta[property="og:recipe:duration"]',
    'meta[itemprop="totalTime"]',
    'meta[itemprop="cookTime"]',
    'meta[itemprop="prepTime"]',
    'meta[name="twitter:data1"]',
    'meta[name="twitter:data2"]',
  ];
  for (const sel of metaSelectors) {
    try {
      const el = doc.querySelector(sel);
      const content = el?.getAttribute('content') || el?.getAttribute('value');
      // Blogs put the reading time in twitter:data ("3 min read")
      if (content && !READING_TIME.test(content)) {
        const parsed = parseRecipeTimeString(content);
        if (parsed && parsed > 0) return parsed;
      }
    } catch {}
  }

  // 2. Check HTML5 time elements and microdata elements
  try {
    const timeElements = doc.querySelectorAll('time[datetime], [itemprop="totalTime"], [itemprop="cookTime"], [itemprop="prepTime"]');
    for (const el of Array.from(timeElements)) {
      const dt = el.getAttribute('datetime');
      if (dt) {
        const parsed = parseRecipeTimeString(dt);
        if (parsed && parsed > 0) return parsed;
      }
      const text = el.textContent?.trim();
      if (text && !READING_TIME.test(text)) {
        const parsed = parseRecipeTimeString(text);
        if (parsed && parsed > 0) return parsed;
      }
    }
  } catch {}

  // 3. Known recipe time container selectors (ICA, Arla, Köket, Tasteline, Coop, Recept.se, WP Recipe Maker, Tasty Recipes, etc.)
  const knownSelectors = [
    // ICA
    '[class*="summary__item--time" i]',
    '[class*="recipe-summary__item" i]',
    '.recipe-header__time',
    // Arla
    '.c-recipe-summary__time',
    '.c-recipe-meta__time',
    '[data-cooking-time]',
    // Köket
    '.recipe-details_time',
    '[class*="cookingTime" i]',
    // Coop & Tasteline & Recept.se
    '.recipe-cooking-time',
    '.cooking-time',
    '.recipe-time',
    '.recipe-meta-time',
    // Generic & WP plugins (WP Recipe Maker, Tasty Recipes, Create)
    '.wprm-recipe-total-time-container',
    '.wprm-recipe-time',
    '.wprm-recipe-cook-time-container',
    '.tasty-recipes-total-time',
    '.tasty-recipes-cook-time',
    '.mv-create-time-total',
    '[class*="cooking-time" i]',
    '[class*="total-time" i]',
    '[class*="cook-time" i]',
    '[class*="recipe-meta" i]',
    '[class*="recipe-info" i]',
  ];

  for (const sel of knownSelectors) {
    try {
      const els = doc.querySelectorAll(sel);
      for (const el of Array.from(els)) {
        const text = el.textContent?.trim();
        if (text && text.length < 100 && !READING_TIME.test(text)) {
          const parsed = parseRecipeTimeString(text);
          if (parsed && parsed > 0) return parsed;
        }
      }
    } catch {}
  }

  // 4. Header summary spans / divs containing time keywords
  try {
    const candidateElements = doc.querySelectorAll('header span, header div, .recipe-header span, .recipe-header div, .meta span, .recipe-meta span');
    for (const el of Array.from(candidateElements)) {
      const text = el.textContent?.trim();
      if (text && text.length < 50 && (text.includes('min') || text.includes('tim') || text.includes('h')) && !READING_TIME.test(text)) {
        const parsed = parseRecipeTimeString(text);
        if (parsed && parsed > 0) return parsed;
      }
    }
  } catch {}

  return undefined;
}

/** "Svårighetsgrad: Enkel" or "Nivå: Medel" somewhere on the page. */
export function extractDifficultyFromDom(doc: Document): 1 | 2 | 3 | undefined {
  const text = (doc.body?.textContent || '').replace(/\s+/g, ' ');
  const m = text.match(/(?:svårighetsgrad|svårighet|nivå)\s*:?\s*(lätt|enkel|enkelt|lättlagad|medel|medelsvår|normal|svår|avancerad)/i);
  if (!m) return undefined;
  const w = m[1].toLowerCase();
  if (/^(lätt|enkel|enkelt|lättlagad)/.test(w)) return 1;
  if (/^(medel|medelsvår|normal)/.test(w)) return 2;
  return 3;
}

/**
 * The recipe's name on a page without recipe data: the page's own title for sharing, otherwise
 * the heading that is also in the browser tab's title ("Mormors recept: Mormors sockerkaka" has
 * the heading "Mormors sockerkaka"), otherwise the first big heading or the tab's title.
 */
export function pageTitle(doc: Document): string {
  const og = doc.querySelector('meta[property="og:title"]')?.getAttribute('content');
  if (og && cleanRecipeTitle(og)) return cleanRecipeTitle(og);
  const tab = cleanHtmlText(doc.title || '').toLowerCase();
  const headings = Array.from(doc.querySelectorAll('h1, .entry-title, .post-title, h2, h3'))
    .map((h) => cleanHtmlText(h.textContent || ''))
    .filter((t) => t.length >= 3 && t.length <= 90);
  const inTab = headings.find((t) => tab.includes(t.toLowerCase()));
  if (inTab) return cleanRecipeTitle(inTab);
  const h1 = cleanHtmlText(doc.querySelector('h1')?.textContent || '');
  return cleanRecipeTitle(h1 || doc.title || 'Webbrecept');
}
