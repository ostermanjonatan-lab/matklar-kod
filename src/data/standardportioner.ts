/**
 * Standard portions: the amount of a food for one person, offered in the recipe form for
 * ingredients written without an amount. Usual amounts in Swedish recipes for a main course,
 * fish and meat raw and without bones, pasta, rice and grains uncooked.
 *
 * words: the food's names, singular and plural, matched against whole words of the ingredient
 * ("Fast potatis", "Laxfilé utan skinn"). The longest match wins.
 */
export interface StandardPortion {
  words: string[];
  /** Per portion */
  amount: number;
  unit: 'g' | 'dl' | 'st';
}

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
  { words: ['kokt ris'], amount: 2, unit: 'dl' },

  // Bread for the meal
  { words: ['tortillabröd', 'tortillas', 'tortilla', 'mjuka tortillas'], amount: 2, unit: 'st' },
  { words: ['tacoskal'], amount: 3, unit: 'st' },
  { words: ['hamburgerbröd', 'pitabröd', 'naanbröd', 'naan', 'korvbröd', 'brioche'], amount: 1, unit: 'st' },

  // Vegetables as a side
  { words: ['broccoli', 'blomkål', 'romanesco', 'haricots verts', 'brytbönor', 'sockerärtor', 'sparris', 'grön sparris', 'vit sparris', 'brysselkål', 'majs', 'gröna ärter', 'ärter', 'sugar snaps', 'bladspenat', 'spenat', 'babyspenat'], amount: 75, unit: 'g' },
  { words: ['morötter', 'morot', 'palsternacka', 'palsternackor', 'rotselleri', 'rödbetor', 'kålrot', 'rotfrukter', 'jordärtskocka', 'jordärtskockor'], amount: 100, unit: 'g' },
  { words: ['avokado', 'avokador'], amount: 0.5, unit: 'st' },
  { words: ['majskolv', 'majskolvar'], amount: 1, unit: 'st' },
];

const roundGrams = (g: number) => (g < 50 ? Math.round(g / 5) * 5 : g < 200 ? Math.round(g / 10) * 10 : g < 1000 ? Math.round(g / 50) * 50 : Math.round(g / 100) * 100);

/** The words of a name, without what is in brackets or after a comma ("Laxfilé (utan skinn), gärna MSC"). */
const nameWords = (name: string) =>
  name
    .toLowerCase()
    .replace(/\(.*?\)/g, ' ')
    .split(',')[0]
    .split(/[^a-zåäöéèêüô]+/)
    .filter(Boolean);

/** The standard portion for an ingredient's name, or null when it has none. */
export function findStandardPortion(name: string): StandardPortion | null {
  const words = nameWords(name);
  const text = ` ${words.join(' ')} `;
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
  return best;
}

/** The amount for the given number of portions, rounded to what is bought or measured. */
export function standardAmount(name: string, servings: number): { amount: number; unit: string } | null {
  const portion = findStandardPortion(name);
  if (!portion) return null;
  const people = servings > 0 ? servings : 4;
  const total = portion.amount * people;
  if (portion.unit === 'g') return { amount: roundGrams(total), unit: 'g' };
  if (portion.unit === 'dl') return { amount: Math.max(0.5, Math.round(total * 2) / 2), unit: 'dl' };
  return { amount: Math.max(1, Math.ceil(total)), unit: 'st' };
}
