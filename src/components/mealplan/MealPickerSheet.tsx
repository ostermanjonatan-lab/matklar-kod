import React from 'react';
import { formatDayMonth, WEEKDAY_NAMES, dayNameForDate } from '../../utils/mealPlanDates';
import { Dices, X } from 'lucide-react';
import { leftoverLunchText } from '../../utils/leftovers';
import { LunchboxIcon } from '../icons/LunchboxIcon';
import { DinnerBrowser } from '../recipes/DinnerBrowser';
import { SubcategorySelector } from '../recipes/SubcategorySelector';
import type { MealPlanDay, Recipe } from '../../types/recipe';

export interface MealPickerSheetProps {
  pickerTab: 'recipe' | 'custom';
  pickerState: { isOpen: boolean; dayName: MealPlanDay['dayName']; mealType: 'lunch' | 'dinner'; extra?: boolean; };
  weekDates: string[];
  setPickerState: React.Dispatch<React.SetStateAction<{ isOpen: boolean; dayName: MealPlanDay['dayName']; mealType: 'lunch' | 'dinner'; extra?: boolean; } | null>>;
  setRandomFor: React.Dispatch<React.SetStateAction<{ dayName: MealPlanDay['dayName']; mealType: 'lunch' | 'dinner'; } | null>>;
  leftoverChoices: (lunchDate: string) => { date: string; title: string; }[];
  setMealPlanForDay: (dayName: MealPlanDay['dayName'], mealType: 'lunch' | 'dinner', recipeId: string | null, customText?: string, customSubcategories?: string[]) => void;
  setPickerTab: React.Dispatch<React.SetStateAction<'recipe' | 'custom'>>;
  recipes: Recipe[];
  mealPlan: MealPlanDay[];
  handleSelectRecipe: (recipeId: string) => void;
  customMealInput: string;
  setCustomMealInput: React.Dispatch<React.SetStateAction<string>>;
  customMealSubcategories: string[];
  setCustomMealSubcategories: (values: string[]) => void;
  handleSaveCustomMeal: () => void;
}

export function MealPickerSheet({ pickerTab, pickerState, weekDates, setPickerState, setRandomFor, leftoverChoices, setMealPlanForDay, setPickerTab, recipes, mealPlan, handleSelectRecipe, customMealInput, setCustomMealInput, customMealSubcategories, setCustomMealSubcategories, handleSaveCustomMeal }: MealPickerSheetProps) {
  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in font-sans">
      <div
        className={`bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl p-4 sm:p-5 space-y-3.5 flex flex-col ${
          pickerTab === 'recipe' ? 'h-[85vh]' : 'max-h-[90vh]'
        }`}
      >
        <div className="flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-serif font-bold text-lg text-stone-900">
              {pickerState.extra ? 'Lägg till rätt till middagen' : `Välj ${pickerState.mealType === 'dinner' ? 'middag' : 'lunch'}`}
            </h3>
            <p className="text-xs text-stone-500">
              {pickerState.dayName} {formatDayMonth(weekDates[WEEKDAY_NAMES.indexOf(pickerState.dayName)])}
            </p>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!pickerState.extra && (
            <button
              type="button"
              onClick={() => {
                const target = { dayName: pickerState.dayName, mealType: pickerState.mealType };
                setPickerState(null);
                // Open after the picker has closed, so the back button history stays in order
                setTimeout(() => setRandomFor(target), 120);
              }}
              className="px-3 h-9 rounded-xl bg-[#FCFAF5] border border-[#EBE7DF] flex items-center gap-1.5 text-xs font-semibold text-stone-700 hover:bg-stone-100 touch-manipulation"
            >
              <Dices className="w-4 h-4" />
              Slumpa
            </button>
            )}
            <button
              type="button"
              onClick={() => setPickerState(null)}
              className="w-9 h-9 rounded-full bg-[#FCFAF5] flex items-center justify-center text-stone-600 hover:text-stone-900 transition-colors touch-manipulation"
              aria-label="Stäng"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Leftovers from the days before, for lunch */}
        {pickerState.mealType === 'lunch' &&
          (() => {
            const lunchDate = weekDates[WEEKDAY_NAMES.indexOf(pickerState.dayName)];
            const choices = leftoverChoices(lunchDate);
            if (choices.length === 0) return null;
            return (
              <div className="shrink-0">
                <div className="text-xs text-stone-500 pb-1">Rester</div>
                <div className="divide-y divide-[#EBE7DF] border-y border-[#EBE7DF]">
                  {choices.map((c) => (
                    <button
                      key={c.date}
                      type="button"
                      onClick={() => {
                        setMealPlanForDay(pickerState.dayName, 'lunch', null, leftoverLunchText(c.date, c.title));
                        setPickerState(null);
                      }}
                      className="w-full min-h-[48px] py-2 flex items-center gap-3 text-left touch-manipulation active:bg-stone-100/70"
                    >
                      <LunchboxIcon className="w-4 h-4 text-stone-500 shrink-0" />
                      <span className="flex-1 min-w-0 text-sm text-stone-900 truncate">
                        <span className="text-stone-500">Från {dayNameForDate(c.date).toLowerCase()}: </span>
                        {c.title}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            );
          })()}

        {/* Mode Switcher: Recept ur samlingen / Egen måltid */}
        <div className={`${pickerState.extra ? 'hidden' : 'flex'} rounded-2xl bg-[#FCFAF5] border border-[#EBE7DF] p-1 shrink-0`}>
          <button
            type="button"
            onClick={() => setPickerTab('recipe')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
              pickerTab === 'recipe'
                ? 'bg-[#284235] text-white shadow-2xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Recept ur samlingen
          </button>
          <button
            type="button"
            onClick={() => setPickerTab('custom')}
            className={`flex-1 py-2 text-xs font-bold rounded-xl transition-all ${
              pickerTab === 'custom'
                ? 'bg-[#284235] text-white shadow-2xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Egen måltid
          </button>
        </div>

        {pickerTab === 'recipe' ? (
          /* Subcategories with slideshows, then recipes (same as Välj middag on the start page) */
          <DinnerBrowser
            recipes={recipes}
            mealLabel={pickerState.mealType === 'dinner' ? 'middag' : 'lunch'}
            currentRecipeId={(() => {
              if (pickerState.extra) return undefined;
              const day = mealPlan.find((d) => d.dayName === pickerState.dayName);
              return pickerState.mealType === 'dinner' ? day?.dinnerRecipeId : day?.lunchRecipeId;
            })()}
            onSelect={(r) => handleSelectRecipe(r.id)}
          />
        ) : (
          /* Custom Meal Tab */
          <div className="space-y-4 py-2 flex-1 overflow-y-auto pr-1">
            <div>
              <label className="block text-xs font-bold text-stone-700 mb-1.5">
                Vad ska ni äta till {pickerState.mealType === 'dinner' ? 'middag' : 'lunch'}?
              </label>
              <input
                type="text"
                value={customMealInput}
                onChange={(e) => setCustomMealInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    handleSaveCustomMeal();
                  }
                }}
                placeholder="T.ex. rester, äta ute, pizza"
                className="w-full h-11 bg-[#FCFAF5] border border-[#EBE7DF] rounded-2xl px-3.5 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#284235]"
              />
            </div>

            {/* Quick suggestion chips */}
            <div>
              <p className="text-[11px] font-semibold text-stone-500 mb-2">
                Snabbval:
              </p>
              <div className="flex flex-wrap gap-1.5">
                {['Rester', 'Äta ute', 'Hämtmat', 'Bortbjudna', 'Mackor & te', 'Enkel sallad', 'Grillat'].map(
                  (suggestion) => (
                    <button
                      key={suggestion}
                      type="button"
                      onClick={() => setCustomMealInput(suggestion)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-medium border transition-all ${
                        customMealInput.trim().toLowerCase() === suggestion.toLowerCase()
                          ? 'bg-[#284235] text-white border-[#284235] shadow-2xs'
                          : 'bg-[#FCFAF5] hover:bg-stone-100 text-stone-700 border-[#EBE7DF]'
                      }`}
                    >
                      {suggestion}
                    </button>
                  )
                )}
              </div>
            </div>

            {/* Subcategories, so the meal counts in the statistics ("Sushi" as Fisk) */}
            <div>
              <SubcategorySelector category="Middag" values={customMealSubcategories} onChange={setCustomMealSubcategories} foldSuggestions />
            </div>

            <div className="pt-3">
              <button
                type="button"
                onClick={handleSaveCustomMeal}
                disabled={!customMealInput.trim()}
                className="w-full py-3 px-4 rounded-2xl bg-[#284235] hover:bg-black text-white font-bold text-xs disabled:opacity-40 disabled:cursor-not-allowed transition-all shadow-xs touch-manipulation min-h-[46px]"
              >
                Spara måltid
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
