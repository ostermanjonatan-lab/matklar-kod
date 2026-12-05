import React from 'react';
import { capitalizeFirst, stripPreparation } from '../../utils/formatters';
import { Pencil, MessageSquare, Tag, Trash2 } from 'lucide-react';
import type { ShoppingItem } from '../../types/recipe';

export interface ItemMenuSheetProps {
  itemMenu: ShoppingItem;
  setItemMenu: React.Dispatch<React.SetStateAction<ShoppingItem | null>>;
  setItemToEdit: React.Dispatch<React.SetStateAction<ShoppingItem | null>>;
  handleOpenEditComment: (item: ShoppingItem) => void;
  setItemToMove: React.Dispatch<React.SetStateAction<ShoppingItem | null>>;
  setItemToDelete: React.Dispatch<React.SetStateAction<ShoppingItem | 'all' | null>>;
}

export function ItemMenuSheet({ itemMenu, setItemMenu, setItemToEdit, handleOpenEditComment, setItemToMove, setItemToDelete }: ItemMenuSheetProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 animate-fade-in"
      role="dialog"
      aria-label={capitalizeFirst(stripPreparation(itemMenu.name))}
      onClick={() => setItemMenu(null)}
    >
      <div
        className="bg-white w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] shadow-xl animate-scale-up"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="px-3 pt-2 pb-2 text-sm font-semibold text-stone-900 border-b border-[#EBE7DF]">
          {capitalizeFirst(stripPreparation(itemMenu.name))}
        </div>
        <button
          type="button"
          onClick={() => {
            const item = itemMenu;
            setItemMenu(null);
            // After the menu has closed, so the back button history stays in order
            setTimeout(() => setItemToEdit(item), 120);
          }}
          className="w-full min-h-[48px] px-3 flex items-center gap-3 text-sm text-stone-800 rounded-2xl active:bg-stone-100 touch-manipulation"
        >
          <Pencil className="w-4 h-4 text-stone-500" />
          Ändra vara och mängd
        </button>
        <button
          type="button"
          onClick={() => {
            const item = itemMenu;
            setItemMenu(null);
            setTimeout(() => handleOpenEditComment(item), 120);
          }}
          className="w-full min-h-[48px] px-3 flex items-center gap-3 text-sm text-stone-800 rounded-2xl active:bg-stone-100 touch-manipulation"
        >
          <MessageSquare className="w-4 h-4 text-stone-500" />
          {itemMenu.comment ? 'Ändra kommentar' : 'Lägg till kommentar'}
        </button>
        <button
          type="button"
          onClick={() => {
            const item = itemMenu;
            setItemMenu(null);
            setTimeout(() => setItemToMove(item), 120);
          }}
          className="w-full min-h-[48px] px-3 flex items-center gap-3 text-sm text-stone-800 rounded-2xl active:bg-stone-100 touch-manipulation"
        >
          <Tag className="w-4 h-4 text-stone-500" />
          Byt kategori
          <span className="ml-auto text-xs text-stone-400">{itemMenu.aisle}</span>
        </button>
        <button
          type="button"
          onClick={() => {
            const item = itemMenu;
            setItemMenu(null);
            setTimeout(() => setItemToDelete(item), 120);
          }}
          className="w-full min-h-[48px] px-3 flex items-center gap-3 text-sm text-rose-700 rounded-2xl active:bg-rose-50 touch-manipulation"
        >
          <Trash2 className="w-4 h-4" />
          Ta bort från listan
        </button>
      </div>
    </div>
  );
}
