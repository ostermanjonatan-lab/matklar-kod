/** The steps of a recipe, split and cleaned, from the page data or from text. */
import type { Instruction } from '../../types/recipe';
import { cleanSectionHeading, INSTRUCTION_HEADER } from '../../utils/parser/recipeLines';
import { dropLoneStepSection } from '../../utils/stepSections';
import { cleanHtmlText } from './pageText';

/**
 * Cleans instruction step text by stripping leading numbers, bullets, dashes, checkboxes, and markdown artifacts.
 * E.g. "7. - [x] Toppa med persilja" -> "Toppa med persilja"
 *      "- Stek kycklingen" -> "Stek kycklingen"
 */
export function cleanLeadingStepNumber(text: string): string {
  if (!text) return '';

  return text
    // 0. Invisible characters copied along with the text, which would hide the step number
    .replace(/[\u200B-\u200F\u2060\uFEFF\u00AD]/g, '')
    .replace(/[\u00A0\u202F]/g, ' ')
    .trim()
    // 1. Strip markdown images and HTML tags
    .replace(/!\[.*?\]\(.*?\)/g, '')
    .replace(/<[^>]+>/g, '')
    // 2. Strip markdown links keeping inner text
    .replace(/\[(.*?)\]\(.*?\)/g, '$1')
    // 3. Strip checkbox markers: [x], [ ], [X], etc. anywhere in line
    .replace(/\[[ xX✓✔☑☐\s]*\]/g, '')
    // 4. Strip leading numbers like "1. ", "1) ", "Steg 1: ", "1 - "
    .replace(/^(?:[sS]teg|[sS]tep)?\s*\d{1,2}\s*[:\.\-–\)]\s*/, '')
    // 5. Strip leading bullets, dashes, dots, stars (e.g. "- ", "• ", "* ", "– ", "— ")
    .replace(/^[•\-\*–—\+\.]+\s*/, '')
    // 6. Strip leading numbers again if formatted as "- 1. "
    .replace(/^(?:[sS]teg|[sS]tep)?\s*\d{1,2}\s*[:\.\-–\)]\s*/, '')
    // 7. Strip leading dashes again in case of "1. - "
    .replace(/^[•\-\*–—\+\.]+\s*/, '')
    .trim();
}

/**
 * Splits raw instruction text into distinct individual steps.
 */
export function splitStepText(rawText: string): string[] {
  if (!rawText || !rawText.trim()) return [];

  const steps: string[] = [];

  // 1. If HTML tags are present
  if (/<(li|p|div|br\s*\/?)>/i.test(rawText)) {
    const parser = new DOMParser();
    const tempDoc = parser.parseFromString(`<div>${rawText}</div>`, 'text/html');

    const listItems = tempDoc.querySelectorAll('li');
    if (listItems.length > 0) {
      listItems.forEach((li) => {
        const text = cleanHtmlText(li.textContent || '');
        if (text && text.length > 3) steps.push(text);
      });
    }

    if (steps.length === 0) {
      const pItems = tempDoc.querySelectorAll('p');
      if (pItems.length > 0) {
        pItems.forEach((p) => {
          const text = cleanHtmlText(p.textContent || '');
          if (text && text.length > 3) steps.push(text);
        });
      }
    }

    if (steps.length === 0) {
      const parts = rawText.split(/<br\s*\/?>/i);
      parts.forEach((part) => {
        const text = cleanHtmlText(part);
        if (text && text.length > 3) steps.push(text);
      });
    }

    if (steps.length > 0) {
      return steps.map(cleanLeadingStepNumber);
    }
  }

  // 2. Split on newlines if text has line breaks
  if (rawText.includes('\n')) {
    const lines = rawText.split(/\r?\n+/);
    for (const line of lines) {
      const cleaned = cleanHtmlText(line);
      if (cleaned && cleaned.length > 3) {
        if (/(?:^|\s)\d+[\.\)]\s+/.test(cleaned)) {
          const subSteps = splitNumberedSteps(cleaned);
          steps.push(...subSteps);
        } else {
          steps.push(cleaned);
        }
      }
    }
    if (steps.length > 0) {
      return steps.map(cleanLeadingStepNumber);
    }
  }

  // 3. Split by numbered bullets
  if (/(?:^|\s)(?:\d+[.)]|[sS]teg\s+\d+[:.]?)\s+/.test(rawText)) {
    const numbered = splitNumberedSteps(rawText);
    if (numbered.length > 0) {
      return numbered.map(cleanLeadingStepNumber);
    }
  }

  const finalClean = cleanHtmlText(rawText);
  return finalClean ? [cleanLeadingStepNumber(finalClean)] : [];
}

/**
 * Splits "1. Sätt ugnen på. 2. Dela varje potatisbulle i 4. Lägg bitarna ..." into steps. A
 * number only starts a step when it comes first or after the end of a sentence, and is the
 * next number in the row (1, 2, 3 ...). So the "4." in "dela i 4." stays in its sentence.
 */
function splitNumberedSteps(text: string): string[] {
  const marker = /(^|[.!?:;)]\s+|\n\s*)(?:[sS]teg\s+)?(\d{1,2})(?:[.)]|:)?\s+(?=\S)/g;
  const cuts: number[] = [];
  let expected: number | null = null;
  let m: RegExpExecArray | null;
  while ((m = marker.exec(text))) {
    const n = Number(m[2]);
    const isStepWord = /steg\s+$/i.test(text.slice(m.index + m[1].length, m.index + m[0].length - m[2].length - 1)) || /^(?:[sS]teg)/.test(text.slice(m.index + m[1].length));
    const hasMark = /[.):]\s+$/.test(m[0]) || isStepWord;
    if (!hasMark) continue;
    if (expected === null ? n === 1 || cuts.length === 0 && m.index === 0 : n === expected) {
      cuts.push(m.index + m[1].length);
      expected = n + 1;
    }
  }
  if (cuts.length < 2) {
    const whole = cleanHtmlText(text);
    return whole ? [whole] : [];
  }
  const result: string[] = [];
  const head = cleanHtmlText(text.slice(0, cuts[0]));
  if (head && head.length > 3) result.push(head);
  cuts.forEach((start, i) => {
    const cleaned = cleanHtmlText(text.slice(start, cuts[i + 1] ?? text.length));
    if (cleaned && cleaned.length > 3) result.push(cleaned);
  });
  return result;
}

/**
 * Extract instructions recursively from JSON-LD schema
 */
export function extractInstructionsFromJsonLd(rawInstructions: any): Instruction[] {
  if (!rawInstructions) return [];

  const rawSteps: { text: string; section?: string }[] = [];

  // A HowToSection ("Tomatsås", with its own steps) gives its name to the steps in it
  function traverse(item: any, section?: string) {
    if (!item) return;

    if (typeof item === 'string') {
      rawSteps.push({ text: item, section });
    } else if (Array.isArray(item)) {
      item.forEach((x) => traverse(x, section));
    } else if (typeof item === 'object') {
      if (item.itemListElement) {
        const name = typeof item.name === 'string' ? cleanSectionHeading(cleanHtmlText(item.name)) : '';
        // Names that say nothing about a part ("Första instruktionen" at Arla, "Gör så här") are no heading
        const says = name && name.length <= 60 && !INSTRUCTION_HEADER.test(name) && !/^(första|andra|tredje|\d+\.?)\s+(instruktion|steg|del)/i.test(name);
        traverse(item.itemListElement, says ? name : undefined);
      } else if (item.text) {
        rawSteps.push({ text: item.text, section });
      } else if (item.description) {
        rawSteps.push({ text: item.description, section });
      } else if (item.name) {
        rawSteps.push({ text: item.name, section });
      }
    }
  }

  traverse(rawInstructions);

  let steps = rawSteps.flatMap(({ text, section }) => splitStepText(text).map((t) => ({ text: t, section })));

  // Steps written as one block of several sentences become one step per sentence
  if (steps.length === 1) {
    const sentences = steps[0].text
      .split(/(?<=[.!?])\s+(?=[A-ZÅÄÖÉ0-9])/)
      .map((t) => t.trim())
      .filter(Boolean);
    if (sentences.length >= 3) steps = sentences.map((t) => ({ text: t, section: steps[0].section }));
  }

  return dropLoneStepSection(
    steps.map(({ text, section }, idx) => ({
      stepNumber: idx + 1,
      text: cleanLeadingStepNumber(text),
      ...(section ? { section } : {}),
    })),
  );
}
