import React from 'react';
import { Toast } from '../../layout/Toast';
import type { Recipe } from '../../../types/recipe';

export interface RecipeNotesProps {
  isEditingNotes: boolean;
  setIsEditingNotes: React.Dispatch<React.SetStateAction<boolean>>;
  recipe: Recipe;
  notesDraft: string;
  setNotesDraft: React.Dispatch<React.SetStateAction<string>>;
  handleSaveNotes: () => void;
  showNotesSavedToast: boolean;
}

export function RecipeNotes({ isEditingNotes, setIsEditingNotes, recipe, notesDraft, setNotesDraft, handleSaveNotes, showNotesSavedToast }: RecipeNotesProps) {
  return (
    <div className="space-y-2 w-full">
      <div className="flex items-center justify-between">
        <h2 className="font-serif text-lg font-bold text-stone-900">Anteckningar</h2>

        {!isEditingNotes && (
          <button
            type="button"
            onClick={() => setIsEditingNotes(true)}
            className="text-sm text-[#284235] font-semibold min-h-[40px] px-1 touch-manipulation shrink-0"
          >
            {recipe.notes ? 'Ändra' : 'Skriv anteckning'}
          </button>
        )}
      </div>

      {isEditingNotes ? (
        <div className="space-y-3 animate-fade-in">
          <textarea
            value={notesDraft}
            onChange={(e) => setNotesDraft(e.target.value)}
            placeholder="Till exempel mindre salt, eller dubbel sats sås"
            className="w-full h-24 p-3 bg-[#FCFAF5] border border-[#EBE7DF] rounded-2xl text-xs text-stone-900 focus:outline-none focus:ring-2 focus:ring-[#284235]"
          />
          <div className="flex gap-2 justify-end">
            <button
              type="button"
              onClick={() => {
                setNotesDraft(recipe.notes || '');
                setIsEditingNotes(false);
              }}
              className="px-4 py-2.5 rounded-xl text-xs font-semibold text-stone-600 bg-stone-100 hover:bg-stone-200 touch-manipulation min-h-[44px]"
            >
              Avbryt
            </button>
            <button
              type="button"
              onClick={handleSaveNotes}
              className="px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-[#284235] hover:bg-black touch-manipulation min-h-[44px]"
            >
              Spara
            </button>
          </div>
        </div>
      ) : (
        <div>
          {recipe.notes ? (
            <p className="text-sm text-stone-700 leading-relaxed whitespace-pre-line">{recipe.notes}</p>
          ) : (
            <p className="text-sm text-stone-400">Inga anteckningar.</p>
          )}
        </div>
      )}

      {showNotesSavedToast && <Toast message="Anteckningen är sparad för hela hushållet" />}
    </div>
  );
}
