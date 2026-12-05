/** Amounts and units: "1 1/2", "½", "msk" and their other spellings, and characters the text reading gets wrong. */

export function parseFractionOrNumber(raw: string): number | null {
  if (!raw) return null;
  let str = raw.trim();

  // A range with fractions, e.g. "½-1" or "1 ½–2": the middle of the two, like "2-3" below
  const fracRange = str.match(/^([\d½¼¾⅓⅔⅛\s\/.,]+?)\s*[-–]\s*([\d½¼¾⅓⅔⅛\s\/.,]+)$/);
  if (fracRange && /[½¼¾⅓⅔⅛\/]/.test(str)) {
    const low = parseFractionOrNumber(fracRange[1]);
    const high = parseFractionOrNumber(fracRange[2]);
    if (low !== null && high !== null && low >= 0 && high >= 0) {
      return Math.round(((low + high) / 2) * 100) / 100;
    }
  }

  // Handle range like "1-2" or "2,5–3" -> the middle of the two
  if (/^\d+(?:[.,]\d+)?\s*[-–]\s*\d+(?:[.,]\d+)?$/.test(str)) {
    const parts = str.split(/[-–]/);
    const low = parseFloat(parts[0].replace(',', '.'));
    const high = parseFloat(parts[1].replace(',', '.'));
    if (!isNaN(low) && !isNaN(high)) {
      return Math.round(((low + high) / 2) * 10) / 10;
    }
  }

  let unicodeAdded = 0;
  if (str.includes('½')) { unicodeAdded += 0.5; str = str.replace('½', '').trim(); }
  else if (str.includes('¼')) { unicodeAdded += 0.25; str = str.replace('¼', '').trim(); }
  else if (str.includes('¾')) { unicodeAdded += 0.75; str = str.replace('¾', '').trim(); }
  else if (str.includes('⅓')) { unicodeAdded += 0.33; str = str.replace('⅓', '').trim(); }
  else if (str.includes('⅔')) { unicodeAdded += 0.67; str = str.replace('⅔', '').trim(); }
  else if (str.includes('⅛')) { unicodeAdded += 0.125; str = str.replace('⅛', '').trim(); }

  if (!str && unicodeAdded > 0) return unicodeAdded;

  if (str.includes('/')) {
    const spaceParts = str.split(/\s+/);
    if (spaceParts.length > 1) {
      const whole = parseFloat(spaceParts[0].replace(',', '.')) || 0;
      const fracParts = spaceParts[1].split('/');
      const frac = parseFloat(fracParts[0]) / parseFloat(fracParts[1]);
      return isNaN(frac) ? null : Math.round((whole + frac + unicodeAdded) * 100) / 100;
    } else {
      const fracParts = str.split('/');
      const frac = parseFloat(fracParts[0]) / parseFloat(fracParts[1]);
      return isNaN(frac) ? null : Math.round((frac + unicodeAdded) * 100) / 100;
    }
  }

  const parsed = parseFloat(str.replace(',', '.'));
  if (isNaN(parsed)) return unicodeAdded > 0 ? unicodeAdded : null;
  return Math.round((parsed + unicodeAdded) * 100) / 100;
}

/**
 * Normalizes typical OCR misrecognitions in Swedish recipe text:
 * - Digit vs letter confusion: 'l dl' -> '1 dl', 'I tsk' -> '1 tsk', '4OOg' -> '400 g'
 * - Separates joined numbers and units: '400g' -> '400 g', '2st' -> '2 st'
 */
export function cleanOcrArtifacts(rawText: string, options: { ocr?: boolean } = { ocr: true }): string {
  if (!rawText) return '';

  // Remove null bytes and unusual control characters
  // Tabs (columns copied from a table, "pasta⇥400 g") become spaces; other control characters go
  let text = rawText
    .replace(/\t/g, ' ')
    // Invisible characters that come along when copying from apps and some pages
    // (zero-width space, joiners, soft hyphen, byte order mark) and non-breaking spaces
    .replace(/[\u200B-\u200F\u2060\uFEFF\u00AD]/g, '')
    .replace(/[\u00A0\u202F]/g, ' ')
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');

  // Fixes for misread letters only make sense for scanned text. On pasted text they do harm,
  // e.g. "Lägg i lök" would become "Lägg 1 lök".
  if (options.ocr !== false) {
    text = text
    // Replace OCR 'l' or 'I' or '|' when followed by standard units (preserving line breaks)
    .replace(/(^|[\r\n]|[ \t])[lI|]\s*(liter|dl|cl|ml|l|msk|tsk|krm|g|kg|st|kruka|burk|burkar|pkt|påse|påsar|klyfta|klyftor|skiva|skivor)(?![a-zA-ZåäöÅÄÖéü])/g, (_m, prefix, unit) => `${prefix}1 ${unit}`)
    // Replace 'l/2' or 'I/2' with '1/2' (preserving line breaks)
    .replace(/(^|[\r\n]|[ \t])[lI|]\/([248])/g, (_m, prefix, denom) => `${prefix}1/${denom}`)
    // Replace capital 'O' in numbers e.g. 4OO -> 400, 5Og -> 50 g
    .replace(/(\d)[oO](\d)/g, '$10$2')
    .replace(/(\d)[oO]\s*(g|kg|ml|dl)\b/gi, '$10 $2')
    // Fix common OCR artifact where "½ dl" is misread as "14 dl" or "24 dl" or "1/4 dl"
    .replace(/\b(?:14|24)\s*dl\s*(tomatpuré|kakao|mjöl|socker|salt|vin|olja|soja|grädde|vatten)/gi, '½ dl $1')
    // Fix OCR 8 or 9 misread as 'g' after 'ca', e.g. "ca 4008" -> "ca 400 g", "ca 2508" -> "ca 250 g"
    .replace(/\bca\s*(\d{2,4})\s*[89]\b/gi, 'ca $1 g')
    .replace(/\bca\s*(\d{2,4})[89]\b/gi, 'ca $1 g')
    // Fix OCR '1agerblad' -> 'lagerblad'
    .replace(/\b(\d+)\s*1agerblad\b/gi, '$1 lagerblad');
  }

  text = text
    // Separate fractions joined with units: e.g. "½dl" -> "½ dl"
    .replace(/([½¼¾⅓⅔⅛])\s*([a-zA-ZåäöÅÄÖ]+)/g, '$1 $2')
    // Strip abbreviation periods after common Swedish units (e.g. "st." -> "st", "dl." -> "dl")
    .replace(/(?<![a-zA-ZåäöÅÄÖé])(st|pkt|frp|förp|burk|burkar|dl|cl|ml|l|g|kg|hg|msk|tsk|krm|port|portion)\.(?=\s+[a-zåäö\d]|$)\s*/gi, '$1 ')
    // Separate joined number and unit (e.g. "400g", "2st", "1msk", "2,5dl", "2burkar"). The unit
    // must end there: "3 större" is not "3 st örre" (\b would count ö as the end of a word).
    .replace(/(\d+(?:[,\.]\d+)?)[ \t]*(g|gram|kg|kilo|kilogram|hg|hekto|hektogram|dl|deciliter|cl|centiliter|ml|milliliter|liter|msk|matsked|matskedar|tsk|tesked|teskedar|krm|kryddmått|st|styck|stycken|kruka|krukor|burk|burkar|pkt|paket|skiva|skivor|klyfta|klyftor|blad|påse|påsar|förp|frp|förpackning|förpackningar|nypa|nypor|knippe|knippen|tärning|tärningar|kub|kuber|kopp|koppar|glas|näve|nävar|droppe|droppar|kanna|kannor|bit|bitar|tub|tuber|flaska|flaskor|rulle|rullar|bunt|buntar|stång|stänger|kvist|kvistar|kula|kulor|huvud|huvuden|ask|askar|stjälk|stjälkar|skopa|skopor|korg|korgar|kartong|kartonger|bägare|tråg)(?![A-Za-zÅÄÖåäöéüÉÜ])/gi, '$1 $2')
    // Separate multi-letter unit and following food word (e.g. "1dlrött" -> "1 dl rött", "3mskolio" -> "3 msk olio")
    .replace(/\b(\d+(?:[,\.]\d+)?)(dl|cl|ml|liter|msk|tsk|krm|st|kg|hg)[ \t]*([a-zA-ZåäöÅÄÖ]{3,})\b/gi, '$1 $2 $3')
    // Separate joined number and word at word boundary (e.g. "2vitlöksklyftor" -> "2 vitlöksklyftor", "1gullök" -> "1 gullök")
    .replace(/\b(\d+)([a-zA-ZåäöÅÄÖ]{3,})\b/g, '$1 $2')
    // Normalize "2x mjölk" or "2 x mjölk" to "2 st mjölk"
    .replace(/^(\d+(?:[,\.]\d+)?)\s*[xX]\s+/i, '$1 st ')
    // Normalize inline multiple horizontal spaces (without replacing newlines)
    .replace(/[ \t]+/g, ' ');

  return text;
}

/**
 * Normalizes common variations of Swedish and metric units to standard shorthand.
 */
export function normalizeUnit(rawUnit: string): string {
  if (!rawUnit) return '';
  const u = rawUnit.toLowerCase().trim();
  switch (u) {
    case 'kilo':
    case 'kilogram':
    case 'kg':
      return 'kg';
    case 'gram':
    case 'g':
      return 'g';
    case 'hektogram':
    case 'hekto':
    case 'hg':
      return 'hg';
    case 'liter':
    case 'l':
      return 'l';
    case 'deciliter':
    case 'dl':
      return 'dl';
    case 'centiliter':
    case 'cl':
      return 'cl';
    case 'milliliter':
    case 'ml':
      return 'ml';
    case 'matsked':
    case 'matskedar':
    case 'msk':
    case 'tbsp':
    case 'tbs':
      return 'msk';
    case 'tesked':
    case 'teskedar':
    case 'tsk':
    case 'tsp':
      return 'tsk';
    case 'cup':
    case 'cups':
      return 'kopp';
    case 'kryddmått':
    case 'krm':
      return 'krm';
    case 'styck':
    case 'stycken':
    case 'st':
      return 'st';
    case 'paket':
    case 'pkt':
      return 'pkt';
    case 'förp':
    case 'frp':
      return 'frp';
    case 'förpackning':
    case 'förpackningar':
      return 'förpackning';
    case 'burkar':
    case 'burk':
      return 'burk';
    case 'påsar':
    case 'påse':
      return 'påse';
    case 'krukor':
    case 'kruka':
      return 'kruka';
    case 'klyftor':
    case 'klyfta':
      return 'klyfta';
    case 'skivor':
    case 'skiva':
      return 'skiva';
    case 'nypor':
    case 'nypa':
      return 'nypa';
    case 'knippen':
    case 'knippe':
      return 'knippe';
    case 'tärningar':
    case 'tärning':
      return 'tärning';
    case 'kuber':
    case 'kub':
      return 'kub';
    case 'koppar':
    case 'kopp':
      return 'kopp';
    case 'nävar':
    case 'näve':
      return 'näve';
    case 'droppar':
    case 'droppe':
      return 'droppe';
    case 'portion':
    case 'portioner':
      return 'portion';
    case 'port':
      return 'port';
    case 'kannor':
    case 'kanna':
      return 'kanna';
    case 'bitar':
    case 'bit':
      return 'bit';
    case 'tuber':
    case 'tub':
      return 'tub';
    case 'flaskor':
    case 'flaska':
      return 'flaska';
    case 'rullar':
    case 'rulle':
      return 'rulle';
    case 'buntar':
    case 'bunt':
      return 'bunt';
    case 'stänger':
    case 'stång':
      return 'stång';
    case 'kvistar':
    case 'kvist':
      return 'kvist';
    case 'kulor':
    case 'kula':
      return 'kula';
    case 'huvuden':
    case 'huvud':
      return 'huvud';
    case 'askar':
    case 'ask':
      return 'ask';
    case 'stjälkar':
    case 'stjälk':
      return 'stjälk';
    case 'skopor':
    case 'skopa':
      return 'skopa';
    case 'korgar':
    case 'korg':
      return 'korg';
    case 'kartonger':
    case 'kartong':
      return 'kartong';
    case 'bägare':
      return 'bägare';
    case 'tråg':
      return 'tråg';
    case 'blad':
      return 'blad';
    case 'glas':
      return 'glas';
    case 'stänk':
      return 'stänk';
    default:
      return u;
  }
}

export const VALID_UNITS = [
  'g', 'gram', 'kg', 'kilo', 'kilogram', 'hg', 'hekto', 'hektogram',
  'dl', 'deciliter', 'cl', 'centiliter', 'ml', 'milliliter', 'l', 'liter',
  'msk', 'matsked', 'matskedar', 'tsk', 'tesked', 'teskedar', 'krm', 'kryddmått', 'tsp', 'tbsp', 'tbs', 'cup', 'cups',
  'st', 'styck', 'stycken',
  'skiva', 'skivor',
  'kruka', 'krukor',
  'burk', 'burkar',
  'paket', 'pkt',
  'klyfta', 'klyftor',
  'blad',
  'port', 'portion', 'portioner',
  'förp', 'frp', 'förpackning', 'förpackningar',
  'nypa', 'nypor',
  'knippe', 'knippen',
  'påse', 'påsar',
  'droppe', 'droppar',
  'kanna', 'kannor',
  'tärning', 'tärningar',
  'kub', 'kuber',
  'stänk',
  'kopp', 'koppar',
  'glas',
  'näve', 'nävar',
  'bit', 'bitar',
  'tub', 'tuber',
  'flaska', 'flaskor',
  'rulle', 'rullar',
  'bunt', 'buntar',
  'stång', 'stänger',
  'kvist', 'kvistar',
  'kula', 'kulor',
  'huvud', 'huvuden',
  'ask', 'askar',
  'stjälk', 'stjälkar',
  'skopa', 'skopor',
  'korg', 'korgar',
  'kartong', 'kartonger',
  'bägare',
  'tråg',
  'cm', 'mm'
];
