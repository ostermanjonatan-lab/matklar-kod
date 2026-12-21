import { useCallback, useEffect, useMemo, useState } from 'react';
import { CUSTOM_HOLIDAYS_STORAGE_KEY } from './storageKeys';
import { combineHolidays, isHoliday, readCustomHolidays } from '../utils/holidays';

/** The household's own holidays, saved on this phone, and all holidays together */
export function useCustomHolidays() {
  const [customHolidays, setCustomHolidays] = useState<string[]>(readCustomHolidays);
  const holidays = useMemo(() => combineHolidays(customHolidays), [customHolidays]);

  const addCustomHoliday = useCallback((name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    const formatted = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
    setCustomHolidays((prev) => (isHoliday(formatted, combineHolidays(prev)) ? prev : [...prev, formatted]));
  }, []);

  const removeCustomHoliday = useCallback((name: string) => {
    setCustomHolidays((prev) => prev.filter((h) => h.toLowerCase() !== name.trim().toLowerCase()));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_HOLIDAYS_STORAGE_KEY, JSON.stringify(customHolidays));
    } catch {
      // Storage full or turned off: the holiday lasts until the app is closed
    }
  }, [customHolidays]);

  return { customHolidays, setCustomHolidays, holidays, addCustomHoliday, removeCustomHoliday };
}
