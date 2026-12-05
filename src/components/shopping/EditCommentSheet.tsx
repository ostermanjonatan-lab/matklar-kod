import React from 'react';
import { capitalizeFirst } from '../../utils/formatters';
import type { ShoppingItem } from '../../types/recipe';

export interface EditCommentSheetProps {
  editingItem: ShoppingItem;
  editingCommentText: string;
  setEditingCommentText: React.Dispatch<React.SetStateAction<string>>;
  setEditingItem: React.Dispatch<React.SetStateAction<ShoppingItem | null>>;
  updateShoppingItemComment: (id: string, comment: string) => void;
}

export function EditCommentSheet({ editingItem, editingCommentText, setEditingCommentText, setEditingItem, updateShoppingItemComment }: EditCommentSheetProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4 animate-fade-in">
      <div className="bg-white border border-[#EBE7DF] rounded-3xl p-5 max-w-sm w-full shadow-xl space-y-4 animate-scale-up">
        <div>
          <h3 className="font-serif font-bold text-base text-stone-900">
            Kommentar för {capitalizeFirst(editingItem.name)}
          </h3>
        </div>

        <input
          type="text"
          value={editingCommentText}
          onChange={(e) => setEditingCommentText(e.target.value)}
          placeholder="T.ex. ekologisk, gärna Arla, 2 paket"
          className="w-full h-11 bg-[#FCFAF5] border border-[#EBE7DF] rounded-2xl px-3.5 text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#284235]"
        />

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setEditingItem(null)}
            className="flex-1 py-3 bg-stone-100 text-stone-700 font-semibold rounded-2xl text-xs touch-manipulation min-h-[44px]"
          >
            Avbryt
          </button>
          {editingItem.comment && (
            <button
              type="button"
              onClick={() => {
                updateShoppingItemComment(editingItem.id, '');
                setEditingItem(null);
              }}
              className="py-3 px-3.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-semibold rounded-2xl text-xs touch-manipulation min-h-[44px]"
              title="Ta bort kommentar"
            >
              Rensa
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              updateShoppingItemComment(editingItem.id, editingCommentText);
              setEditingItem(null);
            }}
            className="flex-1 py-3 bg-[#284235] hover:bg-black text-white font-bold rounded-2xl text-xs touch-manipulation min-h-[44px] shadow-sm"
          >
            Spara
          </button>
        </div>
      </div>
    </div>
  );
}
