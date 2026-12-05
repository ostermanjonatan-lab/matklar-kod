import { WEEKDAY_NAMES, formatDayMonth } from '../../utils/mealPlanDates';
import { DinnerImage } from './DinnerImage';
import { Plus, Trash2 } from 'lucide-react';
import { formatRecipeTitle, formatCookingTime } from '../../utils/formatters';
import type { MealPlanDay, Recipe } from '../../types/recipe';

export interface WeekOverviewProps {
  mealPlan: MealPlanDay[];
  recipes: Recipe[];
  todayIndex: number;
  openDayFromWeek: (idx: number, day: MealPlanDay['dayName'], planned: boolean) => void;
  extraRecipes: (day?: MealPlanDay) => Recipe[];
  weekDates: string[];
  extrasTitle: (day?: MealPlanDay) => string;
  defaultServings: number;
  isInList: (day: MealPlanDay['dayName'], meal: 'dinner' | 'lunch', recipeId?: string | null) => boolean;
  openPickerModal: (dayName: MealPlanDay['dayName'], mealType: 'lunch' | 'dinner') => void;
  removeDinner: (day: MealPlanDay['dayName']) => void;
}

export function WeekOverview({ mealPlan, recipes, todayIndex, openDayFromWeek, extraRecipes, weekDates, extrasTitle, defaultServings, isInList, openPickerModal, removeDinner }: WeekOverviewProps) {
  return (
    <div className="divide-y divide-[#EBE7DF] border-b border-[#EBE7DF] animate-fade-in">
      {WEEKDAY_NAMES.map((day, idx) => {
        const dayData = mealPlan.find((d) => d.dayName === day);
        const dRecipe = recipes.find((r) => r.id === dayData?.dinnerRecipeId);
        const lRecipe = recipes.find((r) => r.id === dayData?.lunchRecipeId);
        const hasCustomDinner = Boolean(dayData?.customDinner?.trim());
        const hasCustomLunch = Boolean(dayData?.customLunch?.trim());
        const isToday = idx === todayIndex;

        const hasDinnerHere = Boolean(dRecipe || hasCustomDinner);
        const hasLunchHere = Boolean(lRecipe || hasCustomLunch);
        return (
          // An empty day opens the dinner picker straight away and stays in the week. A planned
          // day opens the day; lunch can be added and the dinner removed from the row.
          <div
            key={day}
            className="flex items-center gap-2 transition-colors"
          >
          <div
            role="button"
            tabIndex={0}
            onClick={() => openDayFromWeek(idx, day, hasDinnerHere)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                openDayFromWeek(idx, day, hasDinnerHere);
              }
            }}
            className="flex-1 min-w-0 text-left py-3 flex items-center gap-3 cursor-pointer touch-manipulation active:bg-stone-100/60"
          >
            <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-stone-100 shrink-0">
              {dRecipe || hasCustomDinner ? (
                <DinnerImage recipe={dRecipe} custom={dayData?.customDinner?.trim()} extras={extraRecipes(dayData)} max={4} size="thumb" />
              ) : (
                <div className="w-full h-full flex items-center justify-center text-stone-400">
                  <Plus className="w-4 h-4" />
                </div>
              )}
            </div>

            {/* Day, dinner (one line) and one line with time, portions and lunch, the same
                height on every day so the line with time and lunch stays in the same place. */}
            <div className="flex-1 min-w-0 min-h-[52px] flex flex-col justify-start">
              <div className={`text-xs ${isToday ? 'font-bold text-[#284235]' : 'text-stone-500'}`}>
                {day} {formatDayMonth(weekDates[idx])}{isToday ? ', i dag' : ''}
              </div>

              <div className="h-5">
                <div className={`text-sm leading-5 truncate ${hasDinnerHere ? 'font-semibold text-stone-900' : 'font-semibold text-[#284235]'}`}>
                  {dRecipe ? formatRecipeTitle(dRecipe.title) : hasCustomDinner ? dayData?.customDinner : 'Välj middag'}
                  {extrasTitle(dayData) && <span className="font-normal text-stone-500"> + {extrasTitle(dayData)}</span>}
                </div>
              </div>

              {(hasDinnerHere || hasLunchHere) && (
                <div className="flex items-baseline gap-1 text-xs text-stone-500 whitespace-nowrap min-w-0">
                  {hasDinnerHere && (
                    <span className="shrink-0">
                      {dRecipe ? `${formatCookingTime(dRecipe.prepTimeMinutes, dRecipe.cookTimeMinutes)}, ` : ''}
                      {dayData?.dinnerServings || defaultServings} port
                      {isInList(day, 'dinner', dayData?.dinnerRecipeId) && (
                        <span className="text-[#284235]"> · i listan</span>
                      )}
                    </span>
                  )}
                  {hasDinnerHere && <span aria-hidden="true">·</span>}
                  {hasLunchHere ? (
                    <span className="truncate min-w-0">
                      Lunch: {lRecipe ? formatRecipeTitle(lRecipe.title) : dayData?.customLunch}
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        openPickerModal(day, 'lunch');
                      }}
                      className="font-semibold text-[#284235] hover:text-stone-900 py-2 -my-2 touch-manipulation"
                    >
                      Lägg till lunch
                    </button>
                  )}
                </div>
              )}
            </div>

          </div>
          {hasDinnerHere && (
            <button
              type="button"
              onClick={() => removeDinner(day)}
              className="shrink-0 w-10 h-11 -mr-2 flex items-center justify-center text-stone-400 hover:text-rose-700 touch-manipulation"
              aria-label={`Ta bort middagen på ${day.toLowerCase()}`}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
          </div>
        );
      })}
    </div>
  );
}
