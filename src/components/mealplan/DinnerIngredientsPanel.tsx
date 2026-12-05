import { ChefHat, ArrowRight } from 'lucide-react';
import { scaleIngredientAmount, formatAmount } from '../../utils/formatters';
import type { MealPlanDay, Recipe } from '../../types/recipe';

export interface DinnerIngredientsPanelProps {
  activeDayData: MealPlanDay;
  defaultServings: number;
  dinnerRecipe: Recipe;
  openRecipeDetail: (recipe: Recipe) => void;
}

export function DinnerIngredientsPanel({ activeDayData, defaultServings, dinnerRecipe, openRecipeDetail }: DinnerIngredientsPanelProps) {
  return (
    <div className="hidden md:block bg-white rounded-3xl border border-[#EBE7DF] p-4 shadow-xs">
      <div className="flex items-center justify-between mb-3 pb-2 border-b border-[#EBE7DF]">
        <div className="flex items-center gap-2">
          <ChefHat className="w-4 h-4 text-emerald-800" />
          <h4 className="font-serif font-bold text-sm text-stone-900">
            Ingredienser för {activeDayData.dinnerServings || defaultServings} portioner
          </h4>
          <span className="text-[11px] text-stone-400">
            ({dinnerRecipe.ingredients.length} st)
          </span>
        </div>

        <button
          type="button"
          onClick={() => openRecipeDetail(dinnerRecipe)}
          className="text-xs font-bold text-[#284235] hover:underline flex items-center gap-1 cursor-pointer"
        >
          <span>Öppna recept</span>
          <ArrowRight className="w-3 h-3" />
        </button>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-3 gap-2">
        {dinnerRecipe.ingredients.map((ing, i) => {
          const scaledAmount = scaleIngredientAmount(
            ing.amount,
            dinnerRecipe.servings,
            activeDayData.dinnerServings || defaultServings
          );
          return (
            <div
              key={i}
              className="flex items-center gap-1.5 text-xs text-stone-700 bg-[#FCFAF5] border border-[#EBE7DF]/80 rounded-xl px-2.5 py-1.5"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 shrink-0" />
              <span className="font-bold text-stone-900 shrink-0">
                {formatAmount(scaledAmount)} {ing.unit}
              </span>
              <span className="truncate text-stone-600">{ing.name}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
