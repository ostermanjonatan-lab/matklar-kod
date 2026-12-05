/** Ingredients and steps read from the page's own HTML, when the page data has none. */
import type { Ingredient, Instruction } from '../../types/recipe';
import { cleanSectionHeading, dropLoneSection, isIngredientSubheading, parseIngredientLine, parseRawRecipeText } from '../../utils/ingredientParser';
import { cleanHtmlText } from './pageText';
import { cleanLeadingStepNumber, splitStepText } from './steps';

/**
 * Helper to check if a text line looks like a potential ingredient or food component
 */
export function isPotentialIngredientLine(text: string): boolean {
  if (!text || text.length < 2 || text.length > 90) return false;
  const low = text.toLowerCase().trim();
  if (
    low.includes('cookie') ||
    low.includes('privacy') ||
    low.includes('policy') ||
    low.includes('logga in') ||
    low.includes('skriv ut') ||
    low.includes('dela recept') ||
    low.includes('betygsätt') ||
    low.includes('lämna en kommentar') ||
    low.includes('relaterade inlägg') ||
    low === 'av' ||
    low === 'på' ||
    low.includes('opted') ||
    // Reject markdown links (almost always navigation or social links)
    /\[.*?\]\(https?:\/\/[^\s)]*\)/i.test(text) ||
    // Reject date patterns (e.g. "20 april, 2026", "17 maj 2024")
    /\b(?:januari|februari|mars|april|maj|juni|juli|augusti|september|oktober|november|december)\b/i.test(low)
  ) {
    return false;
  }
  const parsed = parseIngredientLine(text);
  if (!parsed) return false;
  if (parsed.amount !== null && (parsed.unit || parsed.name.length > 2)) return true;
  const commonUnmeasured = [
    'salt', 'peppar', 'svartpeppar', 'vitpeppar', 'flingsalt', 'olja', 'rapsolja',
    'olivolja', 'smör', 'vatten', 'koriander', 'persilja', 'dill', 'gräslök',
    'topping', 'garnering', 'soja', 'sesamolja', 'is', 'salladslök', 'gurka',
    // Garnish and the like, often written without an amount ("citronskivor eller limeskivor")
    'citron', 'lime', 'mynta', 'basilika', 'timjan', 'rosmarin', 'chili', 'socker', 'honung',
  ];
  return commonUnmeasured.some((k) => parsed.name.toLowerCase().includes(k));
}

/**
 * Extracts ingredients from semantic headings (e.g. <h3>Ingredienser</h3> or <strong>Du behöver:</strong>)
 * and their following siblings (<ul>, <ol>, or <p> with <br> tags).
 * Handles personal blogs and smaller sites (Zeinas Kitchen, Victoria's Provkök, etc.).
 */
function extractIngredientsFromSemanticHeadings(doc: Document): Ingredient[] {
  const headingSelectors = 'h1, h2, h3, h4, h5, h6, p strong, div strong, p b, div b, .heading, [class*="heading"], [class*="title"]';
  const headings = Array.from(doc.querySelectorAll(headingSelectors));

  const isIngHeading = (text: string) => {
    const clean = text.replace(/[*_#`~:]/g, '').trim().toLowerCase();
    return (
      /^(?:ingredienser|du behöver|det här behöver du|detta behöver du|det behöver du|vad du behöver|innehåll|ingrediens|ingredients)(?:\s*\(.*?\))?$/i.test(clean) ||
      clean.startsWith('ingredienser till') ||
      clean.startsWith('det här behöver du')
    );
  };

  const isInstHeading = (text: string) => {
    const clean = text.replace(/[*_#`~:]/g, '').trim().toLowerCase();
    return (
      /^(?:gör så här|gör såhär|så här gör du|så gör du|tillagning|instruktioner|instruktion|arbetsgång|tillredning|beredning|metod|directions|instructions|method|preparation)(?:\s*\(.*?\))?$/i.test(clean) ||
      clean.startsWith('gör så här') ||
      clean.startsWith('gör såhär') ||
      clean.startsWith('så här gör du') ||
      clean.startsWith('så gör du')
    );
  };

  for (const heading of headings) {
    const headingText = heading.textContent || '';
    if (!isIngHeading(headingText)) continue;

    const collected: Ingredient[] = [];

    // Case A: Inside the parent element itself (e.g. <p><strong>Ingredienser:</strong><br>400g...<br>...</p>)
    const parent = heading.parentElement;
    if (parent && (parent.tagName.toLowerCase() === 'p' || parent.tagName.toLowerCase() === 'div')) {
      const parentHtml = parent.innerHTML;
      if (/<br\s*\/?>/i.test(parentHtml)) {
        const parts = parentHtml.split(/<br\s*\/?>/i);
        for (const part of parts) {
          const cleanPart = cleanHtmlText(part);
          if (cleanPart && !isIngHeading(cleanPart) && isPotentialIngredientLine(cleanPart)) {
            const parsed = parseIngredientLine(cleanPart);
            if (parsed) collected.push(parsed);
          }
        }
      }
    }

    // Case B: Traversing following sibling elements
    let sibling: Element | null = parent && parent.tagName.toLowerCase() === 'p'
      ? parent.nextElementSibling
      : heading.nextElementSibling;

    let iterations = 0;
    while (sibling && iterations < 30) {
      iterations++;
      const tag = sibling.tagName.toLowerCase();
      const sibText = sibling.textContent || '';

      // Stop if we hit instructions heading
      if (isInstHeading(sibText)) break;

      // Stop if we hit a major article heading that is NOT an ingredient subhead
      if (/^h[1-3]$/.test(tag) && !sibText.toLowerCase().includes('till') && !sibText.toLowerCase().includes('sås') && !sibText.toLowerCase().includes('deg')) {
        break;
      }

      // Stop if reaching comment / footer sections
      const sibLow = sibText.toLowerCase();
      if (sibLow.includes('lämna en kommentar') || sibLow.includes('relaterade inlägg') || sibLow.includes('om författaren')) {
        break;
      }

      // 1. Unordered / ordered list
      if (tag === 'ul' || tag === 'ol') {
        const lis = sibling.querySelectorAll('li');
        lis.forEach((li) => {
          const text = cleanHtmlText(li.textContent || '');
          if (isPotentialIngredientLine(text)) {
            const parsed = parseIngredientLine(text);
            if (parsed) collected.push(parsed);
          }
        });
      }
      // 2. Paragraph or Div with <br> or single ingredient line
      else if (tag === 'p' || tag === 'div') {
        if (/<br\s*\/?>/i.test(sibling.innerHTML)) {
          const parts = sibling.innerHTML.split(/<br\s*\/?>/i);
          for (const part of parts) {
            const cleanPart = cleanHtmlText(part);
            if (isPotentialIngredientLine(cleanPart)) {
              const parsed = parseIngredientLine(cleanPart);
              if (parsed) collected.push(parsed);
            }
          }
        } else {
          const cleanText = cleanHtmlText(sibText);
          if (isPotentialIngredientLine(cleanText)) {
            const parsed = parseIngredientLine(cleanText);
            if (parsed) collected.push(parsed);
          }
        }
      }

      sibling = sibling.nextElementSibling;
    }

    if (collected.length >= 2) {
      return collected;
    }
  }

  return [];
}

/**
 * Extracts instructions from semantic headings (e.g. <h3>Gör så här</h3> or <strong>Så här gör du:</strong>)
 * and their following siblings (<ol>, <ul>, or <p> tags).
 */
function extractInstructionsFromSemanticHeadings(doc: Document): Instruction[] {
  const headingSelectors = 'h1, h2, h3, h4, h5, h6, p strong, div strong, p b, div b, .heading, [class*="heading"], [class*="title"]';
  const headings = Array.from(doc.querySelectorAll(headingSelectors));

  const isInstHeading = (text: string) => {
    const clean = text.replace(/[*_#`~:]/g, '').trim().toLowerCase();
    return (
      /^(?:gör så här|gör såhär|så här gör du|så gör du|tillagning|instruktioner|instruktion|arbetsgång|tillredning|beredning|metod|directions|instructions|method|preparation)(?:\s*\(.*?\))?$/i.test(clean) ||
      clean.startsWith('gör så här') ||
      clean.startsWith('gör såhär') ||
      clean.startsWith('så här gör du') ||
      clean.startsWith('så gör du')
    );
  };

  const stopPhrases = [
    'var receptet gott', 'vad tyckte du', 'kommentera', 'tipsa eller fråga',
    'betygsätt', 'fler recept', 'liknande recept', 'relaterade recept',
    'relaterade inlägg', 'om författaren', 'lämna en kommentar', 'dela recept',
    'publicerad i', 'kategorier', 'skriv ut', 'klimatguiden', 'näringsvärde',
    'dela på facebook', 'följ på instagram'
  ];

  for (const heading of headings) {
    const headingText = heading.textContent || '';
    if (!isInstHeading(headingText)) continue;

    const collectedSteps: string[] = [];

    // Case A: Initial text right inside the parent element (e.g. <p><strong>Gör såhär:</strong><br>Börja med att...<br><br>...</p>)
    const parent = heading.parentElement;
    if (parent && (parent.tagName.toLowerCase() === 'p' || parent.tagName.toLowerCase() === 'div')) {
      const parentHtml = parent.innerHTML;
      if (/<br\s*\/?>/i.test(parentHtml)) {
        const parts = parentHtml.split(/<br\s*\/?>/i);
        for (const part of parts) {
          const cleanPart = cleanHtmlText(part);
          if (cleanPart && !isInstHeading(cleanPart) && cleanPart.length > 10) {
            const split = splitStepText(cleanPart);
            collectedSteps.push(...split);
          }
        }
      }
    }

    // Case B: Traversing sibling elements
    let sibling: Element | null = parent && parent.tagName.toLowerCase() === 'p'
      ? parent.nextElementSibling
      : heading.nextElementSibling;

    let iterations = 0;
    while (sibling && iterations < 30) {
      iterations++;
      const tag = sibling.tagName.toLowerCase();
      const sibText = cleanHtmlText(sibling.textContent || '');
      const sibLow = sibText.toLowerCase();

      if (stopPhrases.some((p) => sibLow.includes(p))) {
        break;
      }
      if (/^h[1-2]$/.test(tag) && !isInstHeading(sibText)) {
        break;
      }

      // 1. Ordered or unordered list
      if (tag === 'ol' || tag === 'ul') {
        const lis = sibling.querySelectorAll('li');
        lis.forEach((li) => {
          const text = cleanHtmlText(li.textContent || '');
          if (text && text.length > 5) {
            const split = splitStepText(text);
            collectedSteps.push(...split);
          }
        });
      }
      // 2. Paragraphs or Divs
      else if (tag === 'p' || tag === 'div') {
        if (sibText.length > 10) {
          const split = splitStepText(sibText);
          collectedSteps.push(...split);
        }
      }

      sibling = sibling.nextElementSibling;
    }

    if (collectedSteps.length >= 2) {
      return collectedSteps.map((text, idx) => ({
        stepNumber: idx + 1,
        text: cleanLeadingStepNumber(text),
      }));
    }
  }

  return [];
}

/**
 * Extract instructions from DOM elements (Fallback & Enhancement for ICA, Köket, Tasteline, WordPress blogs, etc.)
 */
export function extractInstructionsFromDom(doc: Document): Instruction[] {
  // 1. Check Recipe Plugins and known class selectors
  const stepSelectors = [
    // WordPress plugins (WP Recipe Maker, PWL, Tasty Recipes, Mediavine Create, Cooked, EasyRecipe)
    '.wprm-recipe-instruction',
    '.wprm-recipe-instruction-text',
    '.wprm-recipe-instructions li',
    '.pwl-recipe-instruction',
    '.pwl-recipe-instructions li',
    '.pwl-recipe-column--instructions li',
    '.tasty-recipes-instructions li',
    '.tasty-recipe-instructions li',
    '.tasty-recipes-instructions p',
    '.mv-create-instructions li',
    '.mv-create-instructions p',
    '.cooked-recipe-directions li',
    '.cooked-recipe-instruction',
    '.easyrecipe .instruction',
    '.recipe-card-instruction',
    '.schema-recipe-instructions',
    '[class*="wprm-recipe-instruction"]',
    '[class*="pwl-recipe-instruction"]',
    '[class*="tasty-recipes-instruction"]',
    '[class*="mv-create-instruction"]',
    // Swedish recipe sites specific
    '.recipe-howto__step',
    '.recipe-instructions__step',
    '[data-test="instruction-step"]',
    '.recipe__instruction-step',
    '.recipe-instruction-step',
    '.recipe-step',
    '.step-item',
    '.recipe-instruction-item',
    '[class*="instruction-step"]',
    '[class*="instructionStep"]',
    '[class*="recipe-step"]',
    '[class*="recipeStep"]',
    '[class*="step-text"]',
    '[class*="stepText"]',
    // Standard schema / generic markup
    '[itemprop="recipeInstructions"] li',
    '[itemprop="recipeInstructions"] p',
    'ol.instructions li',
    'ul.instructions li',
    'ol.recipe-instructions li',
    'ul.recipe-instructions li',
    '.recipe-instructions li',
    '.instructions-list li',
    '.recipe-steps li',
    '[class*="instructions"] ol li',
    '[class*="instructions"] ul li',
    '[class*="directions"] ol li',
  ];

  for (const selector of stepSelectors) {
    try {
      const elements = doc.querySelectorAll(selector);
      if (elements && elements.length >= 2) {
        const steps: string[] = [];
        elements.forEach((el) => {
          const text = cleanHtmlText(el.textContent || '');
          if (text && text.length > 3) {
            const split = splitStepText(text);
            steps.push(...split);
          }
        });

        if (steps.length >= 2) {
          return steps.map((text, idx) => ({
            stepNumber: idx + 1,
            text: cleanLeadingStepNumber(text),
          }));
        }
      }
    } catch {
      // ignore
    }
  }

  // 2. Semantic headings & sibling lists/paragraphs (For smaller blogs)
  const semantic = extractInstructionsFromSemanticHeadings(doc);
  if (semantic.length >= 2) {
    return semantic;
  }

  // 3. Fallback: Parse main article content text heuristically
  try {
    const article = doc.querySelector('article, .entry-content, .post-content, .recipe-content, main');
    if (article) {
      const parsedText = parseRawRecipeText(article.textContent || '');
      if (parsedText && parsedText.instructions.length >= 2) {
        return parsedText.instructions;
      }
    }
  } catch {}

  return [];
}

/**
 * Extract ingredients from DOM elements (Fallback & Enhancement)
 */
export function extractIngredientsFromDom(doc: Document): Ingredient[] {
  // 1. Check Recipe Plugins and known class selectors
  const ingredientSelectors = [
    // WordPress plugins (WP Recipe Maker, PWL, Tasty Recipes, Mediavine Create, Cooked, EasyRecipe)
    '.wprm-recipe-ingredient',
    '.wprm-recipe-ingredients li',
    '.pwl-recipe-ingredient',
    '.pwl-recipe-ingredients > div',
    '.pwl-recipe-column--ingredients li',
    '.tasty-recipes-ingredients li',
    '.tasty-recipe-ingredients li',
    '.mv-create-ingredients li',
    '.cooked-recipe-ingredients li',
    '.easyrecipe .ingredient',
    '.recipe-card-ingredient',
    '.schema-recipe-ingredient',
    '[class*="wprm-recipe-ingredient"]',
    '[class*="pwl-recipe-ingredient"]',
    '[class*="tasty-recipes-ingredient"]',
    '[class*="mv-create-ingredient"]',
    // Standard schema / microdata
    '[itemprop="recipeIngredient"]',
    '[itemprop="ingredients"]',
    '.recipe-ingredient',
    '.recipe-ingredients__item',
    '.ingredient-list li',
    '.ingredients-list li',
    '[data-test="ingredient-item"]',
    '[data-test="ingredient"]',
    '[class*="ingredient-item"]',
    '[class*="ingredientItem"]',
    '[class*="recipe-ingredient"]',
    'ul.recipe-ingredients li',
    'ul.ingredients li',
    '.ingredients li',
  ];

  for (const selector of ingredientSelectors) {
    try {
      const elements = doc.querySelectorAll(selector);
      if (elements && elements.length >= 2) {
        const ingredients: Ingredient[] = [];
        const texts = Array.from(elements).map((el) => cleanHtmlText(el.textContent || ''));
        // A sub-heading in the list ("Sås") is the heading of the ingredients after it
        let section: string | undefined;
        texts.forEach((text, idx) => {
          if (!text || text.length <= 1) return;
          if (isIngredientSubheading(text, texts[idx + 1] || '')) {
            section = cleanSectionHeading(text) || undefined;
            return;
          }
          const parsed = parseIngredientLine(text);
          if (parsed) {
            if (section) parsed.section = section;
            ingredients.push(parsed);
          }
        });

        if (ingredients.length >= 2) {
          dropLoneSection(ingredients);
          return ingredients;
        }
      }
    } catch {
      // ignore
    }
  }

  // 2. Semantic headings & sibling lists/paragraphs (For smaller blogs like Zeinas Kitchen, Victoria's Provkök)
  const semantic = extractIngredientsFromSemanticHeadings(doc);
  if (semantic.length >= 2) {
    return semantic;
  }

  // 3. Fallback: Parse main article content text heuristically
  try {
    const article = doc.querySelector('article, .entry-content, .post-content, .recipe-content, main');
    if (article) {
      const parsedText = parseRawRecipeText(article.textContent || '');
      if (parsedText && parsedText.ingredients.length >= 2) {
        return parsedText.ingredients;
      }
    }
  } catch {}

  return [];
}

/**
 * Traverse JSON-LD object or graph to find the Recipe schema object
 */
export function findRecipeInJsonLd(obj: any): any | null {
  if (!obj || typeof obj !== 'object') return null;

  const type = obj['@type'];
  if (
    type === 'Recipe' ||
    (Array.isArray(type) && type.includes('Recipe')) ||
    (typeof type === 'string' && type.toLowerCase().includes('recipe'))
  ) {
    return obj;
  }

  if (Array.isArray(obj['@graph'])) {
    for (const item of obj['@graph']) {
      const found = findRecipeInJsonLd(item);
      if (found) return found;
    }
  }

  if (Array.isArray(obj)) {
    for (const item of obj) {
      const found = findRecipeInJsonLd(item);
      if (found) return found;
    }
  }

  for (const key of Object.keys(obj)) {
    if (typeof obj[key] === 'object' && obj[key] !== null) {
      const found = findRecipeInJsonLd(obj[key]);
      if (found) return found;
    }
  }

  return null;
}
