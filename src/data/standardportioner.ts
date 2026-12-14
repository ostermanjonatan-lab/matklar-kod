/**
 * Standard portions: the amount of a food for one person, offered in the recipe form for
 * ingredients written without an amount. Usual amounts in Swedish recipes for a main course,
 * fish and meat raw and without bones, pasta, rice and grains uncooked. What is not eaten by the
 * portion (butter for frying, a jar of roe, an onion, herbs) has its amount for 4 portions.
 *
 * words: the food's names, singular and plural, matched against whole words of the ingredient
 * ("Fast potatis", "Laxfilé utan skinn"). The longest match wins.
 */
export interface StandardPortion {
  words: string[];
  /** Per portion, or for the whole recipe of 4 portions when per is 'recept' */
  amount: number;
  unit: string;
  /** Not eaten by the portion (butter for frying, a jar of roe): the amount is for 4 portions */
  per?: 'recept';
}

/** Amounts for a recipe of 4 portions, for what is not eaten by the portion */
const R = (words: string[], amount: number, unit: string): StandardPortion => ({ words, amount, unit, per: 'recept' });

export const STANDARD_PORTIONS: StandardPortion[] = [
  // Fish and shellfish
  {
    words: [
      'lax', 'laxfilé', 'laxfiléer', 'laxfile', 'laxsida', 'torsk', 'torskfilé', 'torskfiléer', 'torskrygg', 'torskryggfilé',
      'sej', 'sejfilé', 'sejfiléer', 'kolja', 'koljafilé', 'gös', 'gösfilé', 'abborre', 'abborrfilé', 'röding', 'rödingfilé',
      'rödspätta', 'rödspättafilé', 'rödspättafiléer', 'hälleflundra', 'kummel', 'kummelfilé', 'regnbåge', 'regnbågslax',
      'fiskfilé', 'fiskfiléer', 'vit fisk', 'tonfiskfilé', 'pangasius', 'tilapia', 'havskatt', 'piggvar', 'makrill', 'strömming',
    ],
    amount: 125,
    unit: 'g',
  },
  { words: ['rökt lax', 'kallrökt lax', 'gravad lax', 'gravlax'], amount: 50, unit: 'g' },
  { words: ['räkor', 'skalade räkor', 'scampi', 'kräftstjärtar', 'pilgrimsmusslor', 'bläckfisk', 'gambas'], amount: 100, unit: 'g' },
  { words: ['oskalade räkor', 'räkor med skal', 'räkor i skal'], amount: 250, unit: 'g' },
  { words: ['blåmusslor', 'musslor'], amount: 350, unit: 'g' },

  // Poultry and meat
  {
    words: [
      'kycklingfilé', 'kycklingfiléer', 'kycklingbröst', 'kycklinglårfilé', 'kycklinglårfiléer', 'kycklinglår utan ben',
      'kycklingbröstfilé', 'kalkonfilé', 'kalkonbröst', 'fläskfilé', 'fläskfiléer', 'fläskkarré', 'karré', 'kassler',
      'lammfilé', 'lammfiléer', 'lammstek', 'kalvfilé', 'kalvstek', 'fläskkött', 'nötkött', 'kalvkött',
      'lammkött', 'strimlat kött', 'skav', 'renskav', 'viltfärs', 'köttfärs', 'blandfärs', 'nötfärs', 'fläskfärs', 'lammfärs',
      'kycklingfärs', 'kalkonfärs', 'vegofärs', 'sojafärs', 'falukorv', 'korv', 'prinskorv', 'grillkorv', 'kycklingkorv',
      'vegokorv', 'sojabitar', 'quornbitar', 'tofu', 'halloumi', 'kycklingklubbor',
    ],
    amount: 125,
    unit: 'g',
  },
  {
    words: ['entrecôte', 'entrecote', 'ryggbiff', 'oxfilé', 'biff', 'rostbiff', 'flankstek', 'högrev', 'grytbitar', 'nötgrytbitar', 'lammgrytbitar', 'fläskkotlett', 'fläskkotletter', 'kotlett', 'kotletter', 'revben', 'fläskytterfilé'],
    amount: 150,
    unit: 'g',
  },
  { words: ['hel kyckling'], amount: 0.25, unit: 'st' },
  { words: ['kycklingvingar', 'kycklinglår', 'kycklingben'], amount: 250, unit: 'g' },
  { words: ['bacon', 'pancetta', 'guanciale'], amount: 35, unit: 'g' },
  { words: ['sidfläsk', 'rimmat sidfläsk', 'stekfläsk'], amount: 75, unit: 'g' },
  { words: ['chorizo', 'salsiccia'], amount: 60, unit: 'g' },

  // Potatoes, pasta, rice and grains
  { words: ['potatis', 'potatisar', 'fast potatis', 'mjölig potatis', 'färskpotatis', 'delikatesspotatis', 'mandelpotatis', 'sötpotatis', 'sötpotatisar', 'kokt potatis'], amount: 200, unit: 'g' },
  {
    words: [
      'pasta', 'spaghetti', 'tagliatelle', 'penne', 'makaroner', 'fusilli', 'linguine', 'rigatoni', 'farfalle', 'pappardelle',
      'fettuccine', 'orecchiette', 'snabbmakaroner', 'fullkornspasta', 'lasagneplattor', 'risoni', 'orzo', 'nudlar',
      'äggnudlar', 'risnudlar', 'glasnudlar', 'udonnudlar', 'ramennudlar', 'sobanudlar', 'vetenudlar',
    ],
    amount: 75,
    unit: 'g',
  },
  { words: ['färsk pasta', 'gnocchi', 'tortellini', 'ravioli'], amount: 125, unit: 'g' },
  {
    words: ['ris', 'jasminris', 'basmatiris', 'fullkornsris', 'råris', 'långkornigt ris', 'parboiled ris', 'arborioris', 'risottoris', 'sushiris', 'vildris', 'bulgur', 'couscous', 'quinoa', 'matvete', 'pärlcouscous', 'korngryn', 'dinkel', 'mathavre'],
    amount: 0.75,
    unit: 'dl',
  },
  // Already cooked, about three times the weight
  { words: ['kokt ris', 'kokt basmatiris', 'kokt jasminris', 'kokt fullkornsris', 'kokt bulgur', 'kokt quinoa', 'kokt couscous', 'kokt matvete'], amount: 2, unit: 'dl' },
  { words: ['kokt pasta', 'kokt spaghetti', 'kokta nudlar', 'kokta makaroner'], amount: 200, unit: 'g' },

  // Bread for the meal
  { words: ['tortillabröd', 'tortillas', 'tortilla', 'mjuka tortillas'], amount: 2, unit: 'st' },
  { words: ['tacoskal'], amount: 3, unit: 'st' },
  { words: ['hamburgerbröd', 'pitabröd', 'naanbröd', 'naan', 'korvbröd', 'brioche'], amount: 1, unit: 'st' },

  // Vegetables as a side
  { words: ['broccoli', 'blomkål', 'romanesco', 'haricots verts', 'brytbönor', 'sockerärtor', 'sparris', 'grön sparris', 'vit sparris', 'brysselkål', 'majs', 'gröna ärter', 'ärter', 'sugar snaps', 'bladspenat', 'spenat', 'babyspenat'], amount: 75, unit: 'g' },
  { words: ['morötter', 'morot', 'palsternacka', 'palsternackor', 'rotselleri', 'rödbetor', 'kålrot', 'rotfrukter', 'jordärtskocka', 'jordärtskockor'], amount: 100, unit: 'g' },
  { words: ['avokado', 'avokador'], amount: 0.5, unit: 'st' },
  { words: ['majskolv', 'majskolvar'], amount: 1, unit: 'st' },

  // For the whole recipe (4 portions): fat, dairy, roe, onions, herbs, spices, tins and sauces
  R(['smör', 'bregott', 'margarin', 'smör till stekning', 'smör att steka i', 'smör och olja till stekning'], 2, 'msk'),
  R(['olja', 'olivolja', 'rapsolja', 'neutral olja', 'solrosolja', 'kokosolja', 'olja till stekning', 'olivolja till stekning', 'extra virgin olivolja'], 2, 'msk'),
  R(['sesamolja', 'rostad sesamolja'], 1, 'msk'),
  R(['grädde', 'vispgrädde', 'crème fraiche', 'creme fraiche', 'gräddfil', 'turkisk yoghurt', 'grekisk yoghurt', 'yoghurt', 'naturell yoghurt', 'kvarg', 'mjölk', 'kokosgrädde'], 2, 'dl'),
  R(['matlagningsgrädde', 'havregrädde', 'sojagrädde', 'mellangrädde'], 2.5, 'dl'),
  R(['riven ost', 'lagrad ost', 'västerbottensost', 'grevéost', 'prästost', 'cheddar', 'gruyère', 'mozzarella riven'], 1.5, 'dl'),
  R(['parmesan', 'parmesanost', 'parmigiano', 'parmigiano reggiano', 'pecorino', 'grana padano'], 50, 'g'),
  R(['mozzarella', 'burrata'], 1, 'st'),
  R(['fetaost', 'feta', 'salladsost', 'getost', 'chèvre', 'färskost', 'philadelphia', 'cream cheese', 'ricotta', 'mascarpone'], 1, 'förp'),
  R(['stenbitsrom', 'svart stenbitsrom', 'röd stenbitsrom', 'löjrom', 'forellrom', 'laxrom', 'tångkaviar', 'sardeller', 'anjovis', 'anjovisfiléer'], 1, 'burk'),
  R(['kaviar', 'kalles kaviar'], 1, 'tub'),
  R(['lök', 'gul lök', 'gula lökar', 'rödlök', 'röd lök', 'rödlökar', 'purjolök', 'fänkål'], 1, 'st'),
  R(['schalottenlök', 'schalottenlökar', 'bananschalottenlök'], 2, 'st'),
  R(['vitlök', 'vitlöksklyftor', 'vitlöksklyfta', 'färsk vitlök'], 2, 'klyfta'),
  R(['salladslök', 'salladslökar', 'vårlök'], 1, 'knippe'),
  R(['ingefära', 'färsk ingefära', 'ingefärsrot'], 1, 'bit'),
  R(['chili', 'röd chili', 'grön chili', 'färsk chili', 'chilifrukt', 'jalapeño', 'jalapeno'], 1, 'st'),
  R(['citron', 'citroner', 'lime', 'limefrukt', 'limefrukter', 'apelsin'], 1, 'st'),
  R(['paprika', 'röd paprika', 'gul paprika', 'grön paprika', 'zucchini', 'squash', 'aubergine', 'gurka', 'salladsgurka', 'selleristjälk', 'blekselleri'], 1, 'st'),
  R(['tomat', 'tomater', 'kvisttomater', 'plommontomater'], 3, 'st'),
  R(['körsbärstomater', 'cocktailtomater', 'champinjoner', 'svamp', 'skogssvamp', 'kantareller', 'portabello', 'ostronskivling'], 250, 'g'),
  R(['salladshuvud', 'isbergssallad', 'romansallad', 'sallad', 'huvudsallad', 'machésallad', 'pak choi', 'salladsmix'], 1, 'st'),
  R(['ruccola', 'mâche', 'plocksallad', 'blandad sallad'], 70, 'g'),
  R(['dill', 'persilja', 'bladpersilja', 'slätbladig persilja', 'koriander', 'färsk koriander', 'basilika', 'färsk basilika', 'gräslök', 'mynta', 'färsk mynta', 'färsk timjan', 'färsk rosmarin', 'färsk oregano', 'citronmeliss', 'dragon', 'färsk dragon'], 1, 'kruka'),
  R(['salt', 'havssalt', 'flingsalt', 'grovt salt', 'havssalt eller flingsalt', 'flingsalt eller havssalt'], 1, 'tsk'),
  R(['peppar', 'svartpeppar', 'nymalen svartpeppar', 'vitpeppar', 'malen svartpeppar', 'cayennepeppar', 'chiliflakes', 'chilipulver', 'kanel'], 1, 'krm'),
  R(['paprikapulver', 'rökt paprikapulver', 'spiskummin', 'kummin', 'curry', 'currypulver', 'garam masala', 'gurkmeja', 'koriander malen', 'mald koriander', 'timjan', 'torkad timjan', 'oregano', 'torkad oregano', 'basilika torkad', 'torkad basilika', 'rosmarin', 'torkad rosmarin', 'italienska örtkryddor', 'herbes de provence', 'chipotle', 'ingefära malen', 'malen ingefära', 'kardemumma', 'muskot', 'vitlökspulver', 'lökpulver', 'tacokrydda'], 1, 'tsk'),
  R(['lagerblad'], 2, 'st'),
  R(['buljongtärning', 'grönsaksbuljongtärning', 'kycklingbuljongtärning', 'köttbuljongtärning', 'fiskbuljongtärning', 'hönsbuljongtärning'], 1, 'st'),
  R(['kalvfond', 'kycklingfond', 'oxfond', 'fiskfond', 'grönsaksfond', 'svampfond', 'hummerfond', 'skaldjursfond', 'viltfond'], 2, 'msk'),
  R(['krossade tomater', 'hela tomater', 'konserverade tomater', 'kokosmjölk', 'kikärtor', 'vita bönor', 'kidneybönor', 'svarta bönor', 'borlottibönor', 'tonfisk', 'majs på burk'], 1, 'burk'),
  R(['passerade tomater', 'tomatpassata', 'passata'], 1, 'förp'),
  R(['tomatpuré', 'kapris', 'ketchup', 'soja', 'japansk soja', 'kinesisk soja', 'tamari', 'ostronsås', 'hoisinsås', 'sweet chilisås', 'sweetchilisås', 'teriyakisås', 'currypasta', 'röd currypasta', 'grön currypasta', 'gul currypasta', 'harissa', 'sambal oelek', 'pesto', 'chipotlepasta'], 2, 'msk'),
  R(['fisksås', 'sriracha', 'senap', 'dijonsenap', 'grovkornig senap', 'honung', 'flytande honung', 'sirap', 'lönnsirap', 'vinäger', 'vitvinsvinäger', 'rödvinsvinäger', 'balsamvinäger', 'äppelcidervinäger', 'risvinäger', 'ättika', 'worcestershiresås', 'tabasco', 'citronsaft', 'limesaft', 'pressad citron', 'pressad lime'], 1, 'msk'),
  R(['majonnäs', 'aioli', 'vitt vin', 'torrt vitt vin', 'rött vin', 'rödvin', 'vitvin', 'öl'], 1, 'dl'),
  R(['pinjenötter', 'sesamfrön', 'rostade sesamfrön', 'solrosfrön', 'pumpafrön'], 0.5, 'dl'),
  R(['cashewnötter', 'jordnötter', 'valnötter', 'mandlar', 'hasselnötter', 'pistagenötter', 'pekannötter', 'mandelspån', 'krutonger'], 1, 'dl'),
  R(['oliver', 'kalamataoliver', 'gröna oliver', 'svarta oliver', 'soltorkade tomater', 'jalapeños', 'inlagd gurka', 'pepparrot'], 1, 'dl'),
];

// Fine enough that whole portions come out even: 1 × 125 g is 125 g and 3 × 125 g is 375 g
const roundGrams = (g: number) => (g < 250 ? Math.round(g / 5) * 5 : g < 2000 ? Math.round(g / 25) * 25 : Math.round(g / 50) * 50);

/** The words of a name, without what is in brackets or after a comma ("Laxfilé (utan skinn), gärna MSC"). */
const nameWords = (name: string) =>
  name
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .split(',')[0]
    .split(/[^a-zåäöéèêüôâàçîñ]+/)
    .filter(Boolean);

/** The standard portion for an ingredient's name, or null when it has none. */
export function findStandardPortion(name: string): StandardPortion | null {
  const words = nameWords(name);
  // "Basmatiris, kokt" and "Ris (kokt)" are cooked rice too: read as "kokt basmatiris"
  const cooked = /(?<![a-zåäö])kokt[a]?(?![a-zåäö])/i.test(name) && !words.some((w) => /^kokt[a]?$/.test(w));
  const text = ` ${cooked ? words.map((w) => `kokt ${w}`).join(' ') + ' ' : ''}${words.join(' ')} `;
  let best: StandardPortion | null = null;
  let bestLength = 0;
  for (const portion of STANDARD_PORTIONS) {
    for (const word of portion.words) {
      if (word.length > bestLength && text.includes(` ${word} `)) {
        best = portion;
        bestLength = word.length;
      }
    }
  }
  // "Salt och peppar" is two foods: no one amount fits both
  if (best && / (och|&) /.test(text) && !best.words.some((w) => w.includes(' och ') && text.includes(` ${w} `))) return null;
  return best;
}

/** The amount for the given number of portions, rounded to what is bought or measured. */
export function standardAmount(name: string, servings: number): { amount: number; unit: string } | null {
  const portion = findStandardPortion(name);
  if (!portion) return null;
  const people = servings > 0 ? servings : 4;
  // What goes with the whole recipe is given for 4 portions and follows the portions from there
  const total = portion.per === 'recept' ? (portion.amount * people) / 4 : portion.amount * people;
  if (portion.unit === 'g') return { amount: roundGrams(total), unit: 'g' };
  // Measured: to the half (½ msk, 1 ½ dl)
  if (['dl', 'msk', 'tsk', 'krm'].includes(portion.unit)) return { amount: Math.max(0.5, Math.round(total * 2) / 2), unit: portion.unit };
  // Counted: whole pieces, jars and pots
  return { amount: Math.max(1, Math.ceil(total - 0.01)), unit: portion.unit };
}
