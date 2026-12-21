import type { Recipe } from '../types/recipe';
import { getRecipeSubcategories } from '../types/recipe';
import { CUSTOM_HOLIDAYS_STORAGE_KEY } from '../context/storageKeys';

/** Holidays a recipe can be marked with, as subcategories. In calendar order. */
export const HOLIDAY_SUBCATEGORIES: string[] = ['Påsk', 'Midsommar', 'Kräftskiva', 'Jul', 'Nyår'];

/** Where the filter keeps the holidays whose recipes are not shown */
export const HIDDEN_HOLIDAYS_KEY = 'matklar_recipes_hidden_holidays';

export const isStringList = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((s) => typeof s === 'string');
export const isHiddenHolidaysValue = isStringList;

function readList(key: string): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || '[]');
    return isStringList(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** The holidays unticked under Visa recept för högtider, read when a random pick starts */
export const readHiddenHolidays = () => readList(HIDDEN_HOLIDAYS_KEY);

/** The household's own holidays, saved on this phone */
export const readCustomHolidays = () => readList(CUSTOM_HOLIDAYS_STORAGE_KEY);

/** The app's holidays followed by the household's own, without doubles */
export function combineHolidays(custom: string[]): string[] {
  const all = [...HOLIDAY_SUBCATEGORIES];
  custom.forEach((h) => {
    const name = h.trim();
    if (name && !all.some((a) => a.toLowerCase() === name.toLowerCase())) all.push(name);
  });
  return all;
}

export const isHoliday = (name: string, holidays: string[]) =>
  holidays.some((h) => h.toLowerCase() === name.toLowerCase());

/** A recipe marked with holidays, all of them hidden. One that is shown is enough to show it. */
export function isHiddenHoliday(
  recipe: Partial<Recipe>,
  hidden: string[],
  holidays: string[] = combineHolidays(readCustomHolidays())
): boolean {
  if (hidden.length === 0) return false;
  const own = getRecipeSubcategories(recipe).filter((s) => isHoliday(s, holidays));
  return own.length > 0 && own.every((s) => isHoliday(s, hidden));
}
