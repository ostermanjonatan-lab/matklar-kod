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
  steps: string[];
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
  const ings = c.ingredients.map((n, i) => ({ id: String(i), name: n, amount: c.amounts?.[i] ?? 1, unit: 'st', aisle: '' })) as unknown as Ingredient[];
  const found = findStepsMentions(c.steps, ings);
  c.steps.forEach((text, i) => {
    const got = found[i].map((m) => `${text.slice(m.start, m.end)}=${m.ingredients.map((x) => c.ingredients[x]).join('|')}`).join(', ');
    if (got !== c.want[i]) {
      failed++;
      console.log(`${name}, steg ${i + 1}\n  väntat: ${c.want[i]}\n  fick:   ${got}`);
    }
  });
}
console.log(failed ? `\n${failed} steg läses fel.` : '\nAlla steg läses som väntat.');
process.exit(failed ? 1 : 0);
