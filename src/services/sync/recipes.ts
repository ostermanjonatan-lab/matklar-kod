/** Recipes in Supabase. */
import { withBreadCategory } from '../../utils/categoryDetector';
import { cleanLeadingStepNumber, recipeMinutes } from '../../utils/formatters';
import { getSupabase } from '../supabaseClient';
import type { Recipe } from '../../types/recipe';
import { splitDifficultyTag, withDifficultyTag, estimateDifficulty } from '../../utils/recipeDifficulty';
import { splitNutritionTag, withNutritionTag, splitProductTags, withProductTags } from '../../utils/nutrition';
import { splitCoverFocusTag, withCoverFocusTag } from '../../utils/coverFocus';
import { getRecipeSubcategories } from '../../types/recipe';
import { repairIngredient, isCommonPantryStaple } from '../../utils/ingredientParser';

/**
 * Maps Supabase row to local Recipe object
 */
export function mapRowToRecipe(row: any): Recipe {
  const readSubcategories = getRecipeSubcategories({
    title: row.title,
    description: row.description,
    notes: row.notes,
    subcategory: row.subcategory,
    subcategories: row.subcategories,
  });
  // Bread saved under Frukost is shown under its own category Bröd
  const { category, subcategories } = withBreadCategory({ category: row.category || 'Middag', title: row.title }, readSubcategories);

  return {
    id: row.id,
    householdId: row.household_id,
    title: row.title || 'Recept',
    description: row.description || '',
    coverImageUrl: row.cover_image_url || '',
    recipeDocumentUrl: row.recipe_document_url || undefined,
    sourceUrl: row.source_url || undefined,
    sourceType: row.source_type || 'manual',
    servings: row.servings || 4,
    category,
    subcategory: category !== (row.category || 'Middag') ? subcategories.join(', ') : row.subcategory || (subcategories.join(', ') || ''),
    subcategories: subcategories.length > 0 ? subcategories : (row.subcategory ? [row.subcategory] : []),
    rating: row.rating ?? 5,
    isFavorite: Boolean(row.is_favorite),
    notes: row.notes || '',
    // Whether something is a staple is worked out again, so a change in the rules reaches old recipes
    ingredients: Array.isArray(row.ingredients)
      ? row.ingredients.map((ing: any) => repairIngredient({ ...ing, name: ing?.name || '' })).map((ing: any) => ({ ...ing, isPantryStaple: isCommonPantryStaple(ing?.name || '') }))
      : [],
    instructions: Array.isArray(row.instructions)
      ? row.instructions.map((inst: any) => ({ ...inst, text: cleanLeadingStepNumber(inst?.text || '') }))
      : [],
    prepTimeMinutes: 0,
    cookTimeMinutes: Number(row.cook_time_minutes) > 0 ? Number(row.cook_time_minutes) : (Number(row.prep_time_minutes) || 30),
    // The difficulty is kept as a hidden tag, see utils/recipeDifficulty.ts
    tags: splitCoverFocusTag(splitProductTags(splitNutritionTag(splitDifficultyTag(row.tags).tags).tags).tags).tags,
    // Where the picture is placed in its boxes, see utils/coverFocus.ts
    coverFocus: splitCoverFocusTag(row.tags).coverFocus,
    productLinks: splitProductTags(splitNutritionTag(splitDifficultyTag(row.tags).tags).tags).products,
    // The web page's nutrition is kept as a hidden tag too, see utils/nutrition.ts
    pageNutrition: splitNutritionTag(splitDifficultyTag(row.tags).tags).nutrition,
    difficulty:
      splitDifficultyTag(row.tags).difficulty ??
      estimateDifficulty({
        title: row.title,
        ingredients: Array.isArray(row.ingredients)
          ? row.ingredients.map((ing: any) => ({ name: ing?.name || '', isPantryStaple: isCommonPantryStaple(ing?.name || '') }))
          : [],
        instructions: Array.isArray(row.instructions) ? row.instructions : [],
        cookTimeMinutes: Number(row.cook_time_minutes) || 0,
      }),
    createdAt: row.created_at || undefined,
    updatedAt: row.updated_at || undefined,
  };
}

/**
 * Pushes a recipe update to Supabase
 */
export async function pushRecipeToSupabase(recipe: Recipe, householdId: string) {
  const supabase = getSupabase();
  if (!supabase) return;

  const subcategoryStr =
    Array.isArray(recipe.subcategories) && recipe.subcategories.length > 0
      ? recipe.subcategories.join(', ')
      : recipe.subcategory || '';

  try {
    await supabase.from('recipes').upsert({
      id: recipe.id,
      household_id: householdId,
      title: recipe.title,
      description: recipe.description || '',
      cover_image_url: recipe.coverImageUrl || '',
      recipe_document_url: recipe.recipeDocumentUrl || null,
      source_url: recipe.sourceUrl || null,
      source_type: recipe.sourceType || 'manual',
      servings: recipe.servings || 4,
      category: recipe.category || 'Middag',
      subcategory: subcategoryStr,
      rating: recipe.rating ?? 5,
      is_favorite: Boolean(recipe.isFavorite),
      notes: recipe.notes || '',
      ingredients: recipe.ingredients || [],
      instructions: recipe.instructions || [],
      prep_time_minutes: 0,
      cook_time_minutes: recipeMinutes(recipe) || 30,
      tags: withCoverFocusTag(withProductTags(withNutritionTag(withDifficultyTag(recipe.tags, recipe.difficulty), recipe.pageNutrition), recipe.productLinks), recipe.coverFocus),
      created_at: recipe.createdAt || new Date().toISOString(),
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Failed to push recipe to Supabase:', err);
  }
}

/**
 * Deletes a recipe from Supabase
 */
export async function deleteRecipeFromSupabase(recipeId: string): Promise<boolean> {
  const supabase = getSupabase();
  if (!supabase) return false;

  try {
    const { error } = await supabase.from('recipes').delete().eq('id', recipeId);
    if (error) {
      console.error('Failed to delete recipe from Supabase:', error);
      return false;
    }
    return true;
  } catch (err) {
    console.error('Failed to delete recipe from Supabase:', err);
    return false;
  }
}
