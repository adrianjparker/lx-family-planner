import React from 'react';
import { useTranslation } from 'react-i18next';
import { CalendarClock, UserX } from 'lucide-react';

function eventTime(event, t) {
  if (event.allDay || !event.time) return t('attendance.allDay');
  return event.endTime ? `${event.time}–${event.endTime}` : event.time;
}

// Warns while planning when someone has an appointment around a meal.
export default function MealAttendance({ conflicts }) {
  const { t } = useTranslation('meals');
  if (!conflicts.away.length && !conflicts.family.length) return null;
  return (
    <ul className="meal-attendance">
      {conflicts.away.map(({ member, events }) => (
        <li key={member.id}>
          <UserX size={14} />
          <span>
            <strong>{t('attendance.away', { name: String(member.name || '').split(' ')[0] })}</strong>{' '}
            {events.map(event => `${event.title} (${eventTime(event, t)})`).join(', ')}
          </span>
        </li>
      ))}
      {conflicts.family.map(event => (
        <li key={`${event.id}-${event.date}`} className="is-family">
          <CalendarClock size={14} />
          <span>
            <strong>{t('attendance.family')}</strong>{' '}
            {event.title} ({eventTime(event, t)})
          </span>
        </li>
      ))}
    </ul>
  );
}
