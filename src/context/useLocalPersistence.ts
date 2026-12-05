import { useEffect, useRef } from 'react';
import { isErasing } from '../utils/eraseAll';
import type { Recipe, MealPlanDay, ShoppingItem, UserProfile, Household, PantryItem } from '../types/recipe';
import {
  RECIPES_STORAGE_KEY,
  MEAL_PLAN_STORAGE_KEY,
  SHOPPING_STORAGE_KEY,
  PANTRY_STORAGE_KEY,
  HOUSEHOLDS_STORAGE_KEY,
  ACTIVE_HOUSEHOLD_ID_KEY,
  USER_STORAGE_KEY,
} from './storageKeys';

interface SavedState {
  recipes: Recipe[];
  mealPlan: MealPlanDay[];
  shoppingList: ShoppingItem[];
  pantryItems: PantryItem[];
  households: Household[];
  activeHouseholdId: string | null;
  currentUser: UserProfile;
}

/** Saves the app's data on this device whenever it changes */
export function useLocalPersistence({ recipes, mealPlan, shoppingList, pantryItems, households, activeHouseholdId, currentUser }: SavedState) {
  // Local storage persistence (debounced to avoid blocking main thread on rapid UI updates)
  const pendingRecipesSaveRef = useRef<Recipe[] | null>(null);

  useEffect(() => {
    pendingRecipesSaveRef.current = recipes;
    const timer = setTimeout(() => {
      if (pendingRecipesSaveRef.current) {
        try {
          localStorage.setItem(RECIPES_STORAGE_KEY, JSON.stringify(pendingRecipesSaveRef.current));
        } catch (e) {
          console.error('Save recipes error', e);
        }
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [recipes]);

  // Flush any pending recipe saves immediately before window unload/refresh
  useEffect(() => {
    const handleBeforeUnload = () => {
      if (pendingRecipesSaveRef.current && !isErasing()) {
        try {
          localStorage.setItem(RECIPES_STORAGE_KEY, JSON.stringify(pendingRecipesSaveRef.current));
        } catch (e) {
          console.error('Save recipes beforeunload error', e);
        }
      }
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(MEAL_PLAN_STORAGE_KEY, JSON.stringify(mealPlan));
    } catch (e) {
      console.error('Save mealPlan error', e);
    }
  }, [mealPlan]);

  useEffect(() => {
    try {
      localStorage.setItem(SHOPPING_STORAGE_KEY, JSON.stringify(shoppingList));
    } catch (e) {
      console.error('Save shoppingList error', e);
    }
  }, [shoppingList]);

  useEffect(() => {
    try {
      localStorage.setItem(PANTRY_STORAGE_KEY, JSON.stringify(pantryItems));
    } catch (e) {
      console.error('Save pantryItems error', e);
    }
  }, [pantryItems]);

  useEffect(() => {
    try {
      localStorage.setItem(HOUSEHOLDS_STORAGE_KEY, JSON.stringify(households));
      if (activeHouseholdId) {
        localStorage.setItem(ACTIVE_HOUSEHOLD_ID_KEY, activeHouseholdId);
      } else {
        localStorage.removeItem(ACTIVE_HOUSEHOLD_ID_KEY);
      }
    } catch (e) {
      console.error('Save households error', e);
    }
  }, [households, activeHouseholdId]);

  useEffect(() => {
    try {
      localStorage.setItem(USER_STORAGE_KEY, JSON.stringify(currentUser));
    } catch (e) {
      console.error('Save user error', e);
    }
  }, [currentUser]);
}
