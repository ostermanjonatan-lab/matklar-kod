import { normalizeCoverFocus } from '../utils/coverFocus';
/**
 * Pure helpers for the app's data: cleaning up saved recipes and building the meal plan week.
 * They hold no state, so they are kept apart from RecipeContext.
 */
import { getDefaultServings } from '../utils/defaultServings';
import { withBreadCategory } from '../utils/categoryDetector';
import { hasCoverImage } from '../utils/coverImage';
import { cleanLeadingStepNumber, recipeMinutes } from '../utils/formatters';
import { estimateDifficulty, isRecipeDifficulty } from '../utils/recipeDifficulty';
import type { Recipe, MealPlanDay } from '../types/recipe';
import { cleanDinnerExtras } from '../utils/dinnerExtras';
import { getRecipeSubcategories } from '../types/recipe';
import { WEEKDAY_NAMES, dayNameForDate, getWeekDates, getWeekStart, isISODate } from '../utils/mealPlanDates';
import { repairIngredient, isCommonPantryStaple, resolveSavedAisle } from '../utils/ingredientParser';

// Auto-repair known broken or duplicate images for starter demo recipes
const STARTER_IMAGE_FIXES: Record<string, string> = {
  'rec-9': 'https://images.unsplash.com/photo-1546549032-9571cd6b27df?auto=format&fit=crop&w=1200&q=80',
  'rec-18': 'https://images.unsplash.com/photo-1534604973900-c43ab4c2e0ab?auto=format&fit=crop&w=1200&q=80',
  'rec-20': 'https://images.unsplash.com/photo-1625944525533-473f1a3d54e7?auto=format&fit=crop&w=1200&q=80',
  'rec-21': 'https://images.unsplash.com/photo-1592417817098-8f3d6910985a?auto=format&fit=crop&w=1200&q=80',
};

export function hasMeal(d: MealPlanDay): boolean {
  return Boolean(
    d.dinnerRecipeId || d.lunchRecipeId || d.customDinner?.trim() || d.customLunch?.trim() || d.dinnerExtras?.length
  );
}

export function emptyPlanDay(dateStr: string): MealPlanDay {
  return {
    dayName: dayNameForDate(dateStr),
    dateStr,
    dinnerRecipeId: null,
    dinnerServings: getDefaultServings(),
    lunchRecipeId: null,
    lunchServings: 2,
    customDinner: '',
    customLunch: '',
    dinnerExtras: [],
  };
}


/**
 * Cleans the stored meal plan. Every day has a date. Days saved by older versions only have a
 * weekday name; they are placed in the current week, unless that date already has its own entry.
 * Days without any meal are dropped, and recipe ids that no longer exist are removed.
 */
export function normalizeMealPlan(
  rawPlan: MealPlanDay[] | null | undefined,
  currentRecipes?: Recipe[]
): MealPlanDay[] {
  const recipeIdSet = currentRecipes ? new Set(currentRecipes.map((r) => r.id)) : null;
  const list = Array.isArray(rawPlan) ? rawPlan.filter(Boolean) : [];
  const currentWeek = getWeekDates(getWeekStart());
  const byDate = new Map<string, MealPlanDay>();

  list.forEach((d) => {
    if (isISODate(d.dateStr)) byDate.set(d.dateStr, d);
  });
  list.forEach((d) => {
    if (isISODate(d.dateStr)) return;
    const idx = WEEKDAY_NAMES.indexOf(d.dayName);
    if (idx === -1) return;
    const date = currentWeek[idx];
    if (!byDate.has(date)) byDate.set(date, { ...d, dateStr: date });
  });

  const cleanId = (id?: string | null) => (id ? (recipeIdSet ? (recipeIdSet.has(id) ? id : null) : id) : null);

  return Array.from(byDate.entries())
    .map(([dateStr, d]) => {
      const dinnerRecipeId = cleanId(d.dinnerRecipeId);
      // The dishes served with a dinner go when the dinner does (its recipe deleted)
      const hasDinner = Boolean(dinnerRecipeId || d.customDinner?.trim());
      return {
      dayName: dayNameForDate(dateStr),
      dateStr,
      dinnerRecipeId,
      dinnerServings: d.dinnerServings && d.dinnerServings > 0 ? d.dinnerServings : getDefaultServings(),
      lunchRecipeId: cleanId(d.lunchRecipeId),
      lunchServings: d.lunchServings && d.lunchServings > 0 ? d.lunchServings : 2,
      customDinner: d.customDinner || '',
      customLunch: d.customLunch || '',
      // Only with a meal written in words
      ...(d.customDinner?.trim() && d.customDinnerSubcategories?.length ? { customDinnerSubcategories: d.customDinnerSubcategories } : {}),
      ...(d.customLunch?.trim() && d.customLunchSubcategories?.length ? { customLunchSubcategories: d.customLunchSubcategories } : {}),
      dinnerExtras: hasDinner ? cleanDinnerExtras(d.dinnerExtras, recipeIdSet ? (id) => recipeIdSet.has(id) : undefined) : [],
      };
    })
    .filter(hasMeal)
    .sort((x, y) => x.dateStr.localeCompare(y.dateStr));
}

/** The seven days of a week, with empty days filled in. */
export function buildWeek(plan: MealPlanDay[], weekStart: string): MealPlanDay[] {
  return getWeekDates(weekStart).map((date) => plan.find((d) => d.dateStr === date) || emptyPlanDay(date));
}

export function sanitizeRecipe(recipe: Recipe): Recipe {
  // Bread saved under Frukost is shown under its own category Bröd
  const { category, subcategories: clean } = withBreadCategory(recipe, getRecipeSubcategories(recipe));
  const cleanIngredients = (recipe.ingredients || []).map(repairIngredient).map((ing) => ({
    ...ing,
    aisle: resolveSavedAisle(ing.name, ing.aisle),
    isPantryStaple: isCommonPantryStaple(ing.name),
  }));

  // A single Tillagningstid: prepTimeMinutes is always 0
  const cookingTime = recipeMinutes(recipe);

  // Starter recipes whose image address was wrong in earlier versions
  let coverImageUrl = recipe.coverImageUrl;
  if (recipe.id && STARTER_IMAGE_FIXES[recipe.id]) {
    if (recipe.id === 'rec-9' && (coverImageUrl?.includes('1621996346565-e3d5d6281691') || !coverImageUrl)) {
      coverImageUrl = STARTER_IMAGE_FIXES['rec-9'];
    } else if (recipe.id === 'rec-21' && (coverImageUrl?.includes('1592417817098-8f3d6910985c') || !coverImageUrl)) {
      coverImageUrl = STARTER_IMAGE_FIXES['rec-21'];
    } else if (recipe.id === 'rec-20' && coverImageUrl?.includes('1551183053-bf91a1d81141')) {
      coverImageUrl = STARTER_IMAGE_FIXES['rec-20'];
    } else if (recipe.id === 'rec-18' && coverImageUrl?.includes('1519708227418-c8fd9a32b7a2')) {
      coverImageUrl = STARTER_IMAGE_FIXES['rec-18'];
    }
  }

  // Also catch broken Unsplash hashes directly regardless of recipe ID
  if (coverImageUrl?.includes('1621996346565-e3d5d6281691')) {
    coverImageUrl = STARTER_IMAGE_FIXES['rec-9'];
  } else if (coverImageUrl?.includes('1592417817098-8f3d6910985c')) {
    coverImageUrl = STARTER_IMAGE_FIXES['rec-21'];
  }

  return {
    ...recipe,
    // No picture is saved as none, and shown as the grey Ingen bild vald box. The photo of a
    // photographed recipe used to become its picture, which looked odd, so it is dropped too.
    coverImageUrl: hasCoverImage(coverImageUrl) && coverImageUrl !== recipe.recipeDocumentUrl ? coverImageUrl : '',
    coverFocus: normalizeCoverFocus(recipe.coverFocus),
    category,
    subcategories: clean,
    subcategory: clean.join(', '),
    ingredients: cleanIngredients,
    // Steps saved with their own number ("1. Förbered ..." behind an invisible character) are
    // shown with the app's number only
    instructions: (recipe.instructions || []).map((inst) => ({ ...inst, text: cleanLeadingStepNumber(inst.text) })),
    prepTimeMinutes: 0,
    cookTimeMinutes: cookingTime,
    // No difficulty chosen: the app makes a guess, which can be changed when editing
    difficulty: isRecipeDifficulty(recipe.difficulty)
      ? recipe.difficulty
      : estimateDifficulty({ ...recipe, ingredients: cleanIngredients, cookTimeMinutes: cookingTime }),
  };
}
