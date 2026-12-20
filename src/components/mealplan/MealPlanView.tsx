import { getDefaultServings } from '../../utils/defaultServings';
import React, { useState, useMemo, useRef, useEffect } from 'react';
import { MonthView } from './MonthView';
import { StatsView } from './StatsView';
import { Toast } from '../layout/Toast';
import { ConfirmSheet } from '../layout/ConfirmSheet';
import { flushSync } from 'react-dom';
import type { DinnerExtra, MealPlanDay, Recipe } from '../../types/recipe';
import { useRecipes } from '../../context/RecipeContext';
import { mealsInShoppingList, plannedMealKey } from '../../utils/shoppingAggregator';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { useStoredState } from '../../hooks/useStoredState';
import {
  Trash2,
  Dices,
  ChevronLeft,
  ChevronRight,
  X,
  Calendar1,
  CalendarRange,
  CalendarDays,
  ChartColumn,
  ImageDown,
} from 'lucide-react';
import { leftoverSourceDate, parseLeftoverLunch } from '../../utils/leftovers';
import { RandomPickerModal } from '../recipes/RandomPickerModal';
import { formatRecipeTitle } from '../../utils/formatters';
import {
  addDaysISO,
  formatDayMonth,
  formatWeekRange,
  getISOWeekNumber,
  getWeekDates,
  getWeekStart,
  monthStartOf,
  parseISODate,
  WEEKDAY_NAMES,
} from '../../utils/mealPlanDates';
import { isOutOfSeason } from '../../utils/holidays';
import { createWeekPlanImage, weekPlanImageFileName } from '../../utils/weekPlanImage';
import { saveImageFile } from '../../utils/shareImage';
import { MealPickerSheet } from './MealPickerSheet';
import { WeekOverview } from './WeekOverview';
import { DayLunch } from './DayLunch';
import { DinnerIngredientsPanel } from './DinnerIngredientsPanel';
import { DinnerCard } from './DinnerCard';
import { WeekDayList } from './WeekDayList';

export const MealPlanView: React.FC = () => {
  // Portions for a dinner that has none set (Inställningar, Portioner som standard)
  const defaultServings = getDefaultServings();
  const {
    recipes,
    mealPlan,
    setMealPlanForDay,
    setMealPlanServings,
    addDinnerExtra,
    removeDinnerExtra,
    setDinnerExtraServings,
    clearMealPlan,
    generateShoppingListFromWeek,
    openRecipeDetail,
    setActiveTab,
    planWeekStart,
    setPlanWeekStart,
    getMealPlanForDate,
    today,
    shoppingList,
  } = useRecipes();

  const thisWeekStart = getWeekStart();
  const isThisWeek = planWeekStart === thisWeekStart;
  const weekDates = useMemo(() => getWeekDates(planWeekStart), [planWeekStart]);
  const weekNumber = getISOWeekNumber(planWeekStart);
  // Index of today in the week shown, or -1 when another week is shown
  const todayIndex = weekDates.indexOf(today);

  // Previous or next day. Past Sunday it continues into next week, before Monday into last week.
  const stepDay = (delta: number) => {
    const next = selectedDayIndex + delta;
    if (next < 0) {
      setPlanWeekStart(addDaysISO(planWeekStart, -7));
      setSelectedDayIndex(6);
    } else if (next > 6) {
      setPlanWeekStart(addDaysISO(planWeekStart, 7));
      setSelectedDayIndex(0);
    } else {
      setSelectedDayIndex(next);
    }
  };

  // ---- Sliding between days ----
  // While swiping, the day follows the finger. Past the threshold it slides out and the next
  // day slides in from the other side, otherwise it springs back. The arrows use the same slide.
  // Styles are set directly on the elements so that the big view does not re-render on every move.
  const slideTitleRef = useRef<HTMLDivElement>(null);
  const slideContentRef = useRef<HTMLDivElement>(null);
  // The week view slides the same way, a week at a time
  const weekContentRef = useRef<HTMLDivElement>(null);
  const slidingRef = useRef(false);
  const dragRef = useRef<{ x: number; y: number; t: number; axis: 'x' | 'y' | null; dx: number } | null>(null);

  const SLIDE_MS = 200;
  const SLIDE_EASE = 'cubic-bezier(0.2, 0.8, 0.2, 1)';

  const prefersReducedMotion = () =>
    typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

  const setSlide = (x: string, opacity: number, animate: boolean) => {
    const els = viewMode === 'overview' ? [weekContentRef.current] : [slideTitleRef.current, slideContentRef.current];
    els.forEach((el) => {
      if (!el) return;
      el.style.transition = animate ? `transform ${SLIDE_MS}ms ${SLIDE_EASE}, opacity ${SLIDE_MS}ms ${SLIDE_EASE}` : 'none';
      el.style.transform = x === '0' ? '' : `translateX(${x})`;
      el.style.opacity = opacity === 1 ? '' : String(opacity);
    });
  };

  // Slides the current day (or week, in the week view) out, changes day or week and slides the new one in
  const slideToDay = (delta: number) => {
    if (slidingRef.current) return;
    const inWeek = viewMode === 'overview';
    const step = () => (inWeek ? goToWeek(addDaysISO(planWeekStart, 7 * delta)) : stepDay(delta));
    const content = inWeek ? weekContentRef.current : slideContentRef.current;
    if (prefersReducedMotion() || !content) {
      setSlide('0', 1, false);
      step();
      return;
    }
    slidingRef.current = true;
    const out = delta > 0 ? '-100%' : '100%';
    const enter = delta > 0 ? '40%' : '-40%';
    setSlide(out, 0, true);
    window.setTimeout(() => {
      flushSync(step);
      setSlide(enter, 0, false);
      // Read layout so the start position is applied before animating to the middle
      void content.offsetWidth;
      setSlide('0', 1, true);
      window.setTimeout(() => {
        setSlide('0', 1, false);
        slidingRef.current = false;
      }, SLIDE_MS);
    }, SLIDE_MS * 0.8);
  };

  const handleSwipeStart = (e: React.TouchEvent) => {
    if (slidingRef.current) return;
    const t = e.touches[0];
    dragRef.current = { x: t.clientX, y: t.clientY, t: Date.now(), axis: null, dx: 0 };
  };

  const handleSwipeMove = (e: React.TouchEvent) => {
    const drag = dragRef.current;
    if (!drag) return;
    const t = e.touches[0];
    const dx = t.clientX - drag.x;
    const dy = t.clientY - drag.y;
    if (!drag.axis) {
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) return;
      drag.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (drag.axis !== 'x') return;
    drag.dx = dx;
    if (!prefersReducedMotion()) {
      setSlide(`${dx}px`, 1 - Math.min(Math.abs(dx) / 500, 0.35), false);
    }
  };

  const handleSwipeEnd = () => {
    const drag = dragRef.current;
    dragRef.current = null;
    if (!drag || drag.axis !== 'x') return;
    const elapsed = Math.max(Date.now() - drag.t, 1);
    const fast = Math.abs(drag.dx) / elapsed > 0.5 && Math.abs(drag.dx) > 30;
    if (Math.abs(drag.dx) > 70 || fast) {
      slideToDay(drag.dx < 0 ? 1 : -1);
    } else {
      setSlide('0', 1, true);
    }
  };

  // Leftovers: dinners from the three days before a date, to choose as lunch
  const leftoverChoices = (lunchDate: string) => {
    const choices: { date: string; title: string }[] = [];
    for (let back = 1; back <= 3; back++) {
      const date = addDaysISO(lunchDate, -back);
      const day = getMealPlanForDate(date);
      if (!day) continue;
      const recipe = day.dinnerRecipeId ? recipes.find((r) => r.id === day.dinnerRecipeId) : undefined;
      const title = recipe ? formatRecipeTitle(recipe.title) : day.customDinner?.trim();
      if (title && !/^rester/i.test(title)) choices.push({ date, title });
    }
    return choices;
  };

  // The recipe a leftover lunch on this date comes from, for its photo. Found by the dinner it
  // points to, or by the name when that dinner is no longer in the plan.
  const leftoverRecipe = (lunchDate: string, customLunch?: string | null) => {
    const leftover = parseLeftoverLunch(customLunch);
    if (!leftover) return undefined;
    const source = leftoverSourceDate(lunchDate, customLunch);
    const dinnerId = source ? getMealPlanForDate(source)?.dinnerRecipeId : undefined;
    const byDinner = dinnerId ? recipes.find((r) => r.id === dinnerId) : undefined;
    if (byDinner && formatRecipeTitle(byDinner.title) === leftover.title) return byDinner;
    return recipes.find((r) => formatRecipeTitle(r.title) === leftover.title || r.title === leftover.title);
  };

  // Lunches in the coming days made from the dinner on this date
  const leftoverLunchesFrom = (dinnerDate: string) => {
    const result: { date: string; servings: number }[] = [];
    for (let ahead = 1; ahead <= 6; ahead++) {
      const date = addDaysISO(dinnerDate, ahead);
      const day = getMealPlanForDate(date);
      if (day && leftoverSourceDate(date, day.customLunch) === dinnerDate) {
        result.push({ date, servings: day.lunchServings || 2 });
      }
    }
    return result;
  };

  const goToWeek = (weekStart: string) => {
    setPlanWeekStart(weekStart);
    const idx = getWeekDates(weekStart).indexOf(today);
    setSelectedDayIndex(idx === -1 ? 0 : idx);
  };

  // State: selected day index (0 = Måndag, 6 = Söndag), defaults to today's weekday
  const [selectedDayIndex, setSelectedDayIndex] = useState<number>(() => {
    return (new Date().getDay() + 6) % 7;
  });

  // Opened again on a new day: show today
  const shownTodayRef = useRef(today);
  useEffect(() => {
    if (shownTodayRef.current === today) return;
    shownTodayRef.current = today;
    setSelectedDayIndex((new Date().getDay() + 6) % 7);
  }, [today]);

  // View Mode: 'split' (Master-Detail Split View on desktop / Story Card on mobile) vs 'overview' (compact list)
  // Day or week, remembered on this phone
  const [storedViewMode, setViewMode] = useStoredState<'split' | 'overview' | 'month' | 'stats'>(
    'matklar_plan_view',
    'split',
    (v) => v === 'split' || v === 'overview' || v === 'month' || v === 'stats'
  );
  // On wide screens the day view already lists the week's days beside the day, so there is no
  // week view there: the day view is shown instead (the choice for the phone is kept)
  const [isWide, setIsWide] = useState(() => typeof window !== 'undefined' && !!window.matchMedia?.('(min-width: 768px)').matches);
  useEffect(() => {
    const mq = window.matchMedia?.('(min-width: 768px)');
    if (!mq) return;
    const update = () => setIsWide(mq.matches);
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  const viewMode = isWide && storedViewMode === 'overview' ? 'split' : storedViewMode;
  // The page scrolls in <body> (not the window), so all three are set back to the top
  const scrollPageToTop = () => {
    window.scrollTo({ top: 0 });
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
  };
  // The month the month view scrolls to, starting with the month of the week shown
  const [monthTarget, setMonthTarget] = useState(() => ({ month: monthStartOf(planWeekStart), key: 0 }));
  const goToMonth = (month: string) => {
    setMonthTarget((t) => ({ month, key: t.key + 1 }));
  };
  // A day in the month opens in the day view
  const openDayFromMonth = (date: string) => {
    setPlanWeekStart(getWeekStart(date));
    setSelectedDayIndex(getWeekDates(getWeekStart(date)).indexOf(date));
    setViewMode('split');
    // The day starts at the top, not where the month list was scrolled to
    scrollPageToTop();
  };

  // Recipe Picker modal
  const [pickerState, setPickerState] = useState<{
    isOpen: boolean;
    dayName: MealPlanDay['dayName'];
    mealType: 'lunch' | 'dinner';
    /** Choosing one more dish for the dinner, not the dinner itself */
    extra?: boolean;
  } | null>(null);

  const [pickerTab, setPickerTab] = useState<'recipe' | 'custom'>('recipe');
  const [customMealInput, setCustomMealInput] = useState<string>('');
  // Subcategories of the meal written in words, for the statistics
  const [customMealSubcategories, setCustomMealSubcategories] = useState<string[]>([]);

  // Clear week modal
  const [showClearWeekModal, setShowClearWeekModal] = useState<boolean>(false);

  // Generate shopping list modal
  const [showGenerateModal, setShowGenerateModal] = useState<boolean>(false);
  const [skipPantryStaples, setSkipPantryStaples] = useStoredState<boolean>('matklar_plan_skip_staples', true);
  const [generatedToast, setGeneratedToast] = useState<string | null>(null);

  // Synchronize meal plan modals with Android back button
  useModalBackHandler(!!pickerState?.isOpen, () => setPickerState(null), 'meal-picker');
  useModalBackHandler(showGenerateModal, () => setShowGenerateModal(false), 'generate-shopping');
  useModalBackHandler(showClearWeekModal, () => setShowClearWeekModal(false), 'clear-week');

  // Slumpa: the rolling animation, with Slumpa igen and no repeats until all have been shown
  const [randomFor, setRandomFor] = useState<{ dayName: MealPlanDay['dayName']; mealType: 'lunch' | 'dinner' } | null>(null);
  useModalBackHandler(Boolean(randomFor), () => setRandomFor(null), 'meal-random');

  const activeDayName = WEEKDAY_NAMES[selectedDayIndex];
  const activeDayData = mealPlan.find((d) => d.dayName === activeDayName) || {
    dayName: activeDayName,
    dinnerServings: defaultServings,
    lunchServings: 2,
  };

  const dinnerRecipe = recipes.find((r) => r.id === activeDayData.dinnerRecipeId);
  const lunchRecipe = recipes.find((r) => r.id === activeDayData.lunchRecipeId);

  // Count planned dinners & lunches accurately by ensuring recipe exists or custom text is filled
  const plannedDinnerCount = useMemo(() => {
    return mealPlan.filter(
      (d) => (d.dinnerRecipeId && recipes.some((r) => r.id === d.dinnerRecipeId)) || Boolean(d.customDinner?.trim())
    ).length;
  }, [mealPlan, recipes]);

  const plannedLunchCount = useMemo(() => {
    return mealPlan.filter(
      (d) => (d.lunchRecipeId && recipes.some((r) => r.id === d.lunchRecipeId)) || Boolean(d.customLunch?.trim())
    ).length;
  }, [mealPlan, recipes]);

  const totalPlannedMeals = plannedDinnerCount + plannedLunchCount;

  // Meals whose ingredients are already in the shopping list. They stay in the plan, marked
  // as added, and are not added again.
  const inShoppingList = useMemo(() => mealsInShoppingList(shoppingList), [shoppingList]);
  const isInList = (day: MealPlanDay['dayName'], meal: 'dinner' | 'lunch', recipeId?: string | null) => {
    const recipe = recipeId ? recipes.find((r) => r.id === recipeId) : undefined;
    return Boolean(recipe && inShoppingList.has(plannedMealKey(recipe.title, day, meal)));
  };

  // The shopping list is only made for today and later: earlier days are already eaten
  const upcomingDays = mealPlan.filter((d) => !d.dateStr || d.dateStr >= today);
  const upcomingDinnerCount = upcomingDays.filter(
    (d) =>
      (d.dinnerRecipeId && recipes.some((r) => r.id === d.dinnerRecipeId) && !isInList(d.dayName, 'dinner', d.dinnerRecipeId)) ||
      (d.dinnerExtras || []).some((e) => recipes.some((r) => r.id === e.recipeId) && !isInList(d.dayName, 'dinner', e.recipeId))
  ).length;
  const upcomingLunchCount = upcomingDays.filter(
    (d) => d.lunchRecipeId && recipes.some((r) => r.id === d.lunchRecipeId) && !isInList(d.dayName, 'lunch', d.lunchRecipeId)
  ).length;
  const alreadyAddedCount = upcomingDays.filter(
    (d) => isInList(d.dayName, 'dinner', d.dinnerRecipeId) || isInList(d.dayName, 'lunch', d.lunchRecipeId)
  ).length;

  // "5 middagar, 1 lunch"
  const plannedSummary = [
    upcomingDinnerCount > 0 ? `${upcomingDinnerCount} ${upcomingDinnerCount === 1 ? 'middag' : 'middagar'}` : '',
    upcomingLunchCount > 0 ? `${upcomingLunchCount} ${upcomingLunchCount === 1 ? 'lunch' : 'luncher'}` : '',
  ].filter(Boolean).join(', ');

  const openGenerate = () => {
    if (upcomingDinnerCount + upcomingLunchCount === 0) {
      setGeneratedToast(
        alreadyAddedCount > 0
          ? 'Veckans måltider finns redan i inköpslistan'
          : totalPlannedMeals > 0
          ? 'Alla planerade måltider i veckan är före i dag'
          : 'Planera in minst en måltid i veckan först'
      );
      setTimeout(() => setGeneratedToast(null), 2500);
      return;
    }
    setShowGenerateModal(true);
  };

  // Recipe selection
  const handleSelectRecipe = (recipeId: string) => {
    if (!pickerState) return;
    if (pickerState.extra) {
      addDinnerExtra(weekDates[WEEKDAY_NAMES.indexOf(pickerState.dayName)], recipeId);
      setPickerState(null);
      return;
    }
    setMealPlanForDay(
      pickerState.dayName,
      pickerState.mealType,
      recipeId
    );
    setPickerState(null);
  };

  const handleSaveCustomMeal = () => {
    if (!pickerState) return;
    const trimmed = customMealInput.trim();
    if (!trimmed) return;
    setMealPlanForDay(pickerState.dayName, pickerState.mealType, null, trimmed, customMealSubcategories);
    setPickerState(null);
  };

  const handleClearMeal = (
    dayName: MealPlanDay['dayName'],
    mealType: 'lunch' | 'dinner'
  ) => {
    setMealPlanForDay(dayName, mealType, null, '');
  };

  // Slumpa veckan: every empty dinner from today on gets a random main course, without repeats
  const [weekToast, setWeekToast] = useState<{ message: string; days: MealPlanDay['dayName'][] } | null>(null);
  const weekToastTimer = useRef<number | undefined>(undefined);
  const showWeekToast = (message: string, days: MealPlanDay['dayName'][] = []) => {
    window.clearTimeout(weekToastTimer.current);
    setWeekToast({ message, days });
    weekToastTimer.current = window.setTimeout(() => setWeekToast(null), days.length ? 6000 : 3000);
  };
  useEffect(() => () => window.clearTimeout(weekToastTimer.current), []);

  const hasDinner = (dayName: MealPlanDay['dayName']) => {
    const d = mealPlan.find((x) => x.dayName === dayName);
    return Boolean((d?.dinnerRecipeId && recipes.some((r) => r.id === d.dinnerRecipeId)) || d?.customDinner?.trim());
  };

  const randomizeWeek = () => {
    if (weekDates[6] < today) {
      showWeekToast(`Vecka ${weekNumber} har redan varit`);
      return;
    }
    const emptyDays = WEEKDAY_NAMES.filter((name, i) => weekDates[i] >= today && !hasDinner(name));
    if (emptyDays.length === 0) {
      showWeekToast('Alla dagar har redan en middag');
      return;
    }
    const mains = recipes.filter((r) => (r.category || '').toLowerCase() === 'middag');
    if (mains.length === 0) {
      showWeekToast('Det finns inga varmrätter att slumpa bland');
      return;
    }
    const shuffle = <T,>(list: T[]) => {
      const a = [...list];
      for (let i = a.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [a[i], a[j]] = [a[j], a[i]];
      }
      return a;
    };
    const planned = new Set(mealPlan.flatMap((d) => [d.dinnerRecipeId, d.lunchRecipeId]).filter(Boolean));
    // Recipes not in the week come first. With few recipes, the rest are used again.
    // Holiday recipes only on days in their season, e.g. Jul from 1 December to 6 January.
    let pool = shuffle(mains.filter((r) => !planned.has(r.id)));
    const filled: MealPlanDay['dayName'][] = [];
    for (const day of emptyDays) {
      const date = parseISODate(weekDates[WEEKDAY_NAMES.indexOf(day)]);
      const fits = (r: Recipe) => !isOutOfSeason(r, date);
      if (!pool.some(fits)) pool = shuffle(mains);
      const index = pool.findIndex(fits);
      if (index < 0) continue;
      setMealPlanForDay(day, 'dinner', pool.splice(index, 1)[0].id);
      filled.push(day);
    }
    if (filled.length === 0) {
      showWeekToast('Det finns inga varmrätter att slumpa bland');
      return;
    }
    showWeekToast(
      filled.length === 1 ? '1 middag slumpad' : `${filled.length} middagar slumpade`,
      filled
    );
  };

  // The bin on a day in the week view: removes the dinner, with Ångra
  const [removedDinner, setRemovedDinner] = useState<{
    day: MealPlanDay['dayName'];
    recipeId: string | null;
    custom: string;
    extras: DinnerExtra[];
  } | null>(null);
  const removedTimer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(removedTimer.current), []);
  const removeDinner = (day: MealPlanDay['dayName']) => {
    const d = mealPlan.find((x) => x.dayName === day);
    setRemovedDinner({ day, recipeId: d?.dinnerRecipeId || null, custom: d?.customDinner || '', extras: d?.dinnerExtras || [] });
    handleClearMeal(day, 'dinner');
    window.clearTimeout(removedTimer.current);
    removedTimer.current = window.setTimeout(() => setRemovedDinner(null), 5000);
  };
  const undoRemoveDinner = () => {
    if (!removedDinner) return;
    const { day, recipeId, custom, extras } = removedDinner;
    if (recipeId) setMealPlanForDay(day, 'dinner', recipeId);
    else if (custom) setMealPlanForDay(day, 'dinner', null, custom);
    const date = weekDates[WEEKDAY_NAMES.indexOf(day)];
    extras.forEach((e) => {
      addDinnerExtra(date, e.recipeId);
      setDinnerExtraServings(date, e.recipeId, e.servings);
    });
    window.clearTimeout(removedTimer.current);
    setRemovedDinner(null);
  };

  // A day tapped in the week view: an empty day opens the dinner picker and stays in the week
  const openDayFromWeek = (idx: number, day: MealPlanDay['dayName'], planned: boolean) => {
    if (!planned) {
      openPickerModal(day, 'dinner');
      return;
    }
    setSelectedDayIndex(idx);
    setViewMode('split');
  };

  const undoRandomWeek = () => {
    weekToast?.days.forEach((day) => setMealPlanForDay(day, 'dinner', null, ''));
    window.clearTimeout(weekToastTimer.current);
    setWeekToast(null);
  };

  const handleConfirmClearWeek = () => {
    clearMealPlan();
    setShowClearWeekModal(false);
    setGeneratedToast(`Vecka ${weekNumber} är tömd`);
    setTimeout(() => setGeneratedToast(null), 2500);
  };

  const handleConfirmGenerateShoppingList = () => {
    generateShoppingListFromWeek(skipPantryStaples);
    setShowGenerateModal(false);
    setGeneratedToast('Veckans ingredienser är tillagda i inköpslistan');
    setTimeout(() => {
      setGeneratedToast(null);
      setActiveTab('shopping');
    }, 1500);
  };

  // Spara som bild: the week as a JPEG, on the phone or as a download
  const [savingImage, setSavingImage] = useState(false);
  const saveWeekImage = async () => {
    if (savingImage) return;
    setSavingImage(true);
    try {
      const days = WEEKDAY_NAMES.map((day, idx) => {
        const d = mealPlan.find((x) => x.dayName === day);
        const dinnerRecipe = d?.dinnerRecipeId ? recipes.find((r) => r.id === d.dinnerRecipeId) : undefined;
        const lunchRecipe = d?.lunchRecipeId ? recipes.find((r) => r.id === d.lunchRecipeId) : undefined;
        const lunch = lunchRecipe ? formatRecipeTitle(lunchRecipe.title) : d?.customLunch?.trim() || '';
        return {
          label: `${day} ${formatDayMonth(weekDates[idx])}`,
          dinner: dinnerRecipe ? formatRecipeTitle(dinnerRecipe.title) : d?.customDinner?.trim() || '',
          photoUrl: dinnerRecipe?.coverImageUrl,
          lunch: lunch ? `Lunch: ${lunch}` : '',
        };
      });
      const title = `Vecka ${weekNumber}`;
      const blob = await createWeekPlanImage(title, formatWeekRange(planWeekStart), days);
      const result = await saveImageFile(new File([blob], weekPlanImageFileName(title), { type: 'image/jpeg' }));
      if (result === 'saved') {
        setGeneratedToast('Bilden är sparad');
        setTimeout(() => setGeneratedToast(null), 2500);
      }
    } catch {
      setGeneratedToast('Bilden gick inte att göra');
      setTimeout(() => setGeneratedToast(null), 2500);
    } finally {
      setSavingImage(false);
    }
  };

  // One more dish for the dinner: only recipes, since each brings its ingredients
  const openExtraPicker = (dayName: MealPlanDay['dayName']) => {
    setPickerTab('recipe');
    setPickerState({ isOpen: true, dayName, mealType: 'dinner', extra: true });
  };

  // The dishes served with a day's dinner, and their names: "Skagenröra, Tonfiskröra"
  const extraRecipes = (day?: MealPlanDay) =>
    (day?.dinnerExtras || [])
      .map((e) => recipes.find((r) => r.id === e.recipeId))
      .filter((r): r is Recipe => Boolean(r));
  const extrasTitle = (day?: MealPlanDay) =>
    extraRecipes(day)
      .map((r) => formatRecipeTitle(r.title))
      .join(', ');

  const openPickerModal = (dayName: MealPlanDay['dayName'], mealType: 'lunch' | 'dinner') => {
    const dayObj = mealPlan.find((d) => d.dayName === dayName);
    const existingCustom = mealType === 'dinner' ? dayObj?.customDinner : dayObj?.customLunch;
    setCustomMealInput(existingCustom || '');
    setCustomMealSubcategories(
      (existingCustom && (mealType === 'dinner' ? dayObj?.customDinnerSubcategories : dayObj?.customLunchSubcategories)) || []
    );
    setPickerTab(existingCustom ? 'custom' : 'recipe');
    setPickerState({
      isOpen: true,
      dayName,
      mealType,
    });
  };


  return (
    <div className="min-h-screen bg-[#FCFAF5] pb-28 w-full max-w-full overflow-x-clip font-sans">
      {generatedToast && <Toast message={generatedToast} />}
      {removedDinner && (
        <Toast
          message={`Middagen på ${removedDinner.day.toLowerCase()} är borttagen`}
          actions={[{ label: 'Ångra', onClick: undoRemoveDinner }]}
        />
      )}
      {weekToast && (
        <Toast
          message={weekToast.message}
          actions={weekToast.days.length ? [{ label: 'Ångra', onClick: undoRandomWeek }] : undefined}
        />
      )}

      {/* HEADER & THUMBNAIL STRIP (Sticky top-0 on mobile, static on desktop) */}
      <div className={`green-header sticky top-0 z-20 ${viewMode === 'month' ? 'md:top-[72px] md:z-30' : 'md:static md:z-auto'} bg-[#284235]/75 backdrop-blur-md backdrop-saturate-150 px-3.5 md:px-0 pt-3 pb-3 shadow-xs`}>
        {/* The same width and edge as the page below it and the menu above it */}
        <div className="w-full max-w-md md:max-w-5xl lg:max-w-7xl mx-auto md:px-6">
          {/* Row 1: Week with arrows, and Day / Week view */}
          <h1 className="sr-only">Planerare</h1>
          <div className="flex items-center justify-between gap-2">
            {/* The month and the statistics need no title: the chosen button below says which view it is,
                and the months have their own headings */}
            {viewMode === 'stats' || viewMode === 'month' ? (
              <div className="min-h-[38px]" />
            ) : (
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={() => goToWeek(addDaysISO(planWeekStart, -7))}
                className="w-8 h-9 -ml-1.5 rounded-full flex items-center justify-center text-white/80 active:bg-[#FFFFFF]/15 md:hover:bg-[#FFFFFF]/10 touch-manipulation shrink-0"
                aria-label="Förra veckan"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div className="shrink-0 text-center leading-tight">
                <div className="text-[15px] font-semibold text-white whitespace-nowrap">
                  Vecka {weekNumber}
                </div>
                <div className={`text-xs text-white/70 whitespace-nowrap ${isThisWeek ? '' : 'hidden min-[380px]:block'}`}>
                  {formatWeekRange(planWeekStart)}
                </div>
                {!isThisWeek && (
                  <button
                    type="button"
                    onClick={() => goToWeek(thisWeekStart)}
                    className="min-[380px]:hidden text-xs font-semibold text-white whitespace-nowrap touch-manipulation"
                  >
                    Till i dag
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => goToWeek(addDaysISO(planWeekStart, 7))}
                className="w-8 h-9 rounded-full flex items-center justify-center text-white/80 active:bg-[#FFFFFF]/15 md:hover:bg-[#FFFFFF]/10 touch-manipulation shrink-0"
                aria-label="Nästa vecka"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>
            )}

            <div className="flex items-center gap-1.5 shrink-0">
              {viewMode !== 'month' && viewMode !== 'stats' && weekDates[6] >= today && (
                <button
                  type="button"
                  onClick={randomizeWeek}
                  className="hidden md:inline-flex items-center gap-1.5 px-3 min-h-[38px] text-xs font-semibold text-white hover:text-white/80 touch-manipulation"
                >
                  <Dices className="w-4 h-4 shrink-0" aria-hidden="true" />
                  Slumpa veckan
                </button>
              )}
              {viewMode !== 'month' && viewMode !== 'stats' && (
              <button
                type="button"
                onClick={openGenerate}
                className="hidden md:flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white hover:bg-stone-100 text-[#284235] text-xs font-bold transition-all shadow-xs active:scale-95 cursor-pointer min-h-[38px]"
              >
                <span>Skapa inköpslista</span>
              </button>
              )}

              {viewMode !== 'month' && viewMode !== 'stats' && !isThisWeek && (
                <button
                  type="button"
                  onClick={() => goToWeek(thisWeekStart)}
                  className="hidden min-[380px]:block px-2.5 min-h-[36px] rounded-xl text-xs font-semibold text-[#284235] border border-[#284235]/30 bg-white touch-manipulation whitespace-nowrap"
                >
                  I dag
                </button>
              )}

              {/* Statistics on its own, beside the views of the plan. Pressed again it goes back to the day. */}
              <button
                type="button"
                onClick={() => {
                  scrollPageToTop();
                  setViewMode(viewMode === 'stats' ? 'split' : 'stats');
                }}
                aria-pressed={viewMode === 'stats'}
                aria-label="Statistik"
                title="Statistik"
                className={`h-[38px] rounded-xl flex items-center justify-center gap-1.5 transition-colors touch-manipulation cursor-pointer shrink-0 ${
                  viewMode === 'stats' ? 'px-3 bg-white text-[#284235] shadow-xs' : 'w-10 text-white/85 hover:text-white hover:bg-[#FFFFFF]/10'
                }`}
              >
                <ChartColumn className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                {viewMode === 'stats' && <span className="text-xs font-semibold" aria-hidden="true">Statistik</span>}
              </button>

              {/* Day, week or month, shown as calendars: one day, a week marked, the whole month */}
              <div className="flex items-center bg-white border border-[#EBE7DF] p-0.5 rounded-xl shadow-xs" role="group" aria-label="Vy">
                {([
                  ['split', 'Dag', Calendar1],
                  ['overview', 'Vecka', CalendarRange],
                  ['month', 'Månad', CalendarDays],
                ] as const).map(([mode, label, Icon]) => (
                  <button
                    key={mode}
                    type="button"
                    hidden={mode === 'overview' && isWide}
                    onClick={() => {
                      // The month view opens on the month of the week shown and scrolls to it itself,
                      // the other views start at the top (not where the month list was scrolled to)
                      if (mode === 'month' && viewMode !== 'month') goToMonth(monthStartOf(planWeekStart));
                      else if (mode !== viewMode) scrollPageToTop();
                      setViewMode(mode);
                    }}
                    aria-pressed={viewMode === mode}
                    aria-label={label}
                    title={label}
                    className={`rounded-lg flex items-center justify-center gap-1.5 transition-all touch-manipulation min-h-[34px] cursor-pointer ${
                      viewMode === mode ? 'px-3 bg-[#284235] text-white shadow-xs' : 'w-10 text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                    {/* The chosen view also shows its name */}
                    {viewMode === mode && <span className="text-xs font-semibold" aria-hidden="true">{label}</span>}
                  </button>
                ))}
              </div>
            </div>
          </div>

      </div>
    </div>

      <div className="w-full max-w-md md:max-w-5xl lg:max-w-7xl mx-auto p-4 md:px-6 md:py-6 space-y-4 md:space-y-6">
        {/* MODE 1: MASTER-DETAIL SPLIT VIEW (Desktop: Split, Mobile: Story)    */}
        {viewMode === 'split' && (
          <div className="flex flex-col md:flex-row md:gap-6 lg:gap-8 md:items-start animate-fade-in">
            {/* LEFT MASTER PANEL: VECKANS DAGAR (Desktop Only)                 */}
            <WeekDayList plannedDinnerCount={plannedDinnerCount} selectedDayIndex={selectedDayIndex} todayIndex={todayIndex} mealPlan={mealPlan} recipes={recipes} setSelectedDayIndex={setSelectedDayIndex} extraRecipes={extraRecipes} weekDates={weekDates} extrasTitle={extrasTitle} defaultServings={defaultServings} />

            {/* RIGHT DETAIL PANEL: VALD DAG (Mobile & Desktop)                 */}
            <div
              className="w-full flex-1 min-w-0 max-w-xl mx-auto md:max-w-none space-y-4"
              onTouchStart={handleSwipeStart}
              onTouchMove={handleSwipeMove}
              onTouchEnd={handleSwipeEnd}
              onTouchCancel={handleSwipeEnd}
              style={{ touchAction: 'pan-y' }}
            >
            {/* Day heading with previous / next day. On the phone you can also swipe. */}
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => slideToDay(-1)}
                className="w-10 h-10 -ml-2 rounded-full flex items-center justify-center text-stone-600 hover:bg-stone-100 active:bg-stone-200 touch-manipulation shrink-0 md:hidden"
                aria-label="Föregående dag"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <div ref={slideTitleRef} className="flex-1 min-w-0 text-center md:text-left md:px-1 will-change-transform">
                <h2 className="font-serif text-2xl font-bold text-stone-900 leading-tight truncate">
                  {activeDayName}
                </h2>
                <div className="text-xs text-stone-500">
                  {formatDayMonth(weekDates[selectedDayIndex])}
                  {selectedDayIndex === todayIndex ? ', i dag' : ''}
                </div>
              </div>
              <button
                type="button"
                onClick={() => slideToDay(1)}
                className="w-10 h-10 -mr-2 rounded-full flex items-center justify-center text-stone-600 hover:bg-stone-100 active:bg-stone-200 touch-manipulation shrink-0 md:hidden"
                aria-label="Nästa dag"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            <div ref={slideContentRef} className="space-y-4 will-change-transform">

            {/* ===================== DINNER HERO CARD ===================== */}
            <DinnerCard dinnerRecipe={dinnerRecipe} openRecipeDetail={openRecipeDetail} extraRecipes={extraRecipes} activeDayData={activeDayData} isInList={isInList} activeDayName={activeDayName} setRandomFor={setRandomFor} handleClearMeal={handleClearMeal} leftoverLunchesFrom={leftoverLunchesFrom} weekDates={weekDates} selectedDayIndex={selectedDayIndex} setMealPlanServings={setMealPlanServings} defaultServings={defaultServings} openPickerModal={openPickerModal} recipes={recipes} openExtraPicker={openExtraPicker} removeDinnerExtra={removeDinnerExtra} setDinnerExtraServings={setDinnerExtraServings} />

            {dinnerRecipe && dinnerRecipe.ingredients && dinnerRecipe.ingredients.length > 0 && (
              <DinnerIngredientsPanel activeDayData={activeDayData} defaultServings={defaultServings} dinnerRecipe={dinnerRecipe} openRecipeDetail={openRecipeDetail} />
            )}

            {/* ===================== LUNCH ===================== */}
            <DayLunch lunchRecipe={lunchRecipe} activeDayData={activeDayData} handleClearMeal={handleClearMeal} activeDayName={activeDayName} openRecipeDetail={openRecipeDetail} isInList={isInList} openPickerModal={openPickerModal} setMealPlanServings={setMealPlanServings} leftoverRecipe={leftoverRecipe} weekDates={weekDates} selectedDayIndex={selectedDayIndex} />
            </div>
          </div>
        </div>
      )}

        {viewMode === 'stats' && (
          <StatsView today={today} recipes={recipes} getMealPlanForDate={getMealPlanForDate} onOpenRecipe={openRecipeDetail} />
        )}

        {viewMode === 'month' && (
          <MonthView
            target={monthTarget}
            today={today}
            recipes={recipes}
            getMealPlanForDate={getMealPlanForDate}
            onOpenDay={openDayFromMonth}
          />
        )}

        {viewMode === 'overview' && (
          <div
            ref={weekContentRef}
            onTouchStart={handleSwipeStart}
            onTouchMove={handleSwipeMove}
            onTouchEnd={handleSwipeEnd}
            onTouchCancel={handleSwipeEnd}
            className="will-change-transform touch-pan-y"
          >
          {/* One day per row. Only on the phone: on wide screens the day view lists the week. */}
          <WeekOverview mealPlan={mealPlan} recipes={recipes} todayIndex={todayIndex} openDayFromWeek={openDayFromWeek} extraRecipes={extraRecipes} weekDates={weekDates} extrasTitle={extrasTitle} defaultServings={defaultServings} isInList={isInList} openPickerModal={openPickerModal} removeDinner={removeDinner} />

          </div>
        )}

        {/* Shopping list from the week, and emptying the week. At the end of the page, not floating.
            They belong to a week, so the month view leaves them out. */}
        {viewMode !== 'month' && viewMode !== 'stats' && (
        <>
        <div className="md:hidden pt-2 space-y-1">
          <button
            type="button"
            onClick={openGenerate}
            className="w-full min-h-[52px] py-3 px-5 rounded-2xl bg-[#284235] hover:bg-stone-900 active:scale-[0.98] text-white flex items-center justify-center gap-2.5 transition-all touch-manipulation"
          >
            <span className="font-semibold text-sm">Skapa inköpslista</span>
            {plannedSummary && <span className="text-xs text-emerald-200/90">{plannedSummary}</span>}
          </button>
        </div>

        <div className="flex flex-wrap justify-center md:justify-start md:pt-2 md:-ml-3">
          {weekDates[6] >= today && (
            <button
              type="button"
              onClick={randomizeWeek}
              className="md:hidden inline-flex items-center gap-1 text-xs font-semibold text-[#284235] hover:text-stone-900 py-2 px-2 touch-manipulation min-h-[40px]"
            >
              <Dices className="w-4 h-4 shrink-0" aria-hidden="true" />
              Slumpa veckan
            </button>
          )}
          {totalPlannedMeals > 0 && (
            <button
              type="button"
              onClick={saveWeekImage}
              disabled={savingImage}
              className="inline-flex items-center gap-1 text-xs font-semibold text-[#284235] hover:text-stone-900 disabled:text-stone-400 py-2 px-2 touch-manipulation min-h-[40px]"
            >
              <ImageDown className="w-4 h-4 shrink-0" aria-hidden="true" />
              {savingImage ? 'Gör bilden' : 'Spara bild'}
            </button>
          )}
          {totalPlannedMeals > 0 && (
            <button
              type="button"
              onClick={() => setShowClearWeekModal(true)}
              className="inline-flex items-center gap-1 text-xs font-semibold text-stone-500 hover:text-rose-700 py-2 px-2 touch-manipulation min-h-[40px]"
            >
              <Trash2 className="w-4 h-4 shrink-0" aria-hidden="true" />
              Töm vecka {weekNumber}
            </button>
          )}
        </div>
        </>
        )}
      </div>

      {/* Choosing a meal: a recipe, leftovers or something of your own */}
      {pickerState && (
        <MealPickerSheet pickerTab={pickerTab} pickerState={pickerState} weekDates={weekDates} setPickerState={setPickerState} setRandomFor={setRandomFor} leftoverChoices={leftoverChoices} setMealPlanForDay={setMealPlanForDay} setPickerTab={setPickerTab} recipes={recipes} mealPlan={mealPlan} handleSelectRecipe={handleSelectRecipe} customMealInput={customMealInput} setCustomMealInput={setCustomMealInput} customMealSubcategories={customMealSubcategories} setCustomMealSubcategories={setCustomMealSubcategories} handleSaveCustomMeal={handleSaveCustomMeal} />
      )}

      {/* Slumpa with animation, among the dinner recipes */}
      {randomFor && (
        <RandomPickerModal
          recipes={recipes}
          startCategory="Middag"
          hideCategorySwitch
          date={parseISODate(weekDates[WEEKDAY_NAMES.indexOf(randomFor.dayName)])}
          title={`Slumpa ${randomFor.mealType === 'dinner' ? 'middag' : 'lunch'}, ${randomFor.dayName.toLowerCase()}`}
          confirmLabel={`Välj till ${randomFor.dayName.toLowerCase()}`}
          avoidIds={mealPlan.flatMap((d) => [d.dinnerRecipeId, d.lunchRecipeId]).filter((id): id is string => Boolean(id))}
          onSelectRecipe={(r) => setMealPlanForDay(randomFor.dayName, randomFor.mealType, r.id)}
          onClose={() => setRandomFor(null)}
        />
      )}

      {showGenerateModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-end sm:items-center justify-center p-0 sm:p-4 animate-fade-in font-sans">
          <div className="bg-white w-full max-w-md rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-serif font-bold text-lg text-stone-900">
                Skapa inköpslista
              </h3>
              <button
                type="button"
                onClick={() => setShowGenerateModal(false)}
                className="w-9 h-9 rounded-full bg-[#FCFAF5] flex items-center justify-center text-stone-600 hover:text-stone-900 transition-colors touch-manipulation"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-stone-600 leading-relaxed">
              Ingredienserna till {plannedSummary} från i dag och framåt läggs till, sorterade efter avdelning.
            </p>

            <label className="flex items-center gap-2.5 p-3 rounded-2xl bg-[#FCFAF5] border border-[#EBE7DF] text-xs font-semibold text-stone-800 cursor-pointer touch-manipulation">
              <input
                type="checkbox"
                checked={skipPantryStaples}
                onChange={(e) => setSkipPantryStaples(e.target.checked)}
                className="w-4 h-4 rounded text-[#284235] focus:ring-0 accent-[#284235]"
              />
              <span>Hoppa över basvaror (salt, olja, smör etc.)</span>
            </label>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowGenerateModal(false)}
                className="flex-1 py-3 px-3 rounded-2xl bg-stone-100 text-stone-700 font-semibold text-xs touch-manipulation min-h-[46px]"
              >
                Avbryt
              </button>
              <button
                type="button"
                onClick={handleConfirmGenerateShoppingList}
                className="flex-1 py-3 px-3 rounded-2xl bg-[#284235] hover:bg-black text-white font-bold text-xs touch-manipulation min-h-[46px] shadow-sm"
              >
                Lägg till i inköpslistan
              </button>
            </div>
          </div>
        </div>
      )}

      {showClearWeekModal && (
        <ConfirmSheet
          title={`Töm vecka ${weekNumber}?`}
          text={`Alla luncher och middagar ${formatWeekRange(planWeekStart)} tas bort. Andra veckor påverkas inte.`}
          confirmLabel="Töm veckan"
          onCancel={() => setShowClearWeekModal(false)}
          onConfirm={handleConfirmClearWeek}
        />
      )}
    </div>
  );
};
