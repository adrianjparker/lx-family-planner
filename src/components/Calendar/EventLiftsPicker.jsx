import React from 'react';
import { CarFront } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { LIFT_KINDS, memberCanDrive } from '../../../shared/eventLifts.js';

// Editor part of an event: does someone need a lift, when, and who is asked?
export default function EventLiftsPicker({
  value,
  onChange,
  members,
  startTime = '',
  endTime = '',
  allDay = false,
  disabled = false
}) {
  const { t } = useTranslation('calendar');
  const drivers = members.filter(memberCanDrive);
  const change = (kind, lift) => {
    const next = { ...value };
    if (lift) next[kind] = lift;
    else delete next[kind];
    onChange(next);
  };
  return (
    <fieldset className="event-lifts-picker" disabled={disabled}>
      <legend><CarFront size={15} /> {t('lifts.title')}</legend>
      <p>{t('lifts.hint')}</p>
      {LIFT_KINDS.map(kind => {
        const lift = value?.[kind];
        const eventTime = allDay ? '' : kind === 'dropoff' ? startTime : endTime;
        return (
          <section key={kind} className={lift ? 'is-active' : ''}>
            <label className="event-lift-toggle">
              <input
                type="checkbox"
                checked={Boolean(lift)}
                onChange={event => change(
                  kind,
                  event.target.checked ? { time: '', askIds: [] } : null
                )}
              />
              <strong>{t(`lifts.needed.${kind}`)}</strong>
            </label>
            {lift ? (
              <>
                <label className="event-lift-time">
                  <span>{t(`lifts.time.${kind}`)}</span>
                  <input
                    type="time"
                    value={lift.time || eventTime}
                    required={!allDay}
                    onChange={event => change(kind, {
                      ...lift,
                      // Unchanged times keep following the event.
                      time: event.target.value === eventTime ? '' : event.target.value
                    })}
                  />
                </label>
                <div className="event-lift-people" role="group" aria-label={t(`lifts.ask.${kind}`)}>
                  <span>{t('lifts.askWho')}</span>
                  {drivers.map(member => {
                    const selected = lift.askIds.includes(member.id);
                    return (
                      <button
                        key={member.id}
                        type="button"
                        className={selected ? 'is-selected' : ''}
                        aria-pressed={selected}
                        onClick={() => change(kind, {
                          ...lift,
                          askIds: selected
                            ? lift.askIds.filter(id => id !== member.id)
                            : [...lift.askIds, member.id]
                        })}
                      >
                        {member.name}
                      </button>
                    );
                  })}
                </div>
                {!lift.askIds.length ? (
                  <small className="event-lift-warning">{t('lifts.nobodyAsked')}</small>
                ) : null}
              </>
            ) : null}
          </section>
        );
      })}
    </fieldset>
  );
}
