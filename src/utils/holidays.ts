import type { Recipe } from '../types/recipe';
import { getRecipeSubcategories } from '../types/recipe';

/** A holiday's season in one year, first and last day. The last may fall in the next year. */
type Season = (year: number) => [Date, Date];

interface Holiday {
  name: string;
  season: Season;
}

const day = (year: number, month: number, date: number) => new Date(year, month - 1, date);
const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Easter Sunday (Gregorian calendar) */
export function easterSunday(year: number): Date {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const date = ((h + l - 7 * m + 114) % 31) + 1;
  return day(year, month, date);
}

/** Midsommarafton: the Friday from 19 to 25 June */
export function midsummerEve(year: number): Date {
  const first = day(year, 6, 19);
  return addDays(first, (5 - first.getDay() + 7) % 7);
}

/** Fettisdagen: 47 days before Easter Sunday */
export function shroveTuesday(year: number): Date {
  return addDays(easterSunday(year), -47);
}

/** In calendar order. A season covers the days a dish is planned for, usually the week before. */
export const HOLIDAYS: Holiday[] = [
  // Semlor from after the Christmas holidays to fettisdagen
  { name: 'Fettisdag', season: (y) => [day(y, 1, 7), shroveTuesday(y)] },
  // From palmsöndagen to annandag påsk
  { name: 'Påsk', season: (y) => [addDays(easterSunday(y), -7), addDays(easterSunday(y), 1)] },
  // The week before midsommarafton to midsommardagen
  { name: 'Midsommar', season: (y) => [addDays(midsummerEve(y), -6), addDays(midsummerEve(y), 1)] },
  { name: 'Kräftskiva', season: (y) => [day(y, 8, 1), day(y, 9, 15)] },
  { name: 'Halloween', season: (y) => [day(y, 10, 24), day(y, 11, 1)] },
  // From 1 December to trettondedag jul
  { name: 'Jul', season: (y) => [day(y, 12, 1), day(y + 1, 1, 6)] },
  { name: 'Nyår', season: (y) => [day(y, 12, 27), day(y + 1, 1, 1)] },
];

export const HOLIDAY_SUBCATEGORIES: string[] = HOLIDAYS.map((h) => h.name);

export function inSeason(name: string, date: Date): boolean {
  const holiday = HOLIDAYS.find((h) => h.name.toLowerCase() === name.toLowerCase());
  if (!holiday) return false;
  const d = day(date.getFullYear(), date.getMonth() + 1, date.getDate());
  // A season that started last year can still be running
  return [date.getFullYear() - 1, date.getFullYear()].some((year) => {
    const [from, to] = holiday.season(year);
    return d >= from && d <= to;
  });
}

/** A recipe marked with holidays, none of them in season on the date */
export function isOutOfSeason(recipe: Partial<Recipe>, date: Date = new Date()): boolean {
  const own = getRecipeSubcategories(recipe).filter((s) =>
    HOLIDAYS.some((h) => h.name.toLowerCase() === s.toLowerCase())
  );
  return own.length > 0 && !own.some((name) => inSeason(name, date));
}
