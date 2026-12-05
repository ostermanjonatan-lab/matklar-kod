import { useCallback, useEffect, useState } from 'react';
import { NON_FOOD_SUBCATEGORIES } from '../types/recipe';
import { CUSTOM_SUBCATEGORIES_STORAGE_KEY } from './storageKeys';

/** The household's own subcategories, saved on this device */
export function useCustomSubcategories() {
  const [customSubcategories, setCustomSubcategories] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(CUSTOM_SUBCATEGORIES_STORAGE_KEY);
      let list: string[] = [];
      if (saved) {
        list = JSON.parse(saved);
      }
      const customSet = new Set<string>();
      list.forEach((s) => {
        const trimmed = s.trim();
        if (
          trimmed &&
          !NON_FOOD_SUBCATEGORIES.has(trimmed) &&
          trimmed !== 'Fisk & Skaldjur' &&
          trimmed !== 'Skaldjur & Fisk' &&
          trimmed !== 'Vegetariskt & Veganskt'
        ) {
          customSet.add(trimmed);
        }
      });
      return Array.from(customSet);
    } catch {
      return [];
    }
  });

  const addCustomSubcategory = useCallback((subcat: string) => {
    const trimmed = subcat.trim();
    if (!trimmed) return;
    const formatted = trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
    setCustomSubcategories((prev) => {
      if (prev.some((s) => s.toLowerCase() === formatted.toLowerCase())) {
        return prev;
      }
      return [...prev, formatted];
    });
  }, []);

  const removeCustomSubcategory = useCallback((subcat: string) => {
    const target = subcat.trim().toLowerCase();
    setCustomSubcategories((prev) => prev.filter((s) => s.toLowerCase() !== target));
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(CUSTOM_SUBCATEGORIES_STORAGE_KEY, JSON.stringify(customSubcategories));
    } catch (e) {
      console.error('Save customSubcategories error', e);
    }
  }, [customSubcategories]);

  return { customSubcategories, setCustomSubcategories, addCustomSubcategory, removeCustomSubcategory };
}
