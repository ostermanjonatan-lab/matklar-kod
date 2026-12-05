import { addDaysISO, dayNameForDate, formatDayMonth, todayISO } from '../../../utils/mealPlanDates';

/** "I dag", "I morgon" or "Lördag 7 nov" */
export function upcomingDayLabel(dateStr: string): string {
  const today = todayISO();
  if (dateStr === today) return 'I dag';
  if (dateStr === addDaysISO(today, 1)) return 'I morgon';
  return `${dayNameForDate(dateStr)} ${formatDayMonth(dateStr)}`;
}
