/** Cleaning the raw text of a page, and telling a real page from a block page or an empty app shell. */

/**
 * Clean and unescape HTML text
 */
export function cleanHtmlText(text?: string): string {
  if (!text) return '';
  return text
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&auml;/g, 'ä')
    .replace(/&ouml;/g, 'ö')
    .replace(/&aring;/g, 'å')
    .replace(/&Auml;/g, 'Ä')
    .replace(/&Ouml;/g, 'Ö')
    .replace(/&Aring;/g, 'Å')
    .replace(/&eacute;/g, 'é')
    .replace(/&egrave;/g, 'è')
    .replace(/&uuml;/g, 'ü')
    .replace(/&ndash;/g, '–')
    .replace(/&mdash;/g, '—')
    .replace(/&hellip;/g, '…')
    .replace(/&rsquo;|&lsquo;/g, "'")
    .replace(/&rdquo;|&ldquo;/g, '"')
    .replace(/&times;/g, '×')
    .replace(/&frac13;/g, '⅓')
    .replace(/&frac23;/g, '⅔')
    .replace(/&frac12;/g, '½')
    .replace(/&frac14;/g, '¼')
    .replace(/&frac34;/g, '¾')
    .replace(/&deg;/g, '°')
    .replace(/&#(\d+);/g, (_, code) => String.fromCharCode(parseInt(code, 10)))
    .replace(/&#x([0-9a-f]+);/gi, (_, code) => String.fromCharCode(parseInt(code, 16)))
    .replace(/<[^>]*>/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Safe JSON parser for JSON-LD scripts that tolerates unescaped control characters (newlines, tabs)
 * in string literals emitted by CMS systems like Episerver/Optimizely (e.g. Santa Maria).
 */
export function safeParseJson(raw: string): any {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    try {
      let inString = false;
      let escaped = false;
      let sanitized = '';
      for (let i = 0; i < raw.length; i++) {
        const ch = raw[i];
        if (escaped) {
          sanitized += ch;
          escaped = false;
          continue;
        }
        if (ch === '\\') {
          sanitized += ch;
          escaped = true;
          continue;
        }
        if (ch === '"') {
          inString = !inString;
          sanitized += ch;
          continue;
        }
        if (inString) {
          if (ch === '\n') {
            sanitized += '\\n';
          } else if (ch === '\r') {
            sanitized += '\\r';
          } else if (ch === '\t') {
            sanitized += '\\t';
          } else if (ch.charCodeAt(0) < 32) {
            sanitized += ' ';
          } else {
            sanitized += ch;
          }
        } else {
          sanitized += ch;
        }
      }
      return JSON.parse(sanitized);
    } catch {
      return null;
    }
  }
}

/**
 * Detects common anti-bot blocking splash screens (Loopia, Cloudflare, Wordfence, etc.)
 */
export function isAntiBotBlockPage(html: string): boolean {
  if (!html) return false;
  const lower = html.toLowerCase();
  return (
    // The reader service notes when the site answered with an error (ICA always says 403 to
    // it), but often still shows the whole page. Only blocked when no recipe came along.
    (lower.includes('warning: target url returned error') && !/ingredienser|ingredients|gör så här|instructions/.test(lower)) ||
    lower.includes("you've reached a blocked page") ||
    lower.includes('hoppsan, här var det stopp') ||
    lower.includes('attention required! | cloudflare') ||
    (lower.includes('just a moment...') && lower.includes('cloudflare')) ||
    lower.includes('access denied | www.') ||
    lower.includes('enable cookies and reload the page') ||
    lower.includes('cf-browser-verification') ||
    lower.includes('ray id:') ||
    lower.includes('error 404: not found')
  );
}

/**
 * Cleans recipe titles by stripping site names and blog branding suffixes.
 * E.g. "Hainanesisk kyckling med ris - Zeinas Kitchen" -> "Hainanesisk kyckling med ris"
 *      "Kanelbullar med äpple | Brinken Bakar" -> "Kanelbullar med äpple"
 */
export function cleanRecipeTitle(rawTitle: string): string {
  if (!rawTitle) return '';
  let title = cleanHtmlText(rawTitle);

  // If it's an error or 404 title, return empty string
  const normalized = title.replace(/[🍅\u200B-\u200D\uFEFF]/g, '0').toLowerCase();
  if (
    normalized.includes('sidan hittades inte') ||
    normalized.includes('hittades inte') ||
    normalized.includes('404') ||
    normalized.includes('page not found') ||
    normalized.includes('felaktig adress') ||
    normalized.includes('kunde inte hittas')
  ) {
    return '';
  }

  // Remove common Swedish blog suffixes and domain tags
  title = title
    .replace(/\s*[-–|•]\s*(?:Zeinas Kitchen|Brinken Bakar|Victorias Provkök|Lindas Bakskola|Fredriks Fika|Underbara Clara|Landleys Kök|Mitt Kök|Köket\.se|ICA|Arla|Coop|Tasteline|Allt om Mat|Recept\.se|Allas\.se|Recept).*$/i, '')
    .replace(/\s*[-–|•]\s*[a-zA-Z0-9-]+\.(?:se|com|nu|org|net)\b.*$/i, '')
    .replace(/\s*\|.*$/, '')
    .trim();

  return title || cleanHtmlText(rawTitle);
}

/**
 * Detects if returned HTML is actually Matklar's own SPA index.html
 * (which happens when an SPA web host serves index.html on unknown /api routes)
 */
export function isSpaFallbackHtml(html: string): boolean {
  if (!html) return true;
  const lower = html.toLowerCase();
  if (
    lower.includes('<div id="root">') ||
    lower.includes('<div id="app">') ||
    lower.includes('<title>matklar') ||
    (lower.includes('/assets/index-') && lower.includes('vite'))
  ) {
    return true;
  }
  return false;
}

/**
 * Strips markdown symbols, blockquotes, images and link syntax, returning plain text.
 */
export function cleanMarkdownText(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/^>\s*/, '') // strip blockquote >
    .replace(/!\[.*?\]\(.*?\)/g, '') // strip images
    .replace(/\[(.*?)\]\(.*?\)/g, '$1') // strip links, keep text
    .replace(/[*_#`~]/g, '') // strip markdown style characters
    .replace(/\s+/g, ' ')
    .trim();
}
