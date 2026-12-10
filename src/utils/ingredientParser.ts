import type { Ingredient, Instruction, RecipeCategory } from '../types/recipe';
import { cleanLeadingStepNumber, parseRecipeTimeString } from './formatters';
import { detectCategory, detectSubcategories } from './categoryDetector';
import { convertImperialMeasures } from './imperialUnits';
import { cleanOcrArtifacts } from './parser/units';
import { parseIngredientLine, splitCombinedIngredientLine, dropLoneSection } from './parser/ingredientLine';
import { isLikelyIngredientLine, isChatter, mergeIngredientLines, splitTwoColumnLine, CLUTTER_LINE, SITE_NAME, NUTRITION_LINE, DIET_WORD, INGREDIENT_HEADER, INSTRUCTION_HEADER, SECTION_MARK, sectionLine, cleanSectionHeading, isTypedSectionHeading, INGREDIENT_SUBHEADER, startsWithStepVerb, QUANTITY_START, SENTENCE_END, stripBullet, findServings, isTimeLine, findDifficulty, cleanParsedTitle, splitSentences } from './parser/recipeLines';
import { dropLoneStepSection } from './stepSections';
export { isCommonPantryStaple, resolveSavedAisle, detectAisle } from './parser/aisles';
export { parseFractionOrNumber, cleanOcrArtifacts, normalizeUnit, VALID_UNITS } from './parser/units';
export { parseIngredientLine, splitCombinedIngredientLine, parseIngredientsText, dropLoneSection, repairIngredient } from './parser/ingredientLine';
export { parseSmartItemInput } from './parser/shoppingInput';
export type { ParsedSmartItem } from './parser/shoppingInput';
export { isAllCaps, formatRecipeTitle } from './parser/recipeTitle';
export { isLikelyIngredientLine, isInstructionLine, mergeIngredientLines, cleanSectionHeading, isTypedSectionHeading, startsWithStepVerb, isIngredientSubheading } from './parser/recipeLines';

export interface ParsedRecipeData {
  title: string;
  description: string;
  category: RecipeCategory;
  subcategory: string;
  subcategories?: string[];
  servings: number;
  cookingTimeMinutes?: number;
  /** 1 = lätt, 2 = medel, 3 = svår, when the text says so */
  difficulty?: 1 | 2 | 3;
  ingredients: Ingredient[];
  instructions: Instruction[];
}

/**
 * Reads a recipe from free text: pasted from a web page, an e-mail or a note, or read from a
 * photo (fromOcr). Finds the name, portions, time, difficulty, ingredients and steps. Lines that
 * belong to the web page (Spara, Dela, Betyg …) are left out. Nothing is made up: when no
 * ingredients or steps are found, those lists are empty.
 */
export function parseRawRecipeText(
  text: string,
  // linesDone: the text comes from reading a photo by its layout (ocrLayout), where each line is
  // already one ingredient or one step, so lines are neither split nor joined here
  options: { fromOcr?: boolean; linesDone?: boolean } = {}
): ParsedRecipeData {
  const fromOcr = Boolean(options.fromOcr);
  const linesDone = Boolean(options.linesDone);
  const cleaned = cleanOcrArtifacts(text, { ocr: fromOcr });

  let lines = cleaned
    .split(/\r?\n/)
    .map((l) => stripBullet(l.trim()))
    // The end of a post: "… mindre" after the text when it is opened in full
    .map((l) => l.replace(/([!?.)])\s+[^\p{L}\p{N}\s]{0,6}\s*\S{0,3}\s*mindre$/u, '$1'))
    // Hashtags at the end of a post are not part of the recipe
    .filter((l) => l.length > 0 && !/^(#[\p{L}\p{N}_]+[\s,]*)+$/u.test(l))
    // "27 augusti • Visa översättning" under a post, and a line that only talks to the reader
    // ("Kommer du testa detta? Hoppas! HEJ!")
    .filter((l) => !/\b(?:visa översättning|see translation)\b/i.test(l) && !isChatter(l))
    // "Det här behöver du (4 port): 300 g nötfärs, 1 påse tacokrydda": the heading on its own line
    .flatMap((l) => {
      const m = l.match(/^((?:ingredienser|du behöver|det här behöver du|det behöver du|vad du behöver)[^:]{0,25}):\s+((?:ca\.?\s+)?[\d½¼¾⅓⅔⅛].+)$/i);
      return m ? [m[1].trim(), m[2].trim()] : [l];
    })
    // A whole recipe on one line, "Gröt: 1 dl havregryn, 2 dl vatten. Koka upp ...": the name first
    .flatMap((l) => {
      const m = l.match(/^([^\d:]{2,40}):\s+(?=(?:ca\.?\s+)?[\d½¼¾⅓⅔⅛])(.+)$/);
      // Only when a list follows, so "Tid: 35 min" and "Portioner: 4" stay as they are
      return m && (m[2].match(/,\s/g) || []).length >= 2 ? [m[1].trim(), m[2].trim()] : [l];
    })
    // Several ingredients on one line, separated by commas: "3 ägg, 6 dl mjölk, 2,5 dl mjöl",
    // also as the first sentence of a line that then goes on with the steps
    .flatMap((l) => {
      const isList = (t: string) => {
        const parts = t.split(/,\s+|;\s*/).map((p) => p.trim()).filter(Boolean);
        return parts.length >= 3 && parts.filter((p) => QUANTITY_START.test(p)).length >= 2 ? parts : null;
      };
      const whole = !/[.!?]$/.test(l) ? isList(l) : null;
      if (whole) return whole;
      const sentences = l.split(/(?<=[.!?])\s+(?=[A-ZÅÄÖ\d])/);
      if (sentences.length < 2) return [l];
      const out: string[] = [];
      let found = false;
      for (const sentence of sentences) {
        const list = isList(sentence.replace(/[.!?]$/, ''));
        if (list) {
          out.push(...list);
          found = true;
        } else out.push(sentence);
      }
      return found ? out : [l];
    })
    // "Avokado – en nypa": a word number after the dash counts as an amount
    .map((l) => l.replace(/^([^\d]{2,40}?)\s+[–—-]\s+(?:en|ett)\s+/i, '$1 – 1 '));

  // Two-column cookbook pages only come from photos
  if (fromOcr && !linesDone) {
    const expanded: string[] = [];
    for (const l of lines) {
      const split = splitTwoColumnLine(l);
      if (split) expanded.push(split.ingredient, split.instruction);
      else expanded.push(l);
    }
    lines = expanded;
  }

  let title = '';
  const descriptionParts: string[] = [];
  let servings: number | null = null;
  let cookingTimeMinutes: number | undefined;
  let difficulty: 1 | 2 | 3 | undefined;
  const ingredientLines: string[] = [];
  const steps: string[] = [];
  // The heading each step is under ("Tomatsås:" on a line of its own among the steps)
  const stepSections: (string | undefined)[] = [];
  let stepSection: string | undefined;
  let section: 'header' | 'ingredients' | 'instructions' = 'header';
  let newStepPending = false;
  const dietWords: string[] = [];

  const startsWithQuantity = (l: string) => QUANTITY_START.test(l) && !/^\d+[.)]\s/.test(l);
  const looksLikeIngredient = (l: string) =>
    l.length <= 70 &&
    !/[.!?]$/.test(l) &&
    (startsWithQuantity(l) ||
      isLikelyIngredientLine(l, true) ||
      // The amount after the name: "Avokado – 2 st", "Mjölk: 3 dl", "Laxfilé: 500 g (tärnad)"
      /^[^\d]{2,40}\s*[–—\-:]\s*(?:ca\.?\s+)?[\d½¼¾⅓⅔⅛][\d\s\/.,]*\s*[a-zåäö]{0,12}\.?$/i.test(l) ||
      /^[^\d:]{2,50}:\s*(?:ca\.?\s+|cirka\s+)?[\d½¼¾⅓⅔⅛][\d½¼¾⅓⅔⅛\s\/.,\-–]*\s*[a-zåäö]{0,12}\.?(\s+[a-zåäö]+\.?)?(\s*\(.*\)|\s+(att|till|för)\s.*)?$/i.test(l));
  const addStep = (l: string) => {
    const t = cleanLeadingStepNumber(l).trim();
    if (t.length < 2) return;
    const last = steps.length - 1;
    // A wrapped line continues the step above, unless the line is numbered or a "Steg" mark came
    const continues =
      last >= 0 && !newStepPending && !SENTENCE_END.test(steps[last]) && !/^\d+[.)]\s/.test(l) && /^[a-zåäö(]/.test(t);
    if (continues) steps[last] += ' ' + t;
    else {
      steps.push(t);
      stepSections.push(stepSection);
    }
    newStepPending = false;
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    const next = lines[i + 1] || '';

    // Amount and food on separate lines, as some web pages copy ("500 g" / "torskfilé")
    if (
      section !== 'instructions' &&
      /^(ca\.?\s+)?(\d+([.,]\d+)?|\d+\s*[-–]\s*\d+|\d+\/\d+|[½¼¾⅓⅔⅛])(\s*(g|kg|hg|dl|cl|ml|l|liter|msk|tsk|krm|st|förp|pkt|paket|burk|burkar|påse|påsar|knippe|kruka|klyftor|klyfta|skivor|bitar)\.?)?$/i.test(line) &&
      !isTimeLine(line) &&
      next &&
      !startsWithQuantity(next) &&
      next.length <= 50 &&
      !/[.!?]$/.test(next) &&
      !INSTRUCTION_HEADER.test(next) &&
      !INGREDIENT_HEADER.test(next) &&
      (section === 'ingredients' || /^\d/.test(line))
    ) {
      // "4 portioner" split the same way is a portion count, not an ingredient
      const joined = `${line} ${next}`;
      const n = findServings(joined);
      if (n && /^\d+\s*(portioner|portion|personer|pers|bitar)$/i.test(joined)) {
        servings = servings ?? n;
      } else {
        section = 'ingredients';
        ingredientLines.push(joined);
      }
      i++;
      continue;
    }

    // Page numbers from photos, and web page clutter
    if (/^(sida\s*)?\d{1,3}$/i.test(line) || /^[-–—\s]*\d{1,3}[-–—\s]*$/.test(line)) continue;
    if (CLUTTER_LINE.test(line) || SITE_NAME.test(line) || NUTRITION_LINE.test(line)) continue;

    // "Vegetariskt", "Glutenfritt": used for subcategories, not part of the recipe text
    if (DIET_WORD.test(line)) {
      dietWords.push(line);
      continue;
    }

    // "Tips! Marinera över natten" goes with the notes
    if (/^tips\s*[!:.]?(\s|$)/i.test(line)) {
      const tip = line.replace(/^tips\s*[!:.]?\s*/i, '').trim();
      if (tip) descriptionParts.push(tip);
      continue;
    }

    // "4 portioner, 50 minuter": portions and time on one line
    // Only when the count is followed by nothing, a comma or the time: "3 st ägg" and "3 större
    // potatisar" are ingredients.
    if (line.length <= 40 && /^(ca\.?\s*)?\d+\s*(portioner|portion|personer|pers\.?|bitar|st|stycken|bullar)(?=\s*(?:[,·|–-]|$|\d|ca\b))/i.test(line)) {
      const n = findServings(line);
      if (n) servings = servings ?? n;
      if (/(min|tim|timme|timmar)/i.test(line)) {
        const t = parseRecipeTimeString(line);
        if (t && t > 0 && cookingTimeMinutes === undefined) cookingTimeMinutes = t;
      }
      continue;
    }

    // "Steg 1" on a line of its own marks the start of a step
    if (/^steg\s*\d+\s*[:.]?$/i.test(line)) {
      section = 'instructions';
      newStepPending = true;
      continue;
    }

    // Facts that can stand anywhere
    const diff = findDifficulty(line, section === 'header');
    if (diff && line.length <= 40) {
      difficulty = difficulty ?? diff;
      continue;
    }
    if (isTimeLine(line) && (section !== 'instructions' || line.length <= 15)) {
      const t = parseRecipeTimeString(line);
      if (t && t > 0 && cookingTimeMinutes === undefined) cookingTimeMinutes = t;
      continue;
    }

    // Section headings
    if (INGREDIENT_HEADER.test(line) && line.length <= 50) {
      const n = findServings(line);
      if (n) servings = servings ?? n;
      section = 'ingredients';
      continue;
    }
    if (INSTRUCTION_HEADER.test(line)) {
      section = 'instructions';
      newStepPending = true;
      continue;
    }

    // A line that only gives the portions
    if (line.length <= 30 && !/[.!?]$/.test(line)) {
      const n = findServings(line);
      if (n && (/^\d+\s*(portioner|portion|port|personer|pers|bitar|stycken|st|bullar|skivor|muffins|kakor)\.?$/i.test(line) || /^(portioner|antal|serverar|mängd|räcker till|ger)/i.test(line) || /^(ca\.?|cirka)\s+\d/i.test(line))) {
        servings = servings ?? n;
        continue;
      }
    }

    // The name: the first line that reads like a name
    if (!title && section === 'header') {
      if (line.length <= 90 && !/[.!?]$/.test(line) && !startsWithQuantity(line)) {
        title = cleanParsedTitle(line);
        // A name split over two lines ("Lax med" / "citron och dill")
        if (/\b(med|och|på|i|à|till|utan)$/i.test(line) && next && /^[a-zåäö]/.test(next) && next.length <= 50) {
          title += ' ' + next;
          i++;
        }
        continue;
      }
    }

    // Sub-headings inside the ingredients, like "Sås" or "Till servering"
    if (section !== 'instructions' && line.length <= 30 && !/\d/.test(line)) {
      const nextIsAmount = startsWithQuantity(next);
      const words = line.split(/\s+/).length;
      const isSubheader =
        INGREDIENT_SUBHEADER.test(line) ||
        (/:$/.test(line) && words <= 4) ||
        // A short capitalised word right before an amount, like "Gryta" before "600 g kyckling"
        (section === 'ingredients' &&
          nextIsAmount &&
          words <= 2 &&
          /^[A-ZÅÄÖ]/.test(line) &&
          !isLikelyIngredientLine(line, false) &&
          !/(salt|peppar|olja|smör|vatten|socker|citron|lime)/i.test(line));
      if (isSubheader) {
        if (section === 'header') section = 'ingredients';
        // Kept as the heading of the ingredients after it
        ingredientLines.push(sectionLine(cleanSectionHeading(line)));
        continue;
      }
    }

    if (section === 'header') {
      if (looksLikeIngredient(line)) {
        section = 'ingredients';
        ingredientLines.push(line);
      } else if (/^\d+[.)]\s+\S/.test(line) || (!startsWithQuantity(line) && startsWithStepVerb(line) && line.split(/\s+/).length >= 3)) {
        // Before the ingredients, only numbered lines or lines that start like a step are steps.
        // Other text there, like a blog's introduction, is a description.
        section = 'instructions';
        addStep(line);
      } else if (
        line.length > 15 ||
        // A short line of the description wrapped over several lines ("Mustig gryta" / "med curry")
        (descriptionParts.length > 0 && /^[a-zåäö]/.test(line)) ||
        (/^[a-zåäö]/.test(next) && !looksLikeIngredient(next) && !/^\d/.test(line))
      ) {
        descriptionParts.push(line);
      }
      continue;
    }

    // From a photo read by its layout, the headings are already right: everything up to "Gör så här"
    // is an ingredient
    if (section === 'ingredients' && linesDone) {
      ingredientLines.push(line);
      continue;
    }

    if (section === 'ingredients') {
      // A short line without a full stop is an ingredient, even without an amount ("vispad grädde"),
      // unless it starts like a step ("Koka upp vattnet")
      const stepLike = !startsWithQuantity(line) && startsWithStepVerb(line) && line.split(/\s+/).length >= 2;
      // ("Dressing: äggula, senap, sardell, olja, citron" is long but has few words)
      const shortLine = line.length <= 45 || (line.length <= 70 && line.split(/\s+/).length <= 8);
      if (!stepLike && (looksLikeIngredient(line) || (shortLine && !/[.!?]$/.test(line) && !/^\d+[.)]\s/.test(line)))) {
        ingredientLines.push(line);
      } else {
        section = 'instructions';
        newStepPending = true;
        addStep(line);
      }
      continue;
    }

    // A heading among the steps, like "Tomatsås:" or "Servering", is the part of the steps after it
    if (isTypedSectionHeading(line) && !startsWithStepVerb(line)) {
      stepSection = cleanSectionHeading(line) || undefined;
      newStepPending = true;
      continue;
    }

    addStep(line);
  }

  const ingredients: Ingredient[] = [];
  let currentSection: string | undefined;
  for (const m of (linesDone ? ingredientLines : mergeIngredientLines(ingredientLines, fromOcr)).flatMap((l) =>
    l.startsWith(SECTION_MARK) ? [l] : splitCombinedIngredientLine(l)
  )) {
    if (m.startsWith(SECTION_MARK)) {
      currentSection = m.slice(SECTION_MARK.length) || undefined;
      continue;
    }
    const ing = parseIngredientLine(m);
    if (ing) {
      ing.name = ing.name.replace(/\(\s+/g, '(').replace(/\s+\)/g, ')').replace(/\s{2,}/g, ' ').trim();
      if (currentSection) ing.section = currentSection;
      ingredients.push(ing);
    }
  }
  // A heading with no ingredients after it, or only one heading that covers everything (the name
  // of the dish over its only list), says nothing about parts
  dropLoneSection(ingredients);

  // Steps written as one block of several sentences become one step per sentence, also when a
  // photo of the block was read as two or three pieces where a line happened to start a sentence
  let stepList = steps.map((text, i) => ({ text, section: stepSections[i] }));
  if (
    stepList.length === 1 ? splitSentences(stepList[0].text).length >= 3 : fromOcr && !linesDone && stepList.length <= 3 && stepList.some((s) => splitSentences(s.text).length >= 3)
  ) {
    stepList = stepList.flatMap((s) => splitSentences(s.text).map((text) => ({ text, section: s.section })));
  }
  // What a post says to the reader after the last step ("Kommer du testa detta? Hoppas! HEJ!")
  stepList = stepList
    .map((s) => {
      const sentences = s.text.split(/(?<=[.!?])\s+/);
      while (sentences.length > 1 && isChatter(sentences[sentences.length - 1])) sentences.pop();
      return { ...s, text: sentences.join(' ') };
    })
    .filter((s) => !isChatter(s.text));
  const instructions: Instruction[] = dropLoneStepSection(
    stepList.map((s, idx) => ({ stepNumber: idx + 1, text: convertImperialMeasures(s.text), ...(s.section ? { section: s.section } : {}) })),
  );

  const description = descriptionParts.join(' ').trim();
  const category = detectCategory(title || description);
  const subcategories = detectSubcategories(title, category, ingredients, description, dietWords.join(' '));

  return {
    title,
    description,
    category,
    subcategory: subcategories.join(', '),
    subcategories,
    servings: servings || 4,
    cookingTimeMinutes,
    difficulty,
    ingredients,
    instructions,
  };
}
