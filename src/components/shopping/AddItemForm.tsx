import React from 'react';
import { X, Plus } from 'lucide-react';
import { FrequentItems } from './FrequentItems';
import { ParsedItemPreview } from './ParsedItemPreview';
import { formatShoppingAmount, formatUnit } from '../../utils/formatters';
import type { StoreLayout } from '../../utils/storeLayoutService';
import type { ParsedSmartItem } from '../../utils/ingredientParser';

export interface AddItemFormProps {
  handleAddManualItem: (e: React.FormEvent) => void;
  setShowAddForm: React.Dispatch<React.SetStateAction<boolean>>;
  setManualSmartInput: React.Dispatch<React.SetStateAction<string>>;
  setShowManualAdvanced: React.Dispatch<React.SetStateAction<boolean>>;
  manualInputRef: React.RefObject<HTMLInputElement | null>;
  manualSmartInput: string;
  parsedManualPreview: ParsedSmartItem | null;
  showManualAdvanced: boolean;
  manualAisle: string;
  renderAisleIcon: (aisle: string, className?: string) => React.JSX.Element;
  manualComment: string;
  setManualAisle: React.Dispatch<React.SetStateAction<string>>;
  activeStore: StoreLayout;
  setManualComment: React.Dispatch<React.SetStateAction<string>>;
}

export function AddItemForm({ handleAddManualItem, setShowAddForm, setManualSmartInput, setShowManualAdvanced, manualInputRef, manualSmartInput, parsedManualPreview, showManualAdvanced, manualAisle, renderAisleIcon, manualComment, setManualAisle, activeStore, setManualComment }: AddItemFormProps) {
  return (
    <form
      onSubmit={handleAddManualItem}
      className="bg-white border border-[#EBE7DF] rounded-3xl p-4 shadow-md space-y-3.5 animate-slide-down text-xs w-full"
    >
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-1.5">
          <h3 className="font-serif font-bold text-base text-stone-900">Lägg till vara</h3>
        </div>
        <button
          type="button"
          onClick={() => {
            setShowAddForm(false);
            setManualSmartInput('');
            setShowManualAdvanced(false);
          }}
          className="w-8 h-8 rounded-full bg-[#FCFAF5] text-stone-600 hover:text-stone-900 flex items-center justify-center transition-colors touch-manipulation"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div>
        <label className="block text-sm font-semibold text-stone-900 mb-1.5">Vad vill du handla?</label>

        <div className="relative">
          <input
            ref={manualInputRef}
            type="text"
            value={manualSmartInput}
            onChange={(e) => setManualSmartInput(e.target.value)}
            placeholder="Till exempel 2 l mjölk eller kaffe"
            className="w-full h-12 bg-[#FCFAF5] border border-[#EBE7DF] focus:border-[#284235] rounded-2xl px-4 pr-10 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#284235]/20 font-medium placeholder:text-stone-400 shadow-2xs"
          />
          {manualSmartInput && (
            <button
              type="button"
              onClick={() => setManualSmartInput('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 rounded-full bg-stone-200/70 hover:bg-stone-300 text-stone-600 flex items-center justify-center transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Quick choices for items you often buy */}
      {!manualSmartInput.trim() && <FrequentItems />}

      {parsedManualPreview && parsedManualPreview.name && (
    <ParsedItemPreview
    name={parsedManualPreview.name}
    amountText={parsedManualPreview.amount !== null ? `${formatShoppingAmount(parsedManualPreview.amount)} ${formatUnit(parsedManualPreview.unit, parsedManualPreview.amount)}`.trim() : null}
    aisle={showManualAdvanced && manualAisle ? manualAisle : parsedManualPreview.aisle}
    aisleIcon={renderAisleIcon(showManualAdvanced && manualAisle ? manualAisle : parsedManualPreview.aisle)}
    comment={(showManualAdvanced && manualComment.trim()) || parsedManualPreview.comment || undefined}
    />
    )}

      <div>
        <button
          type="button"
          onClick={() => setShowManualAdvanced((prev) => !prev)}
          className="text-[11px] font-semibold text-stone-500 hover:text-stone-800 flex items-center gap-1 py-1 touch-manipulation transition-colors"
        >
          <span>{showManualAdvanced ? '− Dölj manuella inställningar' : '+ Ändra avdelning eller lägg till kommentar'}</span>
        </button>

        {showManualAdvanced && (
          <div className="mt-2 p-3 bg-stone-50/80 border border-stone-200/70 rounded-2xl space-y-2.5 animate-slide-down">
            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Avdelning i butik
              </label>
              <select
                value={manualAisle || (parsedManualPreview?.aisle || 'Skafferi')}
                onChange={(e) => setManualAisle(e.target.value)}
                className="h-10 bg-white border border-[#EBE7DF] rounded-xl px-2.5 text-xs text-stone-900 w-full"
              >
                {activeStore.aisleOrder.map((aisle) => (
                  <option key={aisle} value={aisle}>
                    {aisle}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-stone-600 mb-1">
                Kommentar / Anteckning
              </label>
              <input
                type="text"
                value={manualComment}
                onChange={(e) => setManualComment(e.target.value)}
                placeholder="T.ex. gärna ekologisk"
                className="w-full h-10 bg-white border border-[#EBE7DF] rounded-xl px-3 text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#284235]"
              />
            </div>
          </div>
        )}
      </div>

      <div className="flex gap-2 pt-1">
        <button
          type="button"
          onClick={() => {
            setShowAddForm(false);
            setManualSmartInput('');
            setShowManualAdvanced(false);
          }}
          className="flex-1 py-3 bg-stone-100 hover:bg-stone-200 text-stone-700 font-semibold rounded-2xl touch-manipulation min-h-[44px] transition-colors"
        >
          Avbryt
        </button>
        <button
          type="submit"
          disabled={!manualSmartInput.trim()}
          className="flex-1 py-3 bg-[#284235] hover:bg-black disabled:opacity-40 text-white font-bold rounded-2xl active:scale-95 touch-manipulation min-h-[44px] shadow-sm flex items-center justify-center gap-1.5 transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>Lägg till i lista</span>
        </button>
      </div>
    </form>
  );
}
