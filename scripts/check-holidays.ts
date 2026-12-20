// Checks the holidays' dates and seasons in src/utils/holidays.ts
import { easterSunday, midsummerEve, shroveTuesday, inSeason, isOutOfSeason } from '../src/utils/holidays';

const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const at = (s: string) => new Date(`${s}T12:00:00`);

let failed = 0;
const expect = (label: string, actual: unknown, wanted: unknown) => {
  if (actual !== wanted) {
    failed++;
    console.log(`FEL  ${label}: ${actual}, väntat ${wanted}`);
  }
};

const easter: Record<number, string> = { 2024: '2024-03-31', 2025: '2025-04-20', 2026: '2026-04-05', 2027: '2027-03-28', 2028: '2028-04-16', 2029: '2029-04-01', 2030: '2030-04-21' };
const midsummer: Record<number, string> = { 2024: '2024-06-21', 2025: '2025-06-20', 2026: '2026-06-19', 2027: '2027-06-25', 2028: '2028-06-23' };
const shrove: Record<number, string> = { 2025: '2025-03-04', 2026: '2026-02-17', 2027: '2027-02-09', 2028: '2028-02-29' };
for (const [y, d] of Object.entries(easter)) expect(`påskdagen ${y}`, iso(easterSunday(+y)), d);
for (const [y, d] of Object.entries(midsummer)) expect(`midsommarafton ${y}`, iso(midsummerEve(+y)), d);
for (const [y, d] of Object.entries(shrove)) expect(`fettisdagen ${y}`, iso(shroveTuesday(+y)), d);

const seasons: [string, string, boolean][] = [
  ['Jul', '2026-11-30', false], ['Jul', '2026-12-01', true], ['Jul', '2027-01-06', true], ['Jul', '2027-01-07', false],
  ['Nyår', '2026-12-26', false], ['Nyår', '2026-12-31', true], ['Nyår', '2027-01-01', true], ['Nyår', '2027-01-02', false],
  ['Fettisdag', '2027-01-06', false], ['Fettisdag', '2027-01-20', true], ['Fettisdag', '2027-02-09', true], ['Fettisdag', '2027-02-10', false],
  ['Påsk', '2026-03-28', false], ['Påsk', '2026-03-29', true], ['Påsk', '2026-04-06', true], ['Påsk', '2026-04-07', false],
  ['Midsommar', '2026-06-12', false], ['Midsommar', '2026-06-13', true], ['Midsommar', '2026-06-20', true], ['Midsommar', '2026-06-21', false],
  ['Kräftskiva', '2026-07-31', false], ['Kräftskiva', '2026-08-20', true], ['Kräftskiva', '2026-09-16', false],
  ['Halloween', '2026-10-23', false], ['Halloween', '2026-10-31', true], ['Halloween', '2026-11-02', false],
];
for (const [name, date, wanted] of seasons) expect(`${name} ${date}`, inSeason(name, at(date)), wanted);

expect('recept utan högtid', isOutOfSeason({ subcategories: ['Fisk'] }, at('2026-07-01')), false);
expect('julrecept i juli', isOutOfSeason({ subcategories: ['Jul'] }, at('2026-07-01')), true);
expect('jul och nyår på nyårsafton', isOutOfSeason({ subcategories: ['Jul', 'Nyår'] }, at('2026-12-31')), false);
expect('påsk och midsommar i juni', isOutOfSeason({ subcategories: ['Påsk', 'Midsommar'] }, at('2026-06-19')), false);
expect('liten bokstav', isOutOfSeason({ subcategories: ['jul'] }, at('2026-07-01')), true);

console.log(failed ? `${failed} fel` : 'Alla högtider stämmer');
process.exit(failed ? 1 : 0);
