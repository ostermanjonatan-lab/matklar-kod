import type { Recipe } from '../types/recipe';
import { getRecipeSubcategories } from '../types/recipe';

/**
 * Holidays as subcategories (the group Högtid in the recipe form). A recipe marked with one is
 * left out of Slumpa outside its season, but is found in search and the filter all year.
 * A season is from one day to another, month 1 to 12, both days included; it may run over New Year.
 */
interface Holiday {
  name: string;
  from: { month: number; day: number };
  to: { month: number; day: number };
}

export const HOLIDAYS: Holiday[] = [
  // From 1 December to Trettondedag jul
  { name: 'Jul', from: { month: 12, day: 1 }, to: { month: 1, day: 6 } },
];

export const HOLIDAY_SUBCATEGORIES: string[] = HOLIDAYS.map((h) => h.name);

const dayNumber = (month: number, day: number) => month * 100 + day;

function inSeason(holiday: Holiday, date: Date): boolean {
  const today = dayNumber(date.getMonth() + 1, date.getDate());
  const from = dayNumber(holiday.from.month, holiday.from.day);
  const to = dayNumber(holiday.to.month, holiday.to.day);
  return from <= to ? today >= from && today <= to : today >= from || today <= to;
}

/** True when the recipe belongs to a holiday and the date is outside all of its holidays' seasons */
export function isOutOfSeason(recipe: Partial<Recipe>, date: Date = new Date()): boolean {
  const subcats = getRecipeSubcategories(recipe).map((s) => s.toLowerCase());
  const own = HOLIDAYS.filter((h) => subcats.includes(h.name.toLowerCase()));
  return own.length > 0 && !own.some((h) => inSeason(h, date));
}
