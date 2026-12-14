import { standardAmount } from '../data/standardportioner';
import { formatAmount, formatUnit } from './formatters';
import { parseIngredientLine } from './parser/ingredientLine';
import { isTypedSectionHeading, stripBullet } from './parser/recipeLines';

export interface PortionSuggestion {
  /** The line in the ingredient text */
  line: number;
  name: string;
  amount: number;
  unit: string;
  /** "500 g" */
  amountText: string;
  /** "500 g laxfilé" */
  label: string;
}

/**
 * Ingredients typed without an amount ("Laxfilé", "Fast potatis") that have a standard portion,
 * with the amount for the recipe's portions. "Salt efter smak" and headings get none.
 */
export function standardPortionSuggestions(text: string, servings: number): PortionSuggestion[] {
  const result: PortionSuggestion[] = [];
  text.split('\n').forEach((raw, line) => {
    const trimmed = stripBullet(raw.trim());
    if (!trimmed || isTypedSectionHeading(trimmed)) return;
    // A line the reading takes for noise ("Matlagningsgrädde") is kept as it is, as in the list
    const parsed = parseIngredientLine(trimmed) ?? { name: trimmed, amount: null, unit: /\befter smak\b/i.test(trimmed) ? 'efter smak' : '' };
    if (parsed.amount !== null || (parsed.unit || '').trim()) return;
    const portion = standardAmount(parsed.name, servings);
    if (!portion) return;
    const amount = `${formatAmount(portion.amount)} ${formatUnit(portion.unit, portion.amount)}`.trim();
    result.push({ line, name: parsed.name, amount: portion.amount, unit: portion.unit, amountText: amount, label: `${amount} ${parsed.name.toLowerCase()}` });
  });
  return result;
}

/** The ingredient text with the given suggestions written in front of their lines. */
export function fillStandardPortions(text: string, suggestions: PortionSuggestion[]): string {
  const lines = text.split('\n');
  for (const s of suggestions) {
    const trimmed = stripBullet((lines[s.line] || '').trim());
    if (!trimmed) continue;
    lines[s.line] = `${formatAmount(s.amount)} ${formatUnit(s.unit, s.amount)} ${trimmed}`.replace(/\s+/g, ' ').trim();
  }
  return lines.join('\n');
}
