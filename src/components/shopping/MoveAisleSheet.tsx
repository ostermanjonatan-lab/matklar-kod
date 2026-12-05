import React from 'react';
import { capitalizeFirst } from '../../utils/formatters';
import { Check } from 'lucide-react';
import type { ShoppingItem } from '../../types/recipe';
import type { StoreLayout } from '../../utils/storeLayoutService';

export interface MoveAisleSheetProps {
  itemToMove: ShoppingItem;
  activeStore: StoreLayout;
  updateShoppingItemAisle: (id: string, aisle: string) => void;
  setItemToMove: React.Dispatch<React.SetStateAction<ShoppingItem | null>>;
  renderAisleIcon: (aisle: string, className?: string) => React.JSX.Element;
}

export function MoveAisleSheet({ itemToMove, activeStore, updateShoppingItemAisle, setItemToMove, renderAisleIcon }: MoveAisleSheetProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-fade-in"
      role="dialog"
      aria-label={`Ändra kategori för ${itemToMove.name}`}
    >
      <div className="bg-white border border-[#EBE7DF] rounded-3xl p-5 max-w-sm w-full max-h-[85vh] overflow-y-auto shadow-xl space-y-4 animate-scale-up">
        <div>
          <h3 className="font-serif font-bold text-base text-stone-900">
            Kategori för {capitalizeFirst(itemToMove.name)}
          </h3>
          <p className="text-xs text-stone-500 mt-0.5">
            Appen kommer ihåg ditt val nästa gång varan läggs till.
          </p>
        </div>

        <div className="space-y-1.5">
          {activeStore.aisleOrder.map((aisle) => (
            <button
              key={aisle}
              type="button"
              onClick={() => {
                updateShoppingItemAisle(itemToMove.id, aisle);
                setItemToMove(null);
              }}
              aria-pressed={aisle === itemToMove.aisle}
              className={`w-full min-h-[44px] px-3.5 flex items-center gap-2.5 rounded-2xl border text-sm text-left touch-manipulation active:scale-[0.98] transition-all ${
                aisle === itemToMove.aisle
                  ? 'bg-[#284235] border-[#284235] text-white font-semibold'
                  : 'bg-[#FCFAF5] border-[#EBE7DF] text-stone-800 hover:bg-stone-100'
              }`}
            >
              {renderAisleIcon(aisle)}
              <span className="flex-1">{aisle}</span>
              {aisle === itemToMove.aisle && <Check className="w-4 h-4 shrink-0" />}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => setItemToMove(null)}
          className="w-full py-3 bg-stone-100 text-stone-700 font-semibold rounded-2xl text-xs touch-manipulation min-h-[44px]"
        >
          Avbryt
        </button>
      </div>
    </div>
  );
}
