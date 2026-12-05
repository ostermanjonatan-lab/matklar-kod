/** What the app starts with: the data saved on this device, or the starter data the first time */
import type { Recipe, MealPlanDay, ShoppingItem, TabType, UserProfile, Household, PantryItem, PendingJoinState } from '../types/recipe';
import { INITIAL_RECIPES, INITIAL_MEAL_PLAN } from '../data/mockRecipes';
import { isCommonPantryStaple, resolveSavedAisle } from '../utils/ingredientParser';
import { normalizeMealPlan, sanitizeRecipe } from './recipeData';
import { mergeIngredientsIntoShoppingList } from '../utils/shoppingAggregator';
import {
  RECIPES_STORAGE_KEY,
  STARTER_SEEDED_KEY,
  MEAL_PLAN_STORAGE_KEY,
  SHOPPING_STORAGE_KEY,
  PANTRY_STORAGE_KEY,
  HOUSEHOLDS_STORAGE_KEY,
  ACTIVE_HOUSEHOLD_ID_KEY,
  USER_STORAGE_KEY,
  PENDING_JOIN_STORAGE_KEY,
} from './storageKeys';

export function loadHouseholds(): Household[] {
  try {
    const saved = localStorage.getItem(HOUSEHOLDS_STORAGE_KEY);
    if (saved) {
      const parsed: Household[] = JSON.parse(saved);
      // Automatically migrate any legacy joinCode (like "KÖK-4226") to pure 6 digits!
      return parsed.map((h) => {
        let joinCode = h.joinCode;
        if (!joinCode || !/^\d{6}$/.test(joinCode)) {
          const digits = joinCode ? joinCode.replace(/\D/g, '') : '';
          let newCode = digits;
          while (newCode.length < 6) {
            newCode += Math.floor(Math.random() * 10).toString();
          }
          newCode = newCode.slice(0, 6);
          if (!/^\d{6}$/.test(newCode)) {
            newCode = Math.floor(100000 + Math.random() * 900000).toString();
          }
          joinCode = newCode;
        }
        const creatorId = h.creatorId || (h.members && h.members.length > 0 ? h.members[0].id : undefined);
        const members = (h.members || []).map((m, idx) => {
          const isCreator = m.id === creatorId || (!creatorId && idx === 0);
          return {
            ...m,
            roleTitle: isCreator ? 'Admin' : (m.roleTitle && m.roleTitle !== 'Huvudkock' ? m.roleTitle : 'Medlem'),
            isAdmin: isCreator,
          };
        });
        return {
          ...h,
          joinCode,
          creatorId,
          members,
        };
      });
    }
    return [];
  } catch {
    return [];
  }
}

export function loadActiveHouseholdId(): string | null {
  try {
    return localStorage.getItem(ACTIVE_HOUSEHOLD_ID_KEY) || null;
  } catch {
    return null;
  }
}

export function loadCurrentUser(): UserProfile {
  try {
    const saved = localStorage.getItem(USER_STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        ...parsed,
        roleTitle: parsed.roleTitle || (parsed.isAdmin ? 'Admin' : 'Medlem'),
        isAdmin: parsed.isAdmin ?? (parsed.roleTitle === 'Admin' || parsed.id === 'user-default'),
      };
    }
    return { id: 'user-default', displayName: 'Huvudkock', initials: 'H', roleTitle: 'Admin', isAdmin: true };
  } catch {
    return { id: 'user-default', displayName: 'Huvudkock', initials: 'H', roleTitle: 'Admin', isAdmin: true };
  }
}

export function loadRecipes(): Recipe[] {
  try {
    const saved = localStorage.getItem(RECIPES_STORAGE_KEY);
    if (saved !== null) {
      const parsed: Recipe[] = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed.map(sanitizeRecipe);
      }
    }

    // Check if this device has already seeded or explicitly cleared starter recipes
    const hasSeeded = localStorage.getItem(STARTER_SEEDED_KEY);
    if (hasSeeded === 'true') {
      return [];
    }

    // First time launch on this device: seed starter demo recipes once
    localStorage.setItem(STARTER_SEEDED_KEY, 'true');
    return INITIAL_RECIPES.map(sanitizeRecipe);
  } catch {
    return INITIAL_RECIPES.map(sanitizeRecipe);
  }
}

export function loadMealPlan(recipes: Recipe[]): MealPlanDay[] {
  try {
    const saved = localStorage.getItem(MEAL_PLAN_STORAGE_KEY);
    const parsed = saved ? JSON.parse(saved) : null;
    return normalizeMealPlan(parsed || INITIAL_MEAL_PLAN, recipes);
  } catch {
    return normalizeMealPlan(INITIAL_MEAL_PLAN, recipes);
  }
}

export function loadShoppingList(): ShoppingItem[] {
  try {
    const saved = localStorage.getItem(SHOPPING_STORAGE_KEY);
    if (saved) {
      const parsed: ShoppingItem[] = JSON.parse(saved);
      const { mergedList } = mergeIngredientsIntoShoppingList(
        [],
        parsed.map((item) => ({
          ...item,
          aisle: resolveSavedAisle(item.name, item.aisle),
          // Worked out again, so a change in which things are staples reaches lists already saved
          isPantryStaple: isCommonPantryStaple(item.name),
        }))
      );
      return mergedList;
    }
    return [
      { id: 'shop-1', name: 'Spaghetti eller Rigatoni', amount: 400, unit: 'g', aisle: 'Skafferi', isPantryStaple: false, checked: false, recipeSource: 'Klassisk Krämig Pasta Carbonara (4 port)' },
      { id: 'shop-2', name: 'Guanciale eller Pancetta', amount: 200, unit: 'g', aisle: 'Kött & Chark', isPantryStaple: false, checked: false, recipeSource: 'Klassisk Krämig Pasta Carbonara (4 port)' },
      { id: 'shop-3', name: 'Pecorino Romano', amount: 80, unit: 'g', aisle: 'Mejeri', isPantryStaple: false, checked: true, recipeSource: 'Klassisk Krämig Pasta Carbonara (4 port)' },
      { id: 'shop-4', name: 'Färska äggulor', amount: 4, unit: 'st', aisle: 'Mejeri', isPantryStaple: false, checked: false, recipeSource: 'Klassisk Krämig Pasta Carbonara (4 port)' },
    ];
  } catch {
    return [];
  }
}

export function loadPantryItems(): PantryItem[] {
  try {
    const saved = localStorage.getItem(PANTRY_STORAGE_KEY);
    if (saved) {
      return JSON.parse(saved);
    }
    return [];
  } catch {
    return [];
  }
}

export function loadActiveTab(): TabType {
  if (typeof window !== 'undefined') {
    const validTabs: TabType[] = ['recipes', 'mealplan', 'shopping', 'settings'];
    const searchTab = new URLSearchParams(window.location.search).get('tab');
    if (searchTab && validTabs.includes(searchTab as TabType)) {
      return searchTab as TabType;
    }
    const hash = window.location.hash.replace(/^#/, '');
    if (validTabs.includes(hash as TabType)) {
      return hash as TabType;
    }
  }
  return 'recipes';
}

export function loadPendingJoin(): PendingJoinState | null {
  try {
    const saved = localStorage.getItem(PENDING_JOIN_STORAGE_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch {
    return null;
  }
}

/** Whether the current user may change the household's settings */
export function isHouseholdAdminFor(household: Household | null, currentUser: UserProfile): boolean {
  if (!household) return true;
  if (!household.members || household.members.length === 0) return true;

  // Find the household creator / admin ID
  const adminMember = household.members.find((m) => m.isAdmin) || household.members[0];
  const adminId = household.creatorId || adminMember?.id;
  if (!adminId) return true;

  // Direct ID match
  if (currentUser.id === adminId) return true;

  // If currentUser is already identified as a member with a different ID
  const myMemberRecord = household.members.find((m) => m.id === currentUser.id);
  if (myMemberRecord) {
    return Boolean(myMemberRecord.isAdmin || myMemberRecord.id === adminId);
  }

  // Fallback only if currentUser.id is not yet in members:
  // Match by exact display name, but only if that member record itself is the admin
  if (adminMember && currentUser.displayName) {
    const isExactAdminName = currentUser.displayName.trim().toLowerCase() === adminMember.displayName.trim().toLowerCase();
    if (isExactAdminName && (currentUser.isAdmin || currentUser.roleTitle === 'Admin')) {
      return true;
    }
  }

  return false;
}
