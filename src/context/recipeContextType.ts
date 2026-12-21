/** Everything RecipeContext gives the app: the data and the actions on it. */
import type { Recipe, MealPlanDay, ShoppingItem, ShoppingListInfo, TabType, UserProfile, Household, PantryItem, HouseholdJoinRequest, PendingJoinState } from '../types/recipe';

export interface RecipeContextType {
  recipes: Recipe[];
  /** True while a phone in a household waits for the household's recipes the first time. */
  isLoadingHousehold: boolean;
  selectedRecipe: Recipe | null;
  activeTab: TabType;
  /** The seven days of the week shown in the meal plan (planWeekStart). */
  mealPlan: MealPlanDay[];
  /** Monday of the week shown in the meal plan, YYYY-MM-DD. */
  planWeekStart: string;
  /** Today's date (YYYY-MM-DD). Changes when the app is opened again on a new day. */
  today: string;
  setPlanWeekStart: (weekStart: string) => void;
  getMealPlanForDate: (dateStr: string) => MealPlanDay | undefined;
  /** The main shopping list: what recipes, the meal plan and Hemmet add to */
  shoppingList: ShoppingItem[];
  /** The items in every list */
  allShoppingItems: ShoppingItem[];
  /** The items in the list open in Inköp */
  activeShoppingList: ShoppingItem[];
  /** The lists besides the main one */
  shoppingLists: ShoppingListInfo[];
  /** The list open in Inköp on this phone, null for the main list */
  activeShoppingListId: string | null;
  setActiveShoppingListId: (id: string | null) => void;
  /** Makes a new, empty list and opens it */
  createShoppingList: (name: string) => string;
  renameShoppingList: (id: string, name: string) => void;
  /** Removes a saved list and everything in it */
  deleteShoppingList: (id: string) => void;
  household: Household | null;
  households: Household[];
  currentUser: UserProfile;
  isHouseholdAdmin: boolean;
  realtimeStatus: 'connected' | 'connecting' | 'local_sync';
  isLiveSupabase: boolean;
  setActiveTab: (tab: TabType) => void;
  openRecipeDetail: (recipe: Recipe) => void;
  closeRecipeDetail: () => void;
  /** How many times each recipe was made (planned for a day before today, dinner or lunch), by its id */
  cookedCounts: Map<string, number>;
  /**
   * Shows the recipes on the start screen with a category and subcategory chosen, for example
   * when a category is tapped in an open recipe. The open recipe closes.
   */
  browseRecipes: (filter: RecipeBrowseFilter) => void;
  /** The filter browseRecipes asked for, until the recipe list has taken it */
  recipeBrowseRequest: (RecipeBrowseFilter & { key: number }) | null;
  clearRecipeBrowseRequest: () => void;
  toggleFavorite: (id: string) => void;
  updateNotes: (id: string, notes: string) => void;
  addRecipe: (recipe: Recipe) => void;
  updateRecipe: (recipe: Recipe) => void;
  deleteRecipe: (id: string) => void;
  clearAllRecipes: () => void;
  setMealPlanForDay: (
    dayName: MealPlanDay['dayName'],
    mealType: 'lunch' | 'dinner',
    recipeId: string | null,
    customText?: string,
    /** For a meal written in words: its subcategories, for the statistics */
    customSubcategories?: string[]
  ) => void;
  setMealPlanServings: (
    dayName: MealPlanDay['dayName'],
    mealType: 'lunch' | 'dinner',
    servings: number
  ) => void;
  setMealPlanForDate: (
    dateStr: string,
    mealType: 'lunch' | 'dinner',
    recipeId: string | null,
    customText?: string,
    /** For a meal written in words: its subcategories, for the statistics */
    customSubcategories?: string[]
  ) => void;
  /** More dishes at a day's dinner, each a recipe with its own portions */
  addDinnerExtra: (dateStr: string, recipeId: string) => void;
  removeDinnerExtra: (dateStr: string, recipeId: string) => void;
  setDinnerExtraServings: (dateStr: string, recipeId: string, servings: number) => void;
  clearMealPlan: () => void;
  generateShoppingListFromWeek: (skipPantryStaples: boolean) => number;
  addIngredientsToShoppingList: (
    ingredients: Array<{ name: string; amount: number | null; unit: string; aisle: string; isPantryStaple: boolean }>,
    recipeTitle?: string,
    skipPantryStaples?: boolean,
    /** A saved list to add to. The main list when not given. */
    listId?: string | null
  ) => number;
  /** Puts back a list as it was (for Ångra). Replaces only that list: the main list unless listId is given. */
  restoreShoppingList: (items: ShoppingItem[], listId?: string | null) => void;
  toggleShoppingItem: (id: string) => void;
  deleteShoppingItem: (id: string) => void;
  clearCheckedShoppingItems: () => void;
  addCustomShoppingItem: (item: {
    name: string;
    amount: number | null;
    unit: string;
    aisle: string;
    isPantryStaple: boolean;
    comment?: string;
  }) => void;
  updateShoppingItemComment: (id: string, comment: string) => void;
  /** Changes the name, amount or unit of an item in the shopping list */
  updateShoppingItem: (id: string, changes: Pick<ShoppingItem, 'name' | 'amount' | 'unit'>) => void;
  updateShoppingItemAisle: (id: string, aisle: string) => void;
  rememberShoppingAisle: (name: string, aisle: string) => void;
  setHouseholdName: (name: string) => void;
  createHousehold: (name: string, creatorName?: string, creatorRole?: string, includeStarterRecipes?: boolean) => void;
  joinHouseholdByCode: (code: string, memberName?: string, memberRole?: string) => Promise<boolean>;
  switchHousehold: (householdId: string) => void;
  deleteHousehold: (householdId: string) => Promise<void>;
  leaveHousehold: (householdId?: string) => Promise<boolean>;
  regenerateHouseholdCode: (householdId?: string) => string;
  addMemberToHousehold: (member: { displayName: string; roleTitle?: string }) => void;
  updateMemberInHousehold: (memberId: string, updates: { displayName: string; roleTitle?: string }) => void;
  removeMemberFromHousehold: (memberId: string) => Promise<boolean>;
  joinRequests: HouseholdJoinRequest[];
  pendingJoin: PendingJoinState | null;
  approveJoinRequest: (requestId: string) => Promise<boolean>;
  rejectJoinRequest: (requestId: string) => Promise<boolean>;
  cancelPendingJoin: () => void;
  setCurrentUser: (user: UserProfile) => void;
  resetToMockData: () => void;
  lastSyncTimestamp: number;
  customSubcategories: string[];
  addCustomSubcategory: (subcat: string) => void;
  removeCustomSubcategory: (subcat: string) => void;
  /** The household's own holidays, saved on this phone */
  customHolidays: string[];
  /** The app's holidays and the household's own */
  holidays: string[];
  /** Holidays unticked under Visa recept för högtider: their recipes are not shown or picked at random */
  hiddenHolidays: string[];
  setHiddenHolidays: (hidden: string[]) => void;
  addCustomHoliday: (name: string) => void;
  removeCustomHoliday: (name: string) => void;
  pantryItems: PantryItem[];
  addPantryItem: (item: {
    name: string;
    amount?: number | null;
    unit?: string;
    aisle?: string;
    comment?: string;
    isOutOfStock?: boolean;
  }) => void;
  updatePantryItem: (item: PantryItem) => void;
  deletePantryItem: (id: string) => void;
  togglePantryItemStock: (id: string, isOutOfStock?: boolean) => void;
  searchQuery: string;
  setSearchQuery: (query: string) => void;
}

/** Category ('Alla' for every category) and subcategory to show on the start screen */
export interface RecipeBrowseFilter {
  category: string;
  subcategory?: string;
}
