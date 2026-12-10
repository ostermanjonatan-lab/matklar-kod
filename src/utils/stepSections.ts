import type { Instruction } from '../types/recipe';
import { cleanLeadingStepNumber } from './formatters';
import { cleanSectionHeading, isTypedSectionHeading } from './parser/recipeLines';

/**
 * The steps field in the recipe form, one step per line. A heading on a line of its own
 * ("Tomatsås:") is the part of the steps under it, as in the ingredient field.
 */
export function parseInstructionsText(rawText: string): Instruction[] {
  const result: Instruction[] = [];
  let section: string | undefined;
  for (const line of (rawText || '').split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    if (isTypedSectionHeading(trimmed)) {
      const heading = cleanSectionHeading(trimmed);
      // "Övrigt" is the form's name for the steps under no heading
      section = heading && heading.toLowerCase() !== 'övrigt' ? heading : undefined;
      continue;
    }
    const text = cleanLeadingStepNumber(trimmed);
    if (!text) continue;
    result.push({ stepNumber: result.length + 1, text, ...(section ? { section } : {}) });
  }
  return result;
}

/** The steps as the form shows them: a part starts with its heading and a colon, after an empty line. */
export function formatInstructionsToText(instructions?: Instruction[] | null): string {
  const lines: string[] = [];
  let section: string | undefined;
  for (const inst of instructions || []) {
    if ((inst.section || undefined) !== section) {
      section = inst.section || undefined;
      if (lines.length > 0) lines.push('');
      lines.push(section ? `${section}:` : 'Övrigt:');
    }
    lines.push(inst.text);
  }
  return lines.join('\n');
}

/** One heading over all the steps (often "Gör så här" or the name of the dish) says nothing about parts. */
export function dropLoneStepSection(instructions: Instruction[]): Instruction[] {
  const sections = new Set(instructions.map((i) => i.section || ''));
  if (sections.size === 1 && !sections.has('')) {
    return instructions.map(({ section: _section, ...rest }) => rest);
  }
  return instructions;
}
