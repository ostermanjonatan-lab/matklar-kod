import React from 'react';

export interface RecipeActionsProps {
  handleImageShoppingClick: (e: React.MouseEvent) => void;
  addedToCart: boolean;
  setShowMealPlanPicker: React.Dispatch<React.SetStateAction<boolean>>;
  setIsEditingRecipe: React.Dispatch<React.SetStateAction<boolean>>;
  setShowDeleteConfirm: React.Dispatch<React.SetStateAction<boolean>>;
}

export function RecipeActions({ handleImageShoppingClick, addedToCart, setShowMealPlanPicker, setIsEditingRecipe, setShowDeleteConfirm }: RecipeActionsProps) {
  return (
    <div className="pt-2 space-y-2.5 w-full">
      <button
        type="button"
        onClick={handleImageShoppingClick}
        className="w-full py-4 px-4 rounded-2xl bg-[#284235] hover:bg-black active:scale-[0.98] text-white font-bold text-sm flex items-center justify-center gap-2 shadow-md transition-all touch-manipulation"
        style={{ minHeight: '54px' }}
      >
        <span>{addedToCart ? 'Tillagt i inköpslistan' : 'Lägg till i inköpslistan'}</span>
      </button>

      <button
        type="button"
        onClick={() => setShowMealPlanPicker(true)}
        className="w-full py-3.5 px-4 rounded-2xl bg-white border border-[#EBE7DF] hover:bg-stone-50 active:scale-[0.98] text-stone-800 font-semibold text-xs flex items-center justify-center gap-2 transition-all touch-manipulation shadow-xs"
        style={{ minHeight: '48px' }}
      >
        <span>Lägg till i planeraren</span>
      </button>

      <button
        type="button"
        onClick={() => setIsEditingRecipe(true)}
        className="w-full py-3.5 px-4 rounded-2xl bg-white border border-[#EBE7DF] hover:bg-stone-50 active:scale-[0.98] text-stone-800 font-semibold text-xs flex items-center justify-center gap-2 transition-all touch-manipulation"
        style={{ minHeight: '48px' }}
      >
        <span>Redigera receptet</span>
      </button>

      <button
        type="button"
        onClick={() => setShowDeleteConfirm(true)}
        className="w-full py-3.5 px-4 rounded-2xl bg-rose-50/70 hover:bg-rose-100/80 border border-rose-200 active:scale-[0.98] text-rose-700 font-semibold text-xs flex items-center justify-center gap-2 transition-all touch-manipulation"
        style={{ minHeight: '48px' }}
      >
        <span>Ta bort recept</span>
      </button>

    </div>
  );
}
