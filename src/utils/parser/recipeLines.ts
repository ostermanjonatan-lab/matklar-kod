/** What kind of line a line in a pasted recipe is: heading, ingredient, step, portions, time or clutter. */
import { isAllCaps } from './recipeTitle';

/**
 * Checks if a line resembles a cooking ingredient item (has quantity, unit, or is a grocery item)
 */
export function isLikelyIngredientLine(line: string, inIngredientSection: boolean = false): boolean {
  const trimmed = line.trim();
  if (!trimmed || trimmed.length > 80) return false;

  // 1. Durations and temperatures are NEVER ingredients (e.g. "3 timmar", "45 minuter", "200 grader")
  if (/^\d+\s*(?:timmar?|tim\b|h\b|minuter?|min\b|sekunder?|sek\b|grader|°C)\b/i.test(trimmed)) {
    return false;
  }

  // 2. Solitary numbers or page numbers are NEVER ingredients
  if (/^(?:sida\s*)?\d{1,4}$/i.test(trimmed) || /^[a-zA-Z\s]{0,3}\d{1,4}$/.test(trimmed)) {
    return false;
  }

  // 3. Explicit culinary measurement units
  if (/^(\d+([.,]\d+)?|\d+\s*[-–]\s*\d+|[½¼¾⅓⅔⅛]|\d+\/\d+)\s*(g|kg|dl|ml|cl|liter|l|msk|tsk|krm|st|styck|burk(ar)?|pkt|påse(ar)?|kruka(or)?|klyfta(or)?|skiva(or)?|bit(ar)?|näve(ar)?|kvist(ar)?|blad|port(ioner)?|paket|förp)\b/i.test(trimmed)) {
    return true;
  }

  // 4. Common unquantified staples: "salt", "svartpeppar", "flingsalt", "olivolja till stekning"
  const staples = /^(salt|peppar|flingsalt|svartpeppar|vitpeppar|olivolja|rapsolja|smör|vatten|ströbröd|socker|oregano|timjan|rosmarin)(\s+(och|till|eller|\(.*?\)|efter smak)[a-zåäö\s]*)?$/i;
  if (staples.test(trimmed)) {
    return true;
  }

  // 5. Count + short food word (e.g. "2 tomater", "1 lök", "8 små potatisar")
  // ONLY allowed when already inside the ingredient section! In header or instructions, loose counts without units must NOT steal lines.
  if (inIngredientSection) {
    if (/^(\d+|[½¼¾⅓⅔⅛])\s+[a-zåäöA-ZÅÄÖ]/i.test(trimmed) && trimmed.length <= 50 && !/[.!?]$/.test(trimmed)) {
      return true;
    }
  }

  return false;
}

/**
 * Checks if a line resembles a cooking instruction sentence
 */
export function isInstructionLine(line: string): boolean {
  const trimmed = line.trim();
  const l = trimmed.toLowerCase();

  // Explicit step numbers: "1.", "2)", "Steg 1:", "1 -"
  if (/^(\d+[\.\)\-:,]|\b(steg\s*\d+[:\.\-])\s*)/i.test(trimmed)) {
    // But not "1 st lök" or "1 tsk salt"
    if (/^\d+\s*(st|g|kg|dl|ml|cl|l|liter|msk|tsk|krm|burk|pkt|påse|kruka|klyfta)\b/i.test(trimmed)) {
      return false;
    }
    return true;
  }

  // Cooking verbs at the start of line or sentence
  const cookingVerbs = [
    'blanda', 'stek', 'koka', 'sätt ugnen', 'värm', 'hacka', 'skär', 'skiva',
    'skala', 'häll', 'rör', 'vispa', 'baka', 'tillsätt', 'smaka av', 'krydda',
    'lägg', 'låt', 'servera', 'garnera', 'strö', 'fräs', 'forma', 'pensla',
    'mät upp', 'pressa', 'klä en', 'tryck ner', 'gratinera', 'snitta', 'späd',
    'vänd', 'blötlägg', 'klyfta', 'strimla', 'smält', 'riv', 'toppa', 'använd',
    'dela', 'rensa', 'skölj', 'torka', 'doppa', 'rulla', 'vispa ihop', 'strö över'
  ];

  return cookingVerbs.some((verb) => l.startsWith(verb));
}

/**
 * Helper to determine whether an ingredient line wrapped across two lines in a cookbook column
 */
function shouldMergeWithPreviousIngredient(prevLine: string, curLine: string, loose: boolean = true): boolean {
  if (!prevLine || !curLine) return false;
  const prevTrimmed = prevLine.trim();
  const curTrimmed = curLine.trim();
  // "1/2 lime (saften)" is whole, and "salt & peppar" is an ingredient of its own
  if (/\)$/.test(prevTrimmed) || /^salt\s*(?:&|och|\+|o)\s*peppar\b/i.test(curTrimmed)) return false;

  // Pasted text keeps each ingredient on its own line. Only join when the line above clearly
  // continues (ends with a comma or dash, or with "och", "eller" and the like) and the next line
  // does not start with an amount of its own.
  if (!loose) {
    if (/^(\d|[½¼¾⅓⅔⅛]|ca\b)/i.test(curTrimmed)) return false;
    return /[,–\-—]$/.test(prevTrimmed) || /\b(?:och|eller|till|av|med|på)$/i.test(prevTrimmed);
  }

  // If previous line ends with comma, dash, or connecting modifier, always merge
  if (/[,–\-—]$/.test(prevTrimmed)) return true;
  if (/\b(?:och|eller|till|av|i|med|på|extra|färskriven|nymalen|finhackad|grovhackad|skivad|strimlad)\s*$/i.test(prevTrimmed)) return true;

  // If current line is already a distinct ingredient starting with number/staple, DO NOT MERGE
  const isCurIngredient = isLikelyIngredientLine(curTrimmed, true);
  if (isCurIngredient) return false;

  // If current line starts with continuation patterns (e.g. "ca 400 g", "bladen", "romano", "d'oliva")
  if (/^(?:ca\b|\(ca\b|bladen\b|klyftor\b|skivor\b|bitar\b|romano\b|d['’]oliva\b)/i.test(curTrimmed)) return true;

  // If current line starts with lowercase and is not an instruction
  if (/^[a-zåäö]/.test(curTrimmed) && !isInstructionLine(curTrimmed)) return true;

  return false;
}

/**
 * A line of a post that talks to the reader and is not part of the recipe: questions to the
 * reader and short exclamations, such as "Kommer du testa detta? Hoppas! HEJ!"
 */
export function isChatter(line: string): boolean {
  const sentences = line.split(/(?<=[!?])\s+/).map((t) => t.trim()).filter(Boolean);
  if (sentences.length === 0 || !/[!?]$/.test(line.trim())) return false;
  return sentences.every(
    (t) =>
      (/\?$/.test(t) && /\b(?:du|ni|dig|er|era|din|ditt|dina)\b/i.test(t) && t.split(/\s+/).length <= 10) ||
      (/!$/.test(t) && t.split(/\s+/).length <= 2 && !/\d/.test(t))
  );
}

/**
 * Merges multi-line ingredient lines in a cookbook column
 */
export function mergeIngredientLines(lines: string[], loose: boolean = true): string[] {
  const merged: string[] = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (!line) continue;

    // A heading is never joined with an ingredient
    const isMark = (l: string) => l.startsWith(SECTION_MARK);
    if (merged.length > 0 && !isMark(line) && !isMark(merged[merged.length - 1]) && shouldMergeWithPreviousIngredient(merged[merged.length - 1], line, loose)) {
      merged[merged.length - 1] = merged[merged.length - 1] + ' ' + line;
    } else {
      merged.push(line);
    }
  }
  return merged;
}

/**
 * Detects and splits lines produced by Tesseract reading a two-column cookbook page
 * horizontally.
 */
export function splitTwoColumnLine(line: string): { ingredient: string; instruction: string } | null {
  if (line.length < 25) return null;

  // Pattern A: Instruction on left, separator (em-dash or 2+ spaces or period followed by quantity), Ingredient on right
  // Not a range between two numbers ("ca 8-10 minuter") and not a time or temperature after it
  const instLeftMatch = line.match(/^(.{15,}?)(?<!\d)\s*(?:—|–|-|\.\s+)\s*(?!\d+\s*(?:min|minuter|minut|tim|timme|timmar|sek|grader|°))(\d+[.,]?\d*\s*(?:g|kg|dl|ml|cl|l|liter|msk|tsk|krm|st|styck|burk|pkt|paket|påse|kruka|klyfta|klyftor|skiva|skivor|bit|näve|kvist|blad|port)?\s*[a-zA-ZåäöÅÄÖ].{2,40})$/i);
  if (instLeftMatch) {
    return { instruction: instLeftMatch[1].trim(), ingredient: instLeftMatch[2].trim() };
  }

  // Pattern B: Ingredient on left, Instruction on right
  const ingLeftMatch = line.match(/^((?:\d+|[½¼¾⅓⅔⅛])[^,.\n]{3,35})\s{2,}([A-ZÅÄÖ][a-zåäö].{12,})$/);
  if (ingLeftMatch) {
    return { ingredient: ingLeftMatch[1].trim(), instruction: ingLeftMatch[2].trim() };
  }

  return null;
}

/** Lines copied along from recipe web pages that are not part of the recipe. */
export const CLUTTER_LINE =
  /^(spara(d)?|dela|skriv ut|printa|betyg(sätt)?(\s.*)?|kommentarer?(\s*\(\d+\))?|kommentera|lämna en kommentar|gilla|logga in|annons(er)?|recept|recept från .*|.*\svarukorg(en)?|lägg i varukorg(en)?|köp alla varor|hem\s*>.*|.*\s>\s.*|[★☆✩✪⭐\s]+|hoppa till recept(et)?|visa fler|visa mer|läs mer|prenumerera|nyhetsbrev|köp ingredienser(na)?|handla ingredienser(na)?|lägg (i|till i) inköpslista(n)?|starta timer|kopiera länk|recept(et)? av\b.*|foto:.*|bild:.*|text:.*|publicerad.*|uppdaterad.*|\(\d[\d\s]*(röster|betyg)?\)|\d+[,.]?\d*\s*\(\d[\d\s]*\)|\d+[,.]?\d*\s*av\s*5.*|\d+\s*(kommentarer|röster|recensioner))$/i;

/** Names of recipe sites, which some pages put above the recipe name. */
export const SITE_NAME =
  /^(coop|ica|ica\.se|arla|köket|köket\.se|tasteline|allt om mat|mathem|dansukker|kungsörnen|matklubben|recepten\.se|recepten|zeinas kitchen|zeinas kök|mitt kök|godare|hemköp|willys|lidl|lantmännen|santa maria|dagens recept|receptfavoriter|buzzfeed|tv4|svt|aftonbladet|expressen)$/i;

/** Nutrition facts at the end of some recipes. They are skipped. */
export const NUTRITION_LINE =
  /^(näringsvärde.*|näringsinnehåll.*|(energi|protein|fett|mättat fett|kolhydrater|varav socker|socker|fibrer|kostfiber|salt|natrium|kalorier|kcal|kj)\s*:?\s*[\d,.]+\s*(kcal|kj|g|mg|%)?)$/i;

/** Words that describe the recipe ("Vegetariskt") and help choose subcategories. */
export const DIET_WORD = /^(vegetarisk|vegetariskt|vegansk|veganskt|glutenfri|glutenfritt|laktosfri|laktosfritt|mjölkfri|mjölkfritt|sockerfri|sockerfritt|nötfri|nötfritt)$/i;

/** "Ingredienser", "Du behöver" and similar, possibly followed by portions. */
export const INGREDIENT_HEADER =
  /^(ingredienser|ingrediens|du behöver|det här behöver du|det behöver du|vad du behöver|vad behöver du|innehåll|handla|ingredients)\b/i;

/** "Gör så här", "Instruktioner" and similar. */
export const INSTRUCTION_HEADER =
  /^(gör så här|gör såhär|så här gör du|så gör du|tillagning|instruktioner|instruktion|tillvägagångssätt|tillredning|beredning|arbetsgång|metod|steg för steg|steg|instructions|directions|method|preparation)\s*:?$/i;

/**
 * A heading line among the ingredients, as it is carried through the reading: a mark first, so it
 * is not taken for an ingredient or joined with one, then the heading ("Chilimajonnäs").
 */
export const SECTION_MARK = '\u0000';
export const sectionLine = (heading: string) => SECTION_MARK + heading;

/** The heading as it is shown: without the colon, with a capital first letter ("Chilimajonnäs") */
export function cleanSectionHeading(line: string): string {
  const t = line.trim().replace(/^[#*\s]+/, '').replace(/[*\s]+$/, '').replace(/\s*:$/, '').trim();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/**
 * Whether a line typed in the ingredient box is a heading: it ends with a colon ("Chilimajonnäs:"),
 * or is a usual one ("Sås", "Till servering").
 */
export function isTypedSectionHeading(line: string): boolean {
  const t = line.trim();
  if (!t || t.length > 40 || /\d/.test(t)) return false;
  return (/:$/.test(t) && t.split(/\s+/).length <= 5) || INGREDIENT_SUBHEADER.test(t);
}

/** Sub-headings inside the ingredient list ("Sås", "Till servering"). They become the heading of the ingredients after them. */
export const INGREDIENT_SUBHEADER =
  /^(sås(en)?|dressing(en)?|garnering|servering|till servering|tillbehör|marinad(en)?|glasyr(en)?|fyllning(en)?|pajskal(et)?|botten|bottnen|kräm(en)?|topping|deg(en)?|smet(en)?|gryta(n)?|ris(et)?|pasta|röra|röran|salsa|salladen|sallad|till (såsen|garnering|servering|panering|gratinering|stekning|toppingen|degen|fyllningen|botten|krämen))\s*:?$/i;

/** Words a step starts with ("Koka upp vattnet", "Låt puttra"). The whole first word must match. */
const STEP_VERBS = new Set([
  'ansa', 'använd', 'baka', 'blanda', 'blötlägg', 'bred', 'bryn', 'dekorera', 'dela', 'doppa', 'dra', 'fräs', 'fyll',
  'forma', 'garnera', 'gör', 'grädda', 'gratinera', 'grilla', 'hacka', 'häll', 'jäs', 'kavla', 'klä', 'knåda', 'koka',
  'krydda', 'lägg', 'låt', 'marinera', 'mixa', 'mosa', 'mät', 'ös', 'öppna', 'pensla', 'plocka', 'pressa', 'puttra',
  'rensa', 'riv', 'ringla', 'rör', 'rulla', 'sätt', 'servera', 'sila', 'sjud', 'skala', 'skär', 'skiva', 'skölj',
  'smaka', 'smält', 'späd', 'spritsa', 'ställ', 'stek', 'strimla', 'strö', 'ta', 'tillsätt', 'tina', 'toppa', 'torka',
  'tryck', 'tvätta', 'vänd', 'värm', 'vispa', 'börja', 'förvärm', 'fördela', 'placera', 'låt', 'ugnsbaka', 'ångkoka',
]);

export function startsWithStepVerb(line: string): boolean {
  const first = line.trim().split(/\s+/)[0]?.toLowerCase().replace(/[^a-zåäöé]/g, '') || '';
  return STEP_VERBS.has(first);
}

export const QUANTITY_START = /^(ca\.?\s+|cirka\s+|c:a\s+)?(\d+([.,]\d+)?|\d+\s*[-–]\s*\d+|\d+\/\d+|[½¼¾⅓⅔⅛])\s*/i;
export const SENTENCE_END = /[.!?:)]$/;

/**
 * Whether a line in an ingredient list is a sub-heading ("Sås", "Fyllning:", "Till pensling",
 * or a short capitalised word right before an amount). Used for lists from web pages too.
 */
export function isIngredientSubheading(line: string, next: string = ''): boolean {
  const l = line.trim();
  if (!l || l.length > 30 || /\d/.test(l)) return false;
  const words = l.split(/\s+/).length;
  if (INGREDIENT_SUBHEADER.test(l)) return true;
  if (/:$/.test(l) && words <= 4) return true;
  if (/^till\s+[a-zåäö]+$/i.test(l)) return true;
  return (
    QUANTITY_START.test(next.trim()) &&
    words <= 2 &&
    /^[A-ZÅÄÖ]/.test(l) &&
    !isLikelyIngredientLine(l, false) &&
    !/(salt|peppar|olja|smör|vatten|socker|citron|lime)/i.test(l)
  );
}

export function stripBullet(line: string): string {
  return line
    .replace(/^\[\s?[xX ]?\s?\]\s*/, '')
    // Emojis used as bullets in posts: "✅ 400 g pasta", "👉 Koka pastan."
    .replace(/^(?:[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D\u20E3]\s*)+/u, '')
    .replace(/^[•·▪◦●○■□▢☐☑✓✔*]+\s*/, '')
    .replace(/^[-–—]\s+/, '')
    .trim();
}

/** Servings from lines like "4 portioner", "Portioner: 4", "8 bitar", "Ingredienser 4 portioner". */
export function findServings(line: string): number | null {
  const m =
    line.match(/(?:^|\s)(\d+)(?:\s*[-–]\s*\d+)?\s*(portioner|portion|port\.?|personer|pers\.?|bitar|stycken|st\b|bullar|skivor|muffins|kakor)(\s|$|,)/i) ||
    line.match(/^(?:portioner|antal portioner|antal|serverar|mängd|räcker till|ger)\s*:?\s*(?:ca\.?\s*)?(\d+)/i);
  if (!m) return null;
  const n = parseInt(m[1], 10);
  return n > 0 && n <= 100 ? n : null;
}

/** A line that only gives the time, like "30 min", "Tid: 35 min", "Under 45 min". */
export function isTimeLine(line: string): boolean {
  return (
    line.length <= 40 &&
    (/^(tid|tillagningstid|total tid|tidsåtgång|tillagning|klart på|klar på|bakning|baktid|tillredningstid)\s*:?\s*(ca\.?\s*)?\d/i.test(line) ||
      /^(ca\.?\s*|cirka\s*|under\s*|över\s*|max\s*|ungefär\s*)?\d+([.,]\d+)?\s*(min|minuter|minut|tim|timme|timmar|h)(?![a-zåäöA-ZÅÄÖ])/i.test(line))
  );
}

/** "Svårighetsgrad: Enkel", "Nivå: Medel", or just "Lätt". */
export function findDifficulty(line: string, alone: boolean): 1 | 2 | 3 | null {
  const m =
    line.match(/^(?:svårighetsgrad|svårighet|nivå)\s*:?\s*(\S+)/i) ||
    (alone ? line.match(/^(lätt|enkel|enkelt|lättlagad|lättlagat|medel|medelsvår|normal|svår|avancerad)$/i) : null);
  if (!m) return null;
  const w = m[1].toLowerCase();
  if (/^(lätt|enkel|enkelt|lättlagad|lättlagat)/.test(w)) return 1;
  if (/^(medel|medelsvår|mellan|normal)/.test(w)) return 2;
  if (/^(svår|avancerad)/.test(w)) return 3;
  return null;
}

/** The recipe name: plain sentence case, without markdown or trailing colon. */
export function cleanParsedTitle(line: string): string {
  let t = line
    .replace(/^#+\s*/, '')
    // Emojis and exclamation marks from posts: "🍝 Världens godaste pasta! 🍝"
    .replace(/[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D\u20E3]/gu, '')
    .replace(/\s*!+\s*$/, '')
    .replace(/\s*:$/, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  if (isAllCaps(t)) t = t.toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}

/** Splits one long paragraph into sentences, for steps written as a single block. */
export function splitSentences(text: string): string[] {
  return text
    .split(/(?<=[.!?])\s+(?=[A-ZÅÄÖÉ0-9])/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
}
