import { getDefaultServings } from '../../utils/defaultServings';
import React, { useState, useEffect, useRef, useMemo } from 'react';
import { FadeImage } from '../layout/FadeImage';
import { hasCoverImage } from '../../utils/coverImage';
import { Toast } from '../layout/Toast';
import { PhotoViewer } from '../layout/PhotoViewer';
import { ConfirmSheet } from '../layout/ConfirmSheet';
import { DifficultyDots } from './DifficultyPicker';
import { DIFFICULTY_LABELS } from '../../utils/recipeDifficulty';
import type { Recipe } from '../../types/recipe';
import { getRecipeSubcategories } from '../../types/recipe';
import { categoryLabel, DIETARY_SUBCATEGORIES } from '../../data/categories';

import { useRecipes } from '../../context/RecipeContext';
import {
  Clock,
  ExternalLink,
  Check,
  ShoppingCart,
} from 'lucide-react';
import { PortionScaler } from './PortionScaler';
import { coverFocusStyle } from '../../utils/coverFocus';
import { NutritionPanel } from './NutritionPanel';
import { findStepsMentions, type IngredientMention } from '../../utils/stepIngredients';
import { EditRecipeModal } from './EditRecipeModal';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { PantryChoiceDialog, needsAddChoice } from './PantryChoiceDialog';
import { SwapIngredientSheet } from './SwapIngredientSheet';
import { useIngredientSwaps, applySwaps } from '../../utils/ingredientSwaps';
import { scaleIngredientAmount, formatAmount, formatCookingTime, formatUnit, formatIngredientName, formatRecipeTitle } from '../../utils/formatters';
import { ShareRecipeSheet } from '../share/ShareRecipeSheet';
import { useTimer } from '../../context/TimerContext';
import { TimerBar } from '../timer/TimerBar';
import { useWakeLock } from '../../utils/wakeLock';
import { useStoredState } from '../../hooks/useStoredState';
import { RecipeDetailHeader } from './detail/RecipeDetailHeader';
import { IngredientList } from './detail/IngredientList';
import { RecipeNotes } from './detail/RecipeNotes';
import { RecipeActions } from './detail/RecipeActions';
import { RecipeSteps } from './detail/RecipeSteps';
import { AddToDaySheet } from './detail/AddToDaySheet';
import { upcomingDayLabel } from './detail/dayLabel';

interface RecipeDetailProps {
  recipe: Recipe;
  onBack: () => void;
  /** Hides the recipe above the bottom menu. It stays open, with ticked steps and portions kept. */
  onMinimize?: () => void;
  /** True while minimized: the view is kept but not shown. */
  hidden?: boolean;
}


export const RecipeDetail: React.FC<RecipeDetailProps> = ({ recipe: initialRecipe, onBack, onMinimize, hidden = false }) => {
  const {
    recipes,
    shoppingList,
    toggleFavorite,
    deleteRecipe,
    updateNotes,
    addIngredientsToShoppingList,
    shoppingLists,
    setActiveShoppingListId,
    setMealPlanForDate,
    getMealPlanForDate,
    setActiveTab,
    browseRecipes,
  } = useRecipes();

  // Always bind to the live recipe from state
  const recipe = recipes.find((r) => r.id === initialRecipe.id) || initialRecipe;
  // Ingredients swapped on this phone: shown, cooked with and bought instead of the recipe's own
  const { swaps, setSwap, removeSwap } = useIngredientSwaps(recipe);
  const shownRecipe = useMemo(() => applySwaps(recipe, swaps), [recipe, swaps]);
  const swappedIndexes = useMemo(() => new Set(swaps.map((sw) => sw.index)), [swaps]);
  // The ingredient being swapped: a row's index, 'pick' to choose one first, or null
  const [swapTarget, setSwapTarget] = useState<number | 'pick' | null>(null);
  useModalBackHandler(swapTarget !== null, () => setSwapTarget(null), 'swap-ingredient');
  // Long press on an ingredient row opens Byt ut for it
  const ingredientPressRef = useRef<{ timer: number; x: number; y: number; fired: boolean } | null>(null);
  const startIngredientPress = (idx: number, e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const state = { timer: 0, x: e.clientX, y: e.clientY, fired: false };
    state.timer = window.setTimeout(() => {
      state.fired = true;
      if (navigator.vibrate) navigator.vibrate(10);
      setSwapTarget(idx);
    }, 500);
    ingredientPressRef.current = state;
  };
  const moveIngredientPress = (e: React.PointerEvent) => {
    const state = ingredientPressRef.current;
    if (state && !state.fired && Math.hypot(e.clientX - state.x, e.clientY - state.y) > 10) {
      window.clearTimeout(state.timer);
      ingredientPressRef.current = null;
    }
  };
  const endIngredientPress = () => {
    const state = ingredientPressRef.current;
    if (state && !state.fired) {
      window.clearTimeout(state.timer);
      ingredientPressRef.current = null;
    }
  };

  // Local interactive state
  // Every recipe opens for the same number of portions (4, or what is chosen under Inställningar)
  const [servings, setServings] = useState<number>(() => getDefaultServings());
  const [checkedIngredients, setCheckedIngredients] = useState<Record<number, boolean>>({});
  const [completedSteps, setCompletedSteps] = useState<Record<number, boolean>>({});
  // What goes to the shopping list: the ingredients that are not ticked off (ticked ones are at hand)
  const recipeToBuy = useMemo(
    () => ({ ...shownRecipe, ingredients: shownRecipe.ingredients.filter((_, idx) => !checkedIngredients[idx]) }),
    [shownRecipe, checkedIngredients]
  );
  const tickedCount = shownRecipe.ingredients.length - recipeToBuy.ingredients.length;
  const [isEditingRecipe, setIsEditingRecipe] = useState<boolean>(false);
  const [isEditingNotes, setIsEditingNotes] = useState<boolean>(false);
  const [notesDraft, setNotesDraft] = useState<string>(recipe.notes || '');
  const [showNotesSavedToast, setShowNotesSavedToast] = useState<boolean>(false);
  const [shoppingToast, setShoppingToast] = useState<string | null>(null);
  // The list the recipe was just added to, so Visa listan opens it
  const [addedToListId, setAddedToListId] = useState<string | null>(null);
  const [addedToCart, setAddedToCart] = useState<boolean>(false);
  const [showPantryChoice, setShowPantryChoice] = useState<boolean>(false);
  const [showMealPlanPicker, setShowMealPlanPicker] = useState<boolean>(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState<boolean>(false);
  const [mealPlanMealType, setMealPlanMealType] = useState<'dinner' | 'lunch'>('dinner');
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [copiedRecently, setCopiedRecently] = useState<boolean>(false);

  // Check if current recipe has items in shopping list
  const isInShoppingList = useMemo(() => {
    const titleLower = recipe.title.trim().toLowerCase();
    return shoppingList.some((item) => {
      if (item.recipeSource) {
        const sources = item.recipeSource.split('+').map((s) => s.trim().toLowerCase());
        if (sources.includes(titleLower)) return true;
      }
      if (item.mergedSources) {
        const sources = item.mergedSources.map((s) => s.trim().toLowerCase());
        if (sources.includes(titleLower)) return true;
      }
      return false;
    });
  }, [shoppingList, recipe.title]);

  const shoppingTouchPosRef = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const handleShoppingTouchStart = (e: React.TouchEvent) => {
    if (e.touches.length > 0) {
      shoppingTouchPosRef.current = {
        x: e.touches[0].clientX,
        y: e.touches[0].clientY,
        moved: false,
      };
    }
  };

  const handleShoppingTouchMove = (e: React.TouchEvent) => {
    if (!shoppingTouchPosRef.current || e.touches.length === 0) return;
    const dx = Math.abs(e.touches[0].clientX - shoppingTouchPosRef.current.x);
    const dy = Math.abs(e.touches[0].clientY - shoppingTouchPosRef.current.y);
    if (dx > 8 || dy > 8) {
      shoppingTouchPosRef.current.moved = true;
    }
  };

  const handleShoppingTouchEnd = (e: React.TouchEvent) => {
    if (shoppingTouchPosRef.current?.moved) {
      e.stopPropagation();
    }
  };

  const handleImageShoppingClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (shoppingTouchPosRef.current?.moved) {
      shoppingTouchPosRef.current = null;
      return;
    }
    shoppingTouchPosRef.current = null;

    if (shownRecipe.ingredients.length > 0 && recipeToBuy.ingredients.length === 0) {
      setShareToast('Alla ingredienser är bockade, inget lades till');
      setTimeout(() => setShareToast(null), 3000);
      return;
    }
    if (recipeToBuy.ingredients.length > 0) {
      if (needsAddChoice(recipeToBuy, shoppingLists.length)) {
        setShowPantryChoice(true);
      } else {
        handleAddToShoppingList(true);
      }
    }
  };

  // Screen Wake Lock (prevents phone from sleeping during cooking)
  const { isLocked, isSupported: isWakeLockSupported, requestWakeLock, releaseWakeLock } = useWakeLock();
  const [wakeLockToast, setWakeLockToast] = useState<string | null>(null);

  const handleToggleWakeLock = async () => {
    if (isLocked) {
      await releaseWakeLock();
      setWakeLockToast('Skärmlås återställt till normalt.');
    } else {
      const ok = await requestWakeLock();
      if (ok) {
        setWakeLockToast('Skärmen hålls tänd medan du lagar mat');
      } else {
        setWakeLockToast('Kunde inte aktivera skärmlås.');
      }
    }
    setTimeout(() => setWakeLockToast(null), 3000);
  };

  const [showShareSheet, setShowShareSheet] = useState(false);
  const handleShareRecipe = () => setShowShareSheet(true);
  const handleShareDone = (message: string) => {
    setShareToast(message);
    setCopiedRecently(true);
    setTimeout(() => setShareToast(null), 3000);
    setTimeout(() => setCopiedRecently(false), 2000);
  };

  // Synchronize modals and sheets with Android back button
  // The edit view asks before unsaved changes are lost. When it stays open on the phone's back
  // button, the back step is set up again (new id) so the next back press is caught too.
  const editCloseGuardRef = useRef<(() => boolean) | null>(null);
  const [editBackRound, setEditBackRound] = useState<number>(0);
  useModalBackHandler(
    isEditingRecipe,
    () => {
      const staysOpen = editCloseGuardRef.current?.() ?? false;
      if (staysOpen) setEditBackRound((n) => n + 1);
      else setIsEditingRecipe(false);
    },
    `edit-recipe-${editBackRound}`
  );
  useModalBackHandler(showMealPlanPicker, () => setShowMealPlanPicker(false), 'meal-plan-picker');
  useModalBackHandler(showDeleteConfirm, () => setShowDeleteConfirm(false), 'delete-confirm');
  useModalBackHandler(showShareSheet, () => setShowShareSheet(false), 'share-recipe');
  // The photo in full screen, opened by tapping it
  const [showPhoto, setShowPhoto] = useState(false);
  useModalBackHandler(showPhoto, () => setShowPhoto(false), 'recipe-photo');

  const handleDeleteRecipe = () => {
    deleteRecipe(recipe.id);
    setShowDeleteConfirm(false);
    onBack();
  };
  useModalBackHandler(showPantryChoice, () => setShowPantryChoice(false), 'pantry-choice');

  // Close modal on Escape key if no child dialog is active
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !hidden && !isEditingRecipe && !showMealPlanPicker && !showDeleteConfirm) {
        onBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack, hidden, isEditingRecipe, showMealPlanPicker, showDeleteConfirm]);

  // Lock body scroll while recipe modal is open
  useEffect(() => {
    if (hidden) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, [hidden]);

  // Ensure recipe content always starts at the top when opened or changed
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const scrollToTop = () => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = 0;
        scrollContainerRef.current.querySelectorAll<HTMLElement>('[data-scroll-column]').forEach((col) => {
          col.scrollTop = 0;
        });
      }
    };

    scrollToTop();
    const rafId = requestAnimationFrame(scrollToTop);
    const timerId = setTimeout(scrollToTop, 50);

    return () => {
      cancelAnimationFrame(rafId);
      clearTimeout(timerId);
    };
  }, [recipe.id]);

  // The kitchen timer lives above this view, so it keeps going when the recipe is closed
  const { startTimer } = useTimer();
  const handleStartInlineTimer = (minutes: number, label: string) =>
    startTimer(minutes, label, { id: recipe.id, title: recipe.title });

  // Toggle single ingredient check
  const toggleIngredientCheck = (index: number) => {
    setCheckedIngredients((prev) => ({ ...prev, [index]: !prev[index] }));
  };

  // Whether the amounts are shown in the steps, chosen on this phone for all recipes
  const [showStepAmounts, setShowStepAmounts] = useStoredState('matklar_step_amounts', true);
  // Words in each step that name an ingredient with an amount. The amount is shown after the word.
  const stepMentions = useMemo(() => {
    const hasAmount = (idx: number) =>
      typeof shownRecipe.ingredients[idx].amount === 'number' && shownRecipe.ingredients[idx].amount! > 0;
    const result: Record<number, IngredientMention[]> = {};
    const found = findStepsMentions(
      recipe.instructions.map((inst) => inst.text),
      shownRecipe.ingredients,
      recipe.instructions.map((inst) => inst.section),
    );
    recipe.instructions.forEach((inst, i) => {
      result[inst.stepNumber] = found[i]
        .map((m) => ({ ...m, ingredients: m.ingredients.filter(hasAmount) }))
        .filter((m) => m.ingredients.length > 0);
    });
    return result;
  }, [recipe.instructions, shownRecipe.ingredients]);
  // "400 g", or "80 g pecorino romano · 50 g parmesan" when the word fits several ingredients
  // One of something ("ägget", "löken") needs no "(1 st)": the word already says it
  const mentionAmount = (indexes: number[]) => {
    if (indexes.length === 1) {
      const ing = shownRecipe.ingredients[indexes[0]];
      const scaled = scaleIngredientAmount(ing.amount, recipe.servings, servings);
      const unit = (ing.unit || '').trim().toLowerCase().replace(/\.$/, '');
      if (scaled === 1 && ['', 'st', 'styck', 'stycken'].includes(unit)) return '';
    }
    return indexes
      .map((idx) => {
        const ing = shownRecipe.ingredients[idx];
        const scaled = scaleIngredientAmount(ing.amount, recipe.servings, servings);
        // A non-breaking space keeps "810 g" on one line
        const amount = `${formatAmount(scaled)}\u00a0${formatUnit(ing.unit, scaled)}`.trim();
        if (indexes.length === 1) return amount;
        // Only the name itself: "stora tomater, gärna kvisttomater" and "stora tomater gärna
        // kvisttomater" -> "stora tomater"
        const name = formatIngredientName(ing.name, scaled, ing.unit)
          .replace(/\s*\([^)]*\)/g, '')
          .split(/,|\s+eller\s+|\s+gärna\s+|\s+helst\s+|\s+alt\.?\s+/)[0]
          .trim()
          .toLowerCase();
        return `${amount} ${name}`;
      })
      .join(' · ');
  };

  // Toggle single step completion
  const toggleStepComplete = (stepNumber: number) => {
    setCompletedSteps((prev) => ({ ...prev, [stepNumber]: !prev[stepNumber] }));
  };

  const handleSaveNotes = () => {
    updateNotes(recipe.id, notesDraft);
    setIsEditingNotes(false);
    setShowNotesSavedToast(true);
    setTimeout(() => setShowNotesSavedToast(false), 3000);
  };

  const handleAddToShoppingList = (excludePantry: boolean = true, listId: string | null = null) => {
    const scaledIngredients = recipeToBuy.ingredients.map((ing) => ({
      ...ing,
      amount: scaleIngredientAmount(ing.amount, recipe.servings, servings),
    }));
    addIngredientsToShoppingList(scaledIngredients, recipe.title, excludePantry, listId);
    const listName = shoppingLists.find((l) => l.id === listId)?.name;
    setAddedToListId(listId);
    const skipped = tickedCount > 0 ? `, utom ${tickedCount} bockade` : '';
    setShoppingToast(`${listName ? `Tillagt i ${listName}` : 'Tillagt i inköpslistan'}${skipped}`);
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 2000);
    setTimeout(() => setShoppingToast(null), 4000);
  };

  const handleAddToDay = (dateStr: string) => {
    setMealPlanForDate(dateStr, mealPlanMealType, recipe.id);
    setShowMealPlanPicker(false);
    const mealLabel = mealPlanMealType === 'dinner' ? 'middag' : 'lunch';
    setShoppingToast(`Inlagd som ${mealLabel} ${upcomingDayLabel(dateStr).toLowerCase()}`);
    setTimeout(() => setShoppingToast(null), 3000);
  };

  // The photo with the name and the cart. Full width at the top on a phone; on a wide screen it
  // sits in the left column above the ingredients, with the steps beside it.
  const renderCover = (className: string) => (
    <div
      className={`relative w-full overflow-hidden shrink-0 ${hasCoverImage(recipe.coverImageUrl) ? 'cursor-zoom-in' : ''} ${className}`}
      onClick={() => hasCoverImage(recipe.coverImageUrl) && setShowPhoto(true)}
    >
      <FadeImage size="full" priority src={recipe.coverImageUrl} style={coverFocusStyle(recipe.coverFocus)} alt={recipe.title} className="absolute inset-0 w-full h-full object-cover" />
      <div className="absolute inset-0 bg-gradient-to-t from-stone-950/85 via-black/30 to-black/20" />

      <div className="absolute bottom-4 left-4 right-16 text-white z-10">
        <h1 className="font-serif text-2xl sm:text-3xl font-bold text-white leading-tight drop-shadow-md">
          {formatRecipeTitle(recipe.title)}
        </h1>
      </div>

      {/* Quick Add to Shopping List Button (Bottom Right of Image) */}
      <button
        type="button"
        onTouchStart={handleShoppingTouchStart}
        onTouchMove={handleShoppingTouchMove}
        onTouchEnd={handleShoppingTouchEnd}
        onClick={handleImageShoppingClick}
        className={`absolute bottom-3.5 right-3.5 w-10 h-10 rounded-full flex items-center justify-center transition-all duration-150 active:scale-125 shadow-md touch-manipulation z-20 cursor-pointer ${
          addedToCart
            ? 'bg-emerald-600 text-white'
            : isInShoppingList
            ? 'bg-white/95 text-emerald-700 hover:text-emerald-800'
            : 'bg-white/95 text-stone-700 hover:text-[#284235] hover:bg-white'
        }`}
        aria-label={
          addedToCart
            ? 'Receptet tillagt i inköpslistan'
            : isInShoppingList
            ? 'Receptet finns i inköpslistan (klicka för att lägga till igen)'
            : 'Lägg till receptet i inköpslistan'
        }
        title={
          isInShoppingList
            ? 'Finns i inköpslistan (klicka för att lägga till igen)'
            : 'Lägg till i inköpslistan'
        }
      >
        {addedToCart ? (
          <Check className="w-4 h-4 text-white stroke-[2.5]" />
        ) : (
          <ShoppingCart
            className={`w-4 h-4 transition-colors ${
              isInShoppingList ? 'text-emerald-600 stroke-[2.2]' : ''
            }`}
          />
        )}
        {isInShoppingList && !addedToCart && (
          <span className="absolute -top-0.5 -right-0.5 w-2.5 h-2.5 bg-emerald-500 rounded-full border-2 border-white" />
        )}
      </button>
    </div>
  );

  return (
    <div
      hidden={hidden}
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-md flex items-end sm:items-center justify-center p-0 sm:p-4 md:p-6 animate-fade-in font-sans"
      onClick={(e) => {
        if (e.target === e.currentTarget) onBack();
      }}
      role="dialog"
      aria-modal="true"
      aria-label={recipe.title}
    >
      <div
        // On the phone the recipe fills the whole screen. Wider screens show it as a box.
        className="bg-[#FCFAF5] w-full max-w-md sm:max-w-lg md:max-w-xl lg:max-w-6xl rounded-none sm:rounded-3xl shadow-2xl sm:border sm:border-[#E8E4DC] overflow-hidden flex flex-col h-[100dvh] sm:h-auto sm:max-h-[90vh] lg:h-[90vh] transition-all relative"
        onClick={(e) => e.stopPropagation()}
      >
        {isEditingRecipe && (
          <EditRecipeModal
            closeGuardRef={editCloseGuardRef}
            recipe={recipe}
            onClose={() => setIsEditingRecipe(false)}
            onDeleted={onBack}
          />
        )}

        <RecipeDetailHeader onBack={onBack} onMinimize={onMinimize} isWakeLockSupported={isWakeLockSupported} handleToggleWakeLock={handleToggleWakeLock} isLocked={isLocked} setIsEditingRecipe={setIsEditingRecipe} handleShareRecipe={handleShareRecipe} copiedRecently={copiedRecently} toggleFavorite={toggleFavorite} recipe={recipe} />

        {wakeLockToast && <Toast message={wakeLockToast} />}

        {shareToast && <Toast message={shareToast} />}

        {shoppingToast && (
          <Toast
            message={shoppingToast}
            actions={[
              {
                label: 'Visa listan',
                onClick: () => {
                  setActiveShoppingListId(addedToListId);
                  setShoppingToast(null);
                  onBack();
                  setActiveTab('shopping');
                },
              },
            ]}
          />
        )}

        {/* Long words and web addresses without spaces break instead of running off the screen */}
        <div ref={scrollContainerRef} className="overflow-y-auto overflow-x-hidden flex-1 overscroll-contain [overflow-wrap:anywhere] lg:overflow-hidden lg:min-h-0 lg:flex lg:flex-col">
          {/* Cover image: full width on a phone */}
          {renderCover('aspect-16/10 lg:hidden')}

          <div className="p-4 sm:p-5 space-y-4 sm:space-y-5 lg:p-0 lg:space-y-0 lg:flex-1 lg:min-h-0">
            {/* Ingredients and instructions, side by side on wide screens, each column with its own scroll */}
            <div className="space-y-4 sm:space-y-5 lg:space-y-0 lg:grid lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:grid-rows-[minmax(0,1fr)] lg:h-full">
            <div data-scroll-column className="space-y-4 sm:space-y-5 lg:overflow-y-auto lg:overscroll-contain lg:p-5 lg:pr-4">
            {/* Cover image: in the left column on a wide screen */}
            {renderCover('hidden lg:block aspect-[4/3] rounded-2xl')}

            <div className="space-y-3 lg:mb-4">

            {/* Cooking time */}
            <div className="flex items-center gap-2 text-sm text-stone-600">
              <Clock className="w-4 h-4 text-stone-500" />
              <span>Tillagningstid {formatCookingTime(recipe.prepTimeMinutes, recipe.cookTimeMinutes)}</span>
              {recipe.difficulty && (
                <span className="flex items-center gap-1.5 ml-3 text-stone-600">
                  <DifficultyDots level={recipe.difficulty} />
                  {DIFFICULTY_LABELS[recipe.difficulty]}
                </span>
              )}
            </div>
            {/* What kind of dish: the category (filled green) and every subcategory as small outlined
                labels, with special diets (Glutenfri) last in blue. Tapping one shows the recipes
                that share it on the start screen. */}
            {(() => {
              const subcats = getRecipeSubcategories(recipe);
              const kinds = subcats.filter((sub) => !DIETARY_SUBCATEGORIES.includes(sub));
              const diets = subcats.filter((sub) => DIETARY_SUBCATEGORIES.includes(sub));
              const category = categoryLabel(recipe.category);
              if (!category && kinds.length === 0 && diets.length === 0) return null;
              const chip = 'text-xs rounded-md px-2 py-0.5 whitespace-nowrap border touch-manipulation active:opacity-70';
              // The labels are small, so the place to tap reaches a bit beyond them
              const hit = 'relative before:absolute before:-inset-x-0.5 before:-inset-y-2.5 before:content-[""]';
              return (
                <ul className="flex flex-wrap gap-1.5" aria-label="Kategorier">
                  {category && (
                    <li>
                      <button
                        type="button"
                        onClick={() => browseRecipes({ category: recipe.category })}
                        aria-label={`Visa recept i ${category}`}
                        className={`${chip} ${hit} font-medium text-white bg-[#284235] border-[#284235]`}
                      >
                        {category}
                      </button>
                    </li>
                  )}
                  {kinds.map((sub) => (
                    <li key={sub}>
                      <button
                        type="button"
                        onClick={() => browseRecipes({ category: recipe.category || 'Alla', subcategory: sub })}
                        aria-label={`Visa recept i ${category ? `${category}, ` : ''}${sub}`}
                        className={`${chip} ${hit} text-stone-700 border-stone-300`}
                      >
                        {sub}
                      </button>
                    </li>
                  ))}
                  {/* Special diets last, in a muted blue. A diet goes across categories. */}
                  {diets.map((diet) => (
                    <li key={diet}>
                      <button
                        type="button"
                        onClick={() => browseRecipes({ category: 'Alla', subcategory: diet })}
                        aria-label={`Visa alla recept som är ${diet.toLowerCase()}`}
                        className={`${chip} ${hit} text-[#3E5A73] border-[#B7C6D4]`}
                      >
                        {diet}
                      </button>
                    </li>
                  ))}
                </ul>
              );
            })()}
            </div>

            <div className="space-y-4 pt-1 lg:pt-0">
              <div className="flex items-center justify-between mb-2">
                <h2 className="font-serif text-lg font-bold text-stone-900">
                  Ingredienser
                  {shownRecipe.ingredients.length > 0 && (
                    <span className="ml-2 font-sans text-sm font-normal text-stone-500">
                      {shownRecipe.ingredients.length}
                    </span>
                  )}
                </h2>
                <button
                  type="button"
                  onClick={() => setSwapTarget('pick')}
                  className="text-xs font-semibold text-[#284235] min-h-[36px] px-1 touch-manipulation"
                >
                  Byt ut ingrediens
                </button>
              </div>

              <PortionScaler
                currentServings={servings}
                baseServings={recipe.servings}
                onServingsChange={setServings}
              />
            </div>

        <IngredientList shownRecipe={shownRecipe} checkedIngredients={checkedIngredients} swappedIndexes={swappedIndexes} recipe={recipe} servings={servings} ingredientPressRef={ingredientPressRef} toggleIngredientCheck={toggleIngredientCheck} startIngredientPress={startIngredientPress} moveIngredientPress={moveIngredientPress} endIngredientPress={endIngredientPress} setSwapTarget={setSwapTarget} removeSwap={removeSwap} />

            </div>

        <div data-scroll-column className="space-y-5 lg:overflow-y-auto lg:overscroll-contain lg:p-5 lg:pl-6 lg:border-l lg:border-[#EBE7DF]">
          <RecipeSteps stepMentions={stepMentions} setShowStepAmounts={setShowStepAmounts} showStepAmounts={showStepAmounts} recipe={recipe} completedSteps={completedSteps} toggleStepComplete={toggleStepComplete} mentionAmount={mentionAmount} handleStartInlineTimer={handleStartInlineTimer} />

        <RecipeNotes isEditingNotes={isEditingNotes} setIsEditingNotes={setIsEditingNotes} recipe={recipe} notesDraft={notesDraft} setNotesDraft={setNotesDraft} handleSaveNotes={handleSaveNotes} showNotesSavedToast={showNotesSavedToast} />

        {/* Nutrition, a row that opens and closes */}
        <NutritionPanel recipe={shownRecipe} servings={servings} />

        {/* Quick Add to Meal Plan & Edit Recipe Footer Actions */}
        <RecipeActions handleImageShoppingClick={handleImageShoppingClick} addedToCart={addedToCart} setShowMealPlanPicker={setShowMealPlanPicker} setIsEditingRecipe={setIsEditingRecipe} setShowDeleteConfirm={setShowDeleteConfirm} />

        {/* Source link if URL */}
        {recipe.sourceUrl && (
          <div>
            <a
              href={recipe.sourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-stone-500 hover:text-stone-800 inline-flex items-center gap-1.5 py-2 min-h-[44px] touch-manipulation truncate max-w-full"
            >
              <span className="min-w-0 truncate">Receptet kommer från {new URL(recipe.sourceUrl).hostname.replace(/^www\./, '')}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
            </a>
          </div>
        )}
          </div>
          </div>
        </div>
      </div>

      {showPhoto && hasCoverImage(recipe.coverImageUrl) && (
        <PhotoViewer src={recipe.coverImageUrl} alt={formatRecipeTitle(recipe.title)} onClose={() => setShowPhoto(false)} />
      )}

      {/* Swap an ingredient for something else, without changing the recipe */}
      {swapTarget !== null && (
        <SwapIngredientSheet
          ingredients={shownRecipe.ingredients.map((ing) => ({
            ...ing,
            amount: scaleIngredientAmount(ing.amount, recipe.servings, servings),
          }))}
          originals={recipe.ingredients}
          initialIndex={swapTarget === 'pick' ? null : swapTarget}
          onSave={(index, replacement) =>
            setSwap(index, {
              ...replacement,
              // Kept for the recipe's own servings, like the recipe's amounts
              amount:
                replacement.amount === null || !servings
                  ? replacement.amount
                  : Math.round(((replacement.amount * (recipe.servings || servings)) / servings) * 1000) / 1000,
            })
          }
          onClose={() => setSwapTarget(null)}
        />
      )}

      {/* Ask whether pantry staples should be included */}
      {showPantryChoice && (
        <PantryChoiceDialog
          recipe={recipeToBuy}
          onChoose={(skipPantryStaples, listId) => {
            setShowPantryChoice(false);
            handleAddToShoppingList(skipPantryStaples, listId);
          }}
          onClose={() => setShowPantryChoice(false)}
        />
      )}

      {showMealPlanPicker && (
        <AddToDaySheet setShowMealPlanPicker={setShowMealPlanPicker} setMealPlanMealType={setMealPlanMealType} mealPlanMealType={mealPlanMealType} recipe={recipe} getMealPlanForDate={getMealPlanForDate} recipes={recipes} handleAddToDay={handleAddToDay} />
      )}

      {/* The running kitchen timer */}
      {!hidden && <TimerBar />}

      {showShareSheet && (
        <ShareRecipeSheet
          recipe={recipe}
          servings={servings}
          onClose={() => setShowShareSheet(false)}
          onDone={handleShareDone}
        />
      )}

      {showDeleteConfirm && (
        <ConfirmSheet
          title="Ta bort receptet?"
          text={`${formatRecipeTitle(recipe.title)} tas bort för hela hushållet.`}
          confirmLabel="Ta bort receptet"
          onCancel={() => setShowDeleteConfirm(false)}
          onConfirm={handleDeleteRecipe}
        />
      )}
      </div>
    </div>
  );
};
