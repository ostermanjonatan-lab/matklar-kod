/** One ingredient line split into amount, unit and name, and the ingredient field of the recipe form. */
import type { Ingredient } from '../../types/recipe';
import { capitalizeFirst, cleanLeadingStepNumber } from '../formatters';
import { convertImperialMeasures } from '../imperialUnits';
import { isCommonPantryStaple, detectAisle } from './aisles';
import { parseFractionOrNumber, cleanOcrArtifacts, normalizeUnit, VALID_UNITS } from './units';
import { cleanSectionHeading, isTypedSectionHeading } from './recipeLines';

/**
 * The name without the brand a store or dairy puts in it: "Arla Köket® Vispgrädde" -> "Vispgrädde",
 * "Svenskt Smör från Arla®" -> "Svenskt Smör". Only marked brands (® or ™) are taken away.
 */
function withoutBrand(line: string): string {
  const out = line
    .replace(/\s+från\s+\p{Lu}[\p{L}\-&.]*(?:\s+\p{Lu}[\p{L}\-&.]*)?[®™]/gu, '')
    .replace(/(?<!\p{L})(?:\p{Lu}[\p{L}\-&.]*\s+)?\p{L}[\p{L}\-&.]*[®™]\s*/gu, '')
    .replace(/\s{2,}/g, ' ')
    .trim();
  // Something must be left after the amount
  return /\p{L}{2,}/u.test(out.replace(/^[\d½¼¾⅓⅔⅛\s.,\/–-]+[a-zåäö]{0,6}\.?\s*/i, '')) ? out : line;
}

/** One ingredient line split into amount, unit and name */
export function parseIngredientLine(rawLine: string): Ingredient | null {
  const line = withoutBrand(rawLine)
    // "4 eller 8 st tortillabröd" is 4 to 8
    .replace(/^((?:ca\.?\s+)?\d+(?:[.,]\d+)?)\s+eller\s+(\d+(?:[.,]\d+)?)(?=\s)/i, '$1–$2');
  // American measures from English pages as Swedish ones: "1 cup flour" -> "2,5 dl flour"
  const result = parseIngredientLineInner(convertImperialMeasures(line));
  if (result) {
    // "(à 400 g )" -> "(à 400 g)"
    result.name = result.name.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s{2,}/g, ' ').trim();
    // The size in brackets right after the unit belongs after the name:
    // "1 burk (400 g) krossade tomater" -> "Krossade tomater (400 g)"
    const lead = result.name.match(/^\(([^)]*)\)\s*(.+)$/);
    if (lead) {
      result.name = `${capitalizeFirst(lead[2])} (${lead[1]})`;
      result.aisle = detectAisle(result.name);
      result.isPantryStaple = isCommonPantryStaple(result.name);
    }
  }
  return result;
}

/**
 * "Laxfilé: 500–600 g (tärnad i bitar)" -> "500–600 g Laxfilé (tärnad i bitar)", and
 * "Färsk dill: 1 rejäl knippe (finhackad)" -> "1 knippe Färsk dill (finhackad)". Lines with the
 * name first and a colon are common in recipes written by hand or by chat assistants.
 */
function nameFirstToAmountFirst(line: string): string {
  const m = line
    .trim()
    .match(/^([^\d:]{2,50}?):\s*((?:ca\.?\s+|cirka\s+)?[\d½¼¾⅓⅔⅛][\d½¼¾⅓⅔⅛\s\/.,\-–]*)\s*(.*)$/i);
  if (!m) return line;
  const name = m[1].trim();
  const amount = m[2].trim();
  let rest = m[3].trim();
  let unit = '';
  const words = rest.match(/^([a-zåäö]+)\.?(?:\s+([a-zåäö]+)\.?)?/i);
  if (words) {
    if (VALID_UNITS.includes(words[1].toLowerCase())) {
      unit = words[1];
      rest = rest.slice(words[0].indexOf(words[1]) + words[1].length).replace(/^\./, '').trim();
    } else if (words[2] && VALID_UNITS.includes(words[2].toLowerCase()) && /^(rejäl|rejält|stor|stort|stora|liten|litet|små|generös|generöst|knapp|knappt|rågad|struken|dryg|drygt)$/i.test(words[1])) {
      // "1 rejäl knippe": the size word is left out
      unit = words[2];
      rest = rest.slice(words[0].length).trim();
    }
  }
  const note = rest.replace(/^\((.*)\)$/, '$1').trim();
  const tail = note ? (rest.startsWith('(') ? ` (${note})` : ` ${note}`) : '';
  return `${amount}${unit ? ` ${unit}` : ''} ${name}${tail}`.replace(/\s{2,}/g, ' ').trim();
}

function parseIngredientLineInner(rawLine: string): Ingredient | null {
  if (!rawLine) return null;
  rawLine = rawLine.replace(/[\u200B-\u200F\u2060\uFEFF\u00AD]/g, '').replace(/[\u00A0\u202F]/g, ' ');
  rawLine = nameFirstToAmountFirst(rawLine);

  // 1. Strip markdown images, HTML tags, markdown links, and checkbox markers anywhere in line
  let line = rawLine
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/<[^>]+>/g, '')
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    .replace(/^[•\-\*–—\+\s]*\[[ xX✓✔☑☐\s]*\]\s*/g, '')
    .replace(/\[[ xX✓✔☑☐\s]*\]/g, '')
    .replace(/^[•\-\*–—\+]\s*/, '')
    .replace(/^\d{1,2}[.)]\s+/, '')
    .trim();

  // 2. Handle Markdown Table Row (e.g. "| Strösocker | 2½ dl |" or "| 100 g | Smör |")
  if (line.includes('|')) {
    const tableCells = line
      .split('|')
      .map((c) => c.trim())
      .filter(Boolean);

    // Skip markdown table header separators like "| --- | --- |"
    if (tableCells.some((c) => /^[-:\s]+$/.test(c))) {
      return null;
    }
    // Skip column header row like "| Ingredienser | Mängd |"
    if (
      tableCells.some((c) => /^(ingrediens|mängd|innehåll|vara|mått|portion)$/i.test(c))
    ) {
      return null;
    }

    if (tableCells.length >= 2) {
      const cell0HasNum = /[\d½¼¾⅓⅔⅛]/.test(tableCells[0]);
      const cell1HasNum = /[\d½¼¾⅓⅔⅛]/.test(tableCells[1]);
      if (cell0HasNum && !cell1HasNum) {
        line = `${tableCells[0]} ${tableCells[1]}`;
      } else {
        line = `${tableCells[1]} ${tableCells[0]}`;
      }
    } else if (tableCells.length === 1) {
      line = tableCells[0];
    }
  }

  // 3. Strip leading bullets / numbering: -, *, +, 1., •
  line = line
    .replace(/^[•\-\*–—\+\s]*\[[ xX✓✔☑☐\s]*\]\s*/g, '')
    .replace(/\[[ xX✓✔☑☐\s]*\]/g, '')
    .replace(/^[•\-\*–—\+]\s*/, '')
    .replace(/^\d{1,2}[.)]\s+/, '')
    .trim();

  // 4. Strip Swedish prefixes like "ca", "cirka", "drygt", "knappt", "ungefär"
  line = line.replace(/^(?:ca|cirka|drygt|knappt|ungefär)\.?\s+/i, '').trim();
  // Less common fraction signs as ordinary fractions: "1⅖ kg" is 1 2/5 kg
  const RARE_FRACTIONS: Record<string, string> = { '⅕': '1/5', '⅖': '2/5', '⅗': '3/5', '⅘': '4/5', '⅙': '1/6', '⅚': '5/6', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' };
  line = line.replace(/(\d)?([⅕⅖⅗⅘⅙⅚⅜⅝⅞])/g, (_m, whole: string | undefined, f: string) => `${whole ? whole + ' ' : ''}${RARE_FRACTIONS[f]}`);

  // Convert Swedish words for single/half counts and number words: "en halv", "ett halvt", "två", "tre", etc.
  line = line
    .replace(/^(?:en|ett)\s+halv(?:t)?\s+/i, '0.5 ')
    .replace(/^(?:en|ett)\s+/i, '1 ')
    .replace(/^halv(?:t)?\s+/i, '0.5 ')
    .replace(/^ett\s+par\s+/i, '2 ')
    .replace(/^två\s+/i, '2 ')
    .replace(/^tre\s+/i, '3 ')
    .replace(/^fyra\s+/i, '4 ')
    .replace(/^fem\s+/i, '5 ')
    .replace(/^sex\s+/i, '6 ')
    .replace(/^sju\s+/i, '7 ')
    .replace(/^åtta\s+/i, '8 ')
    .replace(/^nio\s+/i, '9 ')
    .replace(/^tio\s+/i, '10 ');

  line = cleanOcrArtifacts(line).trim();
  if (!line || line.length < 2) return null;

  const low = line.toLowerCase().trim();

  // 5. Discard web noise, UI buttons, screen toggles, author credits, and non-ingredients
  if (
    low.includes('håll skärmen') ||
    low.includes('skärmen tänd') ||
    low.includes('skärmen vaken') ||
    low.includes('släck inte') ||
    low.includes('matlagningsläge') ||
    low.includes('inköpslista') ||
    low.includes('portionsräknare') ||
    low.includes('ändra portioner') ||
    low.includes('näringsvärde') ||
    low.includes('näringsinnehåll') ||
    low.includes('lägg i varukorg') ||
    low.includes('handla recept')
  ) {
    return null;
  }

  const exactNoiseWords = [
    'spara', 'sparad', 'sparade', 'stäng', 'stäng fönster', 'avbryt',
    'dela', 'dela recept', 'skriv ut', 'ladda ner', 'ladda ner appen',
    'öppna', 'öppna i app', 'handla', 'köp', 'varukorg', 'inköpslista',
    'betyg', 'betygsätt', 'tips', 'kocktips', 'kommentera', 'tillbaka',
    'logga in', 'prenumerera', 'annons', 'klar', 'nästa', 'föregående',
    'ingredienser', 'instruktioner', 'tillagning', 'steg', 'metod',
    'håll skärmen tänd', 'håll skärmen vaken', 'släck inte skärmen'
  ];
  if (exactNoiseWords.includes(low)) {
    return null;
  }

  // Phrases starting with action verbs or UI controls
  if (
    /^(spara|stäng|dela|skriv ut|ladda ner|öppna|starta|håll|ändra|justera|visa|dölj|handla|köp|lägg (?:till )?i|ha med dig|gå till|se alla|visa alla|läs mer|se mer|visa mer|hitta butik|välj butik|mina sidor|logga in|prenumerera|fler recept|liknande recept|relaterade recept|betygsätt|har du lagat|omdöme|recensioner)\b/i.test(
      low
    )
  ) {
    return null;
  }

  // Author / Creator credits ("Recept av...", "Recept skapat av...", "Av: ...", "Kock: ...", "Skribent: ...")
  if (
    /^(recept av|recept skapat av|skapat av|recept från|av:|av\s+|kock:|skribent:|foto:|fotograf:|källa:|text:)/i.test(
      low
    ) ||
    low.includes('recept av') ||
    low.includes('skapat av') ||
    low.includes('recept från')
  ) {
    return null;
  }

  // Servings and yield lines: "4 portioner", "ca 12 bitar", "1 sats"
  if (
    /^(?:ca|cirka)?\s*\d+[\s\-–\d]*\s*(?:portion|portioner|port|bitar|bit|pers|personer|satser|sats)\.?$/i.test(
      low
    )
  ) {
    return null;
  }

  // Dates: e.g. "20 april, 2026", "17 maj 2024", "september 12, 2026"
  if (
    /\b(?:januari|februari|mars|april|maj|juni|juli|augusti|september|oktober|november|december)\b/i.test(low) &&
    /\b\d{1,4}\b/.test(low)
  ) {
    return null;
  }

  if (/^!\[/i.test(line) || /https?:\/\//i.test(line) || /\.(svg|png|jpg|jpeg|webp)\b/i.test(line)) {
    return null;
  }
  if (/^#+\s*/.test(line) || line.endsWith(':')) {
    return null;
  }
  if (/^(ingredienser|innehåll|sås|fyllning|pajdeg|garnering|tillbehör|till servering)[:\s]*$/i.test(line)) {
    return null;
  }
  if (/^(för alla|gör glutenfri|gör laktosfri|gör mjölkfri|gör äggfri|klimatanpassa|klimatguiden|klimaträtt)/i.test(line)) {
    return null;
  }
  if (/^(?:1\s+)?sats(?:en)?\s+ger\s+ca/i.test(line)) {
    return null;
  }
  if (/^\d{1,3}$/.test(line)) return null;

  // 5b. Match format with size adjective before unit:
  // e.g. "1 liten flaska chilisås", "liten flaska chilisås", "2 stora burkar krossade tomater", "liten burk majs"
  const sizeUnitRegex = /^(?:([\d½¼¾⅓⅔⅛\s\/\.,\-–]+)\s+)?(liten|litet|små|stor|stort|stora)\s+([a-zA-ZåäöÅÄÖ]+)\s+(.+)$/i;
  const sizeMatch = line.match(sizeUnitRegex);
  if (sizeMatch) {
    const rawAmt = sizeMatch[1]?.trim();
    const potentialUnit = sizeMatch[3].toLowerCase().trim();
    const restName = sizeMatch[4].trim();

    if (VALID_UNITS.includes(potentialUnit)) {
      const amount = rawAmt ? parseFractionOrNumber(rawAmt) : 1;
      const name = capitalizeFirst(restName);
      return {
        name,
        amount,
        unit: normalizeUnit(potentialUnit),
        aisle: detectAisle(name),
        isPantryStaple: isCommonPantryStaple(name),
      };
    }
  }

  // 6. Match standard format: (amount/range) (unit) (name)
  // e.g. "400 g spaghetti", "1 1/2 dl grädde", "1-2 st schallottenlökar", "2½ dl vetemjöl"
  const standardRegex = /^([\d½¼¾⅓⅔⅛\s\/\.,\-–]+)\s+([a-zA-ZåäöÅÄÖ]+)\s+(.+)$/;
  const match = line.match(standardRegex);

  if (match) {
    const rawAmt = match[1].trim();
    const potentialUnit = match[2].toLowerCase().trim();
    const restName = match[3].trim();

    if (VALID_UNITS.includes(potentialUnit)) {
      const amount = parseFractionOrNumber(rawAmt);
      const name = capitalizeFirst(restName);
      return {
        name,
        amount,
        unit: normalizeUnit(potentialUnit),
        aisle: detectAisle(name),
        isPantryStaple: isCommonPantryStaple(name),
      };
    }
  }

  // 7. Match reversed format: (name), (amount) (unit) or (name) - (amount) (unit)
  // e.g. "Vetemjöl, 2 dl" or "Smör - 100 g" or "Mjölk (3 dl)"
  const reversedRegex = /^(.+?)[,\-–\s]+\(?([\d½¼¾⅓⅔⅛\s\/\.,\-–]+)\s*([a-zA-ZåäöÅÄÖ]+)\)?$/;
  const revMatch = line.match(reversedRegex);
  if (revMatch) {
    const potentialName = revMatch[1].trim();
    const rawAmt = revMatch[2].trim();
    const potentialUnit = revMatch[3].toLowerCase().trim();

    // Not when the line starts with its own amount: "1 purjolök (à ca 300 g)" is 1 purjolök,
    // and the weight in brackets belongs to the name (step 8)
    if (VALID_UNITS.includes(potentialUnit) && !/^[\d½¼¾⅓⅔⅛]/.test(potentialName)) {
      const amount = parseFractionOrNumber(rawAmt);
      const cleanPotentialName = potentialName.replace(/[,\s]+(?:ca|cirka)$/i, '').trim();
      const name = capitalizeFirst(cleanPotentialName);
      return {
        name,
        amount,
        unit: normalizeUnit(potentialUnit),
        aisle: detectAisle(name),
        isPantryStaple: isCommonPantryStaple(name),
      };
    }
  }

  // 8. Match pattern: (number) (name) without explicit unit, e.g. "3 ägg", "2 avokador", "3 vitlöksklyftor"
  const numberNameRegex = /^([\d½¼¾⅓⅔⅛\s\/\.,\-–]+)\s+([a-zA-ZåäöÅÄÖ].+)$/;
  const numMatch = line.match(numberNameRegex);
  if (numMatch) {
    const rawAmt = numMatch[1].trim();
    const restName = numMatch[2].trim();
    const amount = parseFractionOrNumber(rawAmt);
    if (amount !== null) {
      const lowerRest = restName.toLowerCase();
      if (lowerRest === 'vitlöksklyfta' || lowerRest === 'vitlöksklyftor') {
        return {
          name: 'Vitlök',
          amount,
          unit: 'klyfta',
          aisle: 'Frukt & Grönt',
          isPantryStaple: false,
        };
      }
      const name = capitalizeFirst(restName);
      return {
        name,
        amount,
        unit: 'st',
        aisle: detectAisle(name),
        isPantryStaple: isCommonPantryStaple(name),
      };
    }
  }

  // 9. Fallback for unmeasured ingredients like "Salt och nymalen svartpeppar", "Smör till stekning"
  // Discard lines that are too long to be ingredient names, instruction sentences, or web junk
  if (
    line.length > 50 ||
    low.includes('grader') ||
    low.includes('ugn') ||
    low.includes('kastrull') ||
    low.includes('stekpanna') ||
    low.includes('minut') ||
    low.includes('http') ||
    low.includes('recept') ||
    low.includes('skärm') ||
    low.includes('matlagning') ||
    low.includes('portion') ||
    low.startsWith('steg')
  ) {
    return null;
  }

  const isEfterSmak = /\s+efter smak\s*$/i.test(line);
  const cleanLine = line.replace(/\s+efter smak\s*$/i, '').trim();
  const fallbackName = capitalizeFirst(cleanLine);
  return {
    name: fallbackName,
    amount: null,
    unit: isEfterSmak ? 'efter smak' : '',
    aisle: detectAisle(fallbackName),
    isPantryStaple: isCommonPantryStaple(fallbackName),
  };
}

/**
 * One line with two things joined by "+", split into two lines when the part after the plus
 * starts with an amount: "6 dl vatten + 1 buljongtärning" -> "6 dl vatten", "1 buljongtärning".
 * When the first part is only an amount ("1 tsk + 1 msk olja"), both get the name.
 * "2 msk olivolja + extra till servering" stays one line.
 */
export function splitCombinedIngredientLine(line: string): string[] {
  const parts = line.split(/\s+\+\s+/);
  if (parts.length < 2) return [line];
  const amountStart = /^(?:ca\.?\s+)?[\d½¼¾⅓⅔⅛]/;
  if (!parts.slice(1).every((p) => amountStart.test(p.trim()))) return [line];
  // Only an amount and a unit, like "1 tsk" (but not "3 ägg", where the word is the thing)
  const unitOnlyMatch = (t: string) => {
    const m = t.match(/^(?:ca\.?\s+)?[\d½¼¾⅓⅔⅛\s\/.,\-–]+\s*([a-zåäö]{1,12})\.?$/i);
    return Boolean(m && VALID_UNITS.includes(m[1].toLowerCase()));
  };
  const last = parts[parts.length - 1].trim();
  const lastName = last
    .replace(/^(?:ca\.?\s+)?[\d½¼¾⅓⅔⅛\s\/.,\-–]+\s*/i, '')
    .replace(/^([a-zåäö]+)\.?\s+/i, (w, unit) => (VALID_UNITS.includes(unit.toLowerCase()) ? '' : w))
    .trim();
  return parts.map((p) => {
    const t = p.trim();
    return unitOnlyMatch(t) && lastName ? `${t} ${lastName}` : t;
  });
}

/** The ingredient field in the recipe form, one ingredient per line. Every line that is not empty is kept. */
export function parseIngredientsText(rawText: string): Ingredient[] {
  if (!rawText || !rawText.trim()) return [];

  const lines = rawText.split('\n').flatMap((l) => (isTypedSectionHeading(l) ? [l.trim()] : splitCombinedIngredientLine(l.trim())));
  const result: Ingredient[] = [];
  // "Chilimajonnäs:" on its own line is the heading of the ingredients under it
  let currentSection: string | undefined;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;
    if (isTypedSectionHeading(trimmed)) {
      currentSection = cleanSectionHeading(trimmed) || undefined;
      continue;
    }

    const parsed = parseIngredientLine(trimmed);
    if (parsed && parsed.name && parsed.name.trim().length > 0) {
      if (currentSection) parsed.section = currentSection;
      result.push(parsed);
    } else {
      // A line parseIngredientLine took for noise is kept as it is
      // (since the user explicitly typed/pasted this into the ingredients box)
      const cleaned = cleanLeadingStepNumber(trimmed);
      if (cleaned) {
        let name = cleaned;
        let unit = '';
        if (/\s+efter smak\s*$/i.test(name)) {
          name = name.replace(/\s+efter smak\s*$/i, '').trim();
          unit = 'efter smak';
        }
        const finalName = capitalizeFirst(name);
        result.push({
          name: finalName,
          amount: null,
          unit,
          aisle: detectAisle(finalName),
          isPantryStaple: isCommonPantryStaple(finalName),
          ...(currentSection ? { section: currentSection } : {}),
        });
      }
    }
  }

  return result;
}

/**
 * One heading over all the ingredients (the name of the dish over its only list) says nothing about
 * parts, so it is taken away. A heading over only some of them is kept.
 */
export function dropLoneSection(ingredients: Ingredient[]): void {
  const sections = new Set(ingredients.map((i) => i.section || ''));
  if (sections.size === 1 && !sections.has('')) {
    for (const ing of ingredients) delete ing.section;
  }
}

/**
 * Repairs an ingredient saved before the reading of pasted text was fixed: invisible characters
 * and a colon after the name ("\u200bLaxfilé:"), and the amount left in the name with none of its
 * own ("400 g krossade tomater"). Run when recipes are loaded, so old recipes come right.
 */
export function repairIngredient<T extends { name: string; amount: number | null; unit: string; aisle?: string }>(ing: T): T {
  const name = (ing.name || '')
    .replace(/[\u200B-\u200F\u2060\uFEFF\u00AD]/g, '')
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/\s*:\s*$/, '')
    .trim();
  if ((ing.amount === null || ing.amount === undefined) && /^[\d½¼¾⅓⅔⅛]/.test(name)) {
    const parsed = parseIngredientLine(name);
    if (parsed && parsed.amount !== null && parsed.name) {
      return { ...ing, name: parsed.name, amount: parsed.amount, unit: parsed.unit, aisle: parsed.aisle };
    }
  }
  return name === ing.name ? ing : { ...ing, name };
}
