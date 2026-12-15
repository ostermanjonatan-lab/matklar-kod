import React, { useState, useMemo, useRef } from 'react';
import { Toast } from '../layout/Toast';
import { ConfirmSheet } from '../layout/ConfirmSheet';
import type { ShoppingItem } from '../../types/recipe';
import { useRecipes } from '../../context/RecipeContext';
import { EditShoppingItemSheet } from './EditShoppingItemSheet';
import { AisleIcon } from './AisleIcon';
import { useStoredState } from '../../hooks/useStoredState';
import { useModalBackHandler } from '../../hooks/useModalBackHandler';
import { AlltidHemmaView } from './AlltidHemmaView';
import { takeOpenStoreOrderFlag } from './storeOrderLink';
import { StoreOrderSheet } from './StoreOrderSheet';
import { ShoppingListsSheet, MAIN_LIST_NAME } from './ShoppingListsSheet';
import { ShareShoppingListSheet } from './ShareShoppingListSheet';
import type { ShoppingImageGroup } from '../../utils/shoppingListImage';
import {
  Plus,
  Check,
  Share2,
  ChevronDown,
  ChevronsUpDown,
  ListTodo,
  ArrowUpDown,
  Store,
  Home,
} from 'lucide-react';
import { formatShoppingAmount, capitalizeFirst, formatUnit, formatIngredientName, stripPreparation } from '../../utils/formatters';
import { parseSmartItemInput } from '../../utils/ingredientParser';
import { copyTextToClipboard } from '../../utils/recipeShare';
import { buildWidgetText } from '../../utils/widgetShare';
import {
  type StoreLayout,
  DEFAULT_AISLE_ORDER,
  loadStoreLayouts,
  saveStoreLayouts,
  loadActiveStoreId,
  saveActiveStoreId,
  loadCollapsedAisles,
  saveCollapsedAisles,
} from '../../utils/storeLayoutService';
import { MoveAisleSheet } from './MoveAisleSheet';
import { ItemMenuSheet } from './ItemMenuSheet';
import { EditCommentSheet } from './EditCommentSheet';
import { ShoppingAisles } from './ShoppingAisles';
import { AddItemForm } from './AddItemForm';

export const ShoppingListView: React.FC = () => {
  const {
    // The list open in Inköp: the main list or a saved one
    activeShoppingList: shoppingList,
    shoppingLists,
    activeShoppingListId,
    pantryItems,
    toggleShoppingItem,
    clearCheckedShoppingItems,
    deleteShoppingItem,
    addCustomShoppingItem,
    updateShoppingItemComment,
    updateShoppingItemAisle,
    rememberShoppingAisle,
    updateShoppingItem,
    restoreShoppingList,
  } = useRecipes();

  const activeListName = shoppingLists.find((l) => l.id === activeShoppingListId)?.name || MAIN_LIST_NAME;
  const [showListsSheet, setShowListsSheet] = useState(false);
  useModalBackHandler(showListsSheet, () => setShowListsSheet(false), 'shopping-lists');

  // Sub-tab: 'list' (Inköpslista) | 'pantry' (Alltid ha hemma)
  const [activeSubTab, setActiveSubTab] = useState<'list' | 'pantry'>('list');

  // The list tab is named after the open list. Tapped again when it is already open, it opens Listor.
  const handleListTabClick = () => {
    if (activeSubTab === 'list') setShowListsSheet(true);
    else setActiveSubTab('list');
  };

  const pantryOutOfStockCount = useMemo(() => {
    return pantryItems.filter((i) => i.isOutOfStock).length;
  }, [pantryItems]);

  // Store layouts & category ordering state
  const [storeLayouts, setStoreLayouts] = useState<StoreLayout[]>(() => loadStoreLayouts());
  const [activeStoreId, setActiveStoreId] = useState<string>(() => loadActiveStoreId());
  const [collapsedAisles, setCollapsedAisles] = useState<Set<string>>(() => new Set(loadCollapsedAisles()));
  const [showStoreDropdown, setShowStoreDropdown] = useState<boolean>(false);
  // Everything in one list without the aisle headings, remembered on this phone
  const [flatList, setFlatList] = useStoredState<boolean>('matklar_shopping_flat', false);

  // Opened from Settings: go straight to Ordna
  const [showReorderModal, setShowReorderModal] = useState<boolean>(() => takeOpenStoreOrderFlag());
  useModalBackHandler(showReorderModal, () => setShowReorderModal(false), 'reorder-shopping-aisles');

  // Long press on a row opens its menu (comment, category, remove)
  const longPressTimerRef = useRef<number | null>(null);
  const longPressStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef(false);

  const cancelLongPress = () => {
    if (longPressTimerRef.current !== null) {
      window.clearTimeout(longPressTimerRef.current);
      longPressTimerRef.current = null;
    }
    longPressStartRef.current = null;
  };

  const startLongPress = (item: ShoppingItem, e: React.PointerEvent) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    cancelLongPress();
    longPressFiredRef.current = false;
    longPressStartRef.current = { x: e.clientX, y: e.clientY };
    longPressTimerRef.current = window.setTimeout(() => {
      longPressTimerRef.current = null;
      longPressFiredRef.current = true;
      if (navigator.vibrate) navigator.vibrate(10);
      setItemMenu(item);
    }, 500);
  };

  const moveLongPress = (e: React.PointerEvent) => {
    const start = longPressStartRef.current;
    if (!start) return;
    if (Math.abs(e.clientX - start.x) > 8 || Math.abs(e.clientY - start.y) > 8) cancelLongPress();
  };

  // Active store layout
  const activeStore = useMemo(() => {
    return (
      storeLayouts.find((s) => s.id === activeStoreId) ||
      storeLayouts[0] || {
        id: 'default',
        name: 'Standardbutik',
        aisleOrder: DEFAULT_AISLE_ORDER,
      }
    );
  }, [storeLayouts, activeStoreId]);


  // What is typed in the add field, like "2 paket smör"
  const [showAddForm, setShowAddForm] = useState<boolean>(false);
  useModalBackHandler(showAddForm, () => setShowAddForm(false), 'add-shopping-item');
  const [manualSmartInput, setManualSmartInput] = useState<string>('');
  const [showManualAdvanced, setShowManualAdvanced] = useState<boolean>(false);
  const [manualAisle, setManualAisle] = useState<string>('');
  const [manualComment, setManualComment] = useState<string>('');
  const manualInputRef = useRef<HTMLInputElement>(null);

  const [editingItem, setEditingItem] = useState<ShoppingItem | null>(null);
  const [editingCommentText, setEditingCommentText] = useState<string>('');
  useModalBackHandler(Boolean(editingItem), () => setEditingItem(null), 'edit-shopping-comment');

  // Item whose action menu (comment, category, remove) is open
  const [itemMenu, setItemMenu] = useState<ShoppingItem | null>(null);
  useModalBackHandler(Boolean(itemMenu), () => setItemMenu(null), 'shopping-item-menu');

  // Item being changed (name, amount, unit)
  const [itemToEdit, setItemToEdit] = useState<ShoppingItem | null>(null);
  useModalBackHandler(Boolean(itemToEdit), () => setItemToEdit(null), 'edit-shopping-item');

  const [itemToMove, setItemToMove] = useState<ShoppingItem | null>(null);
  useModalBackHandler(Boolean(itemToMove), () => setItemToMove(null), 'change-shopping-aisle');

  const [itemToDelete, setItemToDelete] = useState<ShoppingItem | 'all' | null>(null);
  useModalBackHandler(Boolean(itemToDelete), () => setItemToDelete(null), 'delete-shopping-item');

  // Swiped away: removed at once, with Ångra for a few seconds
  const [removedItem, setRemovedItem] = useState<{ item: ShoppingItem; index: number } | null>(null);
  const removedTimerRef = useRef<number | undefined>(undefined);
  const removeWithUndo = (item: ShoppingItem) => {
    const index = shoppingList.findIndex((i) => i.id === item.id);
    deleteShoppingItem(item.id);
    setRemovedItem({ item, index });
    window.clearTimeout(removedTimerRef.current);
    removedTimerRef.current = window.setTimeout(() => setRemovedItem(null), 5000);
  };
  const undoRemove = () => {
    if (!removedItem) return;
    const list = shoppingList.filter((i) => i.id !== removedItem.item.id);
    list.splice(Math.min(Math.max(removedItem.index, 0), list.length), 0, removedItem.item);
    restoreShoppingList(list, activeShoppingListId);
    window.clearTimeout(removedTimerRef.current);
    setRemovedItem(null);
  };

  const handleOpenEditComment = (item: ShoppingItem) => {
    setEditingItem(item);
    setEditingCommentText(item.comment || '');
  };

  // Copy toast
  const [copyToast, setCopyToast] = useState<boolean>(false);
  // Dela: as a picture or as text
  const [showShareSheet, setShowShareSheet] = useState(false);
  useModalBackHandler(showShareSheet, () => setShowShareSheet(false), 'share-shopping-list');
  const [shareMessage, setShareMessage] = useState<string | null>(null);

  const renderAisleIcon = (aisle: string, className: string = 'w-4 h-4 text-stone-500') => (
    <AisleIcon aisle={aisle} className={className} />
  );

  // Live parsed preview for shopping list manual item input
  const parsedManualPreview = useMemo(() => {
    if (!manualSmartInput.trim()) return null;
    return parseSmartItemInput(manualSmartInput);
  }, [manualSmartInput]);

  const isManualSubmittingRef = useRef(false);

  const handleAddManualItem = (e: React.FormEvent) => {
    e.preventDefault();
    if (isManualSubmittingRef.current) return;

    const inputVal = manualSmartInput.trim();
    if (!inputVal) return;

    isManualSubmittingRef.current = true;
    setTimeout(() => {
      isManualSubmittingRef.current = false;
    }, 400);

    const parsed = parseSmartItemInput(inputVal);
    if (!parsed.name.trim()) return;

    const finalAisle = showManualAdvanced && manualAisle ? manualAisle : parsed.aisle;
    const finalComment = showManualAdvanced && manualComment.trim() ? manualComment.trim() : parsed.comment;

    if (showManualAdvanced && manualAisle) {
      rememberShoppingAisle(parsed.name, manualAisle);
    }

    addCustomShoppingItem({
      name: parsed.name,
      amount: parsed.amount,
      unit: parsed.unit,
      aisle: finalAisle,
      isPantryStaple: parsed.isPantryStaple,
      comment: finalComment,
    });

    setManualSmartInput('');
    setManualComment('');
    setManualAisle('');
    setShowManualAdvanced(false);
    setShowAddForm(false);
  };

  const handleClearAllItems = () => {
    shoppingList.forEach((item) => deleteShoppingItem(item.id));
  };

  // All items in the shopping list
  const filteredItems = shoppingList;

  // Toggle single aisle collapse/expand
  const handleToggleCollapseAisle = (aisleName: string) => {
    setCollapsedAisles((prev) => {
      const next = new Set(prev);
      if (next.has(aisleName)) {
        next.delete(aisleName);
      } else {
        next.add(aisleName);
      }
      saveCollapsedAisles(Array.from(next));
      return next;
    });
  };

  // Toggle all visible aisles collapse/expand
  const handleToggleAllCollapse = () => {
    const visibleAisles = groupedByAisle.map((g) => g.aisleName);
    const allAreCollapsed =
      visibleAisles.length > 0 && visibleAisles.every((a) => collapsedAisles.has(a));

    setCollapsedAisles((prev) => {
      const next = new Set(prev);
      if (allAreCollapsed) {
        visibleAisles.forEach((a) => next.delete(a));
      } else {
        visibleAisles.forEach((a) => next.add(a));
      }
      saveCollapsedAisles(Array.from(next));
      return next;
    });
  };

  // Store profile actions
  const handleSelectStore = (id: string) => {
    setActiveStoreId(id);
    saveActiveStoreId(id);
    setShowStoreDropdown(false);
  };

  // Group items by Aisle using activeStore.aisleOrder
  const groupedByAisle = useMemo(() => {
    const map = new Map<string, ShoppingItem[]>();

    // Build complete aisle order: start with activeStore.aisleOrder
    const order = [...activeStore.aisleOrder];

    // Ensure all items' aisles are included in order
    filteredItems.forEach((item) => {
      const aisle = item.aisle || 'Övrigt';
      if (!order.includes(aisle)) {
        const ovrigtIdx = order.indexOf('Övrigt');
        if (ovrigtIdx !== -1) {
          order.splice(ovrigtIdx, 0, aisle);
        } else {
          order.push(aisle);
        }
      }
    });

    // Initialize map with the resolved order
    order.forEach((aisle) => map.set(aisle, []));

    filteredItems.forEach((item) => {
      const aisle = item.aisle || 'Övrigt';
      if (!map.has(aisle)) {
        map.set(aisle, []);
      }
      map.get(aisle)!.push(item);
    });

    // Return only non-empty aisles in user's store order
    const result: Array<{ aisleName: string; items: ShoppingItem[] }> = [];
    order.forEach((aisleName) => {
      const items = map.get(aisleName) || [];
      if (items.length > 0) {
        result.push({ aisleName, items });
      }
    });

    return result;
  }, [filteredItems, activeStore]);

  const allVisibleAisles = useMemo(() => groupedByAisle.map((g) => g.aisleName), [groupedByAisle]);
  const areAllCollapsed = useMemo(() => {
    return allVisibleAisles.length > 0 && allVisibleAisles.every((a) => collapsedAisles.has(a));
  }, [allVisibleAisles, collapsedAisles]);

  const { checkedCount, totalCount, progressPercent } = useMemo(() => {
    let checked = 0;
    for (let i = 0; i < shoppingList.length; i++) {
      if (shoppingList[i].checked) checked++;
    }
    const total = shoppingList.length;
    const percent = total > 0 ? Math.round((checked / total) * 100) : 0;
    return { checkedCount: checked, totalCount: total, progressPercent: percent };
  }, [shoppingList]);
  const remainingCount = totalCount - checkedCount;

  // The list as a picture: what is left to buy, by aisle or as one list as on screen. When
  // everything is ticked off, all of it.
  const imageGroups = useMemo((): ShoppingImageGroup[] => {
    const anyLeft = shoppingList.some((i) => !i.checked);
    const groups = flatList ? [{ aisleName: '', items: groupedByAisle.flatMap((g) => g.items) }] : groupedByAisle;
    return groups
      .map((group) => ({
        heading: group.aisleName,
        items: group.items
          .filter((item) => !anyLeft || !item.checked)
          .map((item) => {
            const amtStr = formatShoppingAmount(item.amount);
            const unit = formatUnit(item.unit || '', item.amount).trim();
            return {
              amount: amtStr ? (unit ? `${amtStr} ${unit}` : amtStr) : unit,
              name: capitalizeFirst(formatIngredientName((item.name || '').trim(), item.amount, item.unit)).trim(),
              comment: item.comment || undefined,
            };
          }),
      }))
      .filter((group) => group.items.length > 0);
  }, [shoppingList, groupedByAisle, flatList]);
  // Only the date under the name in the picture
  const imageSubtitle = useMemo(
    () => capitalizeFirst(new Date().toLocaleDateString('sv-SE', { weekday: 'long', day: 'numeric', month: 'long' })),
    [imageGroups]
  );

  const handleCopyShoppingListText = async () => {
    if (shoppingList.length === 0) return;

    // "INKÖPSLISTA", or "INKÖPSLISTA - STUGAN" for a saved list, as in the picture
    const title = (activeShoppingListId ? `${MAIN_LIST_NAME} - ${activeListName}` : MAIN_LIST_NAME).toUpperCase();
    let text = checkedCount > 0
      ? `${title} (${checkedCount}/${totalCount} klart):\n\n`
      : `${title}:\n\n`;

    // Utan kategorier: one list without aisle headings, in the same order as on screen
    const groups = flatList
      ? [{ aisleName: '', items: groupedByAisle.flatMap((g) => g.items) }]
      : groupedByAisle;

    groups.forEach((group) => {
      if (group.aisleName) text += `${group.aisleName}:\n`;
      group.items.forEach((item) => {
        const checkMark = item.checked ? '✓ ' : '• ';
        const amtStr = formatShoppingAmount(item.amount);
        const unit = formatUnit(item.unit || '', item.amount).trim();
        const rawName = (item.name || '').trim();
        const name = capitalizeFirst(formatIngredientName(rawName, item.amount, item.unit)).trim();
        const amountDisplay = amtStr ? (unit ? `${amtStr} ${unit} ` : `${amtStr} `) : (unit ? `${unit} ` : '');
        text += `${checkMark}${amountDisplay}${name}\n`;
      });
      text += '\n';
    });

    text = text.trim();

    await copyTextToClipboard(text);
    setCopyToast(true);
    setTimeout(() => setCopyToast(false), 2500);

    if (navigator.share) {
      navigator.share({
        title: activeListName,
        text: text,
      }).catch(() => {});
    }
  };

  // The list, in the order on screen, to the Inköpslista widget on Android by the phone's share menu
  const handleSendToWidget = async () => {
    const items = groupedByAisle.flatMap((g) => g.items).map((item) => {
      const amtStr = formatShoppingAmount(item.amount);
      const unit = formatUnit(item.unit || '', item.amount).trim();
      const amount = amtStr ? (unit ? `${amtStr} ${unit} ` : `${amtStr} `) : unit ? `${unit} ` : '';
      return { name: amount + capitalizeFirst(formatIngredientName((item.name || '').trim(), item.amount, item.unit)).trim(), checked: !!item.checked };
    });
    const { text, sent, total } = buildWidgetText(items);
    const message = (m: string) => {
      setShareMessage(m);
      setTimeout(() => setShareMessage(null), 3000);
    };
    if (navigator.share) {
      try {
        await navigator.share({ text });
      } catch {
        return;
      }
      if (sent < total) message(`Widgeten fick ${sent} av ${total} varor`);
    } else {
      await copyTextToClipboard(text);
      message('Texten till widgeten är kopierad');
    }
  };

  return (
    <div className="min-h-screen bg-[#FCFAF5] pb-32 md:pb-16 w-full max-w-full overflow-x-clip font-sans">
      {copyToast && <Toast message="Inköpslistan är kopierad" />}
      {shareMessage && <Toast message={shareMessage} onDismiss={() => setShareMessage(null)} />}
      {showShareSheet && (
        <ShareShoppingListSheet
          title={activeListName}
          imageTitle={activeShoppingListId ? `${MAIN_LIST_NAME} - ${activeListName}` : MAIN_LIST_NAME}
          subtitle={imageSubtitle}
          groups={imageGroups}
          onCopyText={handleCopyShoppingListText}
          onSendToWidget={handleSendToWidget}
          onClose={() => setShowShareSheet(false)}
          onDone={(message) => {
            setShareMessage(message);
            setTimeout(() => setShareMessage(null), 2500);
          }}
        />
      )}
      {removedItem && (
        <Toast
          message={`${capitalizeFirst(stripPreparation(removedItem.item.name))} är borttagen`}
          actions={[{ label: 'Ångra', onClick: undoRemove }]}
          onDismiss={() => setRemovedItem(null)}
        />
      )}

      {/* Header (Sticky top-0 on mobile, static below DesktopNav on desktop) */}
      <div className="green-header relative sticky top-0 md:static z-20 md:z-auto bg-[#284235]/75 backdrop-blur-md backdrop-saturate-150 px-4 md:px-0 py-2.5 md:py-0 shadow-xs md:shadow-none w-full">
        {/* The same width and edge as the page below it and the menu above it */}
        <div className="w-full max-w-md md:max-w-5xl lg:max-w-7xl mx-auto md:px-6">
          <div className="hidden md:flex items-center justify-between gap-4 h-16">
            {/* Left side: Title, Subtab switch & Status badge */}
            <div className="flex items-center gap-4 min-w-0">
              <h1 className="sr-only">
                {activeSubTab === 'list' ? 'Inköpslista' : 'Hemmet'}
              </h1>

                {/* Subtab Switcher: Inköpslista / Hemmet (Always stationary at fixed offset) */}
                <div className="flex bg-[#F0ECE1] p-0.5 rounded-xl border border-[#EBE7DF]/80 text-xs shrink-0">
                  <button
                    type="button"
                    onClick={handleListTabClick}
                    aria-label={activeSubTab === 'list' ? `${activeListName}, byt lista` : activeListName}
                    className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer min-w-0 ${
                      activeSubTab === 'list'
                        ? 'bg-white text-stone-900 shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    <ListTodo className="w-3.5 h-3.5 shrink-0" />
                    <span className="max-w-[160px] truncate">{activeListName}</span>
                    {activeSubTab === 'list' && <ChevronDown className="w-3 h-3 text-stone-500 shrink-0" />}
                    {activeSubTab !== 'list' && remainingCount > 0 && (
                      <span
                        className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-stone-300/80 text-stone-700"
                      >
                        {remainingCount}
                      </span>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveSubTab('pantry')}
                    className={`py-1.5 px-3 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                      activeSubTab === 'pantry'
                        ? 'bg-white text-stone-900 shadow-xs'
                        : 'text-stone-600 hover:text-stone-900'
                    }`}
                  >
                    <Home className="w-3.5 h-3.5" />
                    <span>Hemmet</span>
                    {pantryOutOfStockCount > 0 ? (
                      <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold bg-rose-500 text-white shadow-2xs min-w-[18px] text-center">
                        {pantryOutOfStockCount}
                      </span>
                    ) : pantryItems.length > 0 ? (
                      <span
                        className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                          activeSubTab === 'pantry' ? 'bg-[#FCFAF5] text-stone-700' : 'bg-stone-300/80 text-stone-700'
                        }`}
                      >
                        {pantryItems.length}
                      </span>
                    ) : null}
                  </button>
                </div>

                {/* Status badges placed AFTER the switcher so switcher never shifts */}
                {activeSubTab === 'list' && totalCount > 0 && (
                  <span className="text-xs font-semibold text-white bg-[#FFFFFF]/15 px-2.5 py-1 rounded-full whitespace-nowrap shrink-0">
                    {checkedCount} av {totalCount} klara
                  </span>
                )}

                {activeSubTab === 'pantry' && pantryOutOfStockCount > 0 && (
                  <span className="text-xs font-semibold text-rose-700 bg-rose-100/70 px-2.5 py-1 rounded-full whitespace-nowrap shrink-0">
                    {pantryOutOfStockCount} slut hemma
                  </span>
                )}
              </div>

              {/* Right side: Store selector & Tools (only for list) */}
              {activeSubTab === 'list' && (
                <div className="flex items-center gap-2 shrink-0">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowStoreDropdown((prev) => !prev)}
                      className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200/80 text-stone-800 font-semibold text-xs transition-colors border border-stone-200/70 cursor-pointer h-9"
                      title="Välj eller hantera butik"
                    >
                      <Store className="w-3.5 h-3.5 text-[#284235]" />
                      <span className="max-w-[130px] truncate">{activeStore.name}</span>
                      <ChevronDown className="w-3 h-3 text-stone-500" />
                    </button>

                    {showStoreDropdown && (
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => setShowStoreDropdown(false)}
                      />
                    )}

                    {showStoreDropdown && (
                      <div className="absolute top-full right-0 mt-1.5 w-56 bg-white rounded-2xl shadow-xl border border-[#EBE7DF] py-1.5 z-30 animate-scale-up">
                        <div className="px-3 py-1 text-xs text-stone-500">
                          Välj butik
                        </div>
                        {storeLayouts.map((store) => (
                          <button
                            key={store.id}
                            type="button"
                            onClick={() => handleSelectStore(store.id)}
                            className={`w-full px-3 py-2 text-left text-xs font-medium flex items-center justify-between hover:bg-stone-50 transition-colors ${
                              store.id === activeStore.id ? 'text-[#284235] font-bold bg-emerald-50/50' : 'text-stone-700'
                            }`}
                          >
                            <span className="truncate">{store.name}</span>
                            {store.id === activeStore.id && <Check className="w-3.5 h-3.5 text-[#284235]" />}
                          </button>
                        ))}
                        <div className="border-t border-stone-100 my-1" />
                        <button
                          type="button"
                          onClick={() => {
                            setShowStoreDropdown(false);
                            setShowReorderModal(true);
                          }}
                          className="w-full px-3 py-2 text-left text-xs font-semibold text-[#284235] hover:bg-stone-50 flex items-center gap-1.5 transition-colors"
                        >
                          <ArrowUpDown className="w-3.5 h-3.5" />
                          <span>Hantera butiker & ordning...</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Collapse / Expand all */}
                  <button
                    type="button"
                    onClick={handleToggleAllCollapse}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white hover:bg-stone-50 text-stone-700 border border-[#EBE7DF] text-xs font-medium transition-colors cursor-pointer h-9 shadow-2xs"
                    title={areAllCollapsed ? 'Fäll ut alla kategorier' : 'Fäll ihop alla kategorier'}
                  >
                    <ChevronsUpDown className="w-3.5 h-3.5 text-stone-500" />
                    <span>{areAllCollapsed ? 'Fäll ut alla' : 'Fäll ihop alla'}</span>
                  </button>

                  {/* All items in one list, or by aisle */}
                  <button
                    type="button"
                    onClick={() => setFlatList((v) => !v)}
                    aria-pressed={flatList}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200/70 text-stone-700 text-xs font-semibold transition-colors cursor-pointer h-9 border border-stone-200/70"
                  >
                    <span>{flatList ? 'Visa kategorier' : 'Utan kategorier'}</span>
                  </button>

                  {/* Share / Copy button */}
                  <button
                    type="button"
                    onClick={() => setShowShareSheet(true)}
                    disabled={totalCount === 0}
                    className="w-9 h-9 rounded-xl bg-white border border-[#EBE7DF] text-stone-700 flex items-center justify-center hover:bg-stone-50 active:scale-95 disabled:opacity-40 transition-all cursor-pointer shadow-2xs"
                    title="Dela listan som bild eller text"
                    aria-label="Dela listan"
                  >
                    <Share2 className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setShowAddForm((prev) => !prev)}
                    className="px-4 py-1.5 rounded-xl bg-white hover:bg-stone-100 text-[#284235] font-semibold text-xs flex items-center gap-1.5 shadow-xs active:scale-95 transition-all cursor-pointer h-9"
                  >
                    <Plus className="w-4 h-4" />
                    <span>Lägg till vara</span>
                  </button>
                </div>
              )}
          </div>

          {/* Progress Bar (Desktop) - absolute at bottom border of header to prevent layout shifts */}
          {activeSubTab === 'list' && totalCount > 0 && (
            <div className="hidden md:block absolute bottom-0 left-0 right-0 h-[2px] bg-[#FFFFFF]/20">
              <div
                className="bg-[#FFFFFF] h-full transition-[width] duration-150 ease-out will-change-[width]"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          )}

          {/* MOBILE HEADER (<MD) */}
          <div className="md:hidden">
            {/* Navigation Switcher: Inköpslista / Hemmet */}
            <div className="flex bg-[#FFFFFF]/15 p-1 rounded-2xl mb-2.5">
              <button
                type="button"
                onClick={handleListTabClick}
                aria-label={activeSubTab === 'list' ? `${activeListName}, byt lista` : activeListName}
                className={`flex-1 min-w-0 py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 touch-manipulation min-h-[36px] ${
                  activeSubTab === 'list'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-white/80'
                }`}
              >
                <ListTodo className="w-3.5 h-3.5 shrink-0" />
                <span className="min-w-0 truncate">{activeListName}</span>
                {activeSubTab === 'list' && <ChevronDown className="w-3.5 h-3.5 text-stone-500 shrink-0" />}
                {activeSubTab !== 'list' && remainingCount > 0 && (
                  <span
                    className="text-[10px] px-1.5 py-0.2 rounded-full font-bold bg-[#FFFFFF]/20 text-white"
                  >
                    {remainingCount}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveSubTab('pantry')}
                className={`flex-1 py-1.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 touch-manipulation min-h-[36px] ${
                  activeSubTab === 'pantry'
                    ? 'bg-white text-stone-900 shadow-xs'
                    : 'text-white/80'
                }`}
              >
                <Home className="w-3.5 h-3.5" />
                <span>Hemmet</span>
                {pantryOutOfStockCount > 0 ? (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full font-bold bg-rose-500 text-white shadow-2xs min-w-[18px] text-center">
                    {pantryOutOfStockCount}
                  </span>
                ) : pantryItems.length > 0 ? (
                  <span
                    className={`text-[10px] px-1.5 py-0.2 rounded-full font-bold ${
                      activeSubTab === 'pantry' ? 'bg-[#FCFAF5] text-stone-700' : 'bg-[#FFFFFF]/20 text-white'
                    }`}
                  >
                    {pantryItems.length}
                  </span>
                ) : null}
              </button>
            </div>

            {activeSubTab === 'list' && (
              <>
                <div className="flex flex-wrap items-center justify-between mb-2.5 gap-2 min-w-0">
                  <div className="min-w-0 flex-1">
                    <h1 className="sr-only">{activeListName}</h1>
                    <p className="text-sm text-white/80 tabular-nums">
                      {totalCount > 0 ? `${checkedCount} av ${totalCount} klara` : 'Listan är tom'}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowShareSheet(true)}
                      disabled={totalCount === 0}
                      className="w-10 h-10 rounded-full bg-white border border-[#EBE7DF] text-stone-700 flex items-center justify-center hover:bg-stone-50 active:scale-95 disabled:opacity-40 transition-all touch-manipulation shrink-0 shadow-xs"
                      title="Dela listan som bild eller text"
                      aria-label="Dela listan"
                    >
                      <Share2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowAddForm((prev) => !prev)}
                      className="w-10 h-10 rounded-full bg-white border border-[#EBE7DF] text-stone-700 flex items-center justify-center hover:bg-stone-50 active:scale-95 transition-all touch-manipulation shrink-0 shadow-xs"
                      title="Lägg till vara"
                      aria-label="Lägg till vara"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {totalCount > 0 && (
                  <div className="w-full bg-[#FFFFFF]/20 h-1.5 rounded-full overflow-hidden mb-2.5">
                    <div
                      className="bg-[#FFFFFF] h-full rounded-full transition-[width] duration-150 ease-out will-change-[width]"
                      style={{ width: `${progressPercent}%` }}
                    />
                  </div>
                )}

                {/* One row: the store to the left, Fäll ihop and Utan kategorier as plain text to the right */}
                <div className="flex items-center justify-between gap-3 pt-2.5 mt-2 border-t border-[#FFFFFF]/15 text-xs w-full">
                  <div className="relative min-w-0">
                    <button
                      type="button"
                      onClick={() => setShowStoreDropdown((prev) => !prev)}
                      className="flex items-center gap-1.5 max-w-full px-3 py-1.5 rounded-xl bg-stone-100 hover:bg-stone-200/80 text-stone-800 font-semibold text-xs transition-colors touch-manipulation min-h-[32px] border border-stone-200/70"
                      title="Välj eller hantera butik"
                    >
                      <Store className="w-3.5 h-3.5 text-[#284235] shrink-0" />
                      <span className="min-w-0 truncate">{activeStore.name}</span>
                      <ChevronDown className="w-3 h-3 text-stone-500" />
                    </button>

                    {/* Click-outside backdrop for store dropdown */}
                    {showStoreDropdown && (
                      <div
                        className="fixed inset-0 z-20"
                        onClick={() => setShowStoreDropdown(false)}
                      />
                    )}

                    {showStoreDropdown && (
                      <div className="absolute top-full left-0 mt-1 w-56 bg-white rounded-2xl shadow-xl border border-[#EBE7DF] py-1.5 z-30 animate-scale-up">
                        <div className="px-3 py-1 text-xs text-stone-500">
                          Välj butik
                        </div>
                        {storeLayouts.map((store) => (
                          <button
                            key={store.id}
                            type="button"
                            onClick={() => handleSelectStore(store.id)}
                            className={`w-full px-3 py-2 text-left text-xs font-medium flex items-center justify-between hover:bg-stone-50 transition-colors ${
                              store.id === activeStore.id ? 'text-[#284235] font-bold bg-emerald-50/50' : 'text-stone-700'
                            }`}
                          >
                            <span className="truncate">{store.name}</span>
                            {store.id === activeStore.id && <Check className="w-3.5 h-3.5 text-[#284235]" />}
                          </button>
                        ))}
                        <div className="border-t border-stone-100 my-1" />
                        <button
                          type="button"
                          onClick={() => {
                            setShowStoreDropdown(false);
                            setShowReorderModal(true);
                          }}
                          className="w-full px-3 py-2 text-left text-xs font-semibold text-[#284235] hover:bg-stone-50 flex items-center gap-1.5 transition-colors"
                        >
                          <ArrowUpDown className="w-3.5 h-3.5" />
                          <span>Hantera butiker & ordning...</span>
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Action buttons: Collapse/Expand All & Reorder Modal */}
                  <div className="flex items-center gap-4 shrink-0">
                    {!flatList && (
                      <button
                        type="button"
                        onClick={handleToggleAllCollapse}
                        className="text-xs font-semibold text-white/80 whitespace-nowrap touch-manipulation min-h-[40px]"
                        title={areAllCollapsed ? 'Fäll ut alla kategorier' : 'Fäll ihop alla kategorier'}
                      >
                        {areAllCollapsed ? 'Fäll ut' : 'Fäll ihop'}
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => setFlatList((v) => !v)}
                      aria-pressed={flatList}
                      className="text-xs font-semibold text-white whitespace-nowrap touch-manipulation min-h-[40px]"
                    >
                      {flatList ? 'Visa kategorier' : 'Utan kategorier'}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="w-full max-w-md md:max-w-5xl lg:max-w-7xl mx-auto p-4 md:px-6 md:py-6 space-y-4 md:space-y-6">
        {activeSubTab === 'pantry' ? (
          <AlltidHemmaView onNavigateToShoppingList={() => setActiveSubTab('list')} />
        ) : (
          <>
            {/* ADD MANUAL EXTRA ITEM DRAWER / FORM */}
            {showAddForm && (
              <AddItemForm handleAddManualItem={handleAddManualItem} setShowAddForm={setShowAddForm} setManualSmartInput={setManualSmartInput} setShowManualAdvanced={setShowManualAdvanced} manualInputRef={manualInputRef} manualSmartInput={manualSmartInput} parsedManualPreview={parsedManualPreview} showManualAdvanced={showManualAdvanced} manualAisle={manualAisle} renderAisleIcon={renderAisleIcon} manualComment={manualComment} setManualAisle={setManualAisle} activeStore={activeStore} setManualComment={setManualComment} />
            )}

        {groupedByAisle.length > 0 ? (
          <ShoppingAisles flatList={flatList} groupedByAisle={groupedByAisle} collapsedAisles={collapsedAisles} handleToggleCollapseAisle={handleToggleCollapseAisle} renderAisleIcon={renderAisleIcon} removeWithUndo={removeWithUndo} longPressFiredRef={longPressFiredRef} toggleShoppingItem={toggleShoppingItem} startLongPress={startLongPress} moveLongPress={moveLongPress} cancelLongPress={cancelLongPress} setItemMenu={setItemMenu} setItemToEdit={setItemToEdit} handleOpenEditComment={handleOpenEditComment} checkedCount={checkedCount} clearCheckedShoppingItems={clearCheckedShoppingItems} setItemToDelete={setItemToDelete} />
        ) : (
          <div className="py-8 space-y-2">
            <h3 className="font-serif text-lg font-bold text-stone-900">{activeShoppingListId ? `${activeListName} är tom` : 'Inköpslistan är tom'}</h3>
            <p className="text-sm text-stone-600">
              {activeShoppingListId
                ? 'Recept och planeraren lägger sina varor i Inköpslista, inte här.'
                : 'Lägg till varor här, eller ingredienser från ett recept eller planeraren.'}
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setShowAddForm(true)}
                className="px-5 rounded-2xl bg-[#284235] text-white font-semibold text-sm touch-manipulation min-h-[46px]"
              >
                Lägg till vara
              </button>
            </div>
          </div>
        )}
          </>
        )}
      </div>

      {editingItem && (
        <EditCommentSheet editingItem={editingItem} editingCommentText={editingCommentText} setEditingCommentText={setEditingCommentText} setEditingItem={setEditingItem} updateShoppingItemComment={updateShoppingItemComment} />
      )}

      {itemMenu && (
        <ItemMenuSheet itemMenu={itemMenu} setItemMenu={setItemMenu} setItemToEdit={setItemToEdit} handleOpenEditComment={handleOpenEditComment} setItemToMove={setItemToMove} setItemToDelete={setItemToDelete} />
      )}

      {itemToEdit && (
        <EditShoppingItemSheet
          item={itemToEdit}
          onSave={(changes) => updateShoppingItem(itemToEdit.id, changes)}
          onClose={() => setItemToEdit(null)}
        />
      )}

      {itemToMove && (
        <MoveAisleSheet itemToMove={itemToMove} activeStore={activeStore} updateShoppingItemAisle={updateShoppingItemAisle} setItemToMove={setItemToMove} renderAisleIcon={renderAisleIcon} />
      )}

      {showListsSheet && <ShoppingListsSheet onClose={() => setShowListsSheet(false)} />}

      {itemToDelete && (
        <ConfirmSheet
          title={itemToDelete === 'all' ? (activeShoppingListId ? `Töm ${activeListName}?` : 'Töm inköpslistan?') : `Ta bort ${capitalizeFirst(itemToDelete.name).toLowerCase()}?`}
          text={itemToDelete === 'all' ? `Alla ${shoppingList.length} varor tas bort.` : undefined}
          confirmLabel={itemToDelete === 'all' ? 'Töm listan' : 'Ta bort'}
          onCancel={() => setItemToDelete(null)}
          onConfirm={() => {
            if (itemToDelete === 'all') {
              handleClearAllItems();
            } else {
              deleteShoppingItem(itemToDelete.id);
            }
            setItemToDelete(null);
          }}
        />
      )}

      {showReorderModal && (
        <StoreOrderSheet
          storeLayouts={storeLayouts}
          activeStore={activeStore}
          onChangeLayouts={(layouts) => {
            setStoreLayouts(layouts);
            saveStoreLayouts(layouts);
          }}
          onSelectStore={handleSelectStore}
          shoppingList={shoppingList}
          renderAisleIcon={(aisle) => renderAisleIcon(aisle)}
          onClose={() => setShowReorderModal(false)}
        />
      )}
    </div>
  );
};
