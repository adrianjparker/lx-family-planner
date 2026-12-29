import React, { useState } from 'react';
import { CarFront, Check, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import {
  eventRepeats,
  LIFT_KINDS,
  liftDeclinedIds,
  liftDriverId,
  liftPassengers,
  liftTime,
  memberCanDrive,
  openLiftRequests
} from '../../../shared/eventLifts.js';
import { useFamily } from '../../context/FamilyContext';
import { canManageFamily } from '../../constants/roles';
import { formatDate } from '../../utils/formatting';

function firstName(member) {
  return String(member?.name || '').split(' ')[0];
}

function sourceId(event) {
  return event.seriesId || event.id;
}

function LiftAnswer({ event, kind, date, driver }) {
  const { t } = useTranslation('calendar');
  const { activeMember, answerLift } = useFamily();
  const [everyTime, setEveryTime] = useState(false);
  const [busy, setBusy] = useState(false);
  const mine = driver?.id === activeMember?.id;
  const adult = canManageFamily(activeMember);
  const asked = event.lifts[kind].askIds.includes(activeMember?.id);
  const declined = liftDeclinedIds(event, date, kind).includes(activeMember?.id);
  if (!memberCanDrive(activeMember) || !(adult || asked) || (driver && !mine && !adult)) {
    return null;
  }
  const send = async answer => {
    setBusy(true);
    try {
      await answerLift(sourceId(event), { kind, date, answer, everyTime });
    } finally {
      setBusy(false);
    }
  };
  return (
    <span className="event-lift-answer">
      {event.seriesId || eventRepeats(event) ? (
        <label>
          <input
            type="checkbox"
            checked={everyTime}
            onChange={change => setEveryTime(change.target.checked)}
          />
          {t('lifts.everyTime')}
        </label>
      ) : null}
      {driver ? (
        <button type="button" disabled={busy} onClick={() => void send('withdraw')}>
          <X size={14} /> {mine ? t('lifts.withdraw') : t('lifts.reopen')}
        </button>
      ) : (
        <>
          <button
            type="button"
            className="is-yes"
            disabled={busy}
            onClick={() => void send('yes')}
          >
            <Check size={14} /> {t('lifts.yes')}
          </button>
          {asked && !declined ? (
            <button type="button" disabled={busy} onClick={() => void send('no')}>
              <X size={14} /> {t('lifts.no')}
            </button>
          ) : null}
        </>
      )}
    </span>
  );
}

/** Shows who drops off and collects for one event on one day. */
export default function EventLifts({ event, withAnswers = false }) {
  const { t } = useTranslation('calendar');
  const { events, members } = useFamily();
  const link = event?.liftFor;
  const date = link?.date || event?.date;
  // Always read the live event: an open dialog only holds a snapshot.
  const source = events.find(entry =>
    entry.date === date && sourceId(entry) === (link?.eventId || sourceId(event))
  );
  if (!source || source.sharedEventId) return null;
  const kinds = LIFT_KINDS.filter(kind =>
    source.lifts?.[kind] && (!link || link.kind === kind)
  );
  if (!kinds.length) return null;
  return (
    <ul className="event-lifts">
      {kinds.map(kind => {
        const driver = members.find(member =>
          member.id === liftDriverId(source, date, kind) && memberCanDrive(member)
        );
        const declinedIds = liftDeclinedIds(source, date, kind);
        const waiting = members.filter(member =>
          source.lifts[kind].askIds.includes(member.id) &&
          !declinedIds.includes(member.id)
        );
        return (
          <li key={kind} className={driver ? 'is-confirmed' : 'is-open'}>
            <CarFront size={14} />
            <span>
              <strong>{t(`lifts.kinds.${kind}`)}</strong>{' '}
              {liftTime(source, kind)}{liftTime(source, kind) ? ': ' : ''}
              {driver
                ? firstName(driver)
                : waiting.length
                  ? t('lifts.waitingFor', { names: waiting.map(firstName).join(', ') })
                  : t('lifts.nobodyYet')}
            </span>
            {withAnswers ? (
              <LiftAnswer event={source} kind={kind} date={date} driver={driver} />
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}

/** Messages on the hub: open lift requests for the signed-in person. */
export function LiftRequests() {
  const { t } = useTranslation('calendar');
  const { activeMember, events, members } = useFamily();
  if (!memberCanDrive(activeMember)) return null;
  const now = new Date();
  const today = [
    now.getFullYear(),
    String(now.getMonth() + 1).padStart(2, '0'),
    String(now.getDate()).padStart(2, '0')
  ].join('-');
  const requests = openLiftRequests(events, {
    memberId: activeMember.id,
    memberIds: members.filter(memberCanDrive).map(member => member.id),
    today
  });
  if (!requests.length) return null;
  return (
    <section className="lift-requests" aria-labelledby="lift-requests-title">
      <h2 id="lift-requests-title"><CarFront size={18} /> {t('lifts.requestsTitle')}</h2>
      <ul>
        {requests.map(({ event, date, kind, time }) => {
          const names = liftPassengers(event, members)
            .map(firstName)
            .join(', ');
          return (
            <li key={`${event.id}-${date}-${kind}`}>
              <span>
                <strong>
                  {names
                    ? t(`lifts.question.${kind}`, { name: names })
                    : t(`lifts.questionGeneral.${kind}`)}
                </strong>
                <small>
                  {[
                    event.title,
                    formatDate(`${date}T12:00:00`, {
                      weekday: 'short', day: 'numeric', month: 'short'
                    }),
                    time,
                    event.location
                  ].filter(Boolean).join(' · ')}
                </small>
              </span>
              <LiftAnswer event={event} kind={kind} date={date} driver={null} />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
