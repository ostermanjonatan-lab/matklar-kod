/** Which aisle in the store an ingredient belongs to, and which ingredients most homes already have. */

/**
 * Determines whether an ingredient is considered a pantry staple (basvara).
 * Pantry staples are basic kitchen staples that users almost always have at home:
 * - Salt & black pepper (salt, flingsalt, svartpeppar, etc.)
 * - Cooking oils (rapsolja, matolja, olivolja, etc.)
 * - Butter/fat specifically for frying or greasing pans (smör till stekning, etc.)
 * - Tap water & ice (vatten, isbitar)
 * 
 * Fresh ingredients like milk (mjölk), dairy, plain butter, flour, sugar, baking
 * goods and specialty spices are NOT pantry staples and must be bought.
 */
export function isCommonPantryStaple(name: string): boolean {
  if (!name || typeof name !== 'string') return false;
  const lower = name.toLowerCase().trim();

  // Several things in one line ("Salt och limejuice", "Limejuice eller olivolja"): a staple only
  // if every one of them is, so the limejuice is still bought. What follows a comma describes the
  // thing ("Peppar, nymald", "Salt, efter smak") and is left out.
  const parts = lower
    .replace(/\([^)]*\)/g, ' ')
    .split(',')[0]
    .split(/\s+och\s+|\s+eller\s+|\s*&\s*|\s*\+\s*/)
    .map((part) => part.trim())
    .filter(Boolean);
  if (parts.length > 1) return parts.every((part) => isCommonPantryStaple(part));
  if (parts.length === 1 && parts[0] !== lower) return isCommonPantryStaple(parts[0]);

  // 1. HARD EXCLUSIONS: Ingredients that should NEVER be considered pantry staples
  // Mjölk in all forms (mellanmjölk, kokosmjölk, havremjölk, etc.)
  if (lower.includes('mjölk')) return false;

  // Dairy, fresh goods, cheese, eggs
  if (
    lower.includes('grädde') ||
    lower.includes('creme fraiche') ||
    lower.includes('crème fraiche') ||
    lower.includes('yoghurt') ||
    lower.includes('kvarg') ||
    lower.includes('fil') ||
    lower.includes('ost') ||
    lower.includes('ägg')
  ) {
    return false;
  }

  // Prepared foods or ingredients with "salt", "peppar", "smör" in their name that are NOT staples
  if (
    lower.includes('saltgurka') ||
    lower.includes('saltsill') ||
    lower.includes('salt kött') ||
    lower.includes('saltat') ||
    lower.includes('salt karamell') ||
    lower.includes('saltkaramell') ||
    lower.includes('salta pinnar') ||
    lower.includes('salta nötter') ||
    lower.includes('salta mandlar') ||
    lower.includes('salt mandel') ||
    lower.includes('pepparrot') ||
    lower.includes('pepparkak') ||
    lower.includes('pepparsås') ||
    lower.includes('pepparbiff') ||
    lower.includes('chilipeppar') ||
    lower.includes('spansk peppar') ||
    lower.includes('cayennepeppar') ||
    lower.includes('smördeg') ||
    lower.includes('smörbönor') ||
    lower.includes('smörböna') ||
    lower.includes('jordnötssmör') ||
    lower.includes('mandelsmör') ||
    lower.includes('cashewsmör') ||
    lower.includes('smörkräm') ||
    lower.includes('smörgås')
  ) {
    return false;
  }

  // Flour, sugars, baking goods, grains, dry goods, bouillon, sauces
  if (
    lower.includes('mjöl') ||
    lower.includes('socker') ||
    lower.includes('sirap') ||
    lower.includes('kakao') ||
    lower.includes('bakpulver') ||
    lower.includes('bikarbonat') ||
    lower.includes('jäst') ||
    lower.includes('ströbröd') ||
    lower.includes('havregryn') ||
    lower.includes('buljong') ||
    lower.includes('fond') ||
    lower.includes('soja') ||
    lower.includes('vinäger')
  ) {
    return false;
  }

  // 2. SMÖR / FETT TILL STEKNING (Only when explicitly specified for frying / greasing)
  // E.g. "Smör till stekning", "Smör att steka i", "Smör till formen", "Smör till mos och stekning", "Margarin till stekning"
  const isFryingFat =
    (lower.includes('smör') || lower.includes('margarin') || lower.includes('matfett')) &&
    (lower.includes('stekning') ||
      lower.includes('steka i') ||
      lower.includes('att steka') ||
      lower.includes('formen') ||
      lower.includes('bryning') ||
      lower.includes('pensling'));
  if (isFryingFat) return true;

  // Plain "smör" without frying context is an ingredient that needs to be bought
  if (lower.includes('smör') || lower.includes('margarin')) return false;

  // 3. BASIC COOKING OILS (Rapsolja, olivolja, matolja, olja till stekning)
  if (
    lower.includes('rapsolja') ||
    lower.includes('matolja') ||
    lower.includes('stekolja') ||
    lower.includes('solrosolja') ||
    lower.includes('majsolja') ||
    lower.includes('olivolja') ||
    lower.includes('olio extra') ||
    lower.includes("d'oliva") ||
    lower.includes('doliva') ||
    lower === 'olja' ||
    lower.startsWith('olja ') ||
    lower.endsWith(' olja') ||
    lower.includes('olja till stekning') ||
    lower.includes('olja att steka i')
  ) {
    // Exclude specialty oils
    if (
      lower.includes('tryffel') ||
      lower.includes('sesam') ||
      lower.includes('chili') ||
      lower.includes('linfrö') ||
      lower.includes('avokado')
    ) {
      return false;
    }
    // Exclude goods preserved in or mixed with oil (e.g. "soltorkade tomater i olja", "tonfisk i olivolja")
    if (/\s(i|med)\s+.*olja\b/.test(lower)) {
      return false;
    }
    return true;
  }

  // Other peppers must be bought, also when combined with salt (e.g. "Flingsalt & Citronpeppar")
  if (/(vit|krydd|grön|citron|rosé|rose|rosa|fyr)\s?peppar|pepparmix/.test(lower)) {
    return false;
  }

  // 4. SALT (salt, flingsalt, havssalt, örtsalt, grovsalt, bordssalt, salt & peppar)
  if (
    lower === 'salt' ||
    lower.startsWith('salt ') ||
    lower.endsWith(' salt') ||
    lower.includes('flingsalt') ||
    lower.includes('havssalt') ||
    lower.includes('örtsalt') ||
    lower.includes('grovsalt') ||
    lower.includes('bordssalt') ||
    lower.includes('jozo salt') ||
    lower.includes('salt till ') ||
    lower.includes('salt och ') ||
    lower.includes('salt & ')
  ) {
    return true;
  }

  // 5. PEPPAR (Only black pepper; unspecified "peppar" means black pepper)
  // Vitpeppar, kryddpeppar, citronpeppar etc. are NOT pantry staples
  if (
    lower === 'peppar' ||
    lower.startsWith('peppar ') ||
    lower.includes('svartpeppar') ||
    lower.includes('svart peppar') ||
    lower.includes('nymalen peppar') ||
    lower.includes('grovmalen peppar')
  ) {
    return true;
  }

  // 6. VATTEN & IS (Tap water & ice are always free and available at home)
  if (
    lower === 'vatten' ||
    lower.includes('kranvatten') ||
    lower.includes('kallt vatten') ||
    lower.includes('varmt vatten') ||
    lower.includes('kokande vatten') ||
    lower.includes('ljummet vatten') ||
    lower.includes('vatten till ') ||
    lower.includes('isbit') ||
    lower === 'is'
  ) {
    return true;
  }

  return false;
}

/**
 * Resolves the aisle of a saved item. The user's own choices are stored separately as
 * aisle overrides, so a saved aisle is re-detected from the name. This moves items that
 * older rules filed wrongly. The saved aisle is kept only when the name is not recognised.
 */
export function resolveSavedAisle(name: string, aisle?: string): string {
  const detected = detectAisle(name);
  if (detected === 'Övrigt' && aisle) return aisle;
  return detected;
}

export function detectAisle(name: string): string {
  if (!name) return 'Övrigt';
  // What is in brackets describes the thing ("Lime (skal och saft)") and does not decide the aisle
  const l = (name.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim() || name).toLowerCase().trim();

  // 1. SPECIFIC PRIORITIES & OVERRIDES
  // Frozen items (must come before fresh berries, vegetables, meats)
  if (
    l.includes('fryst') ||
    l.includes('djupfryst') ||
    l.includes('glass') ||
    l.includes('isglass') ||
    l.includes('sorbet') ||
    l.includes('pommes') ||
    l.includes('kroketter') ||
    l.includes('pyttipanna') ||
    l.includes('vårrull') ||
    l.includes('fiskpinn') ||
    l.includes('frysta') ||
    l.includes('smördeg') ||
    l.includes('wokgrönsak') ||
    l.includes('edamame') ||
    l.includes('wonton') ||
    l.includes('nuggets') ||
    l.includes('pannkakor') ||
    (/(^|\s)(gröna )?ärt(or|er)\b/.test(l) && !l.includes('gula'))
  ) {
    return 'Fryst';
  }

  // Jars, pickles, spreads and processed goods whose names contain a vegetable,
  // dairy or meat word (e.g. "inlagd gurka", "jordnötssmör", "hjortronsylt", "potatismjöl")
  if (
    l.includes('inlagd') ||
    l.includes('pickles') ||
    l.includes('saltgurka') ||
    l.includes('bostongurka') ||
    l.includes('smörgåsgurka') ||
    l.includes('ättiksgurka') ||
    l.includes('kryddgurka') ||
    /rostade? lök|stekt lök|rostad paprika|grillad paprika/.test(l) ||
    l.includes('kronärtskockshjärt') ||
    l.includes('bambuskott') ||
    l.includes('vattenkastanj') ||
    l.includes('tomatsås') ||
    l.includes('pastasås') ||
    l.includes('ketchup') ||
    /sylt(?!a\b)/.test(l) ||
    l.includes('marmelad') ||
    l.includes('äppelmos') ||
    l.includes('mospulver') ||
    /mjöl(?!k)/.test(l) ||
    l.includes('stärkelse') ||
    l.includes('jordnötssmör') ||
    l.includes('mandelsmör') ||
    l.includes('cashewsmör') ||
    l.includes('tahini') ||
    l.includes('ströbröd') ||
    l.includes('chips') ||
    l.includes('nachos') ||
    l.includes('tacoskal') ||
    /curry\s?pasta|curry paste/.test(l) ||
    /vanilj(stång|stänger|extrakt|pulver|socker|arom)/.test(l) ||
    (l.includes('choklad') && !l.includes('chokladmjölk') && !l.includes('chokladpudding')) ||
    l.includes('kondenserad mjölk') ||
    l.includes('mjölkpulver') ||
    l.includes('strössel') ||
    l.includes('marsipan') ||
    l.includes('mandelmassa') ||
    l.includes('glasyr') ||
    l.includes('gnocchi') ||
    l.includes('tortellini') ||
    l.includes('ravioli')
  ) {
    return 'Skafferi';
  }

  // Fresh produce whose names would otherwise match a later aisle
  // (e.g. "rucola" contains "cola", "böngroddar" contains "bön")
  if (
    l.includes('rucola') ||
    l.includes('groddar') ||
    l.includes('ärtskott') ||
    l.includes('kronärtskock') ||
    l.includes('rotfrukt') ||
    l.includes('rotsaker')
  ) {
    return 'Frukt & Grönt';
  }

  // Dry powdered spices or herbs (must come before fresh vegetables/herbs)
  if (
    l.includes('vitlökspulver') ||
    l.includes('lökpulver') ||
    l.includes('ingefärspulver') ||
    l.includes('chilipulver') ||
    l.includes('chiliflakes') ||
    l.includes('chili flakes') ||
    l.includes('sellerisalt') ||
    l.includes('örtsalt') ||
    l.includes('dillfrö') ||
    l.includes('fänkålsfrö') ||
    l.includes('torkad dill') ||
    l.includes('torkad basilika') ||
    l.includes('torkad timjan') ||
    l.includes('torkad oregano') ||
    l.includes('torkad persilja') ||
    l.includes('torkad rosmarin') ||
    l.includes('torkad koriander') ||
    l.includes('torkad dragon') ||
    /(paprika|curry|cayenne|vitlöks|chili)pulver/.test(l) ||
    /(koriander|senaps|fänkåls|kummin|anis)frö/.test(l) ||
    /(vit|svart|krydd|grön|citron|rosé|rose|rosa|fyr)\s?peppar|pepparmix/.test(l) ||
    l.includes('limeblad') ||
    l.includes('kaffirlime') ||
    l.includes('aromat') ||
    l.includes('krydda') ||
    l.includes('kryddor') ||
    l.includes('kryddmix') ||
    /provencalska|provençalska|herbes de/.test(l) ||
    // Ground spices, e.g. "malen ingefära", "mald kardemumma" (not ground coffee or nuts)
    (/(^|\s)(malen|mald|malet|malda)\s/.test(l) && !/kaffe|mandel|nöt|kött|färs/.test(l))
  ) {
    return 'Kryddor & Olja';
  }

  // Other dried goods (dried fruit, dried mushrooms)
  if (/(^|\s)torkade?\s/.test(l)) {
    if (/mynta|salvia|chili|lagerblad|örter|citrongräs/.test(l)) return 'Kryddor & Olja';
    return 'Skafferi';
  }

  // Bottled chili sauces, sweet chili, sriracha, salsa & condiments (must come before fresh chili in Frukt & Grönt)
  if (
    l.includes('chilisås') ||
    l.includes('chili sås') ||
    l.includes('chilisauce') ||
    l.includes('chili sauce') ||
    l.includes('sweet chili') ||
    l.includes('sriracha') ||
    l.includes('sambal') ||
    l.includes('tacosås') ||
    l.includes('taco sauce') ||
    l.includes('chilipasta') ||
    l.includes('chilimajonnäs') ||
    l.includes('chilimayo')
  ) {
    return 'Skafferi';
  }

  // Corn / canned corn (must come before fresh produce unless explicitly fresh corn on the cob)
  if (
    (l === 'majs' ||
      l.startsWith('majs ') ||
      l.endsWith(' majs') ||
      l.includes(' majs ') ||
      l.includes('majskorn') ||
      l.includes('burkmajs') ||
      l.includes('majsburk') ||
      l.includes('minimajs') ||
      l.includes('majsstärkelse') ||
      l.includes('majs i burk') ||
      l.includes('majs på burk') ||
      l.includes('konserverad majs')) &&
    !l.includes('kolv') &&
    !l.includes('färsk')
  ) {
    return 'Skafferi';
  }

  // Canned/processed tomatoes & coconut milk & canned beans
  if (
    l.includes('krossade tomat') ||
    l.includes('passerade tomat') ||
    l.includes('tomatpuré') ||
    l.includes('tomatpure') ||
    l.includes('soltorkad') ||
    l.includes('burktomat') ||
    l.includes('kokosmjölk') ||
    l.includes('kokosgrädde') ||
    l.includes('refried') ||
    l.includes('baked beans') ||
    l.includes('vita bönor i tomatsås')
  ) {
    return 'Skafferi';
  }

  // Stock, fish sauce & fusilli (must come before meat and fish, "fusilli" contains "sill")
  if (
    /fond\b/.test(l) ||
    l.includes('buljong') ||
    l.includes('fisksås') ||
    l.includes('fusilli')
  ) {
    return 'Skafferi';
  }

  // Vinegar (must come before Drycker, "vitvinsvinäger" contains "vitvin")
  if (l.includes('vinäger')) {
    return 'Kryddor & Olja';
  }

  // Lemon & lime juice used in cooking (must come before Drycker)
  if (/(citron|lime)\s?(saft|juice)/.test(l)) {
    return 'Frukt & Grönt';
  }

  // Cakes & cookies (must come before fruit and meat, "banankaka" contains "banan" and "anka")
  if (/kak(a|or)\b/.test(l) && !l.includes('ostkaka')) {
    return 'Bröd & Bageri';
  }

  // 2. MEJERI
  if (
    l.includes('mjölk') ||
    l.includes('grädde') ||
    l.includes('smör') ||
    l.includes('margarin') ||
    l.includes('bregott') ||
    l.includes('lätta') ||
    (l.includes('ost') && !/rosta|rostb|frost|crost|ostron/.test(l)) ||
    l.includes('parmesan') ||
    l.includes('parmigiano') ||
    l.includes('pecorino') ||
    l.includes('grana padano') ||
    l.includes('mozzarella') ||
    l.includes('burrata') ||
    l.includes('feta') ||
    l.includes('salladsost') ||
    l.includes('halloumi') ||
    l.includes('grillost') ||
    l.includes('chèvre') ||
    l.includes('chevre') ||
    l.includes('brie') ||
    l.includes('camembert') ||
    l.includes('ädelost') ||
    l.includes('blåmögel') ||
    l.includes('gorgonzola') ||
    l.includes('mascarpone') ||
    l.includes('ricotta') ||
    l.includes('färskost') ||
    l.includes('philadelphia') ||
    l.includes('västerbotten') ||
    l.includes('gouda') ||
    l.includes('cheddar') ||
    l.includes('crème') ||
    l.includes('créme') ||
    l.includes('creme fraiche') ||
    l.includes('gräddfil') ||
    l.includes('smetana') ||
    l.includes('yoghurt') ||
    l.includes('filmjölk') ||
    (l === 'fil' || l.startsWith('fil ') || l.endsWith(' fil') || l.includes('lättfil')) ||
    l.includes('kvarg') ||
    l.includes('keso') ||
    l.includes('cottage cheese') ||
    l.includes('cream cheese') ||
    l.includes('kesella') ||
    /(^|\s)i\s?mat\b|oatly/.test(l) ||
    l.includes('vaniljsås') ||
    l.includes('tofu') ||
    l.includes('hummus') ||
    l.includes('ostkaka') ||
    (l.includes('ägg') && !l.includes('äggnudl')) ||
    l.includes('havremjölk') ||
    l.includes('sojamjölk') ||
    l.includes('mandelmjölk')
  ) {
    return 'Mejeri';
  }

  // 3. KÖTT & CHARK
  if (
    l.includes('kyckling') ||
    l.includes('kalkon') ||
    /(^|\s)anka\b|ankbröst|anklår/.test(l) ||
    /(?<!inge)färs(?!k)/.test(l) || // Not "färsk ingefära" or "ingefärsbit"
    l.includes('blandfärs') ||
    l.includes('nötfärs') ||
    l.includes('fläskfärs') ||
    l.includes('kalvfärs') ||
    l.includes('lammfärs') ||
    l.includes('vegofärs') ||
    l.includes('köttfärs') ||
    l.includes('nötkött') ||
    l.includes('oxfilé') ||
    l.includes('oxfile') ||
    l.includes('entrecôte') ||
    l.includes('entrecote') ||
    l.includes('ryggbiff') ||
    l.includes('rostbiff') ||
    (l.includes('biff') && !l.includes('bifftomat')) ||
    l.includes('högrev') ||
    l.includes('fransyska') ||
    l.includes('innanlår') ||
    l.includes('flankstek') ||
    l.includes('karré') ||
    l.includes('grytbit') ||
    l.includes('kalv') ||
    l.includes('fläsk') ||
    l.includes('bacon') ||
    l.includes('sidfläsk') ||
    l.includes('kotlett') ||
    l.includes('spjäll') ||
    l.includes('revben') ||
    l.includes('skinka') ||
    l.includes('prosciutto') ||
    l.includes('parmaskinka') ||
    l.includes('serrano') ||
    l.includes('salami') ||
    l.includes('pepperoni') ||
    l.includes('chorizo') ||
    l.includes('korv') ||
    l.includes('falukorv') ||
    l.includes('prinskorv') ||
    l.includes('bratwurst') ||
    l.includes('wienerkorv') ||
    l.includes('köttbull') ||
    l.includes('leverpastej') ||
    l.includes('guanciale') ||
    l.includes('pancetta') ||
    l.includes('lamm') ||
    l.includes('älg') ||
    /hjort(?!ron)/.test(l) ||
    l.includes('kassler') ||
    l.includes('pulled pork') ||
    l.includes('hamburgare') ||
    l.includes('kebab') ||
    l.includes('anklever') ||
    /(^|\s)sylta\b/.test(l) ||
    l.includes('rådjur') ||
    l.includes('vildsvin')
  ) {
    return 'Kött & Chark';
  }

  // 4. FISK & SKALDJUR
  if (
    l.includes('lax') ||
    l.includes('torsk') ||
    l.includes('fisk') ||
    l.includes('sej') ||
    l.includes('kolja') ||
    l.includes('hälleflundra') ||
    l.includes('spätta') ||
    l.includes('rödspätta') ||
    l.includes('gös') ||
    l.includes('abborre') ||
    l.includes('gädda') ||
    l.includes('sill') ||
    l.includes('strömming') ||
    l.includes('makrill') ||
    l.includes('böckling') ||
    l.includes('tonfisk') ||
    l.includes('röding') ||
    l.includes('öring') ||
    l.includes('räk') ||
    l.includes('scampi') ||
    l.includes('kräft') ||
    l.includes('hummer') ||
    l.includes('krabb') ||
    l.includes('mussl') ||
    l.includes('bläckfisk') ||
    l.includes('calamari') ||
    (l.includes('rom') && !l.includes('rosmarin') && !l.includes('arom') && !l.includes('romansallad') && !l.includes('fromage')) ||
    l.includes('löjrom') ||
    l.includes('sikrom') ||
    l.includes('kaviar') ||
    l.includes('sardin') ||
    l.includes('ansjovis') ||
    l.includes('surimi')
  ) {
    return 'Fisk & Skaldjur';
  }

  // 5. DRYCKER (Must come before Frukt & Grönt so e.g. 'Loka citron' or 'Äppeljuice' matches Drycker)
  if (
    (l === 'vin' || l.startsWith('vin ') || l.endsWith(' vin') || l.includes('rödvin') || l.includes('vitvin') || l.includes('matlagningsvin')) ||
    (l === 'öl' || l.startsWith('öl ') || l.endsWith(' öl') || l.includes('lättöl') || l.includes('folköl') || l.includes('starköl')) ||
    l.includes('cider') ||
    l.includes('läsk') ||
    /(^|\s|coca-?)cola\b|pepsi/.test(l) ||
    l.includes('fanta') ||
    l.includes('sprite') ||
    l.includes('tonic') ||
    l.includes('sodavatten') ||
    l.includes('mineralvatten') ||
    l.includes('kolsyrat vatten') ||
    l.includes('bubbelvatten') ||
    l.includes('kokosvatten') ||
    l.includes('loka') ||
    l.includes('ramlösa') ||
    l.includes('juice') ||
    l.includes('saft') ||
    l.includes('glögg') ||
    l.includes('champagne') ||
    l.includes('prosecco') ||
    l.includes('cava') ||
    /must\b/.test(l)
  ) {
    return 'Drycker';
  }

  // 6. FRUKT & GRÖNT
  if (
    l.includes('kål') ||
    l.includes('vitkål') ||
    l.includes('rödkål') ||
    l.includes('blomkål') ||
    l.includes('grönkål') ||
    l.includes('spetskål') ||
    l.includes('savoykål') ||
    l.includes('brysselkål') ||
    l.includes('kinakål') ||
    l.includes('pak choi') ||
    l.includes('bok choy') ||
    l.includes('kålrabbi') ||
    l.includes('broccoli') ||
    l.includes('broccolini') ||
    l.includes('zucchini') ||
    l.includes('squash') ||
    l.includes('aubergine') ||
    (l.includes('pumpa') && !l.includes('kärn') && !l.includes('frö')) ||
    l.includes('lök') ||
    l.includes('vitlök') ||
    l.includes('schalottenlök') ||
    l.includes('purjolök') ||
    l.includes('salladslök') ||
    l.includes('vårlök') ||
    l.includes('ramslök') ||
    l.includes('gräslök') ||
    l.includes('tomat') ||
    l.includes('gurka') ||
    l.includes('gurkor') ||
    l.includes('potatis') ||
    l.includes('sötpotatis') ||
    l.includes('morot') ||
    l.includes('morötter') ||
    l.includes('palsternacka') ||
    l.includes('palsternackor') ||
    l.includes('selleri') ||
    l.includes('rödbeta') ||
    l.includes('rödbetor') ||
    l.includes('polkabeta') ||
    l.includes('polkabetor') ||
    l.includes('gulbeta') ||
    l.includes('gulbetor') ||
    l.includes('rädis') ||
    l.includes('rättika') ||
    l.includes('jordärtskocka') ||
    l.includes('pepparrot') ||
    l.includes('paprika') ||
    l.includes('paprikor') ||
    (l.includes('chili') && !l.includes('sås') && !l.includes('sauce') && !l.includes('pasta') && !l.includes('majonnäs') && !l.includes('mayo') && !l.includes('pulver') && !l.includes('flake')) ||
    l.includes('jalapeno') ||
    l.includes('jalapeño') ||
    l.includes('habanero') ||
    l.includes('majskolv') ||
    l.includes('majskolvar') ||
    (l.includes('majs') && l.includes('färsk')) ||
    l.includes('citron') ||
    l.includes('lime') ||
    l.includes('ingefära') ||
    l.includes('ingefärs') ||
    l.includes('dill') ||
    l.includes('persilja') ||
    l.includes('basilika') ||
    l.includes('koriander') ||
    l.includes('timjan') ||
    l.includes('rosmarin') ||
    l.includes('salvia') ||
    l.includes('mynta') ||
    l.includes('dragon') ||
    l.includes('körvel') ||
    l.includes('krasse') ||
    l.includes('sallad') ||
    l.includes('ruccola') ||
    l.includes('rucola') ||
    l.includes('spenat') ||
    l.includes('mangold') ||
    l.includes('avokado') ||
    l.includes('sparris') ||
    l.includes('sockerärt') ||
    l.includes('sugar snaps') ||
    l.includes('haricots verts') ||
    l.includes('fänkål') ||
    l.includes('svamp') ||
    l.includes('kantarell') ||
    l.includes('champinjon') ||
    l.includes('portabello') ||
    l.includes('portobello') ||
    l.includes('shiitake') ||
    l.includes('ostronskivling') ||
    l.includes('äpple') ||
    l.includes('päron') ||
    l.includes('banan') ||
    l.includes('apelsin') ||
    l.includes('klementin') ||
    l.includes('clementin') ||
    l.includes('mandarin') ||
    l.includes('grapefrukt') ||
    l.includes('melon') ||
    l.includes('vattenmelon') ||
    l.includes('ananas') ||
    l.includes('mango') ||
    l.includes('papaya') ||
    l.includes('passionsfrukt') ||
    l.includes('kiwi') ||
    l.includes('granatäpple') ||
    l.includes('druvor') ||
    l.includes('vindruvor') ||
    l.includes('plommon') ||
    l.includes('persika') ||
    l.includes('nektarin') ||
    l.includes('aprikos') ||
    l.includes('körsbär') ||
    l.includes('jordgubb') ||
    l.includes('hallon') ||
    l.includes('blåbär') ||
    l.includes('björnbär') ||
    l.includes('lingon') ||
    l.includes('hjortron') ||
    l.includes('rabarber')
  ) {
    return 'Frukt & Grönt';
  }

  // 7. KRYDDOR & OLJA
  if (
    /salt\b/.test(l) ||
    l.includes('peppar') ||
    l.includes('cayenne') ||
    l.includes('paprikapulver') ||
    l.includes('curry') ||
    l.includes('gurkmeja') ||
    l.includes('spiskummin') ||
    l.includes('kummin') ||
    l.includes('kardemumma') ||
    l.includes('kanel') ||
    l.includes('nejlika') ||
    l.includes('muskot') ||
    l.includes('lagerblad') ||
    l.includes('oregano') ||
    l.includes('saffran') ||
    l.includes('anis') ||
    l.includes('krydda') ||
    l.includes('kryddor') ||
    l.includes('kryddmix') ||
    l.includes('spice') ||
    l.includes('taco') ||
    l.includes('fajita') ||
    l.includes('garam masala') ||
    l.includes('zaatar') ||
    l.includes('za\'atar') ||
    l.includes('olja') ||
    l.includes('olivolja') ||
    l.includes('olio') ||
    l.includes("d'oliva") ||
    l.includes('doliva') ||
    l.includes('rapsolja') ||
    l.includes('solrosolja') ||
    l.includes('matolja') ||
    l.includes('sesamolja') ||
    l.includes('tryffelolja') ||
    l.includes('vinäger') ||
    l.includes('balsamico') ||
    l.includes('balsamvinäger') ||
    l.includes('ättika')
  ) {
    return 'Kryddor & Olja';
  }

  // 8. BRÖD & BAGERI
  if (
    l.includes('bröd') ||
    l.includes('formbröd') ||
    l.includes('rostbröd') ||
    l.includes('surdeg') ||
    l.includes('levain') ||
    l.includes('baguette') ||
    l.includes('ciabatta') ||
    l.includes('rågbröd') ||
    l.includes('kavring') ||
    l.includes('fralla') ||
    l.includes('frallor') ||
    l.includes('brioche') ||
    l.includes('hamburgerbröd') ||
    l.includes('korvbröd') ||
    l.includes('pitabröd') ||
    l.includes('pita') ||
    l.includes('naan') ||
    l.includes('tunnbröd') ||
    l.includes('knäcke') ||
    l.includes('tortilla') ||
    l.includes('wrap') ||
    l.includes('libabröd') ||
    l.includes('bulle') ||
    l.includes('bullar') ||
    l.includes('croissant') ||
    l.includes('muffins') ||
    l.includes('tårtbotten')
  ) {
    return 'Bröd & Bageri';
  }

  // 9. SKAFFERI
  if (
    l.includes('pasta') ||
    l.includes('spaghetti') ||
    l.includes('spagetti') ||
    l.includes('tagliatelle') ||
    l.includes('pappardelle') ||
    l.includes('fettuccine') ||
    l.includes('penne') ||
    l.includes('fusilli') ||
    l.includes('rigatoni') ||
    l.includes('lasagne') ||
    l.includes('makaron') ||
    l.includes('nudl') ||
    l.includes('ramen') ||
    l.includes('ris') ||
    l.includes('basmati') ||
    l.includes('jasminris') ||
    l.includes('arborio') ||
    l.includes('bulgur') ||
    l.includes('couscous') ||
    l.includes('quinoa') ||
    l.includes('havregryn') ||
    l.includes('gryn') ||
    l.includes('mjöl') ||
    l.includes('stärkelse') ||
    l.includes('maizena') ||
    l.includes('bakpulver') ||
    l.includes('bikarbonat') ||
    l.includes('jäst') ||
    l.includes('socker') ||
    l.includes('farinsocker') ||
    l.includes('florsocker') ||
    l.includes('sirap') ||
    l.includes('honung') ||
    l.includes('kakao') ||
    l.includes('vaniljsocker') ||
    l.includes('gelatin') ||
    l.includes('bön') ||
    l.includes('beans') ||
    l.includes('kikärt') ||
    l.includes('gula ärtor') ||
    l.includes('chickpea') ||
    l.includes('lins') ||
    l.includes('ströbröd') ||
    l.includes('panko') ||
    l.includes('konserv') ||
    l.includes('majonnäs') ||
    l.includes('majonäs') ||
    l.includes('mayo') ||
    l.includes('senap') ||
    l.includes('dijon') ||
    l.includes('ketchup') ||
    l.includes('chilisås') ||
    l.includes('chili sås') ||
    l.includes('chilisauce') ||
    l.includes('chili sauce') ||
    l.includes('chilipasta') ||
    l.includes('chilimajonnäs') ||
    l.includes('chilimayo') ||
    (l === 'majs' || l.startsWith('majs ') || l.endsWith(' majs') || l.includes(' majs ') || l.includes('majskorn') || l.includes('burkmajs') || l.includes('majsburk') || l.includes('minimajs')) ||
    l.includes('pesto') ||
    l.includes('aioli') ||
    l.includes('ajvar') ||
    l.includes('salsa') ||
    l.includes('tacosås') ||
    l.includes('taco sauce') ||
    l.includes('dipmix') ||
    l.includes('chips') ||
    l.includes('nachos') ||
    l.includes('soja') ||
    l.includes('soyasås') ||
    l.includes('teriyaki') ||
    l.includes('sweet chili') ||
    l.includes('sriracha') ||
    l.includes('sambal') ||
    l.includes('fisksås') ||
    l.includes('ostronsås') ||
    l.includes('oliver') ||
    l.includes('kapris') ||
    l.includes('mandel') ||
    l.includes('nöt') ||
    l.includes('nötter') ||
    l.includes('cashew') ||
    l.includes('valnöt') ||
    l.includes('jordnöt') ||
    l.includes('pinje') ||
    l.includes('frö') ||
    l.includes('frön') ||
    l.includes('sesam') ||
    l.includes('chia') ||
    l.includes('solroskärn') ||
    l.includes('pumpakärn') ||
    l.includes('russin') ||
    l.includes('dadel') ||
    l.includes('dadlar') ||
    l.includes('müsli') ||
    l.includes('musli') ||
    l.includes('granola') ||
    l.includes('flingor') ||
    l.includes('kex') ||
    l.includes('choklad') ||
    l.includes('kaffe') ||
    (l === 'te' || l.startsWith('te ') || l.endsWith(' te') || l.includes('tepåsar') || l.includes('té'))
  ) {
    return 'Skafferi';
  }

  return 'Övrigt';
}
