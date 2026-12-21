/** The household's own holidays in Supabase, one row per household. Which holidays are unticked in the filter stays on each phone. */
import { getSupabase } from '../supabaseClient';
import { isStringList } from '../../utils/holidays';

const fromRow = (row: any): string[] => (isStringList(row?.custom) ? row.custom : []);

/** The household's own holidays, null when none are saved yet, undefined when they could not be fetched (e.g. no table yet) */
export async function fetchHouseholdHolidays(householdId: string): Promise<string[] | null | undefined> {
  const supabase = getSupabase();
  if (!supabase || !householdId) return undefined;
  const { data, error } = await supabase
    .from('household_holidays')
    .select('custom')
    .eq('household_id', householdId)
    .maybeSingle();
  if (error) {
    console.warn('Could not fetch holidays:', error.message);
    return undefined;
  }
  return data ? fromRow(data) : null;
}

export async function pushHouseholdHolidays(householdId: string, custom: string[]) {
  const supabase = getSupabase();
  if (!supabase || !householdId) return;
  const { error } = await supabase.from('household_holidays').upsert({
    household_id: householdId,
    custom,
    updated_at: new Date().toISOString(),
  });
  if (error) console.warn('Could not share holidays:', error.message);
}

// Uses its own channel so a missing table can't break realtime for the other tables
export function subscribeToHouseholdHolidays(householdId: string, onChange: (custom: string[]) => void) {
  const supabase = getSupabase();
  if (!supabase || !householdId) return () => {};
  const channel = supabase
    .channel(`household-holidays-${householdId}`)
    .on(
      'postgres_changes',
      { event: '*', schema: 'public', table: 'household_holidays', filter: `household_id=eq.${householdId}` },
      (payload: any) => {
        if (payload.new && payload.new.household_id) onChange(fromRow(payload.new));
      }
    )
    .subscribe();
  return () => {
    supabase.removeChannel(channel);
  };
}
