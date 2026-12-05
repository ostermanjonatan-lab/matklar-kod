/** What is typed in the add field of the shopping list, like "2 paket smör". */
import { capitalizeFirst, cleanLeadingStepNumber } from '../formatters';
import { isCommonPantryStaple, detectAisle } from './aisles';
import { parseIngredientLine } from './ingredientLine';

export interface ParsedSmartItem {
  name: string;
  amount: number | null;
  unit: string;
  aisle: string;
  comment?: string;
  isPantryStaple: boolean;
  rawInput: string;
}

/**
 * Natural language item parser for single-line inputs like:
 * - "1 kg vetemjöl" -> amount: 1, unit: "kg", name: "Vetemjöl", aisle: "Skafferi"
 * - "500g smör" -> amount: 500, unit: "g", name: "Smör", aisle: "Mejeri"
 * - "2 st mjölk" -> amount: 2, unit: "st", name: "Mjölk", aisle: "Mejeri"
 * - "kaffe" -> amount: null, unit: "st", name: "Kaffe", aisle: "Skafferi"
 * - "olivolja (eko)" -> amount: null, name: "Olivolja", comment: "eko"
 */
export function parseSmartItemInput(rawInput: string): ParsedSmartItem {
  const original = (rawInput || '').trim();
  if (!original) {
    return {
      name: '',
      amount: null,
      unit: 'st',
      aisle: 'Övrigt',
      isPantryStaple: false,
      rawInput: '',
    };
  }

  let text = original;

  // 1. Extract optional trailing comment in parentheses: "1 kg mjöl (ekologiskt)"
  let extractedComment: string | undefined = undefined;
  const parenMatch = text.match(/\(([^)]+)\)$/);
  if (parenMatch) {
    extractedComment = parenMatch[1].trim();
    text = text.replace(/\(([^)]+)\)$/, '').trim();
  }

  // 2. Parse using parseIngredientLine
  const parsed = parseIngredientLine(text);

  if (parsed && parsed.name && parsed.name.trim().length > 0) {
    return {
      name: parsed.name,
      amount: parsed.amount,
      unit: parsed.unit || 'st',
      aisle: parsed.aisle || detectAisle(parsed.name),
      comment: extractedComment,
      isPantryStaple: parsed.isPantryStaple,
      rawInput: original,
    };
  }

  // 3. Fallback for custom names that didn't match regular patterns
  const cleanFallback = cleanLeadingStepNumber(text) || text;
  const fallbackName = capitalizeFirst(cleanFallback.trim());
  return {
    name: fallbackName,
    amount: null,
    unit: 'st',
    aisle: detectAisle(fallbackName),
    comment: extractedComment,
    isPantryStaple: isCommonPantryStaple(fallbackName),
    rawInput: original,
  };
}
