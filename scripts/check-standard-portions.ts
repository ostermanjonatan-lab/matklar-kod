/**
 * Checks the standard portions offered for ingredients typed without an amount
 * (src/data/standardportioner.ts and src/utils/standardPortionLines.ts).
 * Run: npx tsx scripts/check-standard-portions.ts
 */
import { standardPortionSuggestions } from '../src/utils/standardPortionLines';

// Ingredient line, portions, the suggestion expected ('-' for none)
const CASES: [string, number, string][] = [
  ['Laxfilé', 4, '500 g laxfilé'],
  ['• Fast potatis', 4, '800 g fast potatis'],
  ['Potatis', 3, '600 g potatis'],
  ['Kycklinglårfilé', 4, '500 g kycklinglårfilé'],
  ['Entrecôte', 2, '300 g entrecôte'],
  ['Spaghetti', 4, '300 g spaghetti'],
  ['Jasminris', 4, '3 dl jasminris'],
  ['Kokt ris', 4, '8 dl kokt ris'],
  ['Avokado', 3, '2 st avokado'],
  ['Tortillabröd', 4, '8 st tortillabröd'],
  ['Rökt lax', 4, '200 g rökt lax'],
  ['Laxfilé (utan skinn), gärna MSC', 4, '500 g laxfilé (utan skinn), gärna msc'],
  ['500 g Laxfilé', 4, '-'],
  ['Salt efter smak', 4, '-'],
  ['Smör', 4, '-'],
  ['Stenbitsrom', 4, '-'],
  ['Potatismjöl', 4, '-'],
  ['Pastasås', 4, '-'],
  ['Fiskbuljong', 4, '-'],
  ['Färsk ingefära', 4, '-'],
  ['Jordnötssmör', 4, '-'],
  ['Chili:', 4, '-'],
];

let failures = 0;
for (const [line, servings, want] of CASES) {
  const got = standardPortionSuggestions(line, servings)[0]?.label ?? '-';
  if (got === want) console.log(`ok    ${line}`);
  else {
    failures++;
    console.log(`FEL   ${line}: väntade ${want}, fick ${got}`);
  }
}
console.log(failures === 0 ? '\nAlla standardportioner som väntat.' : `\n${failures} fel.`);
process.exit(failures === 0 ? 0 : 1);
