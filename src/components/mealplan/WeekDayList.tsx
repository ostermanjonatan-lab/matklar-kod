import React from 'react';
import { WEEKDAY_NAMES, formatDayMonth } from '../../utils/mealPlanDates';
import { DinnerImage } from './DinnerImage';
import { LunchboxIcon } from '../icons/LunchboxIcon';
import { formatRecipeTitle, formatCookingTime } from '../../utils/formatters';
import { ChevronRight } from 'lucide-react';
import type { MealPlanDay, Recipe } from '../../types/recipe';

export interface WeekDayListProps {
  plannedDinnerCount: number;
  selectedDayIndex: number;
  todayIndex: number;
  mealPlan: MealPlanDay[];
  recipes: Recipe[];
  setSelectedDayIndex: React.Dispatch<React.SetStateAction<number>>;
  extraRecipes: (day?: MealPlanDay) => Recipe[];
  weekDates: string[];
  extrasTitle: (day?: MealPlanDay) => string;
  defaultServings: number;
}

export function WeekDayList({ plannedDinnerCount, selectedDayIndex, todayIndex, mealPlan, recipes, setSelectedDayIndex, extraRecipes, weekDates, extrasTitle, defaultServings }: WeekDayListProps) {
  return (
    <div className="hidden md:block w-72 lg:w-80 xl:w-96 shrink-0 sticky top-6 space-y-2.5">
      <div className="flex items-center justify-between px-1 mb-1">
        <span className="font-serif font-bold text-base text-stone-900">
          Veckans menyer
        </span>
        <span className="text-xs text-stone-500">
          {plannedDinnerCount} av 7 middagar
        </span>
      </div>

      <div className="space-y-1.5">
        {WEEKDAY_NAMES.map((day, idx) => {
          const isSelected = idx === selectedDayIndex;
          const isToday = idx === todayIndex;
          const dayData = mealPlan.find((d) => d.dayName === day);
          const recipe = recipes.find((r) => r.id === dayData?.dinnerRecipeId);
          const lunchRec = recipes.find((r) => r.id === dayData?.lunchRecipeId);
          const hasCustomDinner = Boolean(dayData?.customDinner?.trim());
          const hasCustomLunch = Boolean(dayData?.customLunch?.trim());
          const hasLunch = Boolean(lunchRec || hasCustomLunch);
          const hasDinner = Boolean(recipe || hasCustomDinner);

          return (
            <div
              key={day}
              onClick={() => setSelectedDayIndex(idx)}
              className={`group w-full p-2.5 rounded-2xl border transition-all text-left flex items-center gap-3 cursor-pointer select-none ${
                isSelected
                  ? 'bg-white border-[#284235] ring-2 ring-[#284235]/20 shadow-sm'
                  : 'bg-white/80 hover:bg-white border-[#EBE7DF] hover:border-stone-300'
              }`}
            >
              <div
                className={`relative w-12 h-12 rounded-xl overflow-hidden shrink-0 flex items-center justify-center transition-all ${
                  hasDinner
                    ? 'border border-[#EBE7DF] shadow-2xs'
                    : 'border-2 border-dashed border-stone-200 bg-stone-50 text-stone-400'
                }`}
              >
                {hasDinner ? (
                  <DinnerImage recipe={recipe} custom={dayData?.customDinner?.trim()} extras={extraRecipes(dayData)} max={4} size="thumb" />
                ) : (
                  <span className="text-base font-bold text-stone-300 group-hover:text-stone-400">
                    +
                  </span>
                )}

                {hasLunch && (
                  <div
                    className="absolute bottom-0 right-0 w-3.5 h-3.5 rounded-full bg-amber-500 border border-white flex items-center justify-center text-white"
                    title={lunchRec ? `Lunch: ${lunchRec.title}` : `Lunch: ${dayData?.customLunch}`}
                  >
                    <LunchboxIcon className="w-2.5 h-2.5 text-white" />
                  </div>
                )}
              </div>

              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span
                    className={`font-serif font-bold text-xs tracking-tight ${
                      isSelected ? 'text-[#284235]' : 'text-stone-900'
                    }`}
                  >
                    {day} {formatDayMonth(weekDates[idx])}
                  </span>
                  {isToday && (
                    <span className="bg-emerald-100 text-emerald-800 text-[10px] font-bold px-1.5 py-0.2 rounded-full">
                      I dag
                    </span>
                  )}
                </div>

                <div
                  className={`text-xs font-semibold truncate ${
                    recipe || hasCustomDinner ? 'text-stone-800' : 'text-stone-400 italic'
                  }`}
                >
                  {recipe ? formatRecipeTitle(recipe.title) : hasCustomDinner ? dayData?.customDinner : 'Ingen middag planerad'}
                  {extrasTitle(dayData) && <span className="font-normal text-stone-500"> + {extrasTitle(dayData)}</span>}
                </div>

                <div className="flex items-center gap-1.5 text-[10px] text-stone-400 mt-0.5">
                  {recipe ? (
                    <>
                      <span>
                        {formatCookingTime(recipe.prepTimeMinutes, recipe.cookTimeMinutes)}
                      </span>
                      <span>•</span>
                      <span>{dayData?.dinnerServings || defaultServings} portioner</span>
                    </>
                  ) : hasCustomDinner ? (
                    <span>{dayData?.dinnerServings || defaultServings} portioner</span>
                  ) : (
                    <span className="text-emerald-800 font-medium">+ Välj middag</span>
                  )}

                  {hasLunch && (
                    <>
                      <span>•</span>
                      <span className="text-amber-700 font-medium inline-flex items-center gap-0.5">
                        <LunchboxIcon className="w-2.5 h-2.5 shrink-0" />
                        <span>Matlåda</span>
                      </span>
                    </>
                  )}
                </div>
              </div>

              <ChevronRight
                className={`w-4 h-4 shrink-0 transition-transform ${
                  isSelected
                    ? 'text-[#284235] translate-x-0.5'
                    : 'text-stone-300 group-hover:text-stone-400'
                }`}
              />
            </div>
          );
        })}
      </div>
    </div>
  );
}
