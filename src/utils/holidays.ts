import type { Recipe } from '../types/recipe';
import { getRecipeSubcategories } from '../types/recipe';

/** Holidays a recipe can be marked with, as subcategories. In calendar order. */
export const HOLIDAY_SUBCATEGORIES: string[] = ['Påsk', 'Midsommar', 'Kräftskiva', 'Jul', 'Nyår'];

/** Where the filter keeps the holidays whose recipes are not shown */
export const HIDDEN_HOLIDAYS_KEY = 'matklar_recipes_hidden_holidays';

export const isHiddenHolidaysValue = (v: unknown): v is string[] =>
  Array.isArray(v) && v.every((s) => typeof s === 'string');

/** The holidays unticked under Visa recept för högtider, read when a random pick starts */
export function readHiddenHolidays(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(HIDDEN_HOLIDAYS_KEY) || '[]');
    return isHiddenHolidaysValue(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

/** A recipe marked with holidays, all of them hidden. One that is shown is enough to show it. */
export function isHiddenHoliday(recipe: Partial<Recipe>, hidden: string[]): boolean {
  if (hidden.length === 0) return false;
  const lower = new Set(hidden.map((h) => h.toLowerCase()));
  const own = getRecipeSubcategories(recipe)
    .map((s) => s.toLowerCase())
    .filter((s) => HOLIDAY_SUBCATEGORIES.some((h) => h.toLowerCase() === s));
  return own.length > 0 && own.every((s) => lower.has(s));
}
