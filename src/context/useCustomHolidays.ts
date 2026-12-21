import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CUSTOM_HOLIDAYS_STORAGE_KEY } from './storageKeys';
import {
  HIDDEN_HOLIDAYS_KEY,
  combineHolidays,
  isHoliday,
  readCustomHolidays,
  readHiddenHolidays,
} from '../utils/holidays';
import { fetchHouseholdHolidays, pushHouseholdHolidays, subscribeToHouseholdHolidays } from '../services/sync/holidays';

interface HolidaySettings {
  custom: string[];
  hidden: string[];
}

const sameList = (a: string[], b: string[]) => a.length === b.length && a.every((x, i) => x === b[i]);

/** Union of two lists of names, the first one's spelling and order first */
function union(a: string[], b: string[]): string[] {
  const out = [...a];
  b.forEach((name) => {
    if (!out.some((x) => x.toLowerCase() === name.toLowerCase())) out.push(name);
  });
  return out;
}

/**
 * The household's own holidays and the holidays unticked under Visa recept för högtider in the filter.
 * Both are saved on this phone. The own holidays are also shared with the household when it is
 * connected to Supabase; which ones are unticked stays on each phone.
 */
export function useCustomHolidays(householdId: string | null, isLive: boolean) {
  const [settings, setSettings] = useState<HolidaySettings>(() => ({
    custom: readCustomHolidays(),
    hidden: readHiddenHolidays(),
  }));
  const settingsRef = useRef(settings);
  const shareRef = useRef<string | null>(null);
  shareRef.current = isLive ? householdId : null;

  const holidays = useMemo(() => combineHolidays(settings.custom), [settings.custom]);

  /** A change made on this phone: saved and shared */
  const update = useCallback((change: (prev: HolidaySettings) => HolidaySettings) => {
    const prev = settingsRef.current;
    const next = change(prev);
    if (sameList(prev.custom, next.custom) && sameList(prev.hidden, next.hidden)) return;
    settingsRef.current = next;
    setSettings(next);
    if (shareRef.current && !sameList(prev.custom, next.custom)) pushHouseholdHolidays(shareRef.current, next.custom);
  }, []);

  /** The household's own holidays from Supabase: only saved */
  const receive = useCallback((custom: string[]) => {
    const prev = settingsRef.current;
    if (sameList(prev.custom, custom)) return;
    settingsRef.current = { ...prev, custom };
    setSettings(settingsRef.current);
  }, []);

  const addCustomHoliday = useCallback(
    (name: string) => {
      const trimmed = name.trim();
      if (!trimmed) return;
      const formatted = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
      update((prev) =>
        isHoliday(formatted, combineHolidays(prev.custom)) ? prev : { ...prev, custom: [...prev.custom, formatted] }
      );
    },
    [update]
  );

  const removeCustomHoliday = useCallback(
    (name: string) => {
      const target = name.trim().toLowerCase();
      update((prev) => ({
        custom: prev.custom.filter((h) => h.toLowerCase() !== target),
        hidden: prev.hidden.filter((h) => h.toLowerCase() !== target),
      }));
    },
    [update]
  );

  const setHiddenHolidays = useCallback((hidden: string[]) => update((prev) => ({ ...prev, hidden })), [update]);

  /** Back to no holidays of one's own and all shown, on this phone only (used when the app's data is reset) */
  const clearHolidays = useCallback(() => {
    settingsRef.current = { custom: [], hidden: [] };
    setSettings(settingsRef.current);
  }, []);

  // Fetch the household's holidays, add the ones only this phone has, and follow changes
  useEffect(() => {
    if (!isLive || !householdId) return;
    let isMounted = true;
    fetchHouseholdHolidays(householdId).then((remote) => {
      if (!isMounted || remote === undefined) return;
      const merged = union(remote ?? [], settingsRef.current.custom);
      receive(merged);
      if (!remote || !sameList(remote, merged)) pushHouseholdHolidays(householdId, merged);
    });
    const unsubscribe = subscribeToHouseholdHolidays(householdId, receive);
    return () => {
      isMounted = false;
      unsubscribe();
    };
  }, [isLive, householdId, receive]);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_HOLIDAYS_STORAGE_KEY, JSON.stringify(settings.custom));
      localStorage.setItem(HIDDEN_HOLIDAYS_KEY, JSON.stringify(settings.hidden));
    } catch {
      // Storage full or turned off: the choice lasts until the app is closed
    }
  }, [settings]);

  return {
    customHolidays: settings.custom,
    hiddenHolidays: settings.hidden,
    holidays,
    addCustomHoliday,
    removeCustomHoliday,
    setHiddenHolidays,
    clearHolidays,
  };
}
