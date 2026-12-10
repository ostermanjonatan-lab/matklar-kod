/**
 * Checks which ingredients the words in a recipe's steps are taken for (the amounts shown in
 * Gör så här, src/utils/stepIngredients.ts). Run: npx tsx scripts/check-step-ingredients.ts
 * When a recipe shows the wrong amount in a step, add it here.
 */
import { findStepsMentions } from '../src/utils/stepIngredients';
import type { Ingredient } from '../src/types/recipe';

interface Case {
  ingredients: string[];
  /** The amounts, where they matter (1 otherwise) */
  amounts?: number[];
  /** The part of the recipe each ingredient is in */
  sections?: string[];
  steps: string[];
  /** The heading each step is under */
  headings?: string[];
  /** Per step: "word=ingredient" for each word found, the ingredients joined with | */
  want: string[];
}

const CASES: Record<string, Case> = {
  // "de soltorkade tomaterna" are not the cherry tomatoes, "tomaterna" later in the step neither,
  // "chilin" is the chilifrukt, "peppra" is the verb
  kycklinggratang: {
    ingredients: [
      'Urbenade kycklinglårfiléer med eller utan skinn', 'Flingsalt', 'Nymald svartpeppar', 'Soltorkade tomater i olja',
      'Vitlöksklyfta', 'Färsk röd chilifrukt, utan kärnor', 'Torkad timjan', 'Torkad oregano',
      'Kycklingbuljong (vatten + tärning eller fond)', 'Vispgrädde', 'Fint riven parmesanost', 'Körsbärstomater', 'Potatis', 'Färsk basilika',
    ],
    steps: [
      'Fräs kycklingen på medelvärme i smör tills den får lite färg runtom, i cirka 5 minuter. Salta och peppra.',
      'Strimla de soltorkade tomaterna. Skala och finhacka vitlöken. Finhacka chilin. Fräs tomaterna, vitlöken och chilin i cirka 2 minuter.',
      'Krydda med timjan och oregano och häll i buljongen. Tillsätt grädden och parmesanosten.',
      'Dela körsbärstomaterna i halvor.',
    ],
    want: [
      'kycklingen=Urbenade kycklinglårfiléer med eller utan skinn',
      'tomaterna=Soltorkade tomater i olja, vitlöken=Vitlöksklyfta, chilin=Färsk röd chilifrukt, utan kärnor, tomaterna=Soltorkade tomater i olja, vitlöken=Vitlöksklyfta, chilin=Färsk röd chilifrukt, utan kärnor',
      'timjan=Torkad timjan, oregano=Torkad oregano, buljongen=Kycklingbuljong (vatten + tärning eller fond), grädden=Vispgrädde, parmesanosten=Fint riven parmesanost',
      'körsbärstomaterna=Körsbärstomater',
    ],
  },
  // A describing word before the name tells which: "de krossade tomaterna", "den gula paprikan"
  beskrivning: {
    ingredients: ['Krossade tomater', 'Färska tomater', 'Röd paprika', 'Gul paprika', 'Färsk basilika', 'Torkad basilika'],
    steps: ['Häll i de krossade tomaterna. Skär de färska tomaterna i klyftor.', 'Strimla den gula paprikan.', 'Strö över den färska basilikan.'],
    want: ['tomaterna=Krossade tomater, tomaterna=Färska tomater', 'paprikan=Gul paprika', 'basilikan=Färsk basilika'],
  },
  // "mjölken" is the milk and "löken" the onion, not the coconut milk or the garlic. The same word
  // again in the step is the one already named only when it is the same word.
  baraNamnet: {
    ingredients: ['Kokosmjölk', 'Mjölk', 'Gul lök', 'Vitlök', 'Riven parmesan', 'Mozzarella'],
    steps: ['Häll i kokosmjölken och mjölken.', 'Hacka löken och vitlöken.', 'Strö över den rivna parmesanen. Riv osten.'],
    want: [
      'kokosmjölken=Kokosmjölk, mjölken=Mjölk',
      'löken=Gul lök, vitlöken=Vitlök',
      'parmesanen=Riven parmesan, osten=Riven parmesan|Mozzarella',
    ],
  },
  // Words the steps use for another form of the name: "köttet" for a cut of meat, "morötterna"
  // for morot, "köttfärsen" for blandfärs, "löken" for rödlökar, "vitlöksklyftorna", and the
  // describing "färsk" or the sauce "Tomatsås" are not the färs or the tomatoes
  andraOrd: {
    ingredients: ['Högrev', 'Morot', 'Blandfärs', 'Rödlökar', 'Vitlök', 'Superkrämig grekisk yoghurt naturell 0%', 'Lättmajonnäs', 'Bladpersilja', 'Pressad citronsaft', 'Konserverade tomater'],
    steps: [
      'Skär köttet i bitar. Skala morötterna.',
      'Blanda köttfärsen med löken och vitlöksklyftorna.',
      'Blanda yoghurt och majonnäs. Toppa med persilja och färsk citron.',
      'Tomatsås: Häll i tomaterna.',
    ],
    want: [
      'köttet=Högrev, morötterna=Morot',
      'köttfärsen=Blandfärs, löken=Rödlökar, vitlöksklyftorna=Vitlök',
      'yoghurt=Superkrämig grekisk yoghurt naturell 0%, majonnäs=Lättmajonnäs, persilja=Bladpersilja, citron=Pressad citronsaft',
      'tomaterna=Konserverade tomater',
    ],
  },
  // "mjölet" and "sockret" are the flour and the sugar, "mjölken" is not the flour
  bakning: {
    ingredients: ['Vetemjöl', 'Strösocker', 'Mjölk'],
    steps: ['Blanda mjölet och sockret. Häll i mjölken.'],
    want: ['mjölet=Vetemjöl, sockret=Strösocker, mjölken=Mjölk'],
  },
  // A part named in the step tells which salt: "i tomatsåsen"
  delar: {
    ingredients: ['Salt', 'Salt'],
    sections: ['Köttbullar', 'Tomatsås'],
    steps: ['Tillsätt salt i tomatsåsen.'],
    want: ['salt=Salt#1'],
  },
  // The heading the step is under tells which citron
  rubrik: {
    ingredients: ['Rivet citronskal', 'Pressad citronsaft'],
    sections: ['Köttbullar', 'Till servering'],
    steps: ['Pressa över lite citron.'],
    headings: ['Till servering'],
    want: ['citron=Pressad citronsaft'],
  },
  // The step does not say which: both are shown
  oklart: {
    ingredients: ['Soltorkade tomater i olja', 'Körsbärstomater'],
    steps: ['Halvera tomaterna.'],
    want: ['tomaterna=Soltorkade tomater i olja|Körsbärstomater'],
  },
  // The number of the word tells which: "tomaterna" are the 4 tomatoes, "tomaten" the one
  tomater: {
    ingredients: ['Stora tomater', 'Tomat'],
    amounts: [4, 1],
    steps: ['Skiva tomaterna.', 'Hacka tomaten.'],
    want: ['tomaterna=Stora tomater', 'tomaten=Tomat'],
  },
  // The longer key wins: "äggulorna" are the yolks, not the eggs
  agg: {
    ingredients: ['Ägg', 'Färska äggulor'],
    steps: ['Vispa äggulorna och ägget.'],
    want: ['äggulorna=Färska äggulor, ägget=Ägg'],
  },
};

let failed = 0;
for (const [name, c] of Object.entries(CASES)) {
  const ings = c.ingredients.map((n, i) => ({ id: String(i), name: n, amount: c.amounts?.[i] ?? 1, unit: 'st', section: c.sections?.[i], aisle: '' })) as unknown as Ingredient[];
  const found = findStepsMentions(c.steps, ings, c.headings);
  c.steps.forEach((text, i) => {
    const got = found[i].map((m) => `${text.slice(m.start, m.end)}=${m.ingredients.map((x) => c.ingredients[x] + (c.ingredients.indexOf(c.ingredients[x]) !== x ? '#' + x : '')).join('|')}`).join(', ');
    if (got !== c.want[i]) {
      failed++;
      console.log(`${name}, steg ${i + 1}\n  väntat: ${c.want[i]}\n  fick:   ${got}`);
    }
  });
}
console.log(failed ? `\n${failed} steg läses fel.` : '\nAlla steg läses som väntat.');
process.exit(failed ? 1 : 0);
