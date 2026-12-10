import React from 'react';
import { splitTextIntoTimerSegments } from '../../../utils/timerParser';
import { Check, Play } from 'lucide-react';
import type { IngredientMention } from '../../../utils/stepIngredients';
import type { Recipe } from '../../../types/recipe';
import { stepTimers, RangeTimer, shortDuration } from './stepTimers';

export interface RecipeStepsProps {
  stepMentions: Record<number, IngredientMention[]>;
  setShowStepAmounts: React.Dispatch<React.SetStateAction<boolean>>;
  showStepAmounts: boolean;
  recipe: Recipe;
  completedSteps: Record<number, boolean>;
  toggleStepComplete: (stepNumber: number) => void;
  mentionAmount: (indexes: number[]) => string;
  handleStartInlineTimer: (minutes: number, label: string) => void;
}

export function RecipeSteps({ stepMentions, setShowStepAmounts, showStepAmounts, recipe, completedSteps, toggleStepComplete, mentionAmount, handleStartInlineTimer }: RecipeStepsProps) {
  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-2">
        <h2 className="font-serif text-lg font-bold text-stone-900">Gör så här</h2>
        {Object.values(stepMentions).some((list) => list.length > 0) && (
          <button
            type="button"
            onClick={() => setShowStepAmounts((v) => !v)}
            aria-pressed={!showStepAmounts}
            className="text-xs font-semibold text-[#284235] min-h-[36px] px-1 touch-manipulation"
          >
            {showStepAmounts ? 'Dölj mängder' : 'Visa mängder'}
          </button>
        )}
      </div>

    <ol className="w-full divide-y divide-[#EBE7DF] border-y border-[#EBE7DF]">
      {recipe.instructions.map((inst, idx) => {
        const isStepDone = !!completedSteps[inst.stepNumber];
        const segments = splitTextIntoTimerSegments(inst.text);
        // A new part of the recipe ("Tomatsås") starts with its heading, as in the ingredients
        const section = inst.section || undefined;
        const startsSection = section !== (recipe.instructions[idx - 1]?.section || undefined);
        const heading = startsSection && (section || idx > 0) ? section || 'Övrigt' : null;

        return (
          <React.Fragment key={inst.stepNumber}>
          {heading && (
            <li className="pt-5 pb-1.5 !border-b-0">
              <h3 className="font-serif font-bold text-[15px] text-stone-900 leading-snug">{heading}</h3>
            </li>
          )}
          <li
            onClick={() => toggleStepComplete(inst.stepNumber)}
            className={`py-3.5 cursor-pointer touch-manipulation w-full ${heading ? "!pt-1" : ""}`}
          >
            <div className="flex items-start gap-3 min-w-0">
              <div
                className={`w-6 pt-px font-serif font-bold text-base leading-snug shrink-0 tabular-nums ${
                  isStepDone ? 'text-[#284235]' : 'text-stone-400'
                }`}
              >
                {isStepDone ? <Check className="w-4 h-4 mt-0.5 stroke-[3]" aria-label="Klart" /> : inst.stepNumber}
              </div>

              <div
                className={`text-sm leading-relaxed flex-1 min-w-0 ${
                  isStepDone ? 'line-through text-stone-400' : 'text-stone-800'
                }`}
              >
                {(() => {
                  // Each ingredient's amount is shown the first time it is named in the step
                  const seen = new Set<number>();
                  const mentions = (stepMentions[inst.stepNumber] || []).filter((m) => {
                    const fresh = m.ingredients.filter((i) => !seen.has(i));
                    fresh.forEach((i) => seen.add(i));
                    return fresh.length > 0;
                  });
                  let offset = 0;
                  return segments.map((seg, sIdx) => {
                    const segStart = offset;
                    offset += seg.text.length;
                    if (seg.timer) {
                      return (
                        <span key={sIdx} className={isStepDone ? '' : 'font-semibold text-stone-900'}>
                          {seg.text}
                        </span>
                      );
                    }
                    // Plain text, with the ingredients and their amounts marked out
                    const parts: React.ReactNode[] = [];
                    let pos = segStart;
                    for (const m of mentions) {
                      if (m.start < pos || m.end > offset) continue;
                      if (m.start > pos) parts.push(inst.text.slice(pos, m.start));
                      parts.push(
                        <span key={`${inst.stepNumber}-${m.start}`} className={isStepDone ? '' : 'font-bold text-[#284235]'}>
                          {inst.text.slice(m.start, m.end)}
                          {showStepAmounts && mentionAmount(m.ingredients) && (
                            <span> ({mentionAmount(m.ingredients)})</span>
                          )}
                        </span>
                      );
                      pos = m.end;
                    }
                    if (pos < offset) parts.push(inst.text.slice(pos, offset));
                    return <React.Fragment key={sIdx}>{parts}</React.Fragment>;
                  });
                })()}

                {!isStepDone && stepTimers(segments).length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-x-4">
                    {stepTimers(segments).map((t) =>
                      t.maxMinutes ? (
                        <RangeTimer key={`${t.minutes}-${t.maxMinutes}`} min={t.minutes} max={t.maxMinutes} label={t.label} onStart={handleStartInlineTimer} />
                      ) : (
                      <button
                        key={t.minutes}
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleStartInlineTimer(t.minutes, t.label);
                        }}
                        className="inline-flex items-center gap-1.5 min-h-[40px] text-sm font-semibold text-[#284235] touch-manipulation"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Starta timer {shortDuration(t.minutes)}
                      </button>
                      )
                    )}
                  </div>
                )}
              </div>
            </div>
          </li>
          </React.Fragment>
        );
      })}
    </ol>
    </div>
  );
}
