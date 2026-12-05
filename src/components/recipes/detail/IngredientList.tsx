import React from 'react';
import { scaleIngredientAmount, formatAmount, capitalizeFirst, formatIngredientName, formatUnit } from '../../../utils/formatters';
import { CheckCircle2, Circle } from 'lucide-react';
import type { Recipe } from '../../../types/recipe';

export interface IngredientListProps {
  shownRecipe: Recipe;
  checkedIngredients: Record<number, boolean>;
  swappedIndexes: Set<number>;
  recipe: Recipe;
  servings: number;
  ingredientPressRef: React.RefObject<{ timer: number; x: number; y: number; fired: boolean; } | null>;
  toggleIngredientCheck: (index: number) => void;
  startIngredientPress: (idx: number, e: React.PointerEvent) => void;
  moveIngredientPress: (e: React.PointerEvent) => void;
  endIngredientPress: () => void;
  setSwapTarget: React.Dispatch<React.SetStateAction<number | 'pick' | null>>;
  removeSwap: (index: number) => void;
}

export function IngredientList({ shownRecipe, checkedIngredients, swappedIndexes, recipe, servings, ingredientPressRef, toggleIngredientCheck, startIngredientPress, moveIngredientPress, endIngredientPress, setSwapTarget, removeSwap }: IngredientListProps) {
  return (
    <div className="bg-white rounded-3xl border border-[#EBE7DF] shadow-xs overflow-hidden divide-y divide-[#EBE7DF]/70 w-full">
      {shownRecipe.ingredients.map((ing, idx) => {
        const isChecked = !!checkedIngredients[idx];
        const swappedFrom = swappedIndexes.has(idx) ? recipe.ingredients[idx].name : null;
        const scaledAmount = scaleIngredientAmount(ing.amount, recipe.servings, servings);
        const formattedAmountStr = formatAmount(scaledAmount);
        // A new part of the recipe ("Chilimajonnäs") starts with its heading
        const section = ing.section || undefined;
        const startsSection = section !== (shownRecipe.ingredients[idx - 1]?.section || undefined);
        const heading = startsSection && (section || idx > 0) ? section || 'Övrigt' : null;

        return (
          <React.Fragment key={idx}>
          {heading && (
            <div className="px-4 pt-4 pb-1.5 bg-[#FCFAF5]">
              <h3 className="font-serif font-bold text-[15px] text-stone-900 leading-snug">{heading}</h3>
            </div>
          )}
          <div
            onClick={() => {
              if (ingredientPressRef.current?.fired) {
                ingredientPressRef.current = null;
                return;
              }
              toggleIngredientCheck(idx);
            }}
            onPointerDown={(e) => startIngredientPress(idx, e)}
            onPointerMove={moveIngredientPress}
            onPointerUp={endIngredientPress}
            onPointerCancel={endIngredientPress}
            onContextMenu={(e) => {
              e.preventDefault();
              endIngredientPress();
              setSwapTarget(idx);
            }}
            className={`px-4 py-3.5 flex items-center justify-between cursor-pointer transition-colors active:bg-stone-50 touch-manipulation w-full gap-3 ${
              isChecked ? 'bg-stone-50/60 text-stone-400' : 'text-stone-900 hover:bg-stone-50/40'
            }`}
            style={{ minHeight: '52px' }}
          >
            <div className="flex items-center gap-3 flex-1 min-w-0">
              <button
                type="button"
                className="shrink-0 text-stone-400 hover:text-emerald-700 transition-colors w-6 h-6 flex items-center justify-center"
                aria-label={isChecked ? 'Markera som ej klar' : 'Markera som klar'}
              >
                {isChecked ? (
                  <CheckCircle2 className="w-5 h-5 text-[#284235] fill-emerald-100" />
                ) : (
                  <Circle className="w-5 h-5 text-stone-300" />
                )}
              </button>

              <div className="min-w-0 flex-1">
                <span
                  className={`text-sm font-medium block leading-snug break-words ${
                    isChecked ? 'line-through text-stone-400' : 'text-stone-900'
                  }`}
                >
                  {capitalizeFirst(formatIngredientName(ing.name, scaledAmount, ing.unit))}
                </span>
                {swappedFrom && (
                  <span className="flex items-center gap-2 text-xs text-stone-500 mt-0.5 min-w-0">
                    <span className="truncate">I stället för {swappedFrom.toLowerCase()}</span>
                    <button
                      type="button"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={(e) => {
                        e.stopPropagation();
                        removeSwap(idx);
                      }}
                      className="font-semibold text-[#284235] shrink-0 touch-manipulation"
                    >
                      Ångra
                    </button>
                  </span>
                )}
              </div>
            </div>

            <div className="text-right shrink-0">
              <span
                className={`text-sm font-bold tabular-nums whitespace-nowrap ${
                  isChecked ? 'text-stone-400 line-through' : 'text-[#284235]'
                }`}
              >
                {formattedAmountStr ? `${formattedAmountStr} ${formatUnit(ing.unit, scaledAmount)}`.trim() : (ing.unit || '')}
              </span>
            </div>
          </div>
          </React.Fragment>
        );
      })}
    </div>
  );
}
