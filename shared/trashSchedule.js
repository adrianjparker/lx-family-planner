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

// A holiday schedule pauses the regular collections of its household between
// `date` and `endDate` (inclusive) and brings its own manual pickups.
export const TRASH_OVERRIDE_TYPE = 'holiday-override';

const MAX_OVERRIDE_PICKUPS = 60;

export function trashEventIsOverride(record) {
  return record?.type === TRASH_OVERRIDE_TYPE;
}

export function normalizeOverridePickups(value) {
  return (Array.isArray(value) ? value : [])
    .filter(pickup => /^\d{4}-\d{2}-\d{2}$/.test(String(pickup?.date || '')))
    .slice(0, MAX_OVERRIDE_PICKUPS)
    .map((pickup, index) => ({
      id: String(pickup.id || `p${index + 1}`).slice(0, 60),
      type: String(pickup.type || 'rest').slice(0, 40),
      title: String(pickup.title || '').trim().slice(0, 240),
      date: pickup.date
    }));
}

const householdOf = record => record?.household || 'familie';

function overridePickups(override) {
  return normalizeOverridePickups(override.pickups).map(pickup => ({
    ...pickup,
    id: `${override.id}-${pickup.id}`,
    overrideId: override.id,
    overridePickupId: pickup.id,
    household: householdOf(override),
    reminders: override.reminders
  }));
}

/**
 * Expands regular bin collections for the requested window. Every pickup keeps
 * the id of its stored series. Individually skipped dates and dates inside a
 * holiday schedule are left out; the holiday's own pickups are added instead.
 */
export function expandTrashEvents(records, options = {}) {
  const source = Array.isArray(records) ? records : [];
  const overrides = source.filter(trashEventIsOverride);
  return source.flatMap(record => {
    if (trashEventIsOverride(record)) return overridePickups(record);
    if (!trashEventIsSeries(record)) return [record];
    const excluded = new Set(normalizeExcludedDates(record.excludedDates));
    const paused = date => overrides.some(override =>
      householdOf(override) === householdOf(record) &&
      date >= override.date &&
      date <= override.endDate
    );
    return expandCalendarEventSeries([record], options)
      .filter(pickup => !excluded.has(pickup.date) && !paused(pickup.date));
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
