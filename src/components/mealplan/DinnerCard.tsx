import React from 'react';
import { DinnerImage } from './DinnerImage';
import { categoryLabel } from '../../data/categories';
import { Dices, Trash2, Clock, Users, Minus, Plus, Utensils, CookingPot } from 'lucide-react';
import { formatCookingTime, formatRecipeTitle } from '../../utils/formatters';
import { LunchboxIcon } from '../icons/LunchboxIcon';
import { dayNameForDate } from '../../utils/mealPlanDates';
import { DinnerExtras } from './DinnerExtras';
import type { MealPlanDay, Recipe } from '../../types/recipe';

export interface DinnerCardProps {
  dinnerRecipe: Recipe | undefined;
  openRecipeDetail: (recipe: Recipe) => void;
  extraRecipes: (day?: MealPlanDay) => Recipe[];
  activeDayData: MealPlanDay;
  isInList: (day: MealPlanDay['dayName'], meal: 'dinner' | 'lunch', recipeId?: string | null) => boolean;
  activeDayName: 'Måndag' | 'Tisdag' | 'Onsdag' | 'Torsdag' | 'Fredag' | 'Lördag' | 'Söndag';
  setRandomFor: React.Dispatch<React.SetStateAction<{ dayName: MealPlanDay['dayName']; mealType: 'lunch' | 'dinner'; } | null>>;
  handleClearMeal: (dayName: MealPlanDay['dayName'], mealType: 'lunch' | 'dinner') => void;
  leftoverLunchesFrom: (dinnerDate: string) => { date: string; servings: number; }[];
  weekDates: string[];
  selectedDayIndex: number;
  setMealPlanServings: (dayName: MealPlanDay['dayName'], mealType: 'lunch' | 'dinner', servings: number) => void;
  defaultServings: number;
  openPickerModal: (dayName: MealPlanDay['dayName'], mealType: 'lunch' | 'dinner') => void;
  recipes: Recipe[];
  openExtraPicker: (dayName: MealPlanDay['dayName']) => void;
  removeDinnerExtra: (dateStr: string, recipeId: string) => void;
  setDinnerExtraServings: (dateStr: string, recipeId: string, servings: number) => void;
}

export function DinnerCard({ dinnerRecipe, openRecipeDetail, extraRecipes, activeDayData, isInList, activeDayName, setRandomFor, handleClearMeal, leftoverLunchesFrom, weekDates, selectedDayIndex, setMealPlanServings, defaultServings, openPickerModal, recipes, openExtraPicker, removeDinnerExtra, setDinnerExtraServings }: DinnerCardProps) {
  return (
    <div className="bg-white rounded-3xl border border-[#EBE7DF] shadow-md overflow-hidden transition-all">
      {dinnerRecipe ? (
        <div>
          <div
            onClick={() => openRecipeDetail(dinnerRecipe)}
            className="relative aspect-16/10 rounded-t-3xl overflow-hidden cursor-pointer group touch-manipulation"
          >
            <DinnerImage
              priority
              recipe={dinnerRecipe}
              extras={extraRecipes(activeDayData as MealPlanDay)}
              onSelectExtra={openRecipeDetail}
              className="group-hover:scale-105"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/35 via-45% to-black/20" />

            <div className="absolute top-3 left-3 right-3 flex items-center justify-between text-white z-10">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="bg-white/95 text-stone-900 text-[11px] font-bold px-2.5 py-1 rounded-full shadow-xs">
                  {isInList(activeDayName, 'dinner', dinnerRecipe.id) ? 'Middag · i inköpslistan' : 'Middag'}
                </span>
                {dinnerRecipe.category && dinnerRecipe.category !== 'Middag' && (
                  <span className="bg-black/60 backdrop-blur-md text-white text-[11px] font-semibold px-2.5 py-1 rounded-full border border-white/20 shadow-xs">
                    {categoryLabel(dinnerRecipe.category)}
                  </span>
                )}
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setRandomFor({ dayName: activeDayName, mealType: 'dinner' });
                  }}
                  className="w-8 h-8 rounded-full bg-black/50 backdrop-blur-md text-white hover:bg-black/70 flex items-center justify-center active:scale-90 transition-all touch-manipulation"
                  title="Slumpa annan middag för denna dag"
                >
                  <Dices className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleClearMeal(activeDayName, 'dinner');
                  }}
                  className="w-8 h-8 rounded-full bg-black/50 backdrop-blur-md text-white hover:bg-rose-600/90 flex items-center justify-center active:scale-90 transition-all touch-manipulation"
                  title="Ta bort middag"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="absolute bottom-3.5 left-3.5 right-3.5 text-white">
              <div className="flex items-center gap-2 text-xs text-stone-200 mb-1 font-medium drop-shadow-xs">
                <span className="flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-emerald-300" />
                  <span>
                    {formatCookingTime(
                      dinnerRecipe.prepTimeMinutes,
                      dinnerRecipe.cookTimeMinutes
                    )}
                  </span>
                </span>
              </div>
              <h3 className="font-serif font-bold text-xl leading-snug drop-shadow-md text-white">
                {formatRecipeTitle(dinnerRecipe.title)}
              </h3>
            </div>
          </div>

          {/* Interactive Controls below Dinner Banner */}
          <div className="p-3.5 space-y-2.5 bg-white">
            {(() => {
              const lunches = leftoverLunchesFrom(weekDates[selectedDayIndex]);
              if (lunches.length === 0) return null;
              return (
                <p className="text-xs text-stone-500 flex items-center gap-1.5 order-last">
                  <LunchboxIcon className="w-3.5 h-3.5 shrink-0" />
                  {lunches
                    .map((l) => `${l.servings} ${l.servings === 1 ? 'portion' : 'portioner'} till lunch ${dayNameForDate(l.date).toLowerCase()}`)
                    .join(', ')}
                  , räknas med i inköpslistan
                </p>
              );
            })()}
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 min-[380px]:gap-2 min-w-0 bg-[#FCFAF5] border border-[#EBE7DF] rounded-2xl pl-2.5 pr-1.5 min-[380px]:px-3 py-1.5">
                <Users className="w-4 h-4 text-stone-500 shrink-0 sm:hidden" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only text-xs font-semibold text-stone-700">Portioner</span>
                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      setMealPlanServings(
                        activeDayName,
                        'dinner',
                        Math.max(1, (activeDayData.dinnerServings || defaultServings) - 1)
                      )
                    }
                    className="w-7 h-7 rounded-xl bg-white border border-[#EBE7DF] flex items-center justify-center font-bold text-stone-700 active:scale-90 touch-manipulation shadow-2xs"
                    aria-label="Minska portioner"
                  >
                    <Minus className="w-3 h-3" />
                  </button>
                  <span className="font-bold text-sm w-5 text-center tabular-nums text-stone-900">
                    {activeDayData.dinnerServings || defaultServings}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      setMealPlanServings(
                        activeDayName,
                        'dinner',
                        (activeDayData.dinnerServings || defaultServings) + 1
                      )
                    }
                    className="w-7 h-7 rounded-xl bg-white border border-[#EBE7DF] flex items-center justify-center font-bold text-stone-700 active:scale-90 touch-manipulation shadow-2xs"
                    aria-label="Öka portioner"
                  >
                    <Plus className="w-3 h-3" />
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => openPickerModal(activeDayName, 'dinner')}
                className="shrink-0 whitespace-nowrap py-2 px-3 rounded-2xl bg-[#FCFAF5] hover:bg-stone-100 border border-[#EBE7DF] text-xs font-bold text-[#284235] flex items-center gap-1.5 transition-all active:scale-95 touch-manipulation"
              >
                <Utensils className="w-3.5 h-3.5" />
                <span>Byt rätt</span>
              </button>
            </div>
          </div>
        </div>
      ) : activeDayData.customDinner?.trim() ? (
        /* Own meal: the same shape as a recipe, grey with an icon that fits the meal and its name */
        <div>
          <div
            onClick={() => openPickerModal(activeDayName, 'dinner')}
            className="relative aspect-16/10 rounded-t-3xl overflow-hidden cursor-pointer touch-manipulation"
          >
            <DinnerImage
              custom={activeDayData.customDinner.trim()}
              extras={extraRecipes(activeDayData as MealPlanDay)}
              onSelectExtra={openRecipeDetail}
            />

            <div className="absolute top-3 left-3 right-3 flex items-center justify-between z-10">
              <span className="bg-white/95 text-stone-900 text-[11px] font-bold px-2.5 py-1 rounded-full shadow-xs">
                Middag
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  handleClearMeal(activeDayName, 'dinner');
                }}
                className="w-8 h-8 rounded-full bg-white text-stone-700 hover:text-rose-600 flex items-center justify-center active:scale-90 transition-all touch-manipulation shadow-xs"
                title="Ta bort middag"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>

          <div className="p-3.5 bg-white flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 min-[380px]:gap-2 min-w-0 bg-[#FCFAF5] border border-[#EBE7DF] rounded-2xl pl-2.5 pr-1.5 min-[380px]:px-3 py-1.5">
              <Users className="w-4 h-4 text-stone-500 shrink-0 sm:hidden" aria-hidden="true" />
                <span className="sr-only sm:not-sr-only text-xs font-semibold text-stone-700">Portioner</span>
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() =>
                    setMealPlanServings(
                      activeDayName,
                      'dinner',
                      Math.max(1, (activeDayData.dinnerServings || defaultServings) - 1)
                    )
                  }
                  className="w-7 h-7 rounded-xl bg-white border border-[#EBE7DF] flex items-center justify-center font-bold text-stone-700 active:scale-90 touch-manipulation shadow-2xs"
                  aria-label="Minska portioner"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="font-bold text-sm w-5 text-center tabular-nums text-stone-900">
                  {activeDayData.dinnerServings || defaultServings}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    setMealPlanServings(
                      activeDayName,
                      'dinner',
                      (activeDayData.dinnerServings || defaultServings) + 1
                    )
                  }
                  className="w-7 h-7 rounded-xl bg-white border border-[#EBE7DF] flex items-center justify-center font-bold text-stone-700 active:scale-90 touch-manipulation shadow-2xs"
                  aria-label="Öka portioner"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => openPickerModal(activeDayName, 'dinner')}
              className="shrink-0 whitespace-nowrap py-2 px-3.5 rounded-2xl bg-[#FCFAF5] hover:bg-stone-100 border border-[#EBE7DF] text-xs font-bold text-[#284235] flex items-center gap-1.5 transition-all active:scale-95 touch-manipulation"
            >
              <Utensils className="w-3.5 h-3.5" />
              <span>Ändra</span>
            </button>
          </div>
        </div>
      ) : (
        /* Empty state for Dinner: the same shape as a chosen dinner, so Slumpa, the button
           for choosing and everything below stay in the same place */
        <div>
          <div
            onClick={() => openPickerModal(activeDayName, 'dinner')}
            className="relative aspect-16/10 rounded-t-3xl overflow-hidden bg-stone-100 cursor-pointer touch-manipulation"
          >
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between">
              <span className="bg-white text-stone-900 text-[11px] font-bold px-2.5 py-1 rounded-full shadow-xs">
                Middag
              </span>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setRandomFor({ dayName: activeDayName, mealType: 'dinner' });
                }}
                className="w-8 h-8 rounded-full bg-white text-stone-700 hover:bg-stone-50 flex items-center justify-center active:scale-90 transition-all touch-manipulation shadow-xs"
                aria-label="Slumpa middag"
                title="Slumpa middag för denna dag"
              >
                <Dices className="w-4 h-4" />
              </button>
            </div>
            {/* A pot in the middle and a short line: nothing chosen yet */}
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 pointer-events-none">
              <CookingPot className="w-14 h-14 text-stone-300 stroke-[1.25]" aria-hidden="true" />
              <span className="text-sm text-stone-500">Ingen middag vald</span>
            </div>
          </div>

          <div className="p-3.5 bg-white">
            <div className="flex items-center justify-end gap-2 min-h-[42px]">
              <button
                type="button"
                onClick={() => openPickerModal(activeDayName, 'dinner')}
                className="shrink-0 whitespace-nowrap py-2 px-3.5 rounded-2xl bg-[#284235] hover:bg-black text-xs font-bold text-white flex items-center gap-1.5 transition-all active:scale-95 touch-manipulation"
              >
                <Utensils className="w-3.5 h-3.5" />
                <span>Välj middag</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* The dishes served with the dinner, like dips to baked potatoes */}
      {(dinnerRecipe || activeDayData.customDinner?.trim()) && (
        <DinnerExtras
          extras={activeDayData.dinnerExtras || []}
          recipes={recipes}
          onOpen={openRecipeDetail}
          onAdd={() => openExtraPicker(activeDayName)}
          onRemove={(id) => removeDinnerExtra(weekDates[selectedDayIndex], id)}
          onServings={(id, n) => setDinnerExtraServings(weekDates[selectedDayIndex], id, n)}
          isInList={(id) => isInList(activeDayName, 'dinner', id)}
        />
      )}
    </div>
  );
}
