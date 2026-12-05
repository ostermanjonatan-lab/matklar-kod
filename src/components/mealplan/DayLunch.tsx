import { Trash2, Utensils, Minus, Plus } from 'lucide-react';
import { FadeImage } from '../layout/FadeImage';
import { coverFocusStyle } from '../../utils/coverFocus';
import { formatRecipeTitle } from '../../utils/formatters';
import { categoryLabel } from '../../data/categories';
import { parseLeftoverLunch } from '../../utils/leftovers';
import { LunchboxIcon } from '../icons/LunchboxIcon';
import { CustomMealImage } from './CustomMealImage';
import type { Recipe, MealPlanDay } from '../../types/recipe';

export interface DayLunchProps {
  lunchRecipe: Recipe | undefined;
  activeDayData: MealPlanDay;
  handleClearMeal: (dayName: MealPlanDay['dayName'], mealType: 'lunch' | 'dinner') => void;
  activeDayName: 'Måndag' | 'Tisdag' | 'Onsdag' | 'Torsdag' | 'Fredag' | 'Lördag' | 'Söndag';
  openRecipeDetail: (recipe: Recipe) => void;
  isInList: (day: MealPlanDay['dayName'], meal: 'dinner' | 'lunch', recipeId?: string | null) => boolean;
  openPickerModal: (dayName: MealPlanDay['dayName'], mealType: 'lunch' | 'dinner') => void;
  setMealPlanServings: (dayName: MealPlanDay['dayName'], mealType: 'lunch' | 'dinner', servings: number) => void;
  leftoverRecipe: (lunchDate: string, customLunch?: string | null) => Recipe | undefined;
  weekDates: string[];
  selectedDayIndex: number;
}

export function DayLunch({ lunchRecipe, activeDayData, handleClearMeal, activeDayName, openRecipeDetail, isInList, openPickerModal, setMealPlanServings, leftoverRecipe, weekDates, selectedDayIndex }: DayLunchProps) {
  return (
    <div className="px-1 space-y-2">
      {/* As high as the bin, so the row does not grow when a lunch is chosen */}
      <div className="flex items-center justify-between min-h-[36px]">
        <div className="text-stone-900 font-semibold text-sm">Lunch</div>

        {(lunchRecipe || activeDayData.customLunch?.trim()) && (
          <button
            type="button"
            onClick={() => handleClearMeal(activeDayName, 'lunch')}
            className="w-9 h-9 -mr-2 flex items-center justify-center text-stone-400 hover:text-rose-600 transition-colors touch-manipulation"
            aria-label="Ta bort lunch"
            title="Ta bort lunch"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        )}
      </div>

      {lunchRecipe ? (
        <div className="flex items-center justify-between gap-3 py-1 min-h-[64px]">
          <div
            onClick={() => openRecipeDetail(lunchRecipe)}
            className="flex items-center gap-3 min-w-0 flex-1 cursor-pointer group touch-manipulation"
          >
            <span className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 block">
              <FadeImage size="thumb" src={lunchRecipe.coverImageUrl} style={coverFocusStyle(lunchRecipe.coverFocus)} alt={lunchRecipe.title} className="absolute inset-0 w-full h-full object-cover" />
            </span>
            <div className="min-w-0 flex-1">
              <h4 className="font-serif font-bold text-sm leading-5 text-stone-900 truncate group-hover:text-emerald-900 transition-colors">
                {formatRecipeTitle(lunchRecipe.title)}
              </h4>
              <p className="text-[11px] text-stone-500">
                {categoryLabel(lunchRecipe.category)}
                {isInList(activeDayName, 'lunch', lunchRecipe.id) && ' · i inköpslistan'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => openPickerModal(activeDayName, 'lunch')}
              className="p-1.5 rounded-xl bg-white border border-[#EBE7DF] text-stone-600 hover:text-stone-900 transition-colors"
              title="Byt lunch"
            >
              <Utensils className="w-3.5 h-3.5" />
            </button>
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setMealPlanServings(
                    activeDayName,
                    'lunch',
                    Math.max(1, (activeDayData.lunchServings || 1) - 1)
                  )
                }
                className="w-7 h-7 rounded-xl bg-white border border-[#EBE7DF] flex items-center justify-center font-bold text-stone-700 active:scale-90 touch-manipulation"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="font-bold text-xs w-4 text-center tabular-nums">
                {activeDayData.lunchServings || 1}
              </span>
              <button
                type="button"
                onClick={() =>
                  setMealPlanServings(
                    activeDayName,
                    'lunch',
                    (activeDayData.lunchServings || 1) + 1
                  )
                }
                className="w-7 h-7 rounded-xl bg-white border border-[#EBE7DF] flex items-center justify-center font-bold text-stone-700 active:scale-90 touch-manipulation"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      ) : activeDayData.customLunch?.trim() ? (
        <div className="flex items-center justify-between gap-3 py-1 min-h-[64px]">
          <button
            type="button"
            onClick={() => openPickerModal(activeDayName, 'lunch')}
            className="flex items-center gap-3 min-w-0 flex-1 text-left touch-manipulation"
          >
            <span className="relative w-12 h-12 rounded-xl overflow-hidden shrink-0 block">
              {leftoverRecipe(weekDates[selectedDayIndex], activeDayData.customLunch) ? (
                <FadeImage
                  size="thumb"
                  src={leftoverRecipe(weekDates[selectedDayIndex], activeDayData.customLunch)!.coverImageUrl}
                  style={coverFocusStyle(leftoverRecipe(weekDates[selectedDayIndex], activeDayData.customLunch)!.coverFocus)}
                  alt=""
                  className="absolute inset-0 w-full h-full object-cover"
                />
              ) : parseLeftoverLunch(activeDayData.customLunch) ? (
                <span className="absolute inset-0 bg-stone-100 flex items-center justify-center">
                  <LunchboxIcon className="w-5 h-5 text-stone-400" />
                </span>
              ) : (
                <CustomMealImage name={activeDayData.customLunch.trim()} />
              )}
            </span>
            <div className="min-w-0 flex-1">
              <h4 className="font-serif font-bold text-base leading-5 text-stone-900 truncate">
                {parseLeftoverLunch(activeDayData.customLunch)?.title ?? activeDayData.customLunch}
              </h4>
              {parseLeftoverLunch(activeDayData.customLunch) && (
                <p className="text-xs text-stone-500">
                  Rester från middagen i {parseLeftoverLunch(activeDayData.customLunch)!.day}s
                </p>
              )}
            </div>
          </button>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() =>
                  setMealPlanServings(
                    activeDayName,
                    'lunch',
                    Math.max(1, (activeDayData.lunchServings || 1) - 1)
                  )
                }
                className="w-7 h-7 rounded-xl bg-white border border-[#EBE7DF] flex items-center justify-center font-bold text-stone-700 active:scale-90 touch-manipulation"
              >
                <Minus className="w-3 h-3" />
              </button>
              <span className="font-bold text-xs w-4 text-center tabular-nums">
                {activeDayData.lunchServings || 1}
              </span>
              <button
                type="button"
                onClick={() =>
                  setMealPlanServings(
                    activeDayName,
                    'lunch',
                    (activeDayData.lunchServings || 1) + 1
                  )
                }
                className="w-7 h-7 rounded-xl bg-white border border-[#EBE7DF] flex items-center justify-center font-bold text-stone-700 active:scale-90 touch-manipulation"
              >
                <Plus className="w-3 h-3" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* No lunch: the same shape as a chosen lunch, with a lunchbox where the photo goes */
        <div className="flex items-center justify-between gap-3 py-1 min-h-[64px]">
          <button
            type="button"
            onClick={() => openPickerModal(activeDayName, 'lunch')}
            className="flex items-center gap-3 min-w-0 flex-1 text-left touch-manipulation"
          >
            <span className="w-12 h-12 rounded-xl bg-stone-100 flex items-center justify-center shrink-0" aria-hidden="true">
              <LunchboxIcon className="w-6 h-6 text-stone-300" />
            </span>
            <span className="text-sm text-stone-500">Ingen lunch vald</span>
          </button>
          <button
            type="button"
            onClick={() => openPickerModal(activeDayName, 'lunch')}
            className="shrink-0 whitespace-nowrap py-2 px-3.5 rounded-2xl bg-[#284235] hover:bg-black text-xs font-bold text-white transition-all active:scale-95 touch-manipulation"
          >
            Välj lunch
          </button>
        </div>
      )}
    </div>
  );
}
