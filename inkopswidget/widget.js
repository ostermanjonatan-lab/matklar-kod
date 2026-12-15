const M = Modifier, P = ColorProvider;
// MatKlar's own look: the green header field, linen ground, stone text, deep green checks, serif headings. Dark mode as the app's dark theme.
const K = { ground: P("#FCFAF5", "#1B1916"), band: P("#5D7065", "#22342A"), onBand: P("#FFFFFF", "#FFFFFF"), softOnBand: P("#E4EAE6", "#C9D3CD"),
  ink: P("#1C1917", "#DCD4C7"), soft: P("#6B645D", "#9F978B"), line: P("#EBE7DF", "#3A352E"), ring: P("#A8A29E", "#6C665D"),
  green: P("#284235", "#3F7458"), onGreen: P("#FFFFFF", "#FFFFFF"), checked: P("#D1FAE5", "#3F7458"), mark: P("#284235", "#FFFFFF"),
  key: P("#FFFFFF", "#3F7458"), onKey: P("#284235", "#FFFFFF") };
const MAX = 100, QUICK = ["Mjölk", "Ägg", "Bröd", "Smör", "Ost", "Kaffe", "Bananer", "Tomater", "Gurka", "Yoghurt"];
const bytes = s => unescape(encodeURIComponent(JSON.stringify(s))).length;
const isFull = s => s.items.length >= MAX || bytes(s) > 60000;

// The list that MatKlar sends with Skicka till widget: "MatKlar: 2 dl Mjölk; ✓Ägg; Bröd".
// Its text copy works too: lines that start with • (to buy) or ✓ (bought), under headings that end in a colon.
const fromApp = text => {
  const t = String(text).trim();
  if (/^matklar:/i.test(t)) return t.slice(8).split(";").map(p => p.trim()).filter(Boolean).map(p => ({ name: p.replace(/^✓\s*/, "").trim(), done: p.startsWith("✓") })).filter(i => i.name);
  const lines = t.split(/\r?\n/).map(l => l.trim()).filter(l => /^[•✓]/.test(l));
  return lines.length ? lines.map(l => ({ name: l.slice(1).trim(), done: l.startsWith("✓") })).filter(i => i.name) : null;
};

const edge = ctx => (ctx.width < 150 || ctx.height < 130 ? 16 : 20);
const say = (text, size, weight, color, m = M, more) => Text(String(text), m, { fontSize: size, fontWeight: weight, color, letterSpacing: 0, maxLines: 1, overflow: TextOverflow.Ellipsis, ...(more?.maxLines > 1 && size < 20 ? { lineHeight: size * 1.3 } : {}), ...more });
const serifSize = (value, room, most = 34) => [34, 28].find(s => s <= most && [...String(value)].reduce((w, c) => w + (/[a-zåäö .,:]/.test(c) ? 0.62 : 0.7), 0) * s <= room * 0.92) ?? 20;
const fits = (room, pitch, ctx) => Math.max(1, Math.floor(room / (pitch * Math.min(ctx.fontScale, 1.2)) + (ctx.fontScale > 1 ? 0.15 : 0)));
// The app's white square key with rounded corners, as its filter button.
const key = (says, onClick, enabled) => Box(M.requiredSize(40).clip(RoundedCornerShape(14)).background(K.key).clickable(onClick, { enabled }), { contentAlignment: Alignment.Center },
  Icon("add", M.size(20), { tint: K.onKey, bold: true, contentDescription: says }));
const tick = (done, says) => Box((done ? M.size(22).background(K.checked, CircleShape).border(2, K.green, CircleShape) : M.size(22).border(2, K.ring, CircleShape)).semantics({ contentDescription: says }), { contentAlignment: Alignment.Center },
  done ? Icon("check", M.size(13), { tint: K.mark, bold: true }) : null);

widget = {
  initialState: { items: [], next: 1 },
  actions: {
    add(ctx, a) {
      const s = ctx.state, list = fromApp(a.text ?? "");
      if (list) {   // MatKlar's list replaces the widget's
        if (!list.length) throw new Error("Listan från MatKlar är tom");
        let next = s.next;
        const items = list.slice(0, MAX).map(i => ({ id: next++, name: i.name, done: i.done }));
        if (bytes({ items, next }) > 60000) throw new Error("Listan är full");
        s.items = items; s.next = next;
        return;
      }
      const names = String(a.text ?? "").split(/[,;\n]/).map(t => t.trim()).filter(Boolean);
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
    quick(ctx, a) {
      const s = ctx.state;
      if (s.items.some(i => i.name.toLowerCase() === String(a.name).toLowerCase())) return;
      if (isFull(s)) throw new Error("Listan är full");
      s.items = [...s.items, { id: s.next, name: String(a.name), done: false }]; s.next += 1;
    },
  },
  leftOut: { small: ["quick"] },
  render(ctx) {
    const W = ctx.width, H = ctx.height, E = edge(ctx), wide = ctx.size === "wide", flat = H < 160;
    const all = ctx.state.items, n = all.length, got = all.filter(i => i.done).length, left = n - got, full = isFull(ctx.state);
    const value = full && left ? "Full" : left ? left + " kvar" : n ? "Allt köpt" : "0 varor";
    const add = key(full ? "Listan är full" : "Lägg till vara", action("add"), !full);
    const headW = wide ? Math.max(150, Math.round(W * 0.42)) : W, inner = headW - 2 * E, heroRoom = flat ? W - 2 * E - 52 : inner;
    const name = ["Inköpslista", "Inköp"].find(t => t.length * 0.6 * 15 <= (inner - 48) * 0.9) ?? "Inköp";
    const most = serifSize("12 kvar", heroRoom), hs = serifSize(value, heroRoom, most), heroH = Math.round(most * 1.3);
    const hero = Box(M.fillMaxWidth().height(heroH), { contentAlignment: Alignment.CenterStart }, say(value, hs, FontWeight.Bold, K.onBand, M, { fontFamily: FontFamily.Serif }));
    const top = Row(M.fillMaxWidth().height(40), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(8) }, say(name, 15, FontWeight.SemiBold, K.onBand, M.weight(1)), add);
    const root = child => Surface({ color: K.ground, contentColor: K.ink }, child);

    if (flat) return root(Column(M.fillMaxSize().background(K.band).padding({ horizontal: E, vertical: 10 }), { verticalArrangement: Arrangement.Center },
      Row(M.fillMaxWidth(), { verticalAlignment: Alignment.CenterVertically, horizontalArrangement: Arrangement.spacedBy(12) },
        Column(M.weight(1), say("Inköpslista", 13, FontWeight.SemiBold, K.onBand), say(value, hs, FontWeight.Bold, K.onBand, M, { fontFamily: FontFamily.Serif })), add)));

    const bandBox = m => Column(m.background(K.band).padding({ horizontal: E, top: E - 6, bottom: 12 }), top, Spacer(M.height(2)), hero);
    const bandH = E - 6 + 40 + 2 + heroH + 12;
    const listW = wide ? W - headW - 2 * 16 : W - 2 * E, narrow = listW < 120, rs = narrow ? 13 : 15;
    const row = (it, k, last) => Column(M.fillMaxWidth().fillParentMaxHeight(1 / k),
      Row(M.fillMaxWidth().weight(1).toggleable(it.done, action("toggle", { id: it.id })), { horizontalArrangement: Arrangement.spacedBy(narrow ? 8 : 12), verticalAlignment: Alignment.CenterVertically },
        tick(it.done, it.done ? "Köpt" : "Att köpa"),
        say(it.name, rs, FontWeight.Medium, it.done ? K.soft : K.ink, M.weight(1), { maxLines: 2, textDecoration: it.done ? TextDecoration.LineThrough : TextDecoration.None })),
      last ? null : HorizontalDivider({ thickness: 1, color: K.line }));
    const clearRow = k => Row(M.fillMaxWidth().fillParentMaxHeight(1 / k), { verticalAlignment: Alignment.CenterVertically },
      OutlinedButton(M.height(32), { onClick: action("clear"), shape: RoundedCornerShape(12), border: BorderStroke(1, K.ring), colors: ButtonDefaults.outlinedButtonColors({ contentColor: K.green }), contentPadding: PaddingValues({ horizontal: 12 }) },
        say(listW >= 170 ? "Rensa avbockade" : "Rensa", 13, FontWeight.SemiBold, K.ink)));
    const list = (m, room) => { const k = fits(room, 48, ctx); return LazyColumn(m, itemsIndexed(all, { key: (i, it) => it.id }, (i, it) => row(it, k, i === n - 1 && !got)), got ? item({ key: "rensa" }, clearRow(k)) : null); };
    // Empty, as the app's own empty list: a serif line, and above small the usual items to add with 1 tap.
    const big = ctx.size !== "small" && H >= 180 && listW >= 88;
    const quickRow = (q, k) => Row(M.fillMaxWidth().fillParentMaxHeight(1 / k).clickable(action("quick", { name: q })), { horizontalArrangement: Arrangement.spacedBy(narrow ? 8 : 12), verticalAlignment: Alignment.CenterVertically },
      Box(M.size(22).background(K.green, CircleShape), { contentAlignment: Alignment.Center }, Icon("add", M.size(14), { tint: K.onGreen, bold: true, contentDescription: "Lägg till " + q })),
      say(q, rs, FontWeight.Medium, K.ink, M.weight(1)));
    const empty = (m, room) => Column(m, { verticalArrangement: big ? Arrangement.Top : Arrangement.Center },
      say(listW >= 170 ? "Inköpslistan är tom" : "Tom lista", 17, FontWeight.Bold, K.ink, M.padding({ top: big ? 8 : 0, bottom: big ? 4 : 0 }), { fontFamily: FontFamily.Serif, maxLines: 2 }),
      big ? LazyColumn(M.weight(1).fillMaxWidth(), items(QUICK, { key: q => q }, q => quickRow(q, fits(room - 36, 44, ctx)))) : null);
    const body = (m, room) => (n ? list(m, room) : empty(m, room));

    if (wide) return root(Row(M.fillMaxSize(),
      Column(M.width(headW).fillMaxHeight().background(K.band).padding({ horizontal: E, top: E - 6, bottom: 12 }), top, Spacer(M.height(2)), hero),
      body(M.weight(1).fillMaxHeight().padding({ horizontal: 16, vertical: 8 }), H - 16)));
    return root(Column(M.fillMaxSize(), bandBox(M.fillMaxWidth()),
      body(M.weight(1).fillMaxWidth().padding({ horizontal: E, top: 4, bottom: 8 }), H - bandH - 12)));
  },
};
