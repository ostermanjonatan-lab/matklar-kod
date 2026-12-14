import { cleanDinnerExtras } from '../utils/dinnerExtras';
import { getSupabase } from './supabaseClient';
import type { Recipe, MealPlanDay, ShoppingItem, Household, UserProfile } from '../types/recipe';
import { normalizeIngredientKey, addShoppingAmounts } from '../utils/shoppingAggregator';
import { mapRowToRecipe } from './sync/recipes';
import { servingsFromRow, cleanSubcategories, dateFromMealPlanRowId, migrateLegacyMealPlanRows } from './sync/mealPlan';
import { mapRowToShoppingItem, deleteShoppingItemsFromSupabase } from './sync/shopping';
export { broadcastLocalChange, subscribeToLocalChanges } from './sync/localChannel';
export type { SyncMessageType } from './sync/localChannel';
export { mapRowToRecipe, pushRecipeToSupabase, deleteRecipeFromSupabase } from './sync/recipes';
export { pushMealPlanToSupabase } from './sync/mealPlan';
export { pushShoppingItemsToSupabase, updateShoppingItemCheckedInSupabase, updateShoppingItemAisleInSupabase, pushAisleOverrideToSupabase, syncAisleOverridesWithSupabase, subscribeToAisleOverrides, fetchShoppingListsFromSupabase, pushShoppingListsToSupabase, deleteShoppingListFromSupabase, subscribeToShoppingLists, updateShoppingItemCommentInSupabase, mapRowToShoppingItem, deleteShoppingItemFromSupabase, deleteShoppingItemsFromSupabase } from './sync/shopping';
export { safeUpsertProfileInSupabase, safeUpsertHouseholdInSupabase, subscribeToJoinRequestApproval, fetchJoinRequestsFromSupabase, createJoinRequestInSupabase, updateJoinRequestStatusInSupabase, checkJoinRequestStatusInSupabase, deleteJoinRequestInSupabase, findHouseholdByJoinCode } from './sync/household';

/**
 * Fetches all household data from Supabase on connect or mount
 */
export async function fetchHouseholdDataFromSupabase(householdId: string): Promise<{
  household?: Household;
  recipes?: Recipe[];
  mealPlan?: MealPlanDay[];
  shoppingItems?: ShoppingItem[];
}> {
  const supabase = getSupabase();
  if (!supabase || !householdId) return {};

  try {
    const [hhRes, profilesRes, recipesRes, mealPlansRes, shoppingRes] = await Promise.all([
      supabase.from('households').select('*').eq('id', householdId).maybeSingle(),
      supabase.from('profiles').select('*').eq('household_id', householdId).order('created_at', { ascending: true }),
      supabase.from('recipes').select('*').eq('household_id', householdId).order('created_at', { ascending: false }),
      supabase.from('meal_plans').select('*').eq('household_id', householdId),
      supabase.from('shopping_items').select('*').eq('household_id', householdId),
    ]);

    const result: {
      household?: Household;
      recipes?: Recipe[];
      mealPlan?: MealPlanDay[];
      shoppingItems?: ShoppingItem[];
    } = {};

    if (hhRes.data) {
      // Filter out pending join applicants so they do not show up as household members before approval
      const activeProfiles = (profilesRes.data || []).filter((p: any) => {
        const isPending =
          (p.avatar_emoji && (p.avatar_emoji.startsWith('PENDING_JOIN') || p.avatar_emoji === '⏳_PENDING')) ||
          p.role_title === 'Väntar på godkännande';
        return !isPending;
      });

      // Sort profiles strictly by created_at ascending to guarantee the earliest creator is index 0
      const sortedProfiles = activeProfiles.slice().sort((a: any, b: any) => {
        const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
        const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
        return timeA - timeB;
      });

      const creatorId = hhRes.data.creator_id || (sortedProfiles.length > 0 ? sortedProfiles[0].id : undefined);

      const members: UserProfile[] = sortedProfiles.map((p: any) => {
        const isCreator = Boolean(creatorId && p.id === creatorId);
        return {
          id: p.id,
          displayName: p.display_name,
          initials: (p.display_name || 'M').charAt(0).toUpperCase(),
          roleTitle: isCreator ? 'Admin' : (p.role_title && p.role_title !== 'Admin' ? p.role_title : 'Medlem'),
          isAdmin: isCreator,
        };
      });

      result.household = {
        id: hhRes.data.id,
        name: hhRes.data.name,
        joinCode: hhRes.data.join_code,
        creatorId,
        members,
      };
    }

    if (recipesRes.data) {
      result.recipes = recipesRes.data.map(mapRowToRecipe);
    }

    if (mealPlansRes.data && mealPlansRes.data.length > 0) {
      const dated: MealPlanDay[] = mealPlansRes.data
        .filter((row: any) => dateFromMealPlanRowId(row.id))
        .map((row: any) => ({
          dayName: row.day_name,
          dateStr: dateFromMealPlanRowId(row.id) as string,
          lunchRecipeId: row.lunch_recipe_id || null,
          dinnerRecipeId: row.dinner_recipe_id || null,
          customLunch: row.custom_lunch || '',
          customDinner: row.custom_dinner || '',
          // Missing when the column is not there yet (or the row was saved before it), and then
          // this device's own are kept, see keepLocalPlanFields
          dinnerServings: servingsFromRow(row.dinner_servings),
          lunchServings: servingsFromRow(row.lunch_servings),
          dinnerExtras: 'dinner_extras' in row ? cleanDinnerExtras(row.dinner_extras) : undefined,
          customLunchSubcategories: 'custom_lunch_subcategories' in row ? cleanSubcategories(row.custom_lunch_subcategories) : undefined,
          customDinnerSubcategories: 'custom_dinner_subcategories' in row ? cleanSubcategories(row.custom_dinner_subcategories) : undefined,
        }));
      const migrated = await migrateLegacyMealPlanRows(householdId, mealPlansRes.data);
      result.mealPlan = [...dated, ...migrated];
    }

    if (shoppingRes.data && shoppingRes.data.length > 0) {
      const seen = new Map<string, ShoppingItem>();
      const duplicateIdsToDelete: string[] = [];
      const deduplicated: ShoppingItem[] = [];

      for (const row of shoppingRes.data) {
        const item = mapRowToShoppingItem(row);

        const key = `${item.listId || ''}|${normalizeIngredientKey(item.name, item.unit)}`;
        if (seen.has(key)) {
          // Preexisting duplicate in Supabase from prior sessions: merge amounts & remove duplicate ID
          const existing = seen.get(key)!;
          const sum = addShoppingAmounts(existing, item);
          existing.amount = sum.amount;
          existing.unit = sum.unit;
          if (!existing.comment && item.comment) {
            existing.comment = item.comment;
          }
          duplicateIdsToDelete.push(item.id);
        } else {
          seen.set(key, item);
          deduplicated.push(item);
        }
      }

      if (duplicateIdsToDelete.length > 0) {
        deleteShoppingItemsFromSupabase(duplicateIdsToDelete);
      }

      result.shoppingItems = deduplicated;
    }

    return result;
  } catch (err) {
    console.warn('Error fetching household data from Supabase:', err);
    return {};
  }
}

/** The open channel for each household, so a tick can be sent straight to the others */
const householdChannels = new Map<string, ReturnType<NonNullable<ReturnType<typeof getSupabase>>['channel']>>();

/**
 * Tells the others in the household at once that an item was ticked or unticked. The database
 * also reports the change, but this arrives faster and still works if the database's own
 * notices are not set up or have stopped.
 */
export function broadcastShoppingChecked(householdId: string, id: string, checked: boolean) {
  const channel = householdChannels.get(householdId);
  if (!channel) return;
  channel
    .send({ type: 'broadcast', event: 'shopping_checked', payload: { id, checked } })
    .catch(() => {
      // The database update still reaches them
    });
}

export function subscribeToSupabaseRealtime(
  householdId: string,
  callbacks: {
    onRecipeChange?: (payload: any) => void;
    onMealPlanChange?: (payload: any) => void;
    onShoppingChange?: (payload: any) => void;
    /** Another phone ticked or unticked an item */
    onShoppingChecked?: (id: string, checked: boolean) => void;
    onJoinRequestChange?: (payload: any) => void;
    onProfileChange?: (payload: any) => void;
    onHouseholdChange?: (payload: any) => void;
    /** The connection came back after being lost: changes may have been missed */
    onReconnect?: () => void;
  }
) {
  const supabase = getSupabase();
  if (!supabase || !householdId) return () => {};

  let wasConnected = false;
  let lost = false;
  const channel = supabase
    .channel(`household-${householdId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'recipes',
        filter: `household_id=eq.${householdId}`,
      },
      (payload) => {
        callbacks.onRecipeChange?.(payload);
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'meal_plans',
        filter: `household_id=eq.${householdId}`,
      },
      (payload) => {
        callbacks.onMealPlanChange?.(payload);
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'shopping_items',
        filter: `household_id=eq.${householdId}`,
      },
      (payload) => {
        callbacks.onShoppingChange?.(payload);
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'household_join_requests',
        filter: `household_id=eq.${householdId}`,
      },
      (payload) => {
        callbacks.onJoinRequestChange?.(payload);
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'profiles',
        filter: `household_id=eq.${householdId}`,
      },
      (payload) => {
        callbacks.onProfileChange?.(payload);
        callbacks.onJoinRequestChange?.(payload);
      }
    )
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'households',
        filter: `id=eq.${householdId}`,
      },
      (payload) => {
        callbacks.onHouseholdChange?.(payload);
      }
    )
    .on('broadcast', { event: 'join_request' }, (payload) => {
      callbacks.onJoinRequestChange?.(payload);
    })
    .on('broadcast', { event: 'join_request_approved' }, (payload) => {
      callbacks.onProfileChange?.(payload);
      callbacks.onHouseholdChange?.(payload);
      callbacks.onJoinRequestChange?.(payload);
    })
    .on('broadcast', { event: 'join_request_rejected' }, (payload) => {
      callbacks.onProfileChange?.(payload);
      callbacks.onJoinRequestChange?.(payload);
    })
    .on('broadcast', { event: 'shopping_checked' }, (message) => {
      const data = message?.payload;
      if (data && typeof data.id === 'string' && typeof data.checked === 'boolean') {
        callbacks.onShoppingChecked?.(data.id, data.checked);
      }
    })
    .subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        if (wasConnected && lost) callbacks.onReconnect?.();
        wasConnected = true;
        lost = false;
      } else if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
        lost = true;
      }
    });
  householdChannels.set(householdId, channel);

  return () => {
    if (householdChannels.get(householdId) === channel) householdChannels.delete(householdId);
    supabase.removeChannel(channel);
  };
}
