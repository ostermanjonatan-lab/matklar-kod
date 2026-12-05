import React from 'react';
import { Check, ChevronDown, CheckCircle2, Circle, MessageSquare, MoreVertical, Trash2 } from 'lucide-react';
import { formatShoppingAmount, formatRecipeTitle, capitalizeFirst, stripPreparation, formatIngredientName, formatUnit } from '../../utils/formatters';
import { normalizeRecipeSource } from '../../utils/shoppingAggregator';
import { SwipeToDelete } from './SwipeToDelete';
import type { ShoppingItem } from '../../types/recipe';

export interface ShoppingAislesProps {
  flatList: boolean;
  groupedByAisle: { aisleName: string; items: ShoppingItem[]; }[];
  collapsedAisles: Set<string>;
  handleToggleCollapseAisle: (aisleName: string) => void;
  renderAisleIcon: (aisle: string, className?: string) => React.JSX.Element;
  removeWithUndo: (item: ShoppingItem) => void;
  longPressFiredRef: React.RefObject<boolean>;
  toggleShoppingItem: (id: string) => void;
  startLongPress: (item: ShoppingItem, e: React.PointerEvent) => void;
  moveLongPress: (e: React.PointerEvent) => void;
  cancelLongPress: () => void;
  setItemMenu: React.Dispatch<React.SetStateAction<ShoppingItem | null>>;
  setItemToEdit: React.Dispatch<React.SetStateAction<ShoppingItem | null>>;
  handleOpenEditComment: (item: ShoppingItem) => void;
  checkedCount: number;
  clearCheckedShoppingItems: () => void;
  setItemToDelete: React.Dispatch<React.SetStateAction<ShoppingItem | 'all' | null>>;
}

export function ShoppingAisles({ flatList, groupedByAisle, collapsedAisles, handleToggleCollapseAisle, renderAisleIcon, removeWithUndo, longPressFiredRef, toggleShoppingItem, startLongPress, moveLongPress, cancelLongPress, setItemMenu, setItemToEdit, handleOpenEditComment, checkedCount, clearCheckedShoppingItems, setItemToDelete }: ShoppingAislesProps) {
  return (
    <>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-8 gap-y-2 md:gap-y-4 items-start w-full">
        {(flatList
          ? [{ aisleName: '', items: groupedByAisle.flatMap((g) => g.items) }]
          : groupedByAisle
        ).map((group) => {
          const isCollapsed = !flatList && collapsedAisles.has(group.aisleName);
          const remainingInAisle = group.items.filter((i) => !i.checked).length;

          return (
            <section key={group.aisleName || 'alla'} className={`w-full ${flatList ? 'md:col-span-2 lg:col-span-3' : ''}`}>
              {/* Aisle heading: tap to collapse. Order is changed under Hantera butiker & ordning. */}
              {!flatList && (
              <button
                type="button"
                onClick={() => handleToggleCollapseAisle(group.aisleName)}
                aria-expanded={!isCollapsed}
                className="w-full min-h-[44px] pt-3 pb-1.5 flex items-center gap-2 text-left border-b border-stone-300/70 select-none touch-manipulation"
              >
                {renderAisleIcon(group.aisleName, `w-[18px] h-[18px] shrink-0 ${remainingInAisle === 0 ? 'text-stone-300' : 'text-stone-500'}`)}
                <span className={`font-semibold text-[15px] truncate ${remainingInAisle === 0 ? 'text-stone-400' : 'text-stone-900'}`}>
                  {group.aisleName}
                </span>
                {remainingInAisle === 0 ? (
                  <Check className="w-4 h-4 text-[#284235] shrink-0" aria-label="Klart" />
                ) : (
                  <span className="text-sm text-stone-400 tabular-nums shrink-0">{remainingInAisle}</span>
                )}
                <ChevronDown
                  className={`w-4 h-4 ml-auto shrink-0 text-stone-400 transition-transform duration-200 ${
                    isCollapsed ? '-rotate-90' : ''
                  }`}
                />
              </button>
              )}

            {/* Items in Aisle (collapsible) */}
            {!isCollapsed && (
              <div className="divide-y divide-[#EBE7DF] w-full animate-fade-in">
            {[...group.items].sort((a, b) => Number(a.checked) - Number(b.checked)).map((item) => {
              const formattedAmt = formatShoppingAmount(item.amount);
              // Recipe names without the portion count, e.g. "Köttbullar (4 port)" -> "Köttbullar"
              const sourceParts = (normalizeRecipeSource(item.recipeSource) || '')
                .split(' + ')
                .map((part) => formatRecipeTitle(part.replace(/\s*\(\s*\d+(?:[,.]\d+)?\s*port(?:ioner)?\.?\s*\)/gi, '').trim()))
                .filter(Boolean);
              const displaySource = sourceParts.length > 0 ? Array.from(new Set(sourceParts)).join(' + ') : undefined;

              return (
                <SwipeToDelete key={item.id} onRemove={() => removeWithUndo(item)}>
                <div
                  onClick={() => {
                    if (longPressFiredRef.current) {
                      longPressFiredRef.current = false;
                      return;
                    }
                    toggleShoppingItem(item.id);
                  }}
                  onPointerDown={(e) => startLongPress(item, e)}
                  onPointerMove={moveLongPress}
                  onPointerUp={cancelLongPress}
                  onPointerCancel={cancelLongPress}
                  onPointerLeave={cancelLongPress}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    cancelLongPress();
                    setItemMenu(item);
                  }}
                  className="py-2.5 flex items-center gap-3 cursor-pointer transition-colors active:bg-stone-100/70 md:hover:bg-stone-100/40 touch-manipulation select-none [-webkit-touch-callout:none] w-full"
                  style={{ minHeight: '56px' }}
                >
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleShoppingItem(item.id);
                    }}
                    className="w-7 h-7 flex items-center justify-center shrink-0 touch-manipulation active:scale-90 transition-transform"
                    aria-label={item.checked ? 'Avmarkera' : 'Markera som köpt'}
                  >
                    {item.checked ? (
                      <CheckCircle2 className="w-5 h-5 text-[#284235] fill-emerald-100" />
                    ) : (
                      <Circle className="w-5 h-5 text-stone-300" />
                    )}
                  </button>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline justify-between gap-3">
                      <span
                        className={`text-[15px] leading-snug hyphens-auto [hyphenate-limit-chars:14_6_6] break-words min-w-0 ${
                          item.checked ? 'line-through text-stone-400' : 'text-stone-900'
                        }`}
                      >
                        {capitalizeFirst(stripPreparation(formatIngredientName(item.name, item.amount, item.unit)))}
                      </span>
                      {formattedAmt && (
                        // Tapping the amount opens Ändra vara, without checking the item off
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            setItemToEdit(item);
                          }}
                          className={`text-sm tabular-nums whitespace-nowrap shrink-0 -my-2 py-2 -mx-1 px-1 rounded-lg active:bg-stone-200/70 touch-manipulation ${
                            item.checked ? 'text-stone-400 line-through' : 'text-stone-600'
                          }`}
                          aria-label={`Ändra mängd för ${item.name}`}
                        >
                          {formattedAmt} {formatUnit(item.unit, item.amount)}
                        </button>
                      )}
                    </div>

                    {(item.isPantryStaple || displaySource || item.comment) && (
                      <div className="flex items-center gap-1.5 mt-0.5 flex-wrap text-xs text-stone-400 min-w-0">
                        {item.comment && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenEditComment(item);
                            }}
                            className="text-amber-800 flex items-center gap-1 text-left max-w-full"
                            title="Ändra kommentar"
                          >
                            <MessageSquare className="w-3 h-3 shrink-0" />
                            <span className="truncate">{item.comment}</span>
                          </button>
                        )}
                        {item.isPantryStaple && <span className="shrink-0">Basvara</span>}
                        {displaySource && (
                          <span className="truncate min-w-0" title={`Från ${displaySource}`}>
                            Från {displaySource}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setItemMenu(item);
                    }}
                    className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-stone-400 active:bg-stone-100 md:hover:bg-stone-100 shrink-0 touch-manipulation"
                    aria-label={`Fler val för ${item.name}`}
                  >
                    <MoreVertical className="w-4 h-4" />
                  </button>
                </div>
                </SwipeToDelete>
              );
            })}
          </div>
        )}
      </section>
    );
    })}
      </div>

      <div className="flex flex-col sm:flex-row gap-2.5 pt-4 max-w-md mx-auto w-full">
        {checkedCount > 0 && (
          <button
            type="button"
            onClick={clearCheckedShoppingItems}
            className="flex-1 py-3 px-4 rounded-2xl bg-white border border-[#EBE7DF] hover:bg-stone-50 active:scale-95 text-stone-700 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all touch-manipulation min-h-[44px] shadow-2xs cursor-pointer"
          >
            <Check className="w-4 h-4 text-[#284235]" />
            <span>Rensa avbockade ({checkedCount} st)</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => setItemToDelete('all')}
          className="flex-1 py-3 px-4 rounded-2xl bg-stone-100 hover:bg-rose-50 hover:text-rose-700 active:scale-95 text-stone-500 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all touch-manipulation min-h-[44px] cursor-pointer"
        >
          <Trash2 className="w-4 h-4" />
          <span>Töm hela listan</span>
        </button>
      </div>
    </>
  );
}
