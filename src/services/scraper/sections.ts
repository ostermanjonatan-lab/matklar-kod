/** Which part of the recipe each ingredient belongs to ("Sås", "Fyllning"), from headings or the page's data. */
import type { Ingredient } from '../../types/recipe';
import { cleanSectionHeading, isIngredientSubheading, parseIngredientLine, splitCombinedIngredientLine } from '../../utils/ingredientParser';
import { cleanHtmlText } from './pageText';

/** Headings over a list that are not the name of a part of the recipe */
export const GENERIC_LIST_HEADING =
  /^(ingredienser|ingredients|du behöver|det här behöver du|det behöver du|recept|recipe|så gör du|gör så här|instruktioner|tillagning|tips|näringsvärde|portioner)\b/i;

/**
 * Gives the ingredients the headings they have on the page, when the recipe data only has a plain
 * list. The page is read from the top: each list of ingredients gets the last heading above it.
 * Only used when there are at least two parts and most of the ingredients are found in the lists.
 */
export function sectionsFromPage(doc: Document, rawLines: string[], ingredients: Ingredient[]): void {
  if (ingredients.length < 3) return;
  const norm = (t: string) => cleanHtmlText(t).toLowerCase().replace(/\s+/g, ' ').replace(/[.,;:]$/, '').trim();
  const headingOf = new Map<string, string>();
  try {
    let heading: string | undefined;
    for (const el of Array.from(doc.querySelectorAll('h1, h2, h3, h4, h5, h6, ul, ol'))) {
      const tag = el.tagName.toLowerCase();
      if (tag !== 'ul' && tag !== 'ol') {
        const text = cleanHtmlText(el.textContent || '');
        heading = text && text.length <= 40 && !/\d/.test(text) && !GENERIC_LIST_HEADING.test(text) ? cleanSectionHeading(text) : undefined;
        continue;
      }
      if (!heading) continue;
      for (const li of Array.from(el.children).filter((c) => c.tagName.toLowerCase() === 'li')) {
        const key = norm(li.textContent || '');
        if (key && !headingOf.has(key)) headingOf.set(key, heading);
      }
    }
  } catch {
    return;
  }
  if (headingOf.size === 0) return;

  applyLineSections(rawLines, ingredients, (line) => headingOf.get(norm(line)));
}

/**
 * Gives each ingredient the section of the line it was read from. lineSection gets each line that
 * is not a heading and its number among those lines. Unless sure, only used when there are at
 * least two parts and most of the ingredients have one.
 */
function applyLineSections(
  rawLines: string[],
  ingredients: Ingredient[],
  lineSection: (line: string, n: number) => string | undefined,
  // The parts come from the page's own data: one named part after the main list is enough
  sure = false
): void {
  // Which raw line each ingredient came from: lines that are split ("vatten + buljong") give several
  const sections: (string | undefined)[] = [];
  let n = 0;
  for (const [idx, line] of rawLines.entries()) {
    if (isIngredientSubheading(line, rawLines[idx + 1] || '')) continue;
    const parts = splitCombinedIngredientLine(line).filter((p) => parseIngredientLine(p));
    const section = lineSection(line, n++);
    for (let k = 0; k < parts.length; k++) sections.push(section);
  }
  if (sections.length !== ingredients.length) return;
  const found = sections.filter(Boolean).length;
  if (!sure && (new Set(sections.filter(Boolean)).size < 2 || found < ingredients.length * 0.8)) return;
  if (found === 0) return;
  ingredients.forEach((ing, i) => {
    if (sections[i]) ing.section = sections[i];
  });
}

/**
 * Parts of the ingredients that a page keeps as data for its own script, in attributes or a
 * script: a list of {"title": "Kyckling:", "ingredients": [...]}. Used only when the parts hold as
 * many ingredients as the recipe data, and their names are found in its lines.
 */
export function sectionsFromPageData(doc: Document, rawLines: string[], ingredients: Ingredient[]): void {
  if (ingredients.length < 3) return;
  const source = (doc.documentElement?.innerHTML || '').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'");
  const lines = rawLines.filter((l, idx) => !isIngredientSubheading(l, rawLines[idx + 1] || ''));
  const groups: { title: string; names: string[] }[] = [];
  let count = 0;
  const re = /"(?:title|name|heading)"\s*:\s*(?:"([^"]{0,60})"|null)\s*,\s*"ingredients"\s*:\s*\[/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(source)) && count < lines.length) {
    // The list itself, read as JSON up to its closing bracket
    let depth = 0;
    let inString = false;
    let end = -1;
    for (let i = m.index + m[0].length - 1; i < source.length; i++) {
      const c = source[i];
      if (inString) {
        if (c === '\\') i++;
        else if (c === '"') inString = false;
      } else if (c === '"') inString = true;
      else if (c === '[') depth++;
      else if (c === ']' && --depth === 0) {
        end = i;
        break;
      }
    }
    if (end < 0) break;
    let items: unknown[];
    try {
      items = JSON.parse(source.slice(m.index + m[0].length - 1, end + 1));
    } catch {
      continue;
    }
    if (!Array.isArray(items) || items.length === 0) continue;
    const names = items.map((it) => {
      if (typeof it === 'string') return it;
      const o = it as Record<string, unknown>;
      return String(o.formattedName ?? o.name ?? o.text ?? '');
    });
    groups.push({ title: cleanHtmlText(m[1] || ''), names });
    count += names.length;
  }
  // A list without a name before named ones is the main part ("title": null, then "Potatismos:")
  if (count !== lines.length || groups.length < 2 || !groups.some((g) => g.title)) return;

  // The names must be the recipe's lines in the same order
  const words = (t: string) => cleanHtmlText(t).toLowerCase().match(/\p{L}{3,}/gu) || [];
  const flat = groups.flatMap((g) => g.names.map((name) => ({ title: g.title, name })));
  const matching = flat.filter((f, i) => {
    const line = cleanHtmlText(lines[i]).toLowerCase();
    const w = words(f.name).filter((x) => !/®|™/.test(x));
    return w.length === 0 || w.some((x) => line.includes(x));
  }).length;
  if (matching < flat.length * 0.8) return;

  applyLineSections(
    rawLines,
    ingredients,
    (_line, n) => {
      const title = flat[n]?.title || '';
      return title && !GENERIC_LIST_HEADING.test(title) ? cleanSectionHeading(title) || undefined : undefined;
    },
    true
  );
}
