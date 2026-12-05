/** Changes told to the app's other tabs on the same device. */
import type { Recipe, MealPlanDay, ShoppingItem, ShoppingListInfo, UserProfile, PantryItem, HouseholdJoinRequest } from '../../types/recipe';

export type SyncMessageType =
  | { type: 'RECIPE_UPDATE'; payload: Recipe }
  | { type: 'RECIPE_DELETE'; payload: { id: string } }
  | { type: 'RECIPES_SYNC'; payload: Recipe[] }
  | { type: 'MEALPLAN_UPDATE'; payload: MealPlanDay[] }
  | { type: 'SHOPPING_UPDATE'; payload: ShoppingItem[] }
  | { type: 'SHOPPING_LISTS_UPDATE'; payload: ShoppingListInfo[] }
  | { type: 'PANTRY_UPDATE'; payload: PantryItem[] }
  | { type: 'HOUSEHOLD_UPDATE'; payload: { id: string; name: string; joinCode: string; creatorId?: string; members?: UserProfile[] } }
  | { type: 'JOIN_REQUEST'; payload: HouseholdJoinRequest }
  | { type: 'JOIN_REQUEST_APPROVED'; payload: { requestId: string; householdId: string; userId: string; displayName: string; user?: UserProfile } }
  | { type: 'JOIN_REQUEST_REJECTED'; payload: { requestId: string; householdId: string; userId?: string } };

// Local broadcast channel for multi-tab / device instant sync
const localChannel = typeof window !== 'undefined' && 'BroadcastChannel' in window
  ? new BroadcastChannel('receptapp_realtime_sync')
  : null;

export function broadcastLocalChange(msg: SyncMessageType) {
  try {
    localChannel?.postMessage(msg);
  } catch (e) {
    console.warn('BroadcastChannel error:', e);
  }
}

export function subscribeToLocalChanges(onMessage: (msg: SyncMessageType) => void) {
  if (!localChannel) return () => {};

  const handler = (event: MessageEvent<SyncMessageType>) => {
    if (event.data) {
      onMessage(event.data);
    }
  };

  localChannel.addEventListener('message', handler);
  return () => {
    localChannel.removeEventListener('message', handler);
  };
}
