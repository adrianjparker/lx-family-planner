import {
  calendarRecurrenceIsActive,
  expandCalendarEventSeries,
  normalizeCalendarRecurrence
} from './calendarRecurrence.js';

const TRASH_ICONS = {
  rest: '🗑️',
  recycling: '♻️',
  food: '🍏',
  papier: '📦',
  bio: '🍎',
  gelb: '🟡'
};

// Week intervals offered for regular bin collections.
export const TRASH_REPEAT_WEEKS = Object.freeze([1, 2, 3, 4, 6, 8]);

const MAX_EXCLUDED_DATES = 60;

export function normalizeExcludedDates(value) {
  return [...new Set(
    (Array.isArray(value) ? value : [])
      .map(entry => String(entry || ''))
      .filter(entry => /^\d{4}-\d{2}-\d{2}$/.test(entry))
  )]
    .sort()
    .slice(-MAX_EXCLUDED_DATES);
}

export function trashRepeatWeeks(record) {
  const recurrence = normalizeCalendarRecurrence(record);
  if (recurrence.recurrenceRule === 'weekly') return 1;
  if (
    recurrence.recurrenceRule === 'custom' &&
    recurrence.recurrenceUnit === 'weeks'
  ) {
    return recurrence.recurrenceInterval;
  }
  return 0;
}

export function trashRecurrenceForWeeks(weeks) {
  const interval = Number(weeks) || 0;
  return normalizeCalendarRecurrence({
    recurrenceRule: interval < 1 ? 'none' : interval === 1 ? 'weekly' : 'custom',
    recurrenceInterval: Math.max(1, interval),
    recurrenceUnit: 'weeks'
  });
}

export function trashEventIsSeries(record) {
  return calendarRecurrenceIsActive(record);
}

/**
 * Expands regular bin collections for the requested window. Every pickup keeps
 * the id of its stored series, and individually skipped dates are left out.
 */
export function expandTrashEvents(records, options = {}) {
  return (Array.isArray(records) ? records : []).flatMap(record => {
    if (!trashEventIsSeries(record)) return [record];
    const excluded = new Set(normalizeExcludedDates(record.excludedDates));
    return expandCalendarEventSeries([record], options)
      .filter(pickup => !excluded.has(pickup.date));
  });
}

export function groupTrashEventsByDate(events) {
  const groups = new Map();
  for (const item of Array.isArray(events) ? events : []) {
    const date = String(item?.date || '').slice(0, 10);
    if (!date) continue;
    if (!groups.has(date)) groups.set(date, []);
    groups.get(date).push(item);
  }
  return [...groups.entries()]
    .sort(([left], [right]) => left.localeCompare(right))
    .map(([date, items]) => ({
      date,
      items: [...items].sort((left, right) =>
        String(left?.type || '').localeCompare(String(right?.type || '')) ||
        String(left?.title || '').localeCompare(String(right?.title || ''))
      )
    }));
}

export function trashGroupIcons(group) {
  const icons = (group?.items || []).map(item =>
    TRASH_ICONS[item?.type] || TRASH_ICONS.rest
  );
  return [...new Set(icons)];
}

export function trashGroupTitle(group, titleForItem = item => item?.title || '') {
  const labels = (group?.items || [])
    .map(item => String(titleForItem(item) || '').trim())
    .filter(Boolean);
  return [...new Set(labels)].join(' · ');
}
