import { eventAudienceIds, eventLastDate } from './calendarAudience.js';
import {
  calendarRecurrenceIsActive,
  expandCalendarEventSeries
} from './calendarRecurrence.js';

// Lifts belong to an event: someone brings a person there (dropoff) and
// someone collects them (pickup). Both are asked for and confirmed separately.
export const LIFT_KINDS = Object.freeze(['dropoff', 'pickup']);

const LIFT_MINUTES = 30;
const LIFT_ID_PREFIX = 'lift-';

function shiftDate(value, days) {
  const date = new Date(`${value}T12:00:00`);
  date.setDate(date.getDate() + days);
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0')
  ].join('-');
}

function validTime(value) {
  return /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(String(value || ''));
}

export function memberCanDrive(member) {
  return Boolean(member) && !member.isManaged &&
    !['pet', 'wall', 'child'].includes(member.role);
}

/**
 * Who needs the lift. Whoever creates an event is often on it as well, so
 * people who can drive are only named when nobody else takes part.
 */
export function liftPassengers(event, members) {
  const audience = new Set(eventAudienceIds(event));
  const attending = members.filter(member => audience.has(member.id));
  const passengers = attending.filter(member => !memberCanDrive(member));
  return passengers.length ? passengers : attending;
}

export function normalizeLifts(value, allowedMemberIds = null) {
  const lifts = {};
  for (const kind of LIFT_KINDS) {
    const lift = value?.[kind];
    if (!lift || typeof lift !== 'object') continue;
    lifts[kind] = {
      time: validTime(lift.time) ? lift.time : '',
      askIds: [...new Set(
        (Array.isArray(lift.askIds) ? lift.askIds : []).map(String)
      )].filter(id => !allowedMemberIds || allowedMemberIds.includes(id))
    };
  }
  return lifts;
}

export function eventHasLifts(event) {
  return LIFT_KINDS.some(kind => Boolean(event?.lifts?.[kind]));
}

export function eventRepeats(event) {
  return Boolean(event?.icsSource) || calendarRecurrenceIsActive(event);
}

export function liftDriverId(event, date, kind) {
  const answer = event?.liftAnswers?.[date]?.[kind];
  if (answer && Object.hasOwn(answer, 'memberId')) return answer.memberId || '';
  return event?.liftDefaults?.[kind] || '';
}

export function liftDeclinedIds(event, date, kind) {
  return event?.liftAnswers?.[date]?.[kind]?.declinedIds || [];
}

export function liftTime(event, kind) {
  return event?.lifts?.[kind]?.time ||
    (event?.allDay ? '' : (kind === 'dropoff' ? event?.time : event?.endTime) || '');
}

function liftDate(occurrence, kind) {
  return kind === 'pickup' ? eventLastDate(occurrence) : occurrence.date;
}

// Applies one answer and returns the changed lift fields of the stored event.
export function applyLiftAnswer(event, { date, kind, memberId, answer, everyTime = false }) {
  const defaults = { ...(event.liftDefaults || {}) };
  const answers = { ...(event.liftAnswers || {}) };
  const day = { ...(answers[date] || {}) };
  const declinedIds = liftDeclinedIds(event, date, kind);
  const driverId = liftDriverId(event, date, kind);
  if (answer === 'yes') {
    if (everyTime) {
      defaults[kind] = memberId;
      delete day[kind];
    } else {
      day[kind] = {
        memberId,
        declinedIds: declinedIds.filter(id => id !== memberId)
      };
    }
  } else if (answer === 'withdraw') {
    if (everyTime) delete defaults[kind];
    day[kind] = {
      memberId: '',
      declinedIds: [...new Set([...declinedIds, driverId].filter(Boolean))]
    };
  } else {
    day[kind] = {
      ...(day[kind] || {}),
      declinedIds: [...new Set([...declinedIds, memberId])]
    };
  }
  if (Object.keys(day).length) answers[date] = day;
  else delete answers[date];
  return { liftDefaults: defaults, liftAnswers: answers };
}

// Forgets answers of lifts that are no longer needed and of dates long past.
export function pruneLiftState(event, today) {
  const oldest = shiftDate(today, -30);
  const wanted = kinds => Object.fromEntries(
    Object.entries(kinds || {}).filter(([kind]) => event?.lifts?.[kind])
  );
  return {
    liftDefaults: wanted(event.liftDefaults),
    liftAnswers: Object.fromEntries(
      Object.entries(event.liftAnswers || {})
        .filter(([date]) => date >= oldest)
        .map(([date, kinds]) => [date, wanted(kinds)])
        .filter(([, kinds]) => Object.keys(kinds).length)
    )
  };
}

export function liftOccurrences(event, { from, to }) {
  if (!eventHasLifts(event) || event.sharedEventId) return [];
  if (!eventRepeats(event)) return event.date >= from ? [event] : [];
  return expandCalendarEventSeries([event], { rangeStart: from, rangeEnd: to })
    .filter(occurrence => occurrence.date >= from && occurrence.date <= to);
}

// Open requests for upcoming events, nearest first. Repeating events only
// look two weeks ahead so that a weekly club does not flood the list.
export function openLiftRequests(events, { memberId = '', memberIds = null, today, days = 14 }) {
  const to = shiftDate(today, days);
  return (Array.isArray(events) ? events : [])
    .filter(event => eventHasLifts(event) && !event.sharedEventId && event.date >= today)
    .filter(event => !(event.seriesId || eventRepeats(event)) || event.date <= to)
    .flatMap(event => LIFT_KINDS
      .filter(kind => event.lifts[kind])
      .filter(kind => {
        const driverId = liftDriverId(event, event.date, kind);
        return !driverId || (memberIds && !memberIds.includes(driverId));
      })
      .filter(kind => !memberId || (
        event.lifts[kind].askIds.includes(memberId) &&
        !liftDeclinedIds(event, event.date, kind).includes(memberId)
      ))
      .map(kind => ({ event, date: event.date, kind, time: liftTime(event, kind) })))
    .sort((left, right) =>
      `${left.date}T${left.time}`.localeCompare(`${right.date}T${right.time}`)
    );
}

export function liftEventId(eventId, date, kind) {
  return `${LIFT_ID_PREFIX}${eventId}-${date}-${kind}`;
}

/** Calendar entries for the people who confirmed a lift. */
export function confirmedLiftEvents(event, { memberIds, from, to, titleFor }) {
  return liftOccurrences(event, { from, to }).flatMap(occurrence =>
    LIFT_KINDS
      .filter(kind => event.lifts[kind])
      .map(kind => {
        const driverId = liftDriverId(event, occurrence.date, kind);
        if (!driverId || !memberIds.includes(driverId)) return null;
        const time = liftTime(event, kind);
        const [hours, minutes] = (time || '0:0').split(':').map(Number);
        const end = hours * 60 + minutes + LIFT_MINUTES;
        return {
          id: liftEventId(event.id, occurrence.date, kind),
          title: titleFor(kind, event),
          date: liftDate(occurrence, kind),
          time,
          endDate: '',
          endTime: time && end < 1_440
            ? `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`
            : '',
          allDay: !time,
          memberId: driverId,
          memberIds: [driverId],
          location: event.location || '',
          household: event.household || 'familie',
          liftFor: { eventId: event.id, date: occurrence.date, kind }
        };
      })
      .filter(Boolean)
  );
}

export const LIFT_EVENT_FIELDS = Object.freeze([
  'title', 'date', 'time', 'endTime', 'allDay', 'memberId', 'location', 'household'
]);

export function liftEventDiffers(before, after) {
  return LIFT_EVENT_FIELDS.some(key => (before?.[key] ?? '') !== (after?.[key] ?? ''));
}

export function shiftLiftDate(date, days) {
  return shiftDate(date, days);
}
