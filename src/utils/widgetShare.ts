/**
 * The shopping list as one line of text for the Inköpslista widget on Android (inkopswidget/).
 * The widget takes it from the phone's share menu and replaces its own list with it:
 * "MatKlar: 2 dl Mjölk; ✓Ägg; Bröd". A shared text may be at most 500 characters,
 * so items that are not bought go first, and what does not fit is left out.
 */
export const WIDGET_PREFIX = 'MatKlar:';
export const WIDGET_MAX_CHARS = 500;

export interface WidgetItem {
  name: string;
  checked: boolean;
}

export function buildWidgetText(items: WidgetItem[]): { text: string; sent: number; total: number } {
  const clean = items
    .map((item) => ({ name: item.name.replace(/[;\n\r]+/g, ' ').replace(/\s+/g, ' ').replace(/^✓/, '').trim(), checked: item.checked }))
    .filter((item) => item.name);
  const parts = clean.map((item) => (item.checked ? '✓' : '') + item.name);
  // What fits: first all that is left to buy, then the bought ones, in the list's own order
  const order = [...clean.keys()].sort((a, b) => Number(clean[a].checked) - Number(clean[b].checked));
  const keep = new Set<number>();
  let length = WIDGET_PREFIX.length;
  for (const i of order) {
    const add = 1 + parts[i].length + (keep.size ? 1 : 0); // a space before, and "; " between
    if (length + add > WIDGET_MAX_CHARS) continue;
    keep.add(i);
    length += add;
  }
  const text = WIDGET_PREFIX + ' ' + parts.filter((_, i) => keep.has(i)).join('; ');
  return { text, sent: keep.size, total: clean.length };
}
