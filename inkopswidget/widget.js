const M = Modifier, P = ColorProvider;
// MatKlar's own colors: linen ground, stone text, deep green buttons, white cards with a thin line. Dark mode as the app's dark theme.
const K = { ground: P("#FCFAF5", "#1B1916"), ink: P("#1C1917", "#DCD4C7"), soft: P("#6B645D", "#9F978B"), box: P("#FFFFFF", "#25221E"), line: P("#E3DED3", "#3A352E"),
  accent: P("#284235", "#3F7458"), onAccent: P("#FFFFFF", "#FFFFFF"), track: P("#E6E1D6", "#2E2A25"), ring: P("#A8A29E", "#6C665D") };
const MAX = 100;
const bytes = s => unescape(encodeURIComponent(JSON.stringify(s))).length;
const isFull = s => s.items.length >= MAX || bytes(s) > 60000;

const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const heroSize = (value, room, most = 34) => [48, 34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-zåäö .,:]/.test(c) ? 0.62 : c > '⹿' ? 1 : 0.7), 0) * s <= room * 0.92) ?? 20;   // Serif
const disc = (icon, says, onClick, fill, ink, m = M, size = 40, enabled = true) => FilledIconButton(m.size(size), { onClick, enabled, colors: IconButtonDefaults.filledIconButtonColors({ containerColor: fill, contentColor: ink }) }, Icon(icon, M.size(20), { bold: true, contentDescription: says }));
const tick = (done, ring, fill, mark, says) => Box((done ? M.size(22).background(fill, CircleShape) : M.size(22).border(2, ring, CircleShape)).semantics({ contentDescription: says }), { contentAlignment: Alignment.Center }, done ? Icon("check", M.size(14), { tint: mark, bold: true }) : null);
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));

// The bag, w x h dp: a body that fills from the bottom with the share bought, and a handle. A high room makes a high paper bag.
const bag = (w, h, share, says) => {
  const s = Math.min(w, h), bw = h > w * 1.1 ? w : s, bh = h > w * 1.1 ? Math.min(h, w * 1.8) : s, vh = Math.round(20 * bh / bw * 100) / 100, r = n => Math.round(n * 100) / 100;
  const top = 6.8, height = vh - top - 0.6, fill = vh - 0.6 - Math.max(share, 0.12) * height, off = (fill - top) / height;
  return Canvas(M.size(bw, bh).semantics({ contentDescription: says }), { viewport: [20, vh] }, d => {
    d.drawPath({ path: Path("M7 8.6L7 5.8C7 4.1 8.3 2.8 10 2.8C11.7 2.8 13 4.1 13 5.8L13 8.6"), color: K.track, style: Stroke({ width: Math.max(2.5, bw / 14), cap: StrokeCap.Round }) });
    d.drawPath({ path: Path(`M4.4 ${top}L15.6 ${top}L16.6 ${r(vh - 0.6)}L3.4 ${r(vh - 0.6)}Z`), color: K.track });
    d.drawPath({ path: Path(`M${r(4.4 - off)} ${r(fill)}L${r(15.6 + off)} ${r(fill)}L16.6 ${r(vh - 0.6)}L3.4 ${r(vh - 0.6)}Z`), color: K.accent });
  });
};

widget = {
  initialState: { items: [], next: 1 },
  actions: {
    add(ctx, a) {
      const s = ctx.state, names = String(a.text ?? "").split(/[,;\n]/).map(t => t.trim()).filter(Boolean);
      if (!names.length) throw new Error("Skriv en vara");
      const items = s.items.map(i => ({ ...i }));
      let next = s.next;
      for (const name of names) {
        const same = items.find(i => i.name.toLowerCase() === name.toLowerCase());
        if (same) { same.done = false; continue; }
        if (items.length >= MAX) throw new Error("Listan är full");
        items.push({ id: next++, name, done: false });
      }
      if (bytes({ items, next }) > 60000) throw new Error("Listan är full");
      s.items = items; s.next = next;
    },
    toggle(ctx, a) { ctx.state.items = ctx.state.items.map(i => (i.id === a.id ? { ...i, done: !i.done } : i)); },
    clear(ctx) { ctx.state.items = ctx.state.items.filter(i => !i.done); },
  },
  render(ctx) {
    const W = ctx.width, H = ctx.height, E = edge(ctx), size = ctx.size, wide = size === "wide", small = size === "small", flat = H < 160;
    const all = ctx.state.items, n = all.length, got = all.filter(i => i.done).length, left = n - got, full = isFull(ctx.state), share = n ? got / n : 0;
    const value = full && left ? "Full" : left ? left + " kvar" : n ? "Klart" : "0 varor";
    const says = n ? got + " av " + n + " köpta" : "Kassen är tom";
    const add = disc("add", full ? "Listan är full" : "Lägg till vara", action("add"), K.accent, K.onAccent, M, 40, !full);
    const root = child => Surface({ color: K.ground, contentColor: K.ink }, child);
    const card = (m, r = 16) => m.background(K.box, RoundedCornerShape(r)).border(1, K.line, RoundedCornerShape(r));
    const heroText = (room, most = 34) => { const hs = Math.min(heroSize(value, room, most), heroSize("12 kvar", room, most)); return [hs, say(value, hs, FontWeight.Bold, K.ink, M, { fontFamily: FontFamily.Serif, fontFeatureSettings: "tnum" })]; };

    if (flat) return root(Row(M.fillMaxSize().padding({ horizontal: E, vertical: 8 }), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(12) },
      bag(56, 56, share, says), Column(M.weight(1), say("Inköpslista", 15, FontWeight.Normal, K.soft), heroText(W - 2 * E - 120, 28)[1]), add));

    const boxed = wide && W >= 300, headW = wide ? (boxed ? Math.round(W * 0.45) : 152) : W, inner = headW - 2 * E;
    const name = ["Inköpslista", "Inköp"].find(t => t.length * 0.55 * 15 <= (inner - 48) * 0.9) ?? "Inköp";
    const [hs, hero] = heroText(inner), heroH = hs > 28 ? 44 : 38, gap = wide || small ? 4 : 8, bottom = wide || small ? 12 : E;
    const head = [Row(M.fillMaxWidth().height(40), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) }, say(name, 15, FontWeight.Normal, K.soft, M.weight(1)), add),
      Box(M.fillMaxWidth().height(heroH), { contentAlignment: Alignment.CenterStart }, hero)];
    const headH = E + 40 + heroH + gap;

    const narrow = (wide ? W - headW - (boxed ? 46 : E) : W - 2 * E) < 120, rs = narrow ? 13 : 15;
    const row = (it, k) => Row(M.fillMaxWidth().fillParentMaxHeight(1 / k).toggleable(it.done, action("toggle", { id: it.id })), { horizontalArrangement: Arrangement.spacedBy(narrow ? 8 : 12), verticalAlignment: Alignment.CenterVertically },
      tick(it.done, K.ring, K.accent, K.onAccent, it.done ? "Köpt" : "Att köpa"), say(it.name, rs, FontWeight.Medium, it.done ? K.soft : K.ink, M.weight(1), { maxLines: 2, textDecoration: it.done ? TextDecoration.LineThrough : TextDecoration.None }));
    const clearRow = k => Row(M.fillMaxWidth().fillParentMaxHeight(1 / k), { verticalAlignment: Alignment.CenterVertically },
      OutlinedButton(M.height(32), { onClick: action("clear"), shape: CircleShape, border: BorderStroke(1, K.ring), colors: ButtonDefaults.outlinedButtonColors({ contentColor: K.ink }), contentPadding: PaddingValues({ horizontal: 10 }) }, say("Rensa", 13, FontWeight.Medium, K.ink)));
    const list = (m, room) => { const k = fits(room, 44, ctx); return LazyColumn(m, items(all, { key: it => it.id }, it => row(it, k)), got ? item({ key: "rensa" }, clearRow(k)) : null); };
    const emptyBox = m => Row(card(m).padding(14), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(10) },
      W - headW >= 200 ? Icon("checklist", M.size(20), { tint: K.soft }) : null, say("Tom lista", 13, FontWeight.Medium, K.soft, M.weight(1), { maxLines: 2 }));

    if (small && n && H - headH - bottom >= 44)   // small with items: the head, and the rows to tick
      return root(Column(M.fillMaxSize(), Column(M.fillMaxWidth().padding({ horizontal: E, top: E }), head),
        list(M.weight(1).padding({ horizontal: E, top: gap, bottom }), H - headH - bottom)));
    if (small || (!wide && !n)) {   // the head, and the bag in the room under it
      const room = H - headH - bottom, bh = small ? room : Math.min(room, Math.min(W - 2 * E, 160)), rest = room - bh - 12;
      return root(Column(M.fillMaxSize().padding({ horizontal: E, top: E, bottom }), head, Spacer(M.height(gap)), bag(Math.min(W - 2 * E, small ? W : bh), bh, share, says),
        !small && rest >= 56 ? [Spacer(M.height(12)), emptyBox(M.weight(1).fillMaxWidth())] : null));
    }
    if (wide) {
      const S = Math.min(56, H - headH - bottom);
      const headCol = Column(M.fillMaxHeight().width(headW).padding({ horizontal: E, top: E, bottom }), head, Spacer(M.height(gap)), S >= 44 ? bag(S, S, share, says) : null);
      return root(Row(M.fillMaxSize(), headCol, n
        ? list(boxed ? card(M.weight(1).fillMaxHeight().padding({ end: 16, vertical: 16 })).padding({ horizontal: 14, vertical: 4 }) : M.weight(1).fillMaxHeight().padding({ end: E, vertical: 12 }), H - (boxed ? 40 : 24))
        : emptyBox(M.weight(1).fillMaxHeight().padding({ end: 16, vertical: 16 }))));
    }
    // tall and large with items: the bag beside the hero where it fits, else under it, then the rows
    const beside = inner - 64 >= 110, S = 56;
    const top = beside ? [head[0], Row(M.fillMaxWidth().height(S), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) }, Box(M.weight(1), hero), bag(S, S, share, says))]
      : [...head, Spacer(M.height(4)), bag(S, S, share, says)];
    const topH = E + 40 + (beside ? S : heroH + 4 + S);
    return root(Column(M.fillMaxSize(), Column(M.fillMaxWidth().padding({ horizontal: E, top: E }), top),
      list(M.weight(1).padding({ horizontal: E, top: 8, bottom: E - 8 }), H - topH - 8 - (E - 8))));
  },
};
