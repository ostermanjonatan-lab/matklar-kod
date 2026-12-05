import React from 'react';
import { X, ChevronDown, Sun, Pencil, Check, Share2, Heart } from 'lucide-react';
import type { Recipe } from '../../../types/recipe';

export interface RecipeDetailHeaderProps {
  onBack: () => void;
  onMinimize: (() => void) | undefined;
  isWakeLockSupported: boolean;
  handleToggleWakeLock: () => Promise<void>;
  isLocked: boolean;
  setIsEditingRecipe: React.Dispatch<React.SetStateAction<boolean>>;
  handleShareRecipe: () => void;
  copiedRecently: boolean;
  toggleFavorite: (id: string) => void;
  recipe: Recipe;
}

export function RecipeDetailHeader({ onBack, onMinimize, isWakeLockSupported, handleToggleWakeLock, isLocked, setIsEditingRecipe, handleShareRecipe, copiedRecently, toggleFavorite, recipe }: RecipeDetailHeaderProps) {
  return (
    <div className="bg-[#FCFAF5]/95 backdrop-blur-md px-4 sm:px-5 pt-[max(0.75rem,env(safe-area-inset-top,0px))] sm:pt-3 pb-3 border-b border-[#EBE7DF] flex items-center justify-between shrink-0 z-20">
      <button
        type="button"
        onClick={onBack}
        className="w-10 h-10 rounded-full bg-white border border-[#EBE7DF] hover:bg-stone-50 active:scale-90 flex items-center justify-center text-stone-700 shadow-xs transition-all touch-manipulation cursor-pointer"
        aria-label="Stäng recept"
        title="Stäng recept (Esc)"
      >
        <X className="w-5 h-5 stroke-[2.2]" />
      </button>

      {onMinimize && (
        <button
          type="button"
          onClick={onMinimize}
          className="w-10 h-10 ml-2 mr-auto rounded-full bg-white border border-[#EBE7DF] hover:bg-stone-50 active:scale-90 flex items-center justify-center text-stone-700 shadow-xs transition-all touch-manipulation cursor-pointer"
          aria-label="Minimera receptet"
          title="Minimera receptet"
        >
          <ChevronDown className="w-5 h-5 stroke-[2.2]" />
        </button>
      )}

      <div className="flex items-center gap-2">
        {isWakeLockSupported && (
          <button
            type="button"
            onClick={handleToggleWakeLock}
            className={`w-10 h-10 rounded-full border active:scale-90 flex items-center justify-center shadow-xs transition-all touch-manipulation cursor-pointer ${
              isLocked
                ? 'bg-amber-100 border-amber-300 text-amber-800'
                : 'bg-white border-[#EBE7DF] hover:bg-stone-50 text-stone-700'
            }`}
            aria-label={isLocked ? 'Skärmen hålls vaken (klicka för att stänga av)' : 'Håll skärmen vaken'}
            title={isLocked ? 'Skärmen hålls vaken (aktiv)' : 'Håll skärmen vaken under matlagning'}
          >
            <Sun className={`w-4 h-4 transition-transform ${isLocked ? 'scale-110 text-amber-700 fill-amber-300' : ''}`} />
          </button>
        )}

        {/* Edit the recipe, the same as Redigera receptet further down */}
        <button
          type="button"
          onClick={() => setIsEditingRecipe(true)}
          className="w-10 h-10 rounded-full bg-white border border-[#EBE7DF] hover:bg-stone-50 active:scale-90 flex items-center justify-center text-stone-700 shadow-xs transition-all touch-manipulation cursor-pointer"
          aria-label="Redigera receptet"
          title="Redigera receptet"
        >
          <Pencil className="w-4 h-4" />
        </button>

        <button
          type="button"
          onClick={handleShareRecipe}
          className="w-10 h-10 rounded-full bg-white border border-[#EBE7DF] hover:bg-stone-50 active:scale-90 flex items-center justify-center text-stone-700 shadow-xs transition-all touch-manipulation cursor-pointer"
          aria-label="Dela receptet"
          title="Dela receptet"
        >
          {copiedRecently ? (
            <Check className="w-4 h-4 text-emerald-600 stroke-[2.5]" />
          ) : (
            <Share2 className="w-4 h-4" />
          )}
        </button>

        <button
          type="button"
          onClick={() => toggleFavorite(recipe.id)}
          className="w-10 h-10 rounded-full bg-white border border-[#EBE7DF] hover:bg-stone-50 active:scale-90 flex items-center justify-center text-stone-700 shadow-xs transition-all touch-manipulation cursor-pointer"
          aria-label="Favoritmarkera"
          title={recipe.isFavorite ? 'Ta bort favorit' : 'Favoritmarkera'}
        >
          <Heart
            className={`w-4 h-4 transition-colors ${
              recipe.isFavorite ? 'fill-rose-500 text-rose-500 scale-110' : 'text-stone-700'
            }`}
          />
        </button>
      </div>
    </div>
  );
}
