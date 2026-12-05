import React from 'react';
import { X } from 'lucide-react';
import { formatRecipeTitle } from '../../../utils/formatters';
import { addDaysISO, todayISO } from '../../../utils/mealPlanDates';
import type { Recipe, MealPlanDay } from '../../../types/recipe';
import { upcomingDayLabel } from './dayLabel';

export interface AddToDaySheetProps {
  setShowMealPlanPicker: React.Dispatch<React.SetStateAction<boolean>>;
  setMealPlanMealType: React.Dispatch<React.SetStateAction<'dinner' | 'lunch'>>;
  mealPlanMealType: 'dinner' | 'lunch';
  recipe: Recipe;
  getMealPlanForDate: (dateStr: string) => MealPlanDay | undefined;
  recipes: Recipe[];
  handleAddToDay: (dateStr: string) => void;
}

export function AddToDaySheet({ setShowMealPlanPicker, setMealPlanMealType, mealPlanMealType, recipe, getMealPlanForDate, recipes, handleAddToDay }: AddToDaySheetProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in font-sans">
      <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl space-y-4 max-h-[85vh] overflow-y-auto">
        <div className="flex items-center justify-between">
          <h3 className="font-serif font-bold text-lg text-stone-900">
            Lägg till i planeraren
          </h3>
          <button
            type="button"
            onClick={() => setShowMealPlanPicker(false)}
            className="w-10 h-10 rounded-full bg-[#FCFAF5] flex items-center justify-center text-stone-600 hover:text-stone-900 transition-colors touch-manipulation"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="flex rounded-2xl bg-[#FCFAF5] border border-[#EBE7DF] p-1">
          <button
            type="button"
            onClick={() => setMealPlanMealType('dinner')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl flex items-center justify-center transition-all ${
              mealPlanMealType === 'dinner'
                ? 'bg-[#284235] text-white shadow-2xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Middag
          </button>
          <button
            type="button"
            onClick={() => setMealPlanMealType('lunch')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl flex items-center justify-center transition-all ${
              mealPlanMealType === 'lunch'
                ? 'bg-[#284235] text-white shadow-2xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Lunch
          </button>
        </div>

        <p className="text-xs text-stone-500">
          Välj dag för {formatRecipeTitle(recipe.title)}.
        </p>

        <div className="grid grid-cols-1 gap-2">
          {Array.from({ length: 7 }, (_, i) => addDaysISO(todayISO(), i)).map((dateStr) => {
            const planned = getMealPlanForDate(dateStr);
            const plannedId = mealPlanMealType === 'dinner' ? planned?.dinnerRecipeId : planned?.lunchRecipeId;
            const plannedCustom = mealPlanMealType === 'dinner' ? planned?.customDinner : planned?.customLunch;
            const plannedRecipe = plannedId ? recipes.find((r) => r.id === plannedId) : undefined;
            const plannedText = plannedRecipe ? formatRecipeTitle(plannedRecipe.title) : plannedCustom?.trim();
            return (
              <button
                key={dateStr}
                type="button"
                onClick={() => handleAddToDay(dateStr)}
                className="py-2.5 px-4 rounded-2xl border border-[#EBE7DF] hover:border-[#284235] hover:bg-emerald-50/40 text-left text-sm text-stone-900 flex items-center justify-between gap-3 transition-colors touch-manipulation"
                style={{ minHeight: '52px' }}
              >
                <span className="font-semibold shrink-0">{upcomingDayLabel(dateStr)}</span>
                <span className="text-xs text-stone-500 truncate">
                  {plannedText ? `Ersätter ${plannedText}` : 'Ledig'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
