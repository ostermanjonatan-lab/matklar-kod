/**
 * Cooking time worked out from the steps of a recipe ("Gör så här").
 *
 * The steps are read in order as a simple timeline. Work with the hands (chopping, frying,
 * kneading) moves the clock forward. Things that cook by themselves (the oven, a pot that
 * simmers, rice on the stove) run in the background while the next steps are done, and the
 * recipe is ready when both the hands and everything in the background are done. Waiting that
 * the next step needs (the dough rising, a mousse setting, "vänta 5 minuter") stops the hands.
 */

type Kind = 'hands' | 'wait' | 'background';

interface Duration {
  minutes: number;
  /** The sentence it was found in */
  clause: string;
}

const UNIT = '(minuter|minut|min|timmar|timme|tim|h)(?![a-zåäö])';
const NUMBER = '(\\d+(?:[.,]\\d+)?\\s*½?|½)';
const RANGE = new RegExp(`${NUMBER}\\s*(?:[-–]|till|à)\\s*${NUMBER}\\s*${UNIT}`, 'gi');
const SINGLE = new RegExp(`${NUMBER}\\s*${UNIT}`, 'gi');

const WORD_TIMES: [RegExp, number][] = [
  [/\ben och en halv timme\b/i, 90],
  [/\bhalvtimme\b|\ben halv timme\b/i, 30],
  [/\bett par timmar\b/i, 120],
  [/\bnågra timmar\b/i, 180],
  [/\b(?:en|1) tim(?:me|\.)?(?![a-zåäö])/i, 60],
  [/\ben kvart\b/i, 15],
  [/\b(?:ett par|några|par) min(?:uter|\.)?(?![a-zåäö])/i, 3],
  [/\b(?:någon|en) minut\b/i, 1],
];

function toNumber(s: string): number {
  const half = s.includes('½') ? 0.5 : 0;
  const n = parseFloat(s.replace('½', '').replace(',', '.').trim());
  return (Number.isFinite(n) ? n : 0) + half;
}

function toMinutes(n: number, unit: string): number {
  return /^(tim|h)/i.test(unit) ? n * 60 : n;
}

/** The sentences of a step, so each time is judged by the words next to it */
function clauses(step: string): string[] {
  return step.split(/(?<=[.!?;])\s+|,\s+(?=(?:och\s+)?(?:låt|sedan|sen|därefter)\b)/i).filter((c) => c.trim());
}

/** The times written in a step, like "ca 20 min", "25–35 minuter", "1 ½ timme" or "en timme" */
export function durationsIn(step: string): Duration[] {
  const found: Duration[] = [];
  for (const clause of clauses(step)) {
    // "När det är ca 30 min kvar" says when to start, not how long it takes.
    // "Vänd efter halva tiden" and times per side are part of a time already given.
    let text = clause
      .replace(/(?:när|då)\s+det\s+(?:är|återstår)\s+[^.]*?\s+kvar/gi, ' ')
      .replace(/\d+\s*(?:°|grader)/gi, ' ');
    const add = (minutes: number) => {
      if (minutes > 0 && minutes <= 24 * 60) found.push({ minutes, clause });
    };
    text = text.replace(RANGE, (_m, a: string, b: string, unit: string) => {
      add(toMinutes((toNumber(a) + toNumber(b)) / 2, unit));
      return ' ';
    });
    text = text.replace(SINGLE, (_m, a: string, unit: string) => {
      add(toMinutes(toNumber(a), unit));
      return ' ';
    });
    for (const [re, minutes] of WORD_TIMES) {
      if (re.test(text)) {
        add(minutes);
        text = text.replace(re, ' ');
      }
    }
  }
  return found;
}

/** A regex for whole words, where å, ä and ö count as letters (\b does not) */
function words(list: string, flags = 'i'): RegExp {
  return new RegExp(`(?<![\\p{L}])(?:${list})(?![\\p{L}])`, flags + 'u');
}

const WAIT = words('jäs|jäsa|vila|vilar|svälla|sväller|stelna|stelnar|svalna|svalnar|kyl|kylen|kylskåp|kallt|marinera|marinerar|dra|vänta|frys|frysen|rinna av|stå');
const HANDS = words('stek|steker|steka|bryn|bryner|fräs|fräser|fräsa|vispa|vispar|knåda|knådar|rör|rör om|mixa|grilla|grillar|blanda|arbeta');
const BACKGROUND = words('ugn|ugnen|ugnens|grädda|gräddar|baka|bakar|rosta|rostar|gratinera|tillaga|tillagas|koka|kokar|sjud|sjuda|sjuder|puttra|puttrar|småkoka|airfryer|ånga|ångugn|torka');
const ALONGSIDE = words('medan|under tiden|samtidigt');

function kindOf(clause: string): Kind {
  if (ALONGSIDE.test(clause)) return 'background';
  if (/(?<![\p{L}])vänta(?![\p{L}])/iu.test(clause)) return 'hands';
  if (/ugn|airfryer/i.test(clause)) return 'background';
  if (WAIT.test(clause) && !/sjud|koka|puttra/i.test(clause)) return 'wait';
  if (HANDS.test(clause) && !BACKGROUND.test(clause)) return 'hands';
  if (BACKGROUND.test(clause)) return 'background';
  return 'hands';
}

/** Steps that only turn on the oven: it heats while other things are done */
const PREHEAT = /^(?:börja med att\s+)?(?:sätt|värm|slå på|starta|förvärm)\s+(?:på\s+)?(?:ugnen|ugn)(?![\p{L}])/iu;

/** Minutes for getting things out and ready, that no step mentions */
const SETUP = 5;

/** Minutes an oven takes to heat */
const OVEN_HEATING = 10;

/** A step that needs what is in the oven, on the stove or resting to be done first */
const NEEDS_PREVIOUS = /^(?:ta|tag|lyft|plocka)\s+(?:\p{L}+\s+)?(?:ut|upp|ur|bort|fram)(?![\p{L}])|^när(?![\p{L}])(?![^.]*kvar)|^sänk|^efter(?![\p{L}])|^låt\s+(?:\p{L}+\s+)?svalna|^mixa|^sila|^skiva\s+\p{L}*(?:limpa|stek|kött|bröd)|^vänd ner[^.]*\si\s+(?:grytan|soppan|såsen)|^tillsätt[^.]*\s(?:till|i)\s+(?:soppan|grytan|såsen)|^pensla|^dela degen|^grädda|^stjälp/iu;

interface Part {
  minutes: number;
  kind: Kind;
  written: boolean;
}

/** Things in a sentence that take time without saying how long */
function impliedTime(clause: string, recipe: string): Part | undefined {
  const s = clause.toLowerCase();
  const part = (minutes: number, kind: Kind): Part => ({ minutes, kind, written: false });
  if (/över natten|till nästa dag|ett dygn/.test(s)) return undefined;
  if (/enligt (?:anvisning|förpackning|paket)/.test(s)) {
    return /(?<![\p{L}])(ris|riset|matvete|bulgur|quinoa|korn)(?![\p{L}])/u.test(s) ? part(15, 'background') : part(10, 'background');
  }
  if (/kyl[^.]*tills[^.]*(kall|fast|stel)/.test(s)) return part(120, 'wait');
  if (/innertemp/.test(s)) return part(15, 'background');
  if (/(koka|sjud|kokar)[^.]*potatis|potatis[^.]*(mjuk|koka)/.test(s)) {
    return part(/tärn|bitar|klyftor/.test(recipe.toLowerCase()) ? 15 : 20, 'background');
  }
  if (/(koka|sjud)[^.]*(tills|mjuk)/.test(s)) return part(12, 'background');
  if (/koka (?:ihop|in)|reducera|koka tills (?:ungefär|hälften)/.test(s)) return part(8, 'background');
  if (/rosta[^.]*(panna|kastrull)|(panna|kastrull)[^.]*rosta/.test(s)) return part(3, 'hands');
  if (/stek[^.]*ugn[^.]*tills/.test(s)) return part(10, 'background');
  if (/ugn[^.]*tills|(grädda|baka|rosta)[^.]*tills/.test(s)) return part(20, 'background');
  if (/(stek|bryn)\p{L}*\s[^.]*hastigt/u.test(s)) return part(3, 'hands');
  if (/(stek|bryn)\p{L}*\s[^.]*(köttbullar|biffar|järpar)/u.test(s)) return part(15, 'hands');
  if (/(stek|bryn)\p{L}*\s[^.]*(bullar|omgångar|kyckling|fisk|lax|kotlett|fläsk|kött|filé)/u.test(s)) return part(10, 'hands');
  if (/(stek|bryn|fräs)\p{L}*\s[^.]*(tills|gyllene|genomstek|färg|mjuk|krispig)/u.test(s)) return part(5, 'hands');
  if (/^(stek|bryn)/.test(s.trim())) return part(5, 'hands');
  if (/låt\s+(?:\p{L}+\s+)?svalna/u.test(s)) return part(5, 'wait');
  if (/låt[^.]*(sjuda|puttra|koka)/.test(s)) return part(15, 'background');
  return undefined;
}

const CUTTING = /(?<![\p{L}])(skala|hacka|finhacka|grovhacka|skiva|tärna|strimla|finstrimla|riv|finriv|skär|halvera|ansa|kärna ur|plocka|mortla|krossa|pressa|klipp|dela|smula|gröp ur)(?![\p{L}])/giu;

/** Minutes of work with the hands in a step, apart from times written in it */
function handsWork(step: string): number {
  if (/^(servera|garnera|toppa)/i.test(step.trim()) && step.length < 140) return 1;
  let minutes = 1;
  minutes += 1.5 * (step.match(CUTTING)?.length ?? 0);
  if (/(?<![\p{L}])(forma|rulla)(?![\p{L}])/iu.test(step)) minutes += /bullar|bollar|knyten|längder|bitar|\d+\s*st(?![\p{L}])/iu.test(step) ? 8 : 3;
  if (/i omgångar/i.test(step)) minutes += 5;
  if (/knåda|arbeta degen|arbeta ihop/i.test(step)) minutes += 4;
  if (/(?<![\p{L}])vispa(?![\p{L}])/iu.test(step)) minutes += 2;
  if (/pensla|fördela|bred ut/i.test(step)) minutes += 1;
  return minutes;
}

/** A sub-heading among the steps ("Gräddsås", "Servering") rather than a step */
function isHeading(step: string): boolean {
  const t = step.trim();
  return t.split(/\s+/).length <= 4 && !/[.!:]$/.test(t) && !/\d/.test(t) && t.length < 40 && !HANDS.test(t);
}

export interface StepTimeEstimate {
  /** The estimated total time in minutes, rounded to 5 */
  minutes: number;
  /** What the times written in the steps alone add up to: the least it can take */
  written: number;
}

/** A step that puts something more into the pot that is already cooking */
const ADDS_TO_POT = /^(?:tillsätt|vänd ner|vänd i|häll i|häll på|häll ner|lägg i|lägg ner|rör ner|rör i)(?![\p{L}])/iu;
/** A step that cooks something on its own ("Koka riset", "Koka upp vatten till äggen") */
const SEPARATE_POT = /^(?:koka|lägg äggen|förväll)(?![\p{L}])/iu;

export function estimateTimeFromSteps(steps: string[]): StepTimeEstimate | undefined {
  const list = steps.map((s) => s.trim()).filter(Boolean);
  const real = list.filter((s) => !isHeading(s));
  if (real.length === 0) return undefined;
  const recipe = list.join(' ');
  const last = real[real.length - 1];
  const beforeLast = real[real.length - 2];

  // Two clocks: the estimate, and one with only the written times
  const newClock = () => ({ hands: 0, background: 0, part: 0, pot: 0, ovenReady: 0, ovenBusy: 0 });
  const clock = newClock();
  const writtenClock = newClock();

  for (const step of list) {
    if (isHeading(step)) {
      // A new part of the recipe does not wait for what cooks or rests in the one before
      for (const c of [clock, writtenClock]) { c.part = 0; c.pot = 0; }
      continue;
    }
    const times = durationsIn(step);
    if (PREHEAT.test(step) && times.length === 0) {
      clock.ovenReady = clock.hands + OVEN_HEATING;
      continue;
    }
    const isEnd = step === last || (step === beforeLast && /^(servera|garnera|toppa)/i.test(last));

    const parts: Part[] = [];
    for (const clause of clauses(step)) {
      const inClause = times.filter((t) => t.clause === clause);
      if (inClause.length > 0) {
        for (const t of inClause) parts.push({ minutes: t.minutes, kind: kindOf(clause), written: true });
      } else {
        const implied = impliedTime(clause, recipe);
        // Letting it cool at the very end is not part of the time
        if (implied && !(isEnd && /svalna/i.test(clause))) parts.push(implied);
      }
    }

    const inOven = /ugn/i.test(step) && !PREHEAT.test(step);
    const usesPot = ADDS_TO_POT.test(step) || /låt\s+(?:soppan|grytan|såsen)/i.test(step);
    for (const c of [clock, writtenClock]) {
      const isWritten = c === writtenClock;
      if (NEEDS_PREVIOUS.test(step) || /pensla/i.test(step)) c.hands = Math.max(c.hands, c.part);
      if (ADDS_TO_POT.test(step) && !/på slutet|till sist|före servering/i.test(step)) c.hands = Math.max(c.hands, c.pot);
      if (!isWritten) c.hands += handsWork(step);
      for (const part of parts) {
        if (isWritten && !part.written) continue;
        if (part.kind === 'hands') {
          c.hands += part.minutes;
          continue;
        }
        // Cooks or rests by itself while the next steps are done
        const start = inOven ? Math.max(c.hands, c.ovenReady, c.ovenBusy) : c.hands;
        const end = start + part.minutes;
        c.background = Math.max(c.background, end);
        c.part = Math.max(c.part, end);
        if (inOven) c.ovenBusy = end;
        if (part.kind === 'background' && !inOven && (usesPot || !SEPARATE_POT.test(step))) c.pot = end;
      }
    }
  }

  // Getting things out, heating pans and the like, that no step mentions
  const total = Math.max(clock.hands, clock.background) + SETUP;
  return {
    minutes: Math.max(5, Math.round(total / 5) * 5),
    written: Math.round(Math.max(writtenClock.hands, writtenClock.background)),
  };
}

/**
 * The time to fill in when a recipe is read: the time the page or text gives, unless the
 * written times in the steps alone say it takes clearly longer (a page saying 30 min for a
 * stew that is in the oven for 3 hours); with no time given, the time worked out from the steps.
 */
export function chooseCookingTime(given: number | undefined, steps: string[]): number | undefined {
  const estimate = estimateTimeFromSteps(steps);
  if (given && given > 0) {
    if (estimate && estimate.written > given * 1.5 && estimate.written - given >= 20) return estimate.minutes;
    return given;
  }
  return estimate?.minutes;
}
