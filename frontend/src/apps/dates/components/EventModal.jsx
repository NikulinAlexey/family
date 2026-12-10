import { useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import {
  EVENT_TYPE_OPTIONS,
  formatFullDate,
  formatRussianDateInput,
  fromRussianDate,
  getEventRecurrenceLabel,
  getEventTypeLabel,
  toRussianDate,
} from "../dateUtils.js";

const REPEAT_OPTIONS = [
  { value: "none", label: "Не повторять" },
  { value: "yearly", label: "Повторять каждый год" },
  { value: "monthly", label: "Повторять каждый месяц" },
  { value: "interval", label: "Повторять через N дней" },
];

export default function EventModal({ event, date, dayEvents, error, onSave, onCancel, onEdit, onAskDelete }) {
  const [form, setForm] = useState(() => ({
    title: event?.title || "",
    event_date: toRussianDate(event?.event_date || date),
    event_type: EVENT_TYPE_OPTIONS.some(item => item.value === event?.event_type) ? event.event_type : "other",
    notes: event?.notes || "",
    recurrence_type: event?.recurrence_type || (event?.is_recurring === false ? "none" : event ? "yearly" : "none"),
    repeat_interval_days: String(event?.repeat_interval_days || 7),
  }));
  const [submitting, setSubmitting] = useState(false);
  const [validationError, setValidationError] = useState("");
  const update = (field, value) => setForm(current => ({ ...current, [field]: value }));

  const handleSubmit = async submitEvent => {
    submitEvent.preventDefault();
    const eventDate = fromRussianDate(form.event_date);
    if (!eventDate) {
      setValidationError("Введите корректную дату в формате дд.мм.гггг");
      return;
    }
    const intervalDays = Number(form.repeat_interval_days);
    if (form.recurrence_type === "interval" && (!Number.isInteger(intervalDays) || intervalDays < 1)) {
      setValidationError("Введите целое число дней больше 0");
      return;
    }
    setValidationError("");
    setSubmitting(true);
    await onSave({
      ...form,
      event_date: eventDate,
      is_recurring: form.recurrence_type !== "none",
      repeat_interval_days: form.recurrence_type === "interval" ? intervalDays : null,
    });
    setSubmitting(false);
  };

  return (
    <Modal
      title={event ? "Редактировать запись" : formatFullDate(new Date(`${date}T12:00:00`), false)}
      onClose={onCancel}
      className="modal--event"
      footer={(
        <>
          <Button onClick={onCancel}>Отмена</Button>
          {event && <Button variant="danger" onClick={onAskDelete}>Удалить</Button>}
          <Button type="submit" form="event-form" variant="primary" disabled={submitting}>
            {submitting ? "Сохранение…" : "Сохранить"}
          </Button>
        </>
      )}
    >
      {!event && dayEvents.length > 0 && (
        <section className="calendar-day-events" aria-label="Записи на этот день">
          <h3 className="calendar-day-events__title">Записи на этот день</h3>
          <div className="calendar-day-events__list">
            {dayEvents.map(item => (
              <button className="calendar-day-event" type="button" key={item.id} onClick={() => onEdit(item)}>
                <strong className="calendar-day-event__name">{item.title}</strong>
                <span className="calendar-day-event__meta">{getEventTypeLabel(item.event_type)} · {getEventRecurrenceLabel(item)}</span>
                {item.notes && <span className="calendar-day-event__notes">{item.notes}</span>}
              </button>
            ))}
          </div>
          <p className="calendar-day-events__hint">Выберите запись для изменения или добавьте новую ниже.</p>
        </section>
      )}
      <form className="event-form" id="event-form" onSubmit={handleSubmit}>
        {!event && dayEvents.length > 0 && <h3 className="event-form__new-title">Новая запись</h3>}
        <label className="form-label">
          Событие
          <input
            className="form-input"
            type="text"
            required
            autoFocus
            maxLength="120"
            placeholder="Например, купить подарок маме"
            value={form.title}
            onChange={inputEvent => update("title", inputEvent.target.value)}
          />
        </label>
        <div className="event-form__row">
          <label className="form-label">
            Дата
            <input
              className="form-input"
              type="text"
              inputMode="numeric"
              autoComplete="off"
              required
              maxLength="10"
              placeholder="дд.мм.гггг"
              value={form.event_date}
              onChange={inputEvent => {
                setValidationError("");
                update("event_date", formatRussianDateInput(inputEvent.target.value));
              }}
            />
          </label>
          <label className="form-label">
            Тип события
            <select className="form-select" value={form.event_type} onChange={inputEvent => update("event_type", inputEvent.target.value)}>
              {EVENT_TYPE_OPTIONS.map(item => <option className="form-select__option" key={item.value} value={item.value}>{item.label}</option>)}
            </select>
          </label>
        </div>
        <label className="form-label">
          Подробности
          <textarea
            className="form-textarea"
            rows="3"
            maxLength="500"
            placeholder="Адрес, время, подарок или важная деталь"
            value={form.notes}
            onChange={inputEvent => update("notes", inputEvent.target.value)}
          />
        </label>
        <fieldset className="event-repeat">
          <legend className="urgency__legend">Повторение</legend>
          <div className="event-repeat__options">
            {REPEAT_OPTIONS.map(option => (
              <label className="form-label radio-option" key={option.value}>
                <input
                  className="radio-option__input"
                  type="radio"
                  name="recurrence_type"
                  value={option.value}
                  checked={form.recurrence_type === option.value}
                  onChange={() => update("recurrence_type", option.value)}
                />
                <span className="radio-option__label">{option.label}</span>
              </label>
            ))}
          </div>
        </fieldset>
        {form.recurrence_type === "interval" && (
          <label className="form-label event-form__interval">
            Количество дней
            <input
              className="form-input"
              type="number"
              min="1"
              max="3650"
              required
              value={form.repeat_interval_days}
              onChange={inputEvent => update("repeat_interval_days", inputEvent.target.value)}
            />
          </label>
        )}
        {(validationError || error) && <p className="form-error" role="alert">{validationError || error}</p>}
      </form>
    </Modal>
  );
}
