/** A recipe as it is read from a web page, before it is put in the form. */
import type { Ingredient, Instruction, RecipeCategory } from '../../types/recipe';
import type { PageNutrition } from '../../utils/nutrition';

export interface ScrapedRecipe {
  title: string;
  description: string;
  coverImageUrl: string;
  servings: number;
  category: RecipeCategory;
  subcategory: string;
  subcategories?: string[];
  prepTimeMinutes?: number;
  cookTimeMinutes?: number;
  /** 1 = lätt, 2 = medel, 3 = svår, when the page says so */
  difficulty?: 1 | 2 | 3;
  ingredients: Ingredient[];
  instructions: Instruction[];
  sourceUrl: string;
  engineUsed?: string;
  /** Nutrition as the page gives it, per portion or per 100 g */
  nutrition?: PageNutrition;
}
