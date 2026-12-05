/** The shopping list, saved lists and aisle choices in Supabase. */
import { getSupabase } from '../supabaseClient';
import type { ShoppingItem, ShoppingListInfo } from '../../types/recipe';
import { getAisleOverride, loadAisleOverrides, mergeAisleOverrides, normalizeIngredientNameForMatching, normalizeRecipeSource } from '../../utils/shoppingAggregator';
import { resolveSavedAisle, isCommonPantryStaple } from '../../utils/ingredientParser';

/**
 * Pushes shopping items to Supabase
 */
export async function pushShoppingItemsToSupabase(items: ShoppingItem[], householdId: string) {
  const supabase = getSupabase();
  if (!supabase) return;

  try {
    const rows = items.map((item) => {
      let combinedSource: string | null = null;
      const cleanSource = normalizeRecipeSource(item.recipeSource);
      if (item.comment && cleanSource) {
        combinedSource = `${cleanSource} • Kommentar: ${item.comment}`;
      } else if (item.comment) {
        combinedSource = `Kommentar: ${item.comment}`;
      } else if (cleanSource) {
        combinedSource = cleanSource;
      }

      return {
        id: item.id,
        household_id: householdId,
        name: item.name,
        amount: item.amount,
        unit: item.unit || '',
        aisle: item.aisle || 'Övrigt',
        is_pantry_staple: Boolean(item.isPantryStaple),
        checked: Boolean(item.checked),
        recipe_source: combinedSource,
        updated_at: new Date().toISOString(),
        ...(item.listId ? { list_id: item.listId } : {}),
      };
    });

    // Items in the main list are sent without list_id, so they still sync if the column
    // has not been added in Supabase yet
    const mainRows = rows.filter((row) => !('list_id' in row));
    const savedListRows = rows.filter((row) => 'list_id' in row);
    if (mainRows.length > 0) await supabase.from('shopping_items').upsert(mainRows);
    if (savedListRows.length > 0) {
      const { error } = await supabase.from('shopping_items').upsert(savedListRows);
      if (error) console.warn('Could not share items in saved shopping lists:', error.message);
    }
  } catch (err) {
    console.warn('Failed to push shopping items to Supabase:', err);
  }
}

/**
 * Updates checked status for a single shopping item in Supabase
 */
export async function updateShoppingItemCheckedInSupabase(itemId: string, checked: boolean) {
  const supabase = getSupabase();
  if (!supabase) return;

  try {
    await supabase
      .from('shopping_items')
      .update({
        checked,
        updated_at: new Date().toISOString(),
      })
      .eq('id', itemId);
  } catch (err) {
    console.warn('Failed to update shopping item checked status:', err);
  }
}

/**
 * Updates comment for a single shopping item in Supabase
 */
export async function updateShoppingItemAisleInSupabase(id: string, aisle: string) {
  const supabase = getSupabase();
  if (!supabase) return;

  try {
    await supabase
      .from('shopping_items')
      .update({
        aisle,
        updated_at: new Date().toISOString(),
      })
      .eq('id', id);
  } catch (err) {
    console.error('Failed to update shopping item aisle in Supabase:', err);
  }
}

export async function pushAisleOverrideToSupabase(householdId: string, name: string, aisle: string) {
  const supabase = getSupabase();
  if (!supabase || !householdId) return;

  const { error } = await supabase.from('aisle_overrides').upsert({
    household_id: householdId,
    ingredient_key: normalizeIngredientNameForMatching(name),
    aisle,
    updated_at: new Date().toISOString(),
  });
  if (error) console.warn('Could not share aisle choice:', error.message);
}

/**
 * Fetches the household's aisle choices into the local cache and shares
 * choices that only exist on this device. The household's choice wins on conflict.
 */
export async function syncAisleOverridesWithSupabase(householdId: string) {
  const supabase = getSupabase();
  if (!supabase || !householdId) return;

  const { data, error } = await supabase
    .from('aisle_overrides')
    .select('ingredient_key, aisle')
    .eq('household_id', householdId);
  if (error) {
    // Choices stay on this device until the table exists
    console.warn('Could not fetch aisle choices:', error.message);
    return;
  }

  const remote: Record<string, string> = {};
  (data || []).forEach((row: any) => {
    remote[row.ingredient_key] = row.aisle;
  });

  const localOnly = Object.entries(loadAisleOverrides())
    .filter(([key]) => !(key in remote))
    .map(([key, aisle]) => ({
      household_id: householdId,
      ingredient_key: key,
      aisle,
      updated_at: new Date().toISOString(),
    }));

  mergeAisleOverrides(remote);

  if (localOnly.length > 0) {
    const { error: pushError } = await supabase.from('aisle_overrides').upsert(localOnly);
    if (pushError) console.warn('Could not share aisle choices:', pushError.message);
  }
}

// Uses its own channel so a missing table can't break realtime for the other tables
export function subscribeToAisleOverrides(householdId: string, onChange: () => void) {
  const supabase = getSupabase();
  if (!supabase || !householdId) return () => {};

  const channel = supabase
    .channel(`aisle-overrides-${householdId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'aisle_overrides',
        filter: `household_id=eq.${householdId}`,
      },
      (payload: any) => {
        if (payload.new?.ingredient_key && payload.new?.aisle) {
          mergeAisleOverrides({ [payload.new.ingredient_key]: payload.new.aisle });
          onChange();
        }
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

function mapRowToShoppingList(row: any): ShoppingListInfo {
  return { id: row.id, name: row.name || 'Lista', createdAt: row.created_at || new Date().toISOString() };
}

/** The household's saved shopping lists, or null if they could not be fetched (e.g. no table yet) */
export async function fetchShoppingListsFromSupabase(householdId: string): Promise<ShoppingListInfo[] | null> {
  const supabase = getSupabase();
  if (!supabase || !householdId) return null;
  const { data, error } = await supabase
    .from('shopping_lists')
    .select('*')
    .eq('household_id', householdId)
    .order('created_at', { ascending: true });
  if (error) {
    console.warn('Could not fetch saved shopping lists:', error.message);
    return null;
  }
  return (data || []).map(mapRowToShoppingList);
}

export async function pushShoppingListsToSupabase(lists: ShoppingListInfo[], householdId: string) {
  const supabase = getSupabase();
  if (!supabase || !householdId || lists.length === 0) return;
  const { error } = await supabase.from('shopping_lists').upsert(
    lists.map((list) => ({
      id: list.id,
      household_id: householdId,
      name: list.name,
      created_at: list.createdAt,
      updated_at: new Date().toISOString(),
    }))
  );
  if (error) console.warn('Could not share saved shopping lists:', error.message);
}

export async function deleteShoppingListFromSupabase(listId: string) {
  const supabase = getSupabase();
  if (!supabase) return;
  const { error } = await supabase.from('shopping_lists').delete().eq('id', listId);
  if (error) console.warn('Could not delete saved shopping list:', error.message);
}

// Uses its own channel so a missing table can't break realtime for the other tables
export function subscribeToShoppingLists(householdId: string, onChange: () => void) {
  const supabase = getSupabase();
  if (!supabase || !householdId) return () => {};

  const channel = supabase
    .channel(`shopping-lists-${householdId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'shopping_lists', filter: `household_id=eq.${householdId}` },
      () => onChange()
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

export async function updateShoppingItemCommentInSupabase(item: ShoppingItem) {
  const supabase = getSupabase();
  if (!supabase) return;

  try {
    let combinedSource: string | null = null;
    const cleanSource = normalizeRecipeSource(item.recipeSource);
    if (item.comment && cleanSource) {
      combinedSource = `${cleanSource} • Kommentar: ${item.comment}`;
    } else if (item.comment) {
      combinedSource = `Kommentar: ${item.comment}`;
    } else if (cleanSource) {
      combinedSource = cleanSource;
    }

    await supabase
      .from('shopping_items')
      .update({
        recipe_source: combinedSource,
        updated_at: new Date().toISOString(),
      })
      .eq('id', item.id);
  } catch (err) {
    console.warn('Failed to update shopping item comment:', err);
  }
}

/**
 * Maps a Supabase shopping_items row to a ShoppingItem domain model
 */
export function mapRowToShoppingItem(row: any): ShoppingItem {
  let recipeSource: string | undefined = undefined;
  let comment: string | undefined = undefined;
  if (row.recipe_source) {
    if (row.recipe_source.startsWith('Kommentar: ')) {
      comment = row.recipe_source.replace(/^Kommentar:\s*/, '');
    } else if (row.recipe_source.includes(' • Kommentar: ')) {
      const parts = row.recipe_source.split(' • Kommentar: ');
      recipeSource = normalizeRecipeSource(parts[0]);
      comment = parts[1];
    } else {
      recipeSource = normalizeRecipeSource(row.recipe_source);
    }
  }

  return {
    id: row.id,
    name: row.name,
    amount: row.amount ? Number(row.amount) : null,
    unit: row.unit || '',
    aisle: getAisleOverride(row.name) ?? resolveSavedAisle(row.name, row.aisle),
    isPantryStaple: isCommonPantryStaple(row.name || ''),
    checked: Boolean(row.checked),
    recipeSource,
    comment,
    ...(row.list_id ? { listId: row.list_id } : {}),
  };
}

/**
 * Deletes a shopping item from Supabase
 */
export async function deleteShoppingItemFromSupabase(itemId: string) {
  const supabase = getSupabase();
  if (!supabase) return;

  try {
    await supabase.from('shopping_items').delete().eq('id', itemId);
  } catch (err) {
    console.warn('Failed to delete shopping item from Supabase:', err);
  }
}

/**
 * Deletes multiple shopping items from Supabase by IDs
 */
export async function deleteShoppingItemsFromSupabase(itemIds: string[]) {
  const supabase = getSupabase();
  if (!supabase || !itemIds || itemIds.length === 0) return;

  try {
    await supabase.from('shopping_items').delete().in('id', itemIds);
  } catch (err) {
    console.warn('Failed to delete shopping items from Supabase:', err);
  }
}
