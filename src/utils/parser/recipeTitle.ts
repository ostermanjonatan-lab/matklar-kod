/** A recipe title written the usual way, from text in capitals or with odd capitals. */

const PROPER_NOUNS = new Set([
  'albanien', 'italien', 'sicilien', 'neapel', 'puglia', 'bologna', 'rom',
  'frankrike', 'grekland', 'spanien', 'mexiko', 'thailand', 'vietnam',
  'japan', 'kina', 'sverige', 'norge', 'danmark', 'finland', 'provence',
  'toscana', 'parma', 'milano', 'genua', 'venedig', 'turkiet', 'cypern',
  'marocko', 'indien', 'amerika', 'usa', 'england', 'storbritannien'
]);

const LOWERCASE_PARTICLES = new Set([
  'och', 'med', 'i', 'på', 'av', 'till', 'eller', 'utan', 'som', 'för', 'från', 'fran',
  'à', 'la', 'al', 'alla', 'all', 'all\'', 'del', 'della', 'degli', 'di', 'da',
  'e', 'ed', 'con', 'in', 'de', 'du', 'le', 'les', 'un', 'une'
]);

export function isAllCaps(text: string): boolean {
  const letters = text.replace(/[^a-zA-ZåäöÅÄÖéèàáüï]/g, '');
  if (letters.length < 3) return false;
  const upperCount = (text.match(/[A-ZÅÄÖÉÈÀÁÜÏ]/g) || []).length;
  // If more than 55% of letters are uppercase, it's an uppercase-dominant title
  return (upperCount / letters.length) >= 0.55;
}

export function formatRecipeTitle(rawTitle: string): string {
  if (!rawTitle) return '';
  let cleaned = rawTitle.trim();

  // Strip leading stray bullets/numbers (e.g. "4 PAPPARDELLE" -> "PAPPARDELLE")
  cleaned = cleaned.replace(/^\d+\s+([A-ZÅÄÖa-zåäö])/, '$1');
  // Strip leading/trailing symbols
  cleaned = cleaned.replace(/^[#\*\-–—•~_|\s]+/, '').replace(/[#\*\-–—•~_|\s]+$/, '').trim();

  if (!cleaned) return '';

  const needsNormalization = isAllCaps(cleaned);

  // Fix common OCR typos
  cleaned = cleaned.replace(/\b(?:ala|a\s+la)\b/gi, 'à la');
  cleaned = cleaned.replace(/\bfran\b/gi, 'från');
  cleaned = cleaned.replace(/\bkörtfärs/gi, 'köttfärs');
  cleaned = cleaned.replace(/\bpagioli\b/gi, 'fagioli');

  // If already natural mixed case (e.g. "Potatisfocaccia från Puglia" or "Ceviche"), keep it but ensure first letter capitalized
  if (!needsNormalization) {
    return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
  }

  // Text mostly in capitals is written with only the first letter in capital
  const words = cleaned.toLowerCase().split(/\s+/);
  const formattedWords = words.map((w, index) => {
    const cleanWord = w.replace(/^[^\wåäöéèàáü]+|[^\wåäöéèàáü]+$/g, '');

    // Check if proper noun
    if (PROPER_NOUNS.has(cleanWord)) {
      return w.replace(cleanWord, cleanWord.charAt(0).toUpperCase() + cleanWord.slice(1));
    }

    // Always capitalize first word
    if (index === 0) {
      return w.charAt(0).toUpperCase() + w.slice(1);
    }

    // If word after a colon, dash, or parenthesis
    const prevWord = words[index - 1];
    if (prevWord && /[:\-–—(]$/.test(prevWord)) {
      return w.charAt(0).toUpperCase() + w.slice(1);
    }

    // Small particles remain lowercase
    if (LOWERCASE_PARTICLES.has(cleanWord)) {
      return w.toLowerCase();
    }

    // In Swedish titles, general words are lowercase
    return w.toLowerCase();
  });

  return formattedWords.join(' ');
}

// ── Pasted recipe text ─────────────────────────────────────────────────────
