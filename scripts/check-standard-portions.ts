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
  ['Laxfilé', 1, '125 g laxfilé'],
  ['Laxfilé', 3, '375 g laxfilé'],
  ['Laxfilé', 5, '625 g laxfilé'],
  ['Entrecôte', 1, '150 g entrecôte'],
  ['Spaghetti', 1, '75 g spaghetti'],
  ['Spaghetti', 3, '225 g spaghetti'],
  ['Kycklinglårfilé', 4, '500 g kycklinglårfilé'],
  ['Entrecôte', 2, '300 g entrecôte'],
  ['Spaghetti', 4, '300 g spaghetti'],
  ['Jasminris', 4, '3 dl jasminris'],
  ['Kokt ris', 4, '8 dl kokt ris'],
  ['Basmatiris, kokt', 4, '8 dl basmatiris, kokt'],
  ['Jasminris (kokt)', 2, '4 dl jasminris (kokt)'],
  ['Kokt spaghetti', 4, '800 g kokt spaghetti'],
  ['Basmatiris', 4, '3 dl basmatiris'],
  ['Okokt ris', 4, '3 dl okokt ris'],
  ['Avokado', 3, '2 st avokado'],
  ['Tortillabröd', 4, '8 st tortillabröd'],
  ['Rökt lax', 4, '200 g rökt lax'],
  ['Laxfilé (utan skinn), gärna MSC', 4, '500 g laxfilé (utan skinn), gärna msc'],
  // For the whole recipe, given for 4 portions
  ['Smör', 4, '2 msk smör'],
  ['Smör till stekning', 2, '1 msk smör till stekning'],
  ['Stenbitsrom', 4, '1 burk stenbitsrom'],
  ['Stenbitsrom', 8, '2 burkar stenbitsrom'],
  ['Havssalt eller flingsalt', 4, '1 tsk havssalt eller flingsalt'],
  ['Vitlök', 6, '3 klyftor vitlök'],
  ['Gul lök', 2, '1 st gul lök'],
  ['Dill', 4, '1 kruka dill'],
  ['Torkad timjan', 4, '1 tsk torkad timjan'],
  ['Färsk timjan', 4, '1 kruka färsk timjan'],
  ['Mald koriander', 4, '1 tsk mald koriander'],
  ['Koriander', 4, '1 kruka koriander'],
  ['Färsk ingefära', 4, '1 bit färsk ingefära'],
  ['Krossade tomater', 4, '1 burk krossade tomater'],
  ['Kokosmjölk', 4, '1 burk kokosmjölk'],
  ['Gräddfil', 4, '2 dl gräddfil'],
  ['Matlagningsgrädde', 4, '2 ½ dl matlagningsgrädde'],
  ['Svartpeppar', 4, '1 krm svartpeppar'],
  ['Ruccola', 4, '70 g ruccola'],
  ['Ruccola', 2, '35 g ruccola'],
  ['Parmesan', 4, '50 g parmesan'],
  ['Riven parmesan', 6, '75 g riven parmesan'],
  // None
  ['500 g Laxfilé', 4, '-'],
  ['Salt efter smak', 4, '-'],
  ['Salt och peppar', 4, '-'],
  ['Potatismjöl', 4, '-'],
  ['Pastasås', 4, '-'],
  ['Fiskbuljong', 4, '-'],
  ['Paprikapulver', 4, '1 tsk paprikapulver'],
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
