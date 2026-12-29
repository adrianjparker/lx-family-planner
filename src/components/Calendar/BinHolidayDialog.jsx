import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { CopyPlus, Plus, Trash2, X } from 'lucide-react';
import {
  normalizeTrashReminders,
  TRASH_DEFAULT_REMINDERS
} from '../../../shared/eventReminders.js';
import { expandTrashEvents, TRASH_OVERRIDE_TYPE } from '../../../shared/trashSchedule.js';
import { useViewportScrollLock } from '../../hooks/useViewportScrollLock';
import EventReminderPicker from './EventReminderPicker';

let rowCounter = 0;
const rowId = () => `p${Date.now()}-${rowCounter += 1}`;

export default function BinHolidayDialog({
  override,
  series,
  types,
  defaultDate,
  onClose,
  onSave
}) {
  const { t } = useTranslation('calendar');
  const [title, setTitle] = useState(override?.title || t('trash.holiday.defaultName'));
  const [from, setFrom] = useState(override?.date || defaultDate);
  const [to, setTo] = useState(override?.endDate || '');
  const [pickups, setPickups] = useState(override?.pickups || []);
  const [reminders, setReminders] = useState(
    override
      ? normalizeTrashReminders(override.reminders)
      : [...TRASH_DEFAULT_REMINDERS]
  );
  const [saving, setSaving] = useState(false);
  useViewportScrollLock(true);

  // A family's own bin name wins over the generic label of the waste type.
  const titleForType = type =>
    series.find(item => item.type === type)?.title || t(`trash.types.${type}`);

  const pausedPickups = useMemo(
    () => from && to && from <= to
      ? expandTrashEvents(series, { rangeStart: from, rangeEnd: to })
          .sort((left, right) => left.date.localeCompare(right.date))
      : [],
    [from, series, to]
  );

  const changePickup = (id, changes) => setPickups(previous =>
    previous.map(pickup => pickup.id === id ? { ...pickup, ...changes } : pickup)
  );

  const addPickup = () => {
    const type = series[0]?.type || types[0].id;
    setPickups(previous => [
      ...previous,
      { id: rowId(), type, title: titleForType(type), date: from }
    ]);
  };

  const copyRegularPickups = () => setPickups(previous => [
    ...previous,
    ...pausedPickups
      .filter(regular => !previous.some(pickup =>
        pickup.type === regular.type && pickup.date === regular.date
      ))
      .map(({ type, title: pickupTitle, date }) => ({
        id: rowId(), type, title: pickupTitle, date
      }))
  ]);

  const submit = async event => {
    event.preventDefault();
    setSaving(true);
    try {
      const result = await onSave({
        title,
        type: TRASH_OVERRIDE_TYPE,
        date: from,
        endDate: to,
        pickups,
        reminders
      });
      if (result) onClose();
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="modal-backdrop" onClick={onClose}>
      <div
        className="modal-card trash-add-dialog"
        onClick={event => event.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-labelledby="trash-holiday-title"
      >
        <div className="card-header">
          <div>
            <span className="trash-dialog-eyebrow">{t('trash.holiday.kicker')}</span>
            <h2 className="card-title" id="trash-holiday-title">
              {override ? t('trash.holiday.edit') : t('trash.holiday.add')}
            </h2>
          </div>
          <button
            type="button"
            className="icon-circle-btn"
            onClick={onClose}
            aria-label={t('common:actions.close')}
          >
            <X size={20} />
          </button>
        </div>

        <form onSubmit={submit}>
          <p className="trash-repeat-hint">{t('trash.holiday.hint')}</p>
          <div className="form-group">
            <label className="form-label" htmlFor="trash-holiday-name">
              {t('trash.dialog.nameLabel')}
            </label>
            <input
              id="trash-holiday-name"
              className="form-input"
              value={title}
              onChange={event => setTitle(event.target.value)}
              maxLength={240}
              required
            />
          </div>
          <div className="trash-holiday-range">
            <div className="form-group">
              <label className="form-label" htmlFor="trash-holiday-from">
                {t('trash.holiday.from')}
              </label>
              <input
                id="trash-holiday-from"
                type="date"
                className="form-input"
                value={from}
                onChange={event => setFrom(event.target.value)}
                required
              />
            </div>
            <div className="form-group">
              <label className="form-label" htmlFor="trash-holiday-to">
                {t('trash.holiday.to')}
              </label>
              <input
                id="trash-holiday-to"
                type="date"
                className="form-input"
                min={from}
                value={to}
                onChange={event => setTo(event.target.value)}
                required
              />
            </div>
          </div>

          <div className="form-group">
            <span className="form-label">{t('trash.holiday.pickups')}</span>
            {pickups.length ? (
              <div className="trash-holiday-pickups">
                {pickups.map(pickup => (
                  <div className="trash-holiday-pickup" key={pickup.id}>
                    <select
                      className="form-select"
                      value={pickup.type}
                      onChange={event => changePickup(pickup.id, {
                        type: event.target.value,
                        title: titleForType(event.target.value)
                      })}
                      aria-label={t('trash.dialog.typeLabel')}
                    >
                      {types.map(type => (
                        <option key={type.id} value={type.id}>
                          {type.icon} {titleForType(type.id)}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      className="form-input"
                      value={pickup.date}
                      onChange={event => changePickup(pickup.id, {
                        date: event.target.value
                      })}
                      aria-label={t('trash.dialog.dateLabel')}
                      required
                    />
                    <button
                      type="button"
                      className="icon-circle-btn trash-delete-button"
                      onClick={() => setPickups(previous =>
                        previous.filter(entry => entry.id !== pickup.id)
                      )}
                      aria-label={t('trash.schedule.removeAria', { title: pickup.title })}
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                ))}
              </div>
            ) : (
              <p className="trash-repeat-hint">{t('trash.holiday.empty')}</p>
            )}
            <div className="trash-holiday-tools">
              <button type="button" className="btn-secondary" onClick={addPickup}>
                <Plus size={16} /> {t('trash.holiday.addPickup')}
              </button>
              {pausedPickups.length ? (
                <button type="button" className="btn-secondary" onClick={copyRegularPickups}>
                  <CopyPlus size={16} /> {t('trash.holiday.copyRegular')}
                </button>
              ) : null}
            </div>
          </div>

          <EventReminderPicker value={reminders} onChange={setReminders} />

          <div className="trash-add-actions">
            <button type="button" className="btn-secondary" onClick={onClose}>
              {t('common:actions.cancel')}
            </button>
            <button type="submit" className="btn-primary" disabled={saving}>
              {t('trash.holiday.save')}
            </button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}
