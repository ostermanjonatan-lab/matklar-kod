import type { Ingredient } from '../types/recipe';

/**
 * Finds which ingredients a recipe step mentions, so their amounts can be shown
 * under the step. Matching is by word stems, e.g. "Färska äggulor" matches
 * "äggulorna" and "Gul lök" matches "löken".
 */

// Letters a word is made of, also in borrowed words like "jalapeños" and "crème"
const LETTER = 'a-zåäöéèêëüæøñçáàâíìîïóòôúùûœ';

// Parts of compound names that the step text usually leaves out,
// e.g. "kycklingfilé" is called "kycklingen" and "vitlöksklyftor" "vitlöken".
const COMPOUND_TAILS = [
  'lårfiléer', 'lårfilé', 'filéer', 'filé', 'bröst', 'klubbor', 'vingar', 'lår', 'klyftor', 'klyfta', 'skivor', 'skiva',
  'bitar', 'tärningar', 'kuber', 'blad', 'kvistar', 'stjälkar', 'stänger', 'flakes', 'ost', 'rygg', 'nöt', 'huvuden', 'huvud',
  // "chilifrukt" is "chilin" in the steps
  'frukter', 'frukt',
];

// Ingredients the steps usually call by a shorter word, e.g. "spaghetti" is "pastan"
// and "kantareller" is "svampen".
const GENERIC_NAMES: [RegExp, string][] = [
  [/spaghetti|spagetti|rigatoni|penne|fusilli|tagliatelle|pappardelle|linguine|farfalle|makaroner|pasta/, 'pasta'],
  [/guanciale|pancetta|bacon|sidfläsk/, 'fläsk'],
  [/parmesan|pecorino|västerbotten|cheddar|mozzarella|gruyère|gruyere|grana padano|prästost|herrgård|halloumi|feta/, 'ost'],
  [/kantarell|champinjon|karljohan|shiitake|ostronskivling/, 'svamp'],
  [/(^|\s)(strö|rör|rå|fin)?socker\b/, 'socker'],
  [/fond\b|buljong/, 'fond'],
  [/fond\b|buljong/, 'buljong'],
  // Cuts of meat are "köttet" in the steps
  [/högrev|entrecôte|entrecote|oxfilé|ryggbiff|rostbiff|fläskkarré|karré|fläskfilé|kotlett|grytbit|lammstek|lammbog|nötkött|fläskkött|kalvkött|lammkött|bringa|fransyska|innanlår|flankstek|biff/, 'kött'],
  // Any kind of minced meat can be "köttfärsen"
  [/färs\b/, 'köttfärs'],
  [/yoghurt/, 'yoghurt'],
  [/majonnäs/, 'majonnäs'],
  [/sriracha/, 'sriracha'],
  [/persilja/, 'persilj'],
  [/citron(saft|skal|zest)/, 'citron'],
  [/lime(saft|skal|zest|frukt)/, 'lime'],
];

// Words that change more than their ending: "morot" is "morötterna"
const IRREGULAR: [string, string][] = [['morot', 'morött']];

// When a compound name ends in one of these, the step often uses only that part,
// e.g. "basmatiris" -> "riset", "babyspenat" -> "spenaten", "vispgrädde" -> "grädden".
const BASE_NOUNS = [
  'ris', 'lök', 'fläsk', 'färs', 'ost', 'bröd', 'grädde', 'mjölk', 'potatis', 'peppar', 'salt',
  'olja', 'spenat', 'tomater', 'tomat', 'sallad', 'bönor', 'kål', 'svamp', 'chili', 'senap',
  'gurka', 'vinäger', 'sylt', 'kex', 'mjöl', 'socker',
];

// Words in ingredient names that describe rather than name the ingredient.
const SKIP_WORDS = new Set([
  'färsk', 'färska', 'färskt', 'riven', 'rivet', 'rivna', 'hackad', 'hackade', 'hackat',
  'skivad', 'skivade', 'tärnad', 'tärnade', 'kokt', 'kokta', 'kokande', 'kallt', 'kall', 'kalla',
  'varmt', 'varm', 'ljummet', 'rumsvarmt', 'rumsvarma', 'smält', 'smälta', 'pressad', 'pressade',
  'finhackad', 'finhackade', 'grovhackad', 'grovhackade', 'krossade', 'krossad', 'malen', 'mald',
  'liten', 'litet', 'små', 'stor', 'stora', 'stort', 'mellanstor', 'mellanstora', 'gul', 'gula',
  'röd', 'röda', 'rött', 'vit', 'vita', 'vitt', 'grön', 'gröna', 'grönt', 'svart', 'svarta',
  'eller', 'och', 'med', 'till', 'utan', 'att', 'för', 'av', 'på', 'i', 'alt', 'ca', 'gärna', 'naturell', 'naturella',
  'hel', 'hela', 'helt', 'extra', 'fint', 'grovt', 'nymalen', 'torkad', 'torkade', 'fryst', 'frysta', 'ekologisk',
]);

// What may follow a name in the same word and still mean the ingredient
const WORD_ENDING = /^(orna|erna|arna|ornas|ernas|arnas|ens|ets|en|et|na|ar|er|or|n|s|a|e)$/;
const PART_OF = ['filé', 'bröst', 'lår', 'kött', 'skal', 'saft', 'juice', 'klyft', 'blad', 'kvist', 'bit', 'skiv', 'tärning'];

const ENDINGS = ['orna', 'erna', 'arna', 'orna', 'en', 'et', 'na', 'or', 'er', 'ar', 'a', 'e', 'n', 's'];

// Base nouns keep their full form where a shorter stem would also match a verb
// ("grädde" not "grädd", which would match "grädda").
function baseKey(base: string): string {
  // "färs" keeps its s, so "färg" is not taken for it
  return base === 'grädde' || base === 'färs' ? base : base === 'olja' ? 'olj' : stem(base);
}

function stem(word: string): string {
  for (const end of ENDINGS) {
    if (word.endsWith(end) && word.length - end.length >= 3) {
      return word.slice(0, -end.length);
    }
  }
  return word;
}

/** Search keys for one ingredient name, e.g. "Spaghetti eller Rigatoni" -> spaghett, rigaton. */
export function ingredientKeys(name: string): string[] {
  // "(alt. parmesan)" is another choice, other brackets only describe ("(finhackad)")
  const cleaned = name
    // "Salt, eller efter smak": the taste is no ingredient
    .replace(/\b(efter|enligt)\s+(smak|behov|tycke)\b/gi, ' ')
    .replace(/\(\s*alt\.?\s*([^)]*)\)/gi, ' eller $1 ')
    .replace(/\([^)]*\)/g, ' ');
  const keys = new Set<string>();

  const purpose = /\s(?:till|att|för|i|med|på|av|\+)\s/i;
  for (const [pattern, key] of GENERIC_NAMES) {
    if (pattern.test(cleaned.toLowerCase().split(purpose)[0])) keys.add(key);
  }

  for (const alternative of cleaned.split(/\s+eller\s+|,|\/|&|\s+och\s+|\s+el\.\s+/i)) {
    // Drop what the ingredient is for, e.g. "Salt till pastavattnet", "Smör att steka i"
    const core = alternative.split(purpose)[0];
    const words = core.match(new RegExp(`[${LETTER}]+`, 'gi')) || [];
    const meaningful = words.filter((w) => !SKIP_WORDS.has(w.toLowerCase()) && w.length >= 3);
    if (meaningful.length === 0) continue;

    // The last word is usually the ingredient itself ("riven parmesan", "gul lök").
    // Proper names like "Pecorino Romano" count with every word.
    const isProperName = meaningful.slice(1).some((w) => /^[A-ZÅÄÖ]/.test(w));
    const heads = isProperName ? meaningful : [meaningful[meaningful.length - 1]];

    for (const original of heads) {
      const head = original.toLowerCase();
      keys.add(stem(head));
      for (const [a, b] of IRREGULAR) {
        if (stem(head).endsWith(a)) keys.add(stem(head).slice(0, -a.length) + b);
        if (stem(head).endsWith(b)) keys.add(stem(head).slice(0, -b.length) + a);
      }
      for (const base of BASE_NOUNS) {
        // also in the plural: "rödlökar" is "löken" too
        const named = head.endsWith(base) || stem(head).endsWith(base);
        // "löken" is never the garlic
        if (base === 'lök' && head.startsWith('vitlök')) continue;
        if (head !== base && stem(head) !== stem(base) && named && head !== 'ströbröd') keys.add(baseKey(base));
      }

      // Peel off compound tails, e.g. "kycklingbröstfilé" -> "kycklingbröst" -> "kyckling"
      let rest = head;
      for (let peeled = true; peeled; ) {
        peeled = false;
        for (const tail of COMPOUND_TAILS) {
          if (rest.endsWith(tail) && rest.length - tail.length >= 3) {
            rest = rest.slice(0, -tail.length).replace(/s$/, '');
            keys.add(stem(rest));
            peeled = true;
            break;
          }
        }
      }
    }
  }

  return [...keys].filter((k) => k.length >= 3);
}

/** A word in a step that names one or more ingredients. start and end cover the whole word. */
export interface IngredientMention {
  start: number;
  end: number;
  ingredients: number[];
}

/**
 * The same for all steps of a recipe. A step that does not tell which of two alike ingredients
 * it means ("Tillsätt soja", with soja in both the sauce and the dressing) is read with the steps
 * around it: the part of the recipe the step before or after works on, otherwise the first one in the list not used yet.
 */
export function findStepsMentions(texts: string[], ingredients: Ingredient[], headings: (string | undefined)[] = []): IngredientMention[][] {
  const steps = texts.map((t, i) => findInStep(t, ingredients, headings[i]));
  const sectionOf = (idx: number) => (ingredients[idx].section || '').trim().toLowerCase();
  const nameOf = (idx: number) => (ingredients[idx].name || '').trim().toLowerCase();
  // Several ingredients for one word that are really one thing listed twice
  const isAlike = (indexes: number[]) =>
    indexes.length > 1 &&
    (new Set(indexes.map(sectionOf)).size === indexes.length || new Set(indexes.map(nameOf)).size === 1);

  const used = new Set<number>();
  steps.forEach((step, i) => {
    for (const m of step.mentions) {
      if (isAlike(m.ingredients)) {
        const near = [steps[i - 1]?.section, steps[i + 1]?.section].find(
          (sec) => sec && m.ingredients.some((idx) => sectionOf(idx) === sec),
        );
        if (near) {
          m.ingredients = m.ingredients.filter((idx) => sectionOf(idx) === near);
        } else {
          // Recipes list ingredients in the order they are used: the first one not used yet
          const unused = m.ingredients.filter((idx) => !used.has(idx));
          if (unused.length > 0) m.ingredients = [Math.min(...unused)];
        }
      }
      m.ingredients.forEach((idx) => used.add(idx));
    }
  });
  return steps.map((s) => s.mentions);
}

/**
 * Finds the words in a step that name ingredients, e.g. "äggulorna" and "pastan".
 * When two keys match the same word, the longer key wins, so "äggulorna" counts as
 * "äggulor" and not as "ägg". Keys of the same length share the word
 * (e.g. "löken" with both "gul lök" and "rödlök").
 */
function findInStep(text: string, ingredients: Ingredient[], heading?: string): { mentions: IngredientMention[]; section: string | null } {
  const lower = text.toLowerCase();
  const matches: { idx: number; start: number; end: number; wordEnd: number }[] = [];

  ingredients.forEach((ing, idx) => {
    for (const key of ingredientKeys(ing.name)) {
      const re = new RegExp(`(?<![${LETTER}])${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'g');
      let m: RegExpExecArray | null;
      while ((m = re.exec(lower))) {
        // Skip verb forms such as "saltat vatten" and "oljad panna"
        const rest = lower.slice(m.index + key.length).match(new RegExp(`^[${LETTER}]*`))![0];
        if (/^(at|ad|ade|ades)$/.test(rest)) continue;
        // Skip compounds that name something else, e.g. "pastavattnet", "vattenbad"
        if (/^(vatten|vattn|bad|röra)/.test(rest)) continue;
        // "mjölken" is not the flour
        if (key === 'mjöl' && rest.startsWith('k')) continue;
        // "färsk" is not the "färs"
        if (key.endsWith('färs') && rest.startsWith('k')) continue;
        // "Tomatsås" is a sauce, not the tomatoes
        if (/^s?sås$/.test(rest)) continue;
        // "Salta" and "peppra" are the verbs, not the salt and the pepper
        if (key === 'salt' && rest === 'a') continue;
        if (key === 'pepp' && /^ra(r|t|d)?$/.test(rest)) continue;
        // A describing word built on the name, e.g. "ostgratinerade", "smörstekt", is not the ingredient
        if (rest.length > 4 && /(ade|ad|at|stekt|kokt|bakad|bakade|rostad|rostade)$/.test(rest)) continue;
        // Nor is another dish or thing named after it, e.g. "tomatsalsa", "lökringar". A word ending
        // ("tomaterna") or a part of the same thing ("kycklingfilén", "avokadoköttet") still counts.
        // "vitlöksklyftan" with an s between the parts
        if (rest.length >= 4 && !WORD_ENDING.test(rest) && !PART_OF.some((p) => rest.startsWith(p) || rest.startsWith('s' + p))) continue;
        matches.push({ idx, start: m.index, end: m.index + key.length, wordEnd: m.index + key.length + rest.length });
      }
    }
  });

  matches.sort((a, b) => b.end - b.start - (a.end - a.start));
  const claimed: { start: number; end: number }[] = [];
  const byWord = new Map<number, IngredientMention>();
  for (const m of matches) {
    const len = m.end - m.start;
    if (claimed.some((c) => m.start < c.end && c.start < m.end && c.end - c.start > len)) continue;
    claimed.push(m);
    const existing = byWord.get(m.start);
    if (existing) {
      if (!existing.ingredients.includes(m.idx)) existing.ingredients.push(m.idx);
    } else {
      byWord.set(m.start, { start: m.start, end: m.wordEnd, ingredients: [m.idx] });
    }
  }

  // A shorter key inside a word already taken by a longer one starts at another place
  // in the same word: drop those so words never overlap.
  const sorted = [...byWord.values()].sort((a, b) => a.start - b.start);
  const result: IngredientMention[] = [];
  for (const m of sorted) {
    const prev = result[result.length - 1];
    if (prev && m.start < prev.end) continue;
    m.ingredients = narrowByNumber(lower.slice(m.start, m.end), m.ingredients.sort((a, b) => a - b), ingredients);
    m.ingredients = narrowByWordBefore(lower, m.start, m.ingredients, ingredients);
    m.ingredients = narrowByBareName(lower.slice(m.start, m.end), m.ingredients, ingredients);
    // "Strimla de soltorkade tomaterna ... Fräs tomaterna": the same word later in the step
    // means the ones already named
    if (m.ingredients.length > 1) {
      const word = lower.slice(m.start, m.end);
      const earlier = result.find(
        (r) =>
          lower.slice(r.start, r.end) === word &&
          r.ingredients.length > 0 &&
          r.ingredients.length < m.ingredients.length &&
          r.ingredients.every((i) => m.ingredients.includes(i)),
      );
      if (earlier) m.ingredients = [...earlier.ingredients];
    }
    result.push(m);
  }
  // The same ingredient in two parts counts once, but only after the step has told which part
  // it means ("salt i tomatsåsen")
  const narrowed = narrowBySection(lower, result, ingredients, heading?.trim().toLowerCase());
  for (const m of narrowed.mentions) m.ingredients = dedupe(m.ingredients, ingredients);
  return narrowed;
}

/**
 * When a word fits ingredients from different parts of the recipe ("soja" in both the sauce and
 * the chili mayonnaise), the step tells which: by naming the part ("såsen") or by the other
 * ingredients it uses, which belong to only one part. Kept as it is when the step does not say.
 */
function narrowBySection(
  text: string,
  mentions: IngredientMention[],
  ingredients: Ingredient[],
  heading?: string,
): { mentions: IngredientMention[]; section: string | null } {
  const sectionOf = (idx: number) => (ingredients[idx].section || '').trim().toLowerCase();
  const sections = [...new Set(ingredients.map((_, i) => sectionOf(i)).filter(Boolean))];
  if (sections.length < 2) return { mentions, section: null };

  const votes = new Map<string, number>();
  const vote = (section: string, weight: number) => votes.set(section, (votes.get(section) || 0) + weight);

  // The heading the step is under, when it is the name of a part of the ingredients, decides
  if (heading && sections.includes(heading)) vote(heading, 10);
  // A part named in the step, or in its heading, weighs the most: "såsen", "chilimajonnäsen"
  if (heading) text = `${text}\n${heading}`;
  for (const section of sections) {
    // The part's own name too: "tomatsåsen" for Tomatsås, where the key alone ("tomatså") is too short
    const own = /^[a-zåäöéü]+$/.test(section) ? [section] : [];
    for (const key of [...ingredientKeys(section), ...own]) {
      const re = new RegExp(`(?<![${LETTER}])${key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([${LETTER}]*)`, 'g');
      let m: RegExpExecArray | null;
      while ((m = re.exec(text))) {
        if (m[1] === '' || WORD_ENDING.test(m[1])) {
          vote(section, 3);
          break;
        }
      }
    }
  }
  for (const m of mentions) {
    const own = new Set(m.ingredients.map(sectionOf));
    if (own.size === 1 && !own.has('')) vote([...own][0], 1);
  }

  const ranked = [...votes.entries()].sort((a, b) => b[1] - a[1]);
  if (ranked.length === 0 || (ranked.length > 1 && ranked[0][1] === ranked[1][1])) return { mentions, section: null };
  const winner = ranked[0][0];
  for (const m of mentions) {
    if (new Set(m.ingredients.map(sectionOf)).size < 2) continue;
    const keep = m.ingredients.filter((idx) => sectionOf(idx) === winner);
    if (keep.length > 0) m.ingredients = keep;
  }
  return { mentions, section: winner };
}

/** The same ingredient written twice (once for the salsa, once for the guacamole) counts once. */
function dedupe(indexes: number[], ingredients: Ingredient[]): number[] {
  const seen = new Set<string>();
  return indexes.filter((idx) => {
    const ing = ingredients[idx];
    const key = `${(ing.name || '').trim().toLowerCase()}|${ing.amount}|${(ing.unit || '').trim().toLowerCase()}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

/**
 * When a word fits several ingredients, a describing word before it can tell which:
 * "de soltorkade tomaterna" are the sun-dried tomatoes, not the cherry tomatoes.
 * Kept as it is when the word before is in all of their names or in none.
 */
function narrowByWordBefore(text: string, start: number, indexes: number[], ingredients: Ingredient[]): number[] {
  if (indexes.length < 2) return indexes;
  const before = text.slice(0, start).match(new RegExp(`([${LETTER}]+)[^${LETTER}]*$`));
  if (!before || before[1].length < 4) return indexes;
  const word = stem(before[1]);
  const keep = indexes.filter((idx) => (ingredients[idx].name || '').toLowerCase().includes(word));
  return keep.length > 0 && keep.length < indexes.length ? keep : indexes;
}

/**
 * "mjölken" with both Mjölk and Kokosmjölk is the milk: an ingredient that is called just
 * the word wins over one where the word is only the end of a longer name.
 */
function narrowByBareName(word: string, indexes: number[], ingredients: Ingredient[]): number[] {
  if (indexes.length < 2) return indexes;
  const bare = (idx: number) => {
    const core = (ingredients[idx].name || '').toLowerCase().replace(/\([^)]*\)/g, ' ').split(/,|\s(?:till|att|för|i|med|på|av)\s/)[0];
    const words = (core.match(new RegExp(`[${LETTER}]+`, 'g')) || []).filter((w) => !SKIP_WORDS.has(w));
    return words.length === 1 && stem(words[0]) === stem(word);
  };
  const keep = indexes.filter(bare);
  return keep.length > 0 && keep.length < indexes.length ? keep : indexes;
}

const PLURAL_WORD = /(orna|erna|arna|or|er|ar)$/;
const SINGULAR_WORD = /(en|et|n)$/;

/**
 * When a word fits several ingredients, its number tells which: "tomaterna" is the 4 tomatoes,
 * "tomaten" the one. Kept as it is when the word does not say, or when nothing would be left.
 */
function narrowByNumber(word: string, indexes: number[], ingredients: Ingredient[]): number[] {
  if (indexes.length < 2) return indexes;
  // In "tomattärningar" the number belongs to the cubes, not the tomatoes: no guess, no amount
  if (PART_OF.some((p) => word.includes(p) && !word.startsWith(p))) return [];
  const isMany = (idx: number) => {
    const ing = ingredients[idx];
    if (typeof ing.amount === 'number') return ing.amount > 1;
    const last = (ing.name || '').toLowerCase().split(/[,(]/)[0].trim().split(/\s+/).pop() || '';
    return PLURAL_WORD.test(last);
  };
  let keep: number[] = [];
  if (PLURAL_WORD.test(word)) keep = indexes.filter(isMany);
  else if (SINGULAR_WORD.test(word)) keep = indexes.filter((i) => !isMany(i));
  return keep.length > 0 ? keep : indexes;
}

