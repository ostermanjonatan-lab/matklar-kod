import { getDefaultServings } from '../../utils/defaultServings';
import { matchesSearch, parseSearch } from '../../utils/recipeSearch';
import { formatRecipeTitle, recipeMinutes, scaleIngredientAmount } from '../../utils/formatters';
import { categoryLabel } from '../../data/categories';
import React, { useState, useMemo, useDeferredValue, useCallback, useRef, useEffect } from 'react';
import { Toast } from '../layout/Toast';
import { useRecipes } from '../../context/RecipeContext';
import type { Recipe, RecipeDifficulty } from '../../types/recipe';
import { matchesDifficulty } from './DifficultyPicker';
import { getRecipeSubcategories, getRecipeTimestamp } from '../../types/recipe';
import { RecipeCard } from './RecipeCard';
import { PantryChoiceDialog, needsAddChoice } from './PantryChoiceDialog';
import { withStoredSwaps } from '../../utils/ingredientSwaps';
import { RecipeFilterModal } from './RecipeFilterModal';
import { STANDARD_CATEGORIES } from '../../data/categories';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { useStoredState } from '../../hooks/useStoredState';
import {
  Search,
  SlidersHorizontal,
  X,
  ArrowUpDown,
  Check,
  ChevronDown,
  Heart,
  LayoutGrid,
  List,
  GalleryVertical,
} from 'lucide-react';
import { HOLIDAY_SUBCATEGORIES } from '../../utils/holidays';


type SortOption = 'default' | 'oldest' | 'time_asc' | 'time_desc' | 'difficulty_asc' | 'difficulty_desc' | 'name_asc' | 'name_desc' | 'cooked_desc' | 'cooked_asc';

interface SortItem {
  id: SortOption;
  label: string;
  shortLabel: string;
}

const SORT_OPTIONS: SortItem[] = [
  { id: 'default', label: 'Senast tillagda', shortLabel: 'Senast tillagda' },
  { id: 'oldest', label: 'Först tillagda', shortLabel: 'Först tillagda' },
  { id: 'time_asc', label: 'Kortast tid', shortLabel: 'Kortast tid' },
  { id: 'time_desc', label: 'Längst tid', shortLabel: 'Längst tid' },
  { id: 'difficulty_asc', label: 'Lättast först', shortLabel: 'Lättast först' },
  { id: 'difficulty_desc', label: 'Mest avancerade först', shortLabel: 'Avancerade först' },
  { id: 'cooked_desc', label: 'Lagat flest gånger', shortLabel: 'Lagat flest gånger' },
  { id: 'cooked_asc', label: 'Lagat minst gånger', shortLabel: 'Lagat minst gånger' },
  { id: 'name_asc', label: 'Namn A–Ö', shortLabel: 'Namn A–Ö' },
  { id: 'name_desc', label: 'Namn Ö–A', shortLabel: 'Namn Ö–A' },
];

const INITIAL_BATCH_SIZE = 24;
const BATCH_INCREMENT = 18;

const VIEW_KEY = 'matklar_recipe_view';
/** The rows in the list view: one column on a phone, more beside each other on wider screens */
const LIST_CLASS = 'border-t border-[#EBE7DF] md:grid md:grid-cols-2 lg:grid-cols-3 md:gap-x-8';
const CARDS_CLASS = 'grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-6';
/** The grid: two square photos side by side on a phone, more on wider screens */
const GRID_CLASS = 'grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-x-3 gap-y-4 md:gap-x-4 md:gap-y-5';

type RecipeView = 'cards' | 'grid' | 'list';
/** The button shows the next view: big cards, then grid, then list */
const NEXT_VIEW: Record<RecipeView, { view: RecipeView; label: string }> = {
  cards: { view: 'grid', label: 'Visa som rutnät' },
  grid: { view: 'list', label: 'Visa som lista' },
  list: { view: 'cards', label: 'Visa som stora kort' },
};
/** On wide screens the cards already stand several to a row, so there is no grid there */
const NEXT_VIEW_WIDE: Record<RecipeView, { view: RecipeView; label: string }> = {
  ...NEXT_VIEW,
  cards: { view: 'list', label: 'Visa som lista' },
};

export const RecipeList: React.FC = () => {
  const {
    isLoadingHousehold,
    recipes,
    openRecipeDetail,
    toggleFavorite,
    addIngredientsToShoppingList,
    restoreShoppingList,
    setActiveTab,
    shoppingList,
    allShoppingItems,
    shoppingLists,
    setActiveShoppingListId,
    searchQuery,
    setSearchQuery,
    cookedCounts,
    recipeBrowseRequest,
    clearRecipeBrowseRequest,
  } = useRecipes();


  const deferredSearchQuery = useDeferredValue(searchQuery);

  // Category, filters and sorting are remembered on this phone, also when the app is closed
  const [selectedCategory, setSelectedCategory] = useStoredState<string>('matklar_recipes_category', 'Alla');
  // Big cards with the photo, a grid of small photos, or low rows with a small photo. Remembered on this phone.
  const [storedView, setView] = useState<RecipeView>(() => {
    try {
      const saved = localStorage.getItem(VIEW_KEY);
      return saved === 'list' || saved === 'grid' ? saved : 'cards';
    } catch {
      return 'cards';
    }
  });
  const [isWide, setIsWide] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(min-width: 768px)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(min-width: 768px)');
    if (!mq) return;
    const update = () => setIsWide(mq.matches);
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  // The grid chosen on a phone shows as cards on a wide screen (the choice for the phone is kept)
  const view: RecipeView = isWide && storedView === 'grid' ? 'cards' : storedView;
  const nextView = (isWide ? NEXT_VIEW_WIDE : NEXT_VIEW)[view];
  const compact = view === 'list';
  const toggleView = () => {
    setView(() => {
      const next = nextView.view;
      try {
        localStorage.setItem(VIEW_KEY, next);
      } catch {
        // ignore
      }
      return next;
    });
  };
  const [selectedSubcategories, setSelectedSubcategories] = useStoredState<string[]>(
    'matklar_recipes_subcategories',
    [],
    (v) => Array.isArray(v) && v.every((s) => typeof s === 'string')
  );
  const [maxCookingTime, setMaxCookingTime] = useStoredState<number | null>(
    'matklar_recipes_max_time',
    null,
    (v) => v === null || (typeof v === 'number' && v > 0)
  );
  const [difficultyFilter, setDifficultyFilter] = useStoredState<RecipeDifficulty[]>(
    'matklar_recipes_difficulty',
    [],
    (v) => Array.isArray(v) && v.every((d) => d === 1 || d === 2 || d === 3)
  );
  const [onlyFavorites, setOnlyFavorites] = useStoredState<boolean>('matklar_recipes_favorites', false);
  // Holidays whose recipes are left out of the list. A setting of its own: not counted as a filter, and kept by Återställ.
  const [hiddenHolidays, setHiddenHolidays] = useStoredState<string[]>(
    'matklar_recipes_hidden_holidays',
    [],
    (v) => Array.isArray(v) && v.every((s) => typeof s === 'string')
  );
  const [sortBy, setSortBy] = useStoredState<SortOption>('matklar_recipes_sort', 'default', (v) =>
    SORT_OPTIONS.some((o) => o.id === v)
  );
  const [showSortSheet, setShowSortSheet] = useState<boolean>(false);
  const [showFilterModal, setShowFilterModal] = useState<boolean>(false);

  // Pagination / Infinite scroll state
  const [visibleCount, setVisibleCount] = useState<number>(INITIAL_BATCH_SIZE);
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  // Stable callbacks for memoized RecipeCard
  const handleSelectRecipe = useCallback(
    (recipe: Recipe) => {
      openRecipeDetail(recipe);
    },
    [openRecipeDetail]
  );

  const handleToggleFavorite = useCallback(
    (id: string) => {
      toggleFavorite(id);
    },
    [toggleFavorite]
  );

  const [shareToastRecipe, setShareToastRecipe] = useState<string | null>(null);

  const handleShareRecipe = useCallback((recipe: Recipe) => {
    setShareToastRecipe(formatRecipeTitle(recipe.title));
    setTimeout(() => setShareToastRecipe(null), 3000);
  }, []);

  // Shopping list quick-add toast with undo snapshot
  const [shoppingToast, setShoppingToast] = useState<{
    title: string;
    count: number;
    /** The list added to, null for the main list */
    listId: string | null;
    undoSnapshot: typeof shoppingList;
  } | null>(null);
  const [undoToastMessage, setUndoToastMessage] = useState<string | null>(null);
  const shoppingToastTimeoutRef = useRef<any>(null);
  const undoToastTimeoutRef = useRef<any>(null);

  const listNameOf = useCallback(
    (listId: string | null) => shoppingLists.find((l) => l.id === listId)?.name || 'inköpslistan',
    [shoppingLists]
  );

  const [recipeForPantryChoice, setRecipeForPantryChoice] = useState<Recipe | null>(null);
  useModalBackHandler(Boolean(recipeForPantryChoice), () => setRecipeForPantryChoice(null), 'pantry-choice');

  const addRecipeToShoppingList = useCallback(
    (recipe: Recipe, skipPantryStaples: boolean, listId: string | null = null) => {
      // Snapshot prior state of the list added to, for Ångra
      const snapshot = allShoppingItems.filter((item) => (item.listId || null) === listId);

      // For the usual number of portions (4, or what is chosen under Inställningar), not the recipe's own
      const portions = getDefaultServings();
      const count = addIngredientsToShoppingList(
        // With the ingredients swapped on this phone
        withStoredSwaps(recipe).ingredients.map((ing) => ({
          ...ing,
          amount: scaleIngredientAmount(ing.amount, recipe.servings || portions, portions),
        })),
        recipe.title,
        skipPantryStaples,
        listId
      );

      if (shoppingToastTimeoutRef.current) {
        clearTimeout(shoppingToastTimeoutRef.current);
      }
      if (undoToastTimeoutRef.current) {
        clearTimeout(undoToastTimeoutRef.current);
        setUndoToastMessage(null);
      }

      setShoppingToast({
        title: formatRecipeTitle(recipe.title),
        count,
        listId,
        undoSnapshot: snapshot,
      });

      // Keep toast visible for 5 seconds for easy undo
      shoppingToastTimeoutRef.current = setTimeout(() => {
        setShoppingToast(null);
      }, 5000);
    },
    [addIngredientsToShoppingList, allShoppingItems]
  );

  const handleAddToShoppingList = useCallback(
    (recipe: Recipe) => {
      if (!recipe.ingredients || recipe.ingredients.length === 0) return false;

      if (needsAddChoice(withStoredSwaps(recipe), shoppingLists.length)) {
        setRecipeForPantryChoice(recipe);
        return false;
      }

      addRecipeToShoppingList(recipe, true);
      return true;
    },
    [addRecipeToShoppingList, shoppingLists.length]
  );

  const handleUndoAddToShoppingList = useCallback(() => {
    if (!shoppingToast) return;
    const recipeTitle = shoppingToast.title;
    restoreShoppingList(shoppingToast.undoSnapshot, shoppingToast.listId);

    if (shoppingToastTimeoutRef.current) {
      clearTimeout(shoppingToastTimeoutRef.current);
    }
    setShoppingToast(null);

    setUndoToastMessage(`Varorna från ${recipeTitle} togs bort från ${listNameOf(shoppingToast.listId)}`);
    undoToastTimeoutRef.current = setTimeout(() => {
      setUndoToastMessage(null);
    }, 3000);
  }, [shoppingToast, restoreShoppingList, listNameOf]);

  useEffect(() => {
    return () => {
      if (shoppingToastTimeoutRef.current) {
        clearTimeout(shoppingToastTimeoutRef.current);
      }
      if (undoToastTimeoutRef.current) {
        clearTimeout(undoToastTimeoutRef.current);
      }
    };
  }, []);

  // Set of recipe titles that have items currently in the shopping list
  const activeRecipeTitlesInShopping = useMemo(() => {
    const titles = new Set<string>();
    shoppingList.forEach((item) => {
      if (item.recipeSource) {
        item.recipeSource.split('+').forEach((s) => titles.add(s.trim().toLowerCase()));
      }
      if (item.mergedSources) {
        item.mergedSources.forEach((s) => titles.add(s.trim().toLowerCase()));
      }
    });
    return titles;
  }, [shoppingList]);

  // Synchronize modal and sheet visibility with Android back button
  useModalBackHandler(showFilterModal, () => setShowFilterModal(false), 'recipe-filter');
  useModalBackHandler(showSortSheet, () => setShowSortSheet(false), 'sort-sheet');

  // Extract unique categories
  const categories = useMemo(() => {
    const cats = new Set<string>();
    recipes.forEach((r) => {
      if (r.category) cats.add(r.category);
    });
    // Order according to STANDARD_CATEGORIES first, then any custom categories
    const ordered = STANDARD_CATEGORIES.filter((c) => cats.has(c));
    const custom = Array.from(cats).filter((c) => !STANDARD_CATEGORIES.includes(c));
    return ['Alla', ...ordered, ...custom];
  }, [recipes]);

  // One tab in the row of categories. "Favoriter" is shown as a heart.
  const renderTab = (cat: string) => {
    const isFavorites = cat === 'Favoriter';
    const isSelected = isFavorites ? onlyFavorites : !onlyFavorites && selectedCategory === cat;
    return (
      <button
        key={cat}
        type="button"
        role="tab"
        aria-selected={isSelected}
        aria-label={isFavorites ? 'Favoriter' : undefined}
        onClick={() => {
          if (isFavorites) {
            setOnlyFavorites(true);
            setSelectedCategory('Alla');
          } else {
            setOnlyFavorites(false);
            setSelectedCategory(cat);
          }
        }}
        className={`relative shrink-0 whitespace-nowrap min-h-[44px] text-[15px] touch-manipulation cursor-pointer ${
          // White on the green header
          isSelected ? 'text-white font-semibold' : 'text-white/70 hover:text-white'
        }`}
      >
        {isFavorites ? (
          <Heart className={`w-5 h-5 ${isSelected ? 'fill-rose-400 text-rose-400' : ''}`} aria-hidden="true" />
        ) : (
          categoryLabel(cat)
        )}
        {isSelected && (
          <span className="absolute left-0 right-0 bottom-1 h-[2px] rounded-full bg-[#FFFFFF]" aria-hidden="true" />
        )}
      </button>
    );
  };

  // A remembered category that no recipe has any more (all were removed) falls back to Alla
  useEffect(() => {
    if (recipes.length > 0 && !categories.includes(selectedCategory)) setSelectedCategory('Alla');
  }, [recipes.length, categories, selectedCategory, setSelectedCategory]);


  // A category tapped in an open recipe: only that category and subcategory, and none of the other
  // filters, so every recipe that shares them is shown
  useEffect(() => {
    if (!recipeBrowseRequest) return;
    setSearchQuery('');
    setSelectedCategory(recipeBrowseRequest.category);
    setSelectedSubcategories(recipeBrowseRequest.subcategory ? [recipeBrowseRequest.subcategory] : []);
    setMaxCookingTime(null);
    setDifficultyFilter([]);
    setOnlyFavorites(false);
    clearRecipeBrowseRequest();
  }, [recipeBrowseRequest]); // eslint-disable-line react-hooks/exhaustive-deps

  const toggleSubcategory = (subcat: string) => {
    setSelectedSubcategories((prev) =>
      prev.includes(subcat) ? prev.filter((s) => s !== subcat) : [...prev, subcat]
    );
  };

  // The search as a tree of words with OCH and ELLER (see recipeSearch.ts)
  const search = useMemo(() => parseSearch(deferredSearchQuery), [deferredSearchQuery]);

  const sortedAndFilteredRecipes = useMemo(() => {
    const result = recipes.filter((recipe) => {
      const recipeSubcats = getRecipeSubcategories(recipe);

      // Search query filter
      if (search) {
        // Every word has to be somewhere in the recipe, not necessarily in the same place:
        // "kyckling kokosmjölk" finds recipes with both, "lax eller torsk" recipes with one of them
        const fields = [
          recipe.title,
          recipe.description || '',
          ...recipe.ingredients.map((ing) => ing.name),
          ...(recipe.tags || []),
          ...recipeSubcats,
          categoryLabel(recipe.category),
        ].map((f) => f.toLowerCase());
        if (!matchesSearch(search, fields)) return false;
      }

      // Category filter
      if (selectedCategory !== 'Alla' && recipe.category !== selectedCategory) {
        return false;
      }

      // Subcategory filter: strictly OCH (must contain ALL selected subcategories)
      if (selectedSubcategories.length > 0) {
        const matchesAll = selectedSubcategories.every((s) => recipeSubcats.includes(s));
        if (!matchesAll) return false;
      }

      // Max cooking time filter
      if (maxCookingTime !== null) {
        if (recipeMinutes(recipe) > maxCookingTime) {
          return false;
        }
      }


      // Difficulty filter
      if (!matchesDifficulty(recipe.difficulty, difficultyFilter)) {
        return false;
      }

      // Favorites filter
      if (onlyFavorites && !recipe.isFavorite) {
        return false;
      }

      // Holidays the user has chosen not to show, unless the recipe also has one that is shown
      if (hiddenHolidays.length > 0) {
        const holidays = recipeSubcats.filter((s) => HOLIDAY_SUBCATEGORIES.includes(s));
        if (holidays.length > 0 && holidays.every((s) => hiddenHolidays.includes(s))) return false;
      }

      return true;
    });

    // Sort result
    result.sort((a, b) => {
      const totalTimeA = recipeMinutes(a);
      const totalTimeB = recipeMinutes(b);

      switch (sortBy) {
        case 'time_asc':
          return totalTimeA - totalTimeB;
        case 'time_desc':
          return totalTimeB - totalTimeA;
        case 'cooked_desc':
        case 'cooked_asc': {
          // Times made, from the planner's days before today. Equal ones by name.
          const ca = cookedCounts.get(a.id) || 0;
          const cb = cookedCounts.get(b.id) || 0;
          if (ca !== cb) return sortBy === 'cooked_desc' ? cb - ca : ca - cb;
          return a.title.localeCompare(b.title, 'sv', { sensitivity: 'base' });
        }
        case 'name_asc':
          return a.title.localeCompare(b.title, 'sv', { sensitivity: 'base' });
        case 'name_desc':
          return b.title.localeCompare(a.title, 'sv', { sensitivity: 'base' });
        case 'difficulty_asc':
        case 'difficulty_desc': {
          // Recipes without a difficulty come last either way, then by name
          const da = a.difficulty ?? null;
          const db = b.difficulty ?? null;
          if (da !== db) {
            if (da === null) return 1;
            if (db === null) return -1;
            return sortBy === 'difficulty_asc' ? da - db : db - da;
          }
          return a.title.localeCompare(b.title, 'sv', { sensitivity: 'base' });
        }
        case 'oldest': {
          const timeA = getRecipeTimestamp(a);
          const timeB = getRecipeTimestamp(b);
          if (timeA !== timeB) return timeA - timeB;
          return a.title.localeCompare(b.title, 'sv', { sensitivity: 'base' });
        }
        case 'default':
        default: {
          const timeA = getRecipeTimestamp(a);
          const timeB = getRecipeTimestamp(b);
          if (timeA !== timeB) return timeB - timeA;
          return a.title.localeCompare(b.title, 'sv', { sensitivity: 'base' });
        }
      }
    });

    return result;
  }, [
    recipes,
    cookedCounts,
    search,
    selectedCategory,
    selectedSubcategories,
    maxCookingTime,
    difficultyFilter,
    onlyFavorites,
    hiddenHolidays,
    sortBy,
  ]);

  // Reset visible count back to initial batch size whenever filters or search query change
  useEffect(() => {
    setVisibleCount(INITIAL_BATCH_SIZE);
  }, [
    deferredSearchQuery,
    selectedCategory,
    selectedSubcategories,
    maxCookingTime,
    difficultyFilter,
    onlyFavorites,
    hiddenHolidays,
    sortBy,
  ]);

  // Slice visible recipes to prevent massive DOM footprint and GPU stutter
  const visibleRecipes = useMemo(() => {
    return sortedAndFilteredRecipes.slice(0, visibleCount);
  }, [sortedAndFilteredRecipes, visibleCount]);

  const loadMore = useCallback(() => {
    setVisibleCount((prev) => Math.min(prev + BATCH_INCREMENT, sortedAndFilteredRecipes.length));
  }, [sortedAndFilteredRecipes.length]);

  // Intersection observer to automatically load next batch when scrolling near bottom
  useEffect(() => {
    if (visibleCount >= sortedAndFilteredRecipes.length) return;

    const sentinel = sentinelRef.current;
    if (!sentinel) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          loadMore();
        }
      },
      { rootMargin: '400px' }
    );

    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [loadMore, visibleCount, sortedAndFilteredRecipes.length]);

  const clearFilters = () => {
    setSearchQuery('');
    setSelectedCategory('Alla');
    setSelectedSubcategories([]);
    setMaxCookingTime(null);
    setDifficultyFilter([]);
    setOnlyFavorites(false);
    setSortBy('default');
  };

  const activeFilterCount = useMemo(() => {
    let count = 0;
    if (selectedCategory !== 'Alla') count++;
    count += selectedSubcategories.length;
    if (maxCookingTime !== null) count++;
    count += difficultyFilter.length;
    if (onlyFavorites) count++;
    return count;
  }, [selectedCategory, selectedSubcategories, maxCookingTime, difficultyFilter, onlyFavorites]);


  const hasActiveFilters =
    searchQuery.trim() !== '' ||
    activeFilterCount > 0 ||
    sortBy !== 'default';

  // The number on the filter button: only what is chosen inside it. Category and favourites show in the tabs, sorting next to the count.
  const filterAndSortCount =
    selectedSubcategories.length + (maxCookingTime !== null ? 1 : 0) + difficultyFilter.length;
  const isNarrowed = searchQuery.trim() !== '' || activeFilterCount > 0 || selectedCategory !== 'Alla';

  const activeSortLabel =
    SORT_OPTIONS.find((s) => s.id === sortBy)?.shortLabel || 'Standard';

  return (
    <div className="min-h-screen bg-[#FCFAF5] pb-28 w-full max-w-full overflow-x-clip">
      {/* Toast Notification when sharing a recipe from card */}
      {shareToastRecipe && <Toast message={`${shareToastRecipe} är kopierat som text`} />}

      {/* Ask whether pantry staples should be included */}
      {recipeForPantryChoice && (
        <PantryChoiceDialog
          recipe={withStoredSwaps(recipeForPantryChoice)}
          onChoose={(skipPantryStaples, listId) => {
            addRecipeToShoppingList(recipeForPantryChoice, skipPantryStaples, listId);
            setRecipeForPantryChoice(null);
          }}
          onClose={() => setRecipeForPantryChoice(null)}
        />
      )}

      {/* Toast Notification when adding recipe to shopping list with Undo button */}
      {shoppingToast && (
        <Toast
          message={`${shoppingToast.title}: ${shoppingToast.count} ${shoppingToast.count === 1 ? 'vara' : 'varor'} i ${listNameOf(shoppingToast.listId)}`}
          actions={[
            { label: 'Ångra', onClick: handleUndoAddToShoppingList },
            {
              label: 'Visa',
              onClick: () => {
                setActiveShoppingListId(shoppingToast.listId);
                setShoppingToast(null);
                setActiveTab('shopping');
              },
            },
          ]}
        />
      )}

      {/* Undo confirmation toast */}
      {undoToastMessage && <Toast message={undoToastMessage} />}
      {showFilterModal && (
        <RecipeFilterModal
          isOpen={showFilterModal}
          onClose={() => setShowFilterModal(false)}
          recipes={recipes}
          selectedCategory={selectedCategory}
          selectedSubcategories={selectedSubcategories}
          onToggleSubcategory={toggleSubcategory}
          onSelectAllSubcategories={(subcats) => setSelectedSubcategories(subcats)}
          onClearSubcategories={() => setSelectedSubcategories([])}
          maxCookingTime={maxCookingTime}
          onChangeMaxCookingTime={setMaxCookingTime}
          difficultyFilter={difficultyFilter}
          onChangeDifficultyFilter={setDifficultyFilter}
          onlyFavorites={onlyFavorites}
          hiddenHolidays={hiddenHolidays}
          onChangeHiddenHolidays={setHiddenHolidays}
          onResetFilters={clearFilters}
          activeFilterCount={activeFilterCount}
          matchingCount={sortedAndFilteredRecipes.length}
        />
      )}

      {showSortSheet && (
        <div
          className="fixed inset-0 z-50 bg-black/40 flex items-end sm:items-center justify-center animate-fade-in font-sans"
          onClick={() => setShowSortSheet(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Sortera recepten"
        >
          <div
            className="bg-white w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl px-5 pt-4 pb-[max(1.25rem,env(safe-area-inset-bottom))]"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="font-serif font-bold text-lg text-stone-900 pb-2">Sortera recepten</h3>
            <div className="divide-y divide-[#EBE7DF] border-y border-[#EBE7DF]" role="radiogroup">
              {SORT_OPTIONS.map((opt) => {
                const isSelected = sortBy === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    role="radio"
                    aria-checked={isSelected}
                    onClick={() => {
                      setSortBy(opt.id);
                      setShowSortSheet(false);
                    }}
                    className="w-full min-h-[50px] flex items-center justify-between text-left touch-manipulation"
                  >
                    <span className={`text-[15px] ${isSelected ? 'font-semibold text-stone-900' : 'text-stone-700'}`}>{opt.label}</span>
                    {isSelected && <Check className="w-5 h-5 text-[#284235] shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Search & Filter Header (sticky top-0 on mobile, static on desktop below the hero banner) */}
      <div className="green-header sticky top-0 md:static z-20 md:z-auto bg-[#284235]/75 backdrop-blur-md backdrop-saturate-150 shadow-xs md:shadow-none py-2.5 md:pt-1 md:pb-2.5 w-full min-w-0">
        <div className="w-full max-w-md md:max-w-5xl lg:max-w-7xl mx-auto px-4 md:px-6">
          {/* Mobile Search Input (Hidden on desktop since DesktopNav handles search) */}
          <div className="md:hidden mb-2.5 flex items-center gap-2">
            <div className="relative flex-1 min-w-0 flex items-center">
              <Search className="w-5 h-5 text-stone-400 absolute left-3.5 pointer-events-none stroke-[2]" />
              <input
                data-recipe-search
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Sök recept eller råvara"
                className={`w-full h-12 bg-white text-stone-900 placeholder-stone-400 text-base sm:text-sm rounded-2xl pl-10 ${searchQuery ? 'pr-12' : 'pr-3'} focus:outline-none focus:ring-2 focus:ring-[#284235] transition-all border border-[#EBE7DF] shadow-xs`}
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="absolute right-2.5 w-10 h-10 flex items-center justify-center text-stone-400 hover:text-stone-700 touch-manipulation cursor-pointer"
                  aria-label="Rensa sökning"
                >
                  <X className="w-5 h-5" />
                </button>
              )}
            </div>
            <button
              type="button"
              onClick={() => setShowFilterModal(true)}
              className={`relative w-12 h-12 shrink-0 rounded-2xl border flex items-center justify-center touch-manipulation ${
                filterAndSortCount > 0
                  ? 'bg-emerald-50 border-emerald-300 text-emerald-950'
                  : 'bg-white border-[#EBE7DF] text-stone-700 shadow-xs'
              }`}
              aria-label="Filtrera"
              title="Filtrera"
            >
              <SlidersHorizontal className="w-5 h-5" />
              {filterAndSortCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#284235] text-white text-[10px] font-bold flex items-center justify-center">
                  {filterAndSortCount}
                </span>
              )}
            </button>
          </div>

          {/* Category & Filter Row (Horizontal Scroll on mobile, unified bar on desktop) */}
          <div className="flex items-center justify-between gap-3">
            {/* Light text tabs: a heart for the favourites and Alla stay put, the categories after
                them scroll sideways and fade out at both edges so it is clear they can be swiped. */}
            <div className="flex items-center gap-5 flex-1 min-w-0" role="tablist" aria-label="Kategorier">
              {renderTab('Favoriter')}
              {renderTab(categories[0])}
              <span className="w-px h-4 bg-[#FFFFFF]/30 shrink-0 -mx-1" aria-hidden="true" />
              <div
                className="flex items-center gap-5 overflow-x-auto no-scrollbar flex-1 min-w-0 -ml-4 pl-5 pr-6"
                style={{
                  WebkitMaskImage: 'linear-gradient(to right, transparent 4px, #000 20px, #000 calc(100% - 28px), transparent)',
                  maskImage: 'linear-gradient(to right, transparent 4px, #000 20px, #000 calc(100% - 28px), transparent)',
                }}
              >
                {categories.slice(1).map(renderTab)}
              </div>
            </div>

            {/* Desktop Filter & Sort Controls (Visible on md:) */}
            <div className="hidden md:flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setShowFilterModal(true)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border cursor-pointer ${
                  activeFilterCount > 0
                    ? 'bg-emerald-50 text-emerald-950 border-emerald-300 font-bold shadow-xs'
                    : 'bg-white text-stone-700 border-[#EBE7DF] hover:bg-stone-50 shadow-2xs'
                }`}
                title="Filtrera recept"
              >
                <SlidersHorizontal className="w-3.5 h-3.5 text-stone-500" />
                <span>Filter</span>
                {activeFilterCount > 0 && (
                  <span className="px-1.5 py-0.2 rounded-full bg-[#284235] text-white text-[10px] font-extrabold">
                    {activeFilterCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setShowSortSheet(true)}
                className={`flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-semibold transition-all border cursor-pointer ${
                  sortBy !== 'default'
                    ? 'bg-emerald-50 text-emerald-900 border-emerald-300 shadow-xs'
                    : 'bg-white text-stone-700 border-[#EBE7DF] hover:bg-stone-50 shadow-2xs'
                }`}
                title="Välj sorteringsordning"
              >
                <ArrowUpDown className="w-3.5 h-3.5 text-stone-500" />
                <span>Sortera: {activeSortLabel}</span>
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="text-xs text-white font-bold hover:underline py-1.5 px-2 cursor-pointer"
                >
                  Återställ
                </button>
              )}
            </div>
          </div>
        </div>

      </div>

      <div className="w-full max-w-md md:max-w-5xl lg:max-w-7xl mx-auto px-4 md:px-6 pt-2 md:pt-4 space-y-4 md:space-y-6">
        {/* Number of recipes. "Träffar" only after a search or filter */}
        <div className="flex items-center justify-between px-1 gap-2 min-h-[24px]">
          <span className="text-xs text-stone-500 whitespace-nowrap">
            {isLoadingHousehold
              ? 'Hämtar recepten'
              : isNarrowed
              ? `${sortedAndFilteredRecipes.length} ${sortedAndFilteredRecipes.length === 1 ? 'träff' : 'träffar'}`
              : `${sortedAndFilteredRecipes.length} recept`}
            {onlyFavorites && ' bland favoriter'}
          </span>

          <div className="flex items-center gap-3">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="md:hidden text-xs text-[#284235] font-semibold min-h-[36px] touch-manipulation"
              >
                Återställ
              </button>
            )}
            <button
              type="button"
              onClick={() => setShowSortSheet(true)}
              className="md:hidden flex items-center gap-1 text-xs text-stone-600 min-h-[36px] touch-manipulation"
              aria-label={`Sortera, nu ${activeSortLabel}`}
            >
              {activeSortLabel}
              <ChevronDown className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={toggleView}
              className="w-9 h-9 -mr-2 flex items-center justify-center text-stone-600 hover:text-stone-900 touch-manipulation"
              aria-label={nextView.label}
              title={nextView.label}
            >
              {nextView.view === 'grid' ? (
                <LayoutGrid className="w-4 h-4" />
              ) : nextView.view === 'list' ? (
                <List className="w-4 h-4" />
              ) : (
                <GalleryVertical className="w-4 h-4" />
              )}
            </button>
          </div>
        </div>

        {/* Recipe Cards List / Grid (1 col on mobile, 2 cols on tablet, 3-4 cols on desktop) */}
        {isLoadingHousehold ? (
          /* The household's recipes are on their way: the shape of the cards while they load */
          compact ? (
            <div className={LIST_CLASS} aria-label="Hämtar recepten" role="status">
              {[0, 1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-3 py-2.5 border-b border-[#EBE7DF]">
                  <span className="skeleton block w-16 h-14 rounded-xl shrink-0" />
                  <span className="flex-1 space-y-2">
                    <span className="skeleton block h-4 w-3/4 rounded" />
                    <span className="skeleton block h-3 w-1/2 rounded" />
                  </span>
                </div>
              ))}
            </div>
          ) : view === 'grid' ? (
            <div className={GRID_CLASS} aria-label="Hämtar recepten" role="status">
              {[0, 1, 2, 3, 4, 5].map((i) => (
                <div key={i} className="space-y-2">
                  <span className="skeleton block aspect-square w-full rounded-xl" />
                  <span className="skeleton block h-4 w-3/4 rounded" />
                </div>
              ))}
            </div>
          ) : (
            <div className={CARDS_CLASS} aria-label="Hämtar recepten" role="status">
              {[0, 1, 2].map((i) => (
                <div key={i} className="relative aspect-[16/9] md:aspect-[1/1] w-full rounded-2xl overflow-hidden">
                  <span className="skeleton absolute inset-0 block" />
                </div>
              ))}
            </div>
          )
        ) : sortedAndFilteredRecipes.length > 0 ? (
          <div className="space-y-4">
            <div className={view === 'list' ? LIST_CLASS : view === 'grid' ? GRID_CLASS : CARDS_CLASS}>
              {visibleRecipes.map((recipe, index) => (
                <RecipeCard
                  key={recipe.id}
                  recipe={recipe}
                  compact={compact}
                  grid={view === 'grid'}
                  priority={index < (view === 'list' ? 8 : view === 'grid' ? 6 : 2)}
                  onClick={handleSelectRecipe}
                  onToggleFavorite={handleToggleFavorite}
                  onShareRecipe={handleShareRecipe}
                  onAddToShoppingList={handleAddToShoppingList}
                  isInShoppingList={activeRecipeTitlesInShopping.has(recipe.title.trim().toLowerCase())}
                />
              ))}
            </div>

            {/* Infinite scroll sentinel & Load more controls */}
            {visibleCount < sortedAndFilteredRecipes.length && (
              <div
                ref={sentinelRef}
                className="pt-3 pb-6 text-center flex flex-col items-center justify-center gap-2"
              >
                <button
                  type="button"
                  onClick={loadMore}
                  className="px-6 py-2.5 bg-white border border-[#EBE7DF] rounded-2xl text-xs font-bold text-stone-700 hover:bg-stone-50 shadow-xs active:scale-95 transition-all touch-manipulation cursor-pointer"
                >
                  Visa fler recept ({sortedAndFilteredRecipes.length - visibleCount} kvar)
                </button>
              </div>
            )}

            {sortedAndFilteredRecipes.length > INITIAL_BATCH_SIZE &&
              visibleCount >= sortedAndFilteredRecipes.length && (
                <div className="pt-2 pb-6 text-center text-xs text-stone-400 font-medium">
                  Visar alla {sortedAndFilteredRecipes.length} recept
                </div>
              )}
          </div>
        ) : (
          <div className="py-8 space-y-2">
            <h3 className="font-serif text-lg font-bold text-stone-900">Inga recept med de här filtren</h3>
            <button
              type="button"
              onClick={clearFilters}
              className="min-h-[44px] text-sm font-semibold text-[#284235] touch-manipulation"
            >
              Rensa filtren
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
