import {
  eventAudienceIds,
  eventIsForEveryone,
  eventLastDate
} from './calendarAudience.js';

// Hours in which a meal usually happens. Stored meal names stay German.
export const MEAL_WINDOWS = Object.freeze({
  Mittagessen: Object.freeze({ start: '12:00', end: '14:00' }),
  Abendessen: Object.freeze({ start: '17:00', end: '20:00' })
});

const DEFAULT_DURATION_MINUTES = 60;

export function mealDateFor(weekStart, dayIndex) {
  const date = new Date(`${weekStart}T12:00:00`);
  date.setDate(date.getDate() + Number(dayIndex || 0));
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
}

function timestamp(date, time) {
  return new Date(`${date}T${time}:00`).getTime();
}

function validTime(value) {
  return /^\d{2}:\d{2}$/.test(String(value || ''));
}

export function eventOverlapsMeal(event, date, mealType) {
  const window = MEAL_WINDOWS[mealType];
  const eventDate = String(event?.date || '').slice(0, 10);
  if (!window || !eventDate) return false;
  if (event.allDay || !validTime(event.time)) {
    return eventDate <= date && eventLastDate(event) >= date;
  }
  const start = timestamp(eventDate, event.time);
  const endDate = String(event.endDate || eventDate).slice(0, 10);
  const end = validTime(event.endTime)
    ? timestamp(endDate, event.endTime)
    : start + DEFAULT_DURATION_MINUTES * 60_000;
  return start < timestamp(date, window.end) && end > timestamp(date, window.start);
}

/**
 * Finds appointments that clash with a meal. Family-wide all-day entries such
 * as birthdays or school holidays say nothing about who is at the table.
 */
export function mealConflicts({ events, members, date, mealType }) {
  const clashing = (Array.isArray(events) ? events : [])
    .filter(event => !event.isBirthday && eventOverlapsMeal(event, date, mealType));
  const away = (Array.isArray(members) ? members : [])
    .map(member => ({
      member,
      events: clashing.filter(event => eventAudienceIds(event).includes(member.id))
    }))
    .filter(entry => entry.events.length);
  return {
    away,
    family: clashing.filter(event =>
      eventIsForEveryone(event) && !event.allDay && validTime(event.time)
    )
  };
}
