/**
 * Checks the cooking time worked out from a recipe's steps (src/utils/cookingTime.ts).
 * Run: npx tsx scripts/check-cooking-time.ts
 *
 * The recipes are written for the test, after the way Swedish recipe sites write their steps.
 * Each one has the range the time should land in.
 */
import { chooseCookingTime, durationsIn, estimateTimeFromSteps } from '../src/utils/cookingTime';

let failed = 0;
const check = (name: string, ok: boolean, got: unknown) => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok   ' : 'FEL  '} ${name}${ok ? '' : `: fick ${JSON.stringify(got)}`}`);
};

// Times written in a step
const DURATIONS: [string, number[]][] = [
  ['Låt sjuda 25–35 minuter.', [30]],
  ['Baka i ugnen 1 ½ timme.', [90]],
  ['Låt jäsa en halvtimme.', [30]],
  ['Grädda i 200 grader i ca 20 min.', [20]],
  ['Stek ca 3 min på varje sida.', [3]],
  ['När det är ca 30 min kvar, koka potatisen.', []],
  ['Låt vila i kylen minst en timme.', [60]],
  ['Fräs i några minuter.', [3]],
  ['Koka 1,5 timme under lock.', [90]],
];
for (const [text, want] of DURATIONS) {
  const got = durationsIn(text).map((d) => d.minutes);
  check(`tid i "${text}"`, JSON.stringify(got) === JSON.stringify(want), got);
}

const RECIPES: { name: string; steps: string[]; min: number; max: number }[] = [
  {
    name: 'gryta i ugnen utan angiven tid',
    steps: [
      'Sätt ugnen på 150 grader.',
      'Skär högreven i bitar, ca 4 x 4 cm.',
      'Bryn köttet i omgångar i smör och lägg i en gjutjärnsgryta.',
      'Tillsätt rödvin, lök, morötter och timjan.',
      'Sätt in grytan i ugnen och låt stå i ca 2 ½ timme, tills köttet är mört.',
      'Servera med potatismos.',
    ],
    min: 160,
    max: 200,
  },
  {
    name: 'bullar med två jäsningar',
    steps: [
      'Värm mjölk och smör till 37 grader.',
      'Lös jästen i lite av degvätskan i en bunke. Tillsätt resten av vätskan, socker och salt.',
      'Arbeta in mjölet och knåda degen smidig i 5 minuter.',
      'Låt jäsa under bakduk ca 45 minuter.',
      'Lyft upp degen på mjölat bord och dela i 20 bitar. Forma till bullar.',
      'Låt jäsa på plåten 30 minuter.',
      'Sätt ugnen på 225 grader.',
      'Pensla bullarna med uppvispat ägg.',
      'Grädda mitt i ugnen 8–10 minuter.',
      'Låt svalna på galler.',
    ],
    min: 105,
    max: 135,
  },
  {
    name: 'snabb pasta, såsen medan pastan kokar',
    steps: [
      'Koka pastan enligt anvisningen på förpackningen.',
      'Fräs vitlök i olivolja under tiden, ca 2 minuter.',
      'Tillsätt grädde och parmesan och låt puttra 3 minuter.',
      'Vänd ner pastan i såsen och servera.',
    ],
    min: 15,
    max: 25,
  },
  {
    name: 'ugnsrätt med potatis bredvid',
    steps: [
      'Sätt ugnen på 200 grader.',
      'Lägg kycklingklubborna i en form och krydda.',
      'Tillaga i mitten av ugnen ca 35 minuter.',
      'Skala potatisen och koka den mjuk i lättsaltat vatten.',
      'Rör ihop en sås av yoghurt och vitlök.',
      'Servera kycklingen med potatis och sås.',
    ],
    min: 45,
    max: 60,
  },
  {
    name: 'marinering över natten räknas inte',
    steps: [
      'Blanda olja, soja och vitlök. Lägg i kycklingen och låt marinera i kylen över natten.',
      'Grilla kycklingen ca 6 minuter per sida.',
      'Servera med sallad.',
    ],
    min: 10,
    max: 25,
  },
  {
    name: 'soppa med flera delar',
    steps: [
      'Soppa',
      'Skala och tärna potatis och palsternacka. Hacka löken.',
      'Fräs löken i smör ca 3 minuter.',
      'Tillsätt rotfrukter och buljong. Låt koka ca 20 minuter.',
      'Mixa soppan slät.',
      'Krutonger',
      'Skär brödet i tärningar och rosta i en torr panna tills de är gyllene.',
    ],
    min: 30,
    max: 45,
  },
  {
    name: 'efterrätt som stelnar',
    steps: [
      'Vispa grädden löst.',
      'Smält chokladen och vänd ner i grädden.',
      'Fördela i glas och låt stelna i kylen ca 2 timmar.',
      'Toppa med bär.',
    ],
    min: 125,
    max: 140,
  },
];

for (const r of RECIPES) {
  const got = estimateTimeFromSteps(r.steps)?.minutes ?? 0;
  check(`${r.name} (${r.min}–${r.max} min)`, got >= r.min && got <= r.max, got);
}

// The page's own time is kept, unless the steps say it takes clearly longer
const stew = RECIPES[0].steps;
check('sidans tid behålls', chooseCookingTime(35, RECIPES[3].steps) === 35, chooseCookingTime(35, RECIPES[3].steps));
const fixed = chooseCookingTime(30, stew) ?? 0;
check('för kort tid på sidan rättas av stegen', fixed >= 160, fixed);
check('ingen tid och inga steg', chooseCookingTime(undefined, []) === undefined, chooseCookingTime(undefined, []));

console.log(failed === 0 ? '\nAlla tider räknas som väntat.' : `\n${failed} fel.`);
process.exit(failed === 0 ? 0 : 1);
