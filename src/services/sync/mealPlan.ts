/** The meal plan in Supabase, one row per household and day. */
import { getDefaultServings } from '../../utils/defaultServings';
import { cleanDinnerExtras } from '../../utils/dinnerExtras';
import { getSupabase } from '../supabaseClient';
import type { MealPlanDay } from '../../types/recipe';
import { WEEKDAY_NAMES, getWeekDates, getWeekStart, isISODate } from '../../utils/mealPlanDates';

/**
 * Pushes meal plan to Supabase
 */
export async function pushMealPlanToSupabase(mealPlan: MealPlanDay[], householdId: string) {
  const supabase = getSupabase();
  if (!supabase) return;

  try {
    // One row per date. The date is part of the id, so the table needs no new column.
    const rows = mealPlan.filter((m) => isISODate(m.dateStr)).map((m) => ({
      id: mealPlanRowId(householdId, m.dateStr as string),
      household_id: householdId,
      day_name: m.dayName,
      lunch_recipe_id: m.lunchRecipeId || null,
      dinner_recipe_id: m.dinnerRecipeId || null,
      custom_lunch: m.customLunch || '',
      custom_dinner: m.customDinner || '',
      updated_at: new Date().toISOString(),
    }));

    if (rows.length === 0) return;
    // Portions and the dinner's extra dishes need columns of their own (supabase_schema.sql).
    // A column that is not there yet is left out, so the rest still syncs.
    const days = mealPlan.filter((m) => isISODate(m.dateStr));
    for (let attempt = 0; attempt <= OPTIONAL_MEAL_PLAN_COLUMNS.length; attempt++) {
      const withOptional = rows.map((r, i) => {
        const row: Record<string, unknown> = { ...r };
        const day = days[i];
        if (!missingMealPlanColumns.has('dinner_extras')) row.dinner_extras = cleanDinnerExtras(day?.dinnerExtras);
        if (!missingMealPlanColumns.has('dinner_servings')) row.dinner_servings = day?.dinnerServings || null;
        if (!missingMealPlanColumns.has('lunch_servings')) row.lunch_servings = day?.lunchServings || null;
        if (!missingMealPlanColumns.has('custom_lunch_subcategories')) row.custom_lunch_subcategories = day?.customLunch?.trim() ? cleanSubcategories(day.customLunchSubcategories) : [];
        if (!missingMealPlanColumns.has('custom_dinner_subcategories')) row.custom_dinner_subcategories = day?.customDinner?.trim() ? cleanSubcategories(day.customDinnerSubcategories) : [];
        return row;
      });
      const { error } = await supabase.from('meal_plans').upsert(withOptional);
      if (!error) return;
      const missing = OPTIONAL_MEAL_PLAN_COLUMNS.find(
        (c) => !missingMealPlanColumns.has(c) && new RegExp(`'?${c}'?`).test(error.message || '') && /column/i.test(error.message || '')
      );
      if (!missing) {
        console.warn('Failed to push meal plan to Supabase:', error);
        return;
      }
      missingMealPlanColumns.add(missing);
      console.warn(`meal_plans has no column ${missing} yet, it is kept on this device only`);
    }
  } catch (err) {
    console.warn('Failed to push meal plan to Supabase:', err);
  }
}

/** Columns of meal_plans added after the first version, which a household's table may lack */
const OPTIONAL_MEAL_PLAN_COLUMNS = ['dinner_extras', 'dinner_servings', 'lunch_servings', 'custom_lunch_subcategories', 'custom_dinner_subcategories'] as const;

/** Subcategories saved with a meal written in words: names only, each once */
export function cleanSubcategories(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return [...new Set(value.filter((v): v is string => typeof v === 'string').map((v) => v.trim()).filter(Boolean))].slice(0, 20);
}
const missingMealPlanColumns = new Set<string>();

/** A number of portions saved in a row, or undefined when the row has none (this device's are kept) */
export function servingsFromRow(value: unknown): number | undefined {
  const n = Math.round(Number(value));
  return value !== null && value !== undefined && n > 0 ? Math.min(n, 100) : undefined;
}

function mealPlanRowId(householdId: string, dateStr: string): string {
  return `${householdId}_${dateStr}`;
}

/** The date in a meal plan row id, or null for rows saved by older versions (one row per weekday). */
export function dateFromMealPlanRowId(id: unknown): string | null {
  if (typeof id !== 'string') return null;
  const match = id.match(/_(\d{4}-\d{2}-\d{2})$/);
  return match ? match[1] : null;
}

/**
 * Older versions saved seven rows named after the weekdays. They are moved to dated rows in the
 * current week (unless that week already has dated rows) and then removed, so they do not come
 * back every week. The old rows are only removed once the new ones are saved.
 */
export async function migrateLegacyMealPlanRows(householdId: string, rows: any[]): Promise<MealPlanDay[]> {
  const supabase = getSupabase();
  const legacy = rows.filter((r) => !dateFromMealPlanRowId(r.id));
  if (!supabase || legacy.length === 0) return [];

  const weekDates = getWeekDates(getWeekStart());
  const weekHasDatedRows = rows.some((r) => {
    const date = dateFromMealPlanRowId(r.id);
    return date !== null && weekDates.includes(date);
  });

  const migrated: MealPlanDay[] = [];
  if (!weekHasDatedRows) {
    legacy.forEach((row) => {
      const idx = WEEKDAY_NAMES.indexOf(row.day_name);
      if (idx === -1) return;
      migrated.push({
        dayName: row.day_name,
        dateStr: weekDates[idx],
        lunchRecipeId: row.lunch_recipe_id || null,
        dinnerRecipeId: row.dinner_recipe_id || null,
        customLunch: row.custom_lunch || '',
        customDinner: row.custom_dinner || '',
        dinnerServings: getDefaultServings(),
        lunchServings: 2,
      });
    });
  }

  try {
    if (migrated.length > 0) {
      const { error } = await supabase.from('meal_plans').upsert(
        migrated.map((m) => ({
          id: mealPlanRowId(householdId, m.dateStr as string),
          household_id: householdId,
          day_name: m.dayName,
          lunch_recipe_id: m.lunchRecipeId || null,
          dinner_recipe_id: m.dinnerRecipeId || null,
          custom_lunch: m.customLunch || '',
          custom_dinner: m.customDinner || '',
          updated_at: new Date().toISOString(),
        }))
      );
      if (error) {
        console.warn('Failed to move old meal plan rows:', error);
        return migrated;
      }
    }
    await supabase.from('meal_plans').delete().in('id', legacy.map((r) => r.id));
  } catch (err) {
    console.warn('Failed to move old meal plan rows:', err);
  }
  return migrated;
}
