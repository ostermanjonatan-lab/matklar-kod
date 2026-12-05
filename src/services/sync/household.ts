/** Households, profiles and requests to join a household, in Supabase. */
import { getSupabase } from '../supabaseClient';
import type { Recipe, MealPlanDay, ShoppingItem, Household, UserProfile, HouseholdJoinRequest } from '../../types/recipe';

/**
 * Safely upserts a profile into Supabase, retrying without optional columns if schema cache lacks them (e.g. role_title)
 */
export async function safeUpsertProfileInSupabase(profile: {
  id: string;
  household_id: string;
  display_name: string;
  avatar_emoji?: string;
  role_title?: string;
  created_at?: string;
  updated_at?: string;
}) {
  const supabase = getSupabase();
  if (!supabase) return;

  const row: Record<string, any> = {
    id: profile.id,
    household_id: profile.household_id,
    display_name: profile.display_name,
    avatar_emoji: profile.avatar_emoji || '🧑‍🍳',
    updated_at: profile.updated_at || new Date().toISOString(),
  };
  if (profile.created_at) {
    row.created_at = profile.created_at;
  }
  if (profile.role_title) {
    row.role_title = profile.role_title;
  }

  try {
    const { error } = await supabase.from('profiles').upsert(row);
    if (error) {
      if (error.code === 'PGRST204' || error.message?.includes('role_title')) {
        delete row.role_title;
        await supabase.from('profiles').upsert(row);
      } else {
        console.warn('safeUpsertProfileInSupabase error:', error);
      }
    }
  } catch (err) {
    console.warn('safeUpsertProfileInSupabase failed:', err);
  }
}

/**
 * Safely upserts a household into Supabase, retrying without creator_id if the column does not exist
 */
export async function safeUpsertHouseholdInSupabase(household: {
  id: string;
  name: string;
  join_code: string;
  creator_id?: string;
  created_at?: string;
  updated_at?: string;
}) {
  const supabase = getSupabase();
  if (!supabase) return;

  const row: Record<string, any> = {
    id: household.id,
    name: household.name,
    join_code: household.join_code,
    updated_at: household.updated_at || new Date().toISOString(),
  };
  if (household.created_at) {
    row.created_at = household.created_at;
  }
  if (household.creator_id) {
    row.creator_id = household.creator_id;
  }

  try {
    const { error } = await supabase.from('households').upsert(row);
    if (error) {
      if (error.code === 'PGRST204' || (error as any).code === '42703' || error.message?.includes('creator_id')) {
        delete row.creator_id;
        await supabase.from('households').upsert(row);
      } else {
        console.warn('safeUpsertHouseholdInSupabase error:', error);
      }
    }
  } catch (err) {
    console.warn('safeUpsertHouseholdInSupabase failed:', err);
  }
}

/**
 * Listens for approval/rejection of a specific join request
 */
export function subscribeToJoinRequestApproval(
  requestId: string,
  onStatusChange: (status: 'pending' | 'approved' | 'rejected') => void,
  householdId?: string,
  userId?: string
) {
  const supabase = getSupabase();
  if (!supabase || !requestId) return () => {};

  const channel = supabase
    .channel(`join-request-${requestId}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'household_join_requests',
        filter: `id=eq.${requestId}`,
      },
      (payload) => {
        const row = payload.new as any;
        if (row && row.status) {
          onStatusChange(row.status);
        }
      }
    );

  // If householdId is known, listen to real-time broadcast approval/rejection
  if (householdId) {
    channel
      .on('broadcast', { event: 'join_request_approved' }, (payload: any) => {
        const p = payload?.payload;
        if (p?.requestId === requestId || (userId && p?.userId === userId)) {
          onStatusChange('approved');
        }
      })
      .on('broadcast', { event: 'join_request_rejected' }, (payload: any) => {
        const p = payload?.payload;
        if (p?.requestId === requestId || (userId && p?.userId === userId)) {
          onStatusChange('rejected');
        }
      });
  }

  // Also listen to profiles changes for this user as fallback
  if (userId) {
    channel.on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'profiles',
        filter: `id=eq.${userId}`,
      },
      (payload) => {
        if (payload.eventType === 'DELETE') {
          onStatusChange('rejected');
        } else if (payload.new) {
          const p = payload.new as any;
          const isPending =
            (p.avatar_emoji && (p.avatar_emoji.startsWith('PENDING_JOIN') || p.avatar_emoji === '⏳_PENDING')) ||
            p.role_title === 'Väntar på godkännande';
          if (!isPending) {
            onStatusChange('approved');
          }
        }
      }
    );
  }

  channel.subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Fetches pending join requests for a household
 */
export async function fetchJoinRequestsFromSupabase(householdId: string): Promise<HouseholdJoinRequest[]> {
  const supabase = getSupabase();
  if (!supabase || !householdId) return [];

  const requests: HouseholdJoinRequest[] = [];
  const seenUserIds = new Set<string>();

  // 1. Try dedicated household_join_requests table first
  try {
    const { data, error } = await supabase
      .from('household_join_requests')
      .select('*')
      .eq('household_id', householdId)
      .eq('status', 'pending')
      .order('created_at', { ascending: true });

    if (!error && Array.isArray(data)) {
      for (const row of data) {
        requests.push({
          id: row.id,
          householdId: row.household_id,
          userId: row.user_id,
          displayName: row.display_name,
          status: row.status || 'pending',
          createdAt: row.created_at || new Date().toISOString(),
        });
        seenUserIds.add(row.user_id);
      }
    }
  } catch {
    // Proceed to profiles fallback
  }

  // 2. Query profiles fallback where avatar_emoji marks pending join
  try {
    const { data: pendingProfiles, error: profileErr } = await supabase
      .from('profiles')
      .select('*')
      .eq('household_id', householdId);

    if (!profileErr && Array.isArray(pendingProfiles)) {
      for (const p of pendingProfiles) {
        const isPending =
          (p.avatar_emoji && (p.avatar_emoji.startsWith('PENDING_JOIN') || p.avatar_emoji === '⏳_PENDING')) ||
          p.role_title === 'Väntar på godkännande';

        if (isPending && !seenUserIds.has(p.id)) {
          let reqId = `req-${p.id}`;
          if (p.avatar_emoji && p.avatar_emoji.startsWith('PENDING_JOIN:')) {
            reqId = p.avatar_emoji.replace('PENDING_JOIN:', '');
          }
          requests.push({
            id: reqId,
            householdId: p.household_id,
            userId: p.id,
            displayName: p.display_name,
            status: 'pending',
            createdAt: p.created_at || p.updated_at || new Date().toISOString(),
          });
          seenUserIds.add(p.id);
        }
      }
    }
  } catch (err) {
    console.warn('Error fetching pending profiles fallback:', err);
  }

  return requests;
}

/**
 * Creates a join request in Supabase
 */
export async function createJoinRequestInSupabase(req: HouseholdJoinRequest): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  // 1. Try household_join_requests table
  try {
    await supabase.from('household_join_requests').upsert({
      id: req.id,
      household_id: req.householdId,
      user_id: req.userId,
      display_name: req.displayName,
      status: req.status,
      created_at: req.createdAt,
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    // Expected if table does not exist
  }

  // 2. Resilient fallback: write into profiles table so it persists without dedicated table
  try {
    await safeUpsertProfileInSupabase({
      id: req.userId,
      household_id: req.householdId,
      display_name: req.displayName,
      avatar_emoji: `PENDING_JOIN:${req.id}`,
      role_title: 'Väntar på godkännande',
      created_at: req.createdAt,
      updated_at: new Date().toISOString(),
    });
  } catch (err) {
    console.warn('Fallback save to profiles failed:', err);
  }

  // 3. Supabase Realtime broadcast message for immediate zero-latency notification
  try {
    const ch = supabase.channel(`household-${req.householdId}`);
    ch.subscribe((status) => {
      if (status === 'SUBSCRIBED') {
        ch.send({
          type: 'broadcast',
          event: 'join_request',
          payload: req,
        }).catch(() => {});
      }
    });
  } catch (err) {
    console.warn('Realtime broadcast error:', err);
  }
}

/**
 * Updates join request status in Supabase (approved or rejected)
 */
export async function updateJoinRequestStatusInSupabase(
  requestId: string,
  status: 'approved' | 'rejected',
  meta?: { householdId?: string; userId?: string; displayName?: string }
): Promise<void> {
  const supabase = getSupabase();
  if (!supabase) return;

  // 1. Try table update
  try {
    await supabase
      .from('household_join_requests')
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq('id', requestId);
  } catch {}

  // 2. Fallback updates on profiles table
  const userId = meta?.userId || (requestId.startsWith('req-') ? requestId.replace('req-', '') : null);
  if (userId) {
    if (status === 'approved') {
      await safeUpsertProfileInSupabase({
        id: userId,
        household_id: meta?.householdId || '',
        display_name: meta?.displayName || 'Medlem',
        avatar_emoji: '🧑‍🍳',
        role_title: 'Medlem',
        updated_at: new Date().toISOString(),
      });
    } else {
      await supabase.from('profiles').delete().eq('id', userId);
    }
  }

  // 3. Broadcast status change across realtime channel
  if (meta?.householdId) {
    try {
      const channel = supabase.channel(`household-${meta.householdId}`);
      channel.subscribe((subStatus) => {
        if (subStatus === 'SUBSCRIBED') {
          channel.send({
            type: 'broadcast',
            event: status === 'approved' ? 'join_request_approved' : 'join_request_rejected',
            payload: {
              requestId,
              householdId: meta.householdId,
              userId: meta.userId,
              displayName: meta.displayName,
            },
          }).catch(() => {});
        }
      });
    } catch {}
  }
}

/**
 * Checks current status of a join request in Supabase
 */
export async function checkJoinRequestStatusInSupabase(
  requestId: string,
  userId?: string
): Promise<'pending' | 'approved' | 'rejected' | null> {
  const supabase = getSupabase();
  if (!supabase || !requestId) return null;

  // 1. Try table first
  try {
    const { data, error } = await supabase
      .from('household_join_requests')
      .select('status')
      .eq('id', requestId)
      .maybeSingle();

    if (!error && data && data.status) {
      return data.status as 'pending' | 'approved' | 'rejected';
    }
  } catch {}

  // 2. Try profiles fallback
  const targetUserId = userId || (requestId.startsWith('req-') ? requestId.replace('req-', '') : null);
  if (targetUserId) {
    try {
      const { data: profile, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', targetUserId)
        .maybeSingle();

      if (error) return null;

      if (!profile) {
        return 'rejected';
      }

      const isStillPending =
        (profile.avatar_emoji && (profile.avatar_emoji.startsWith('PENDING_JOIN') || profile.avatar_emoji === '⏳_PENDING')) ||
        profile.role_title === 'Väntar på godkännande';

      if (isStillPending) {
        return 'pending';
      }

      return 'approved';
    } catch {
      return null;
    }
  }

  return null;
}

/**
 * Deletes a join request from Supabase
 */
export async function deleteJoinRequestInSupabase(requestId: string, userId?: string): Promise<void> {
  const supabase = getSupabase();
  if (!supabase || !requestId) return;

  try {
    await supabase.from('household_join_requests').delete().eq('id', requestId);
  } catch {}

  const targetUserId = userId || (requestId.startsWith('req-') ? requestId.replace('req-', '') : null);
  if (targetUserId) {
    try {
      await supabase.from('profiles').delete().eq('id', targetUserId);
    } catch {}
  }
}

export async function findHouseholdByJoinCode(joinCode: string): Promise<{
  household?: Household;
  recipes?: Recipe[];
  mealPlan?: MealPlanDay[];
  shoppingItems?: ShoppingItem[];
} | null> {
  const supabase = getSupabase();
  if (!supabase) return null;

  try {
    const digitsOnly = joinCode.replace(/\D/g, '').slice(0, 6);
    const cleanCode = digitsOnly || joinCode.toUpperCase().trim();
    if (!cleanCode) return null;

    let { data: hhData, error: hhErr } = await supabase
      .from('households')
      .select('*')
      .eq('join_code', cleanCode)
      .maybeSingle();

    if (!hhData && cleanCode.length >= 4) {
      const fallback = await supabase
        .from('households')
        .select('*')
        .ilike('join_code', `%${cleanCode}%`)
        .maybeSingle();
      if (fallback.data) {
        hhData = fallback.data;
      }
    }

    if (!hhData) {
      if (hhErr) console.error('Error finding household by join code:', hhErr);
      return null;
    }

    // Fetch existing members from profiles sorted strictly by created_at ascending
    const { data: profilesData } = await supabase
      .from('profiles')
      .select('*')
      .eq('household_id', hhData.id)
      .order('created_at', { ascending: true });

    const sortedProfiles = (profilesData || []).slice().sort((a: any, b: any) => {
      const timeA = a.created_at ? new Date(a.created_at).getTime() : 0;
      const timeB = b.created_at ? new Date(b.created_at).getTime() : 0;
      return timeA - timeB;
    });

    const creatorId = hhData.creator_id || (sortedProfiles.length > 0 ? sortedProfiles[0].id : undefined);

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

    const household: Household = {
      id: hhData.id,
      name: hhData.name,
      joinCode: hhData.join_code,
      creatorId,
      members,
    };

    return {
      household,
      recipes: [],
      mealPlan: [],
      shoppingItems: [],
    };
  } catch (err) {
    console.error('Error finding household by join code:', err);
    return null;
  }
}
