import { useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import { EVENT_TYPE_OPTIONS, formatFullDate, formatRussianDateInput, fromRussianDate, getEventTypeLabel, toRussianDate } from "../dateUtils.js";

export default function EventModal({ event, date, dayEvents, error, onSave, onCancel, onEdit, onAskDelete }) {
  const [form, setForm] = useState(() => {
    const hasCustomType = event?.event_type && !EVENT_TYPE_OPTIONS.some(item => item.value === event.event_type);
    return {
      title: event?.title || "",
      event_date: toRussianDate(event?.event_date || date),
      event_type: hasCustomType ? "custom" : event?.event_type || "other",
      custom_type: hasCustomType ? event.event_type : "",
      notes: event?.notes || "",
      is_recurring: event?.is_recurring ?? false,
    };
  });
  const [submitting, setSubmitting] = useState(false);
  const [dateError, setDateError] = useState("");
  const update = (field, value) => setForm(current => ({ ...current, [field]: value }));

  const handleSubmit = async submitEvent => {
    submitEvent.preventDefault();
    const eventDate = fromRussianDate(form.event_date);
    if (!eventDate) {
      setDateError("Введите корректную дату в формате дд.мм.гггг");
      return;
    }
    setDateError("");
    setSubmitting(true);
    const { custom_type, ...payload } = form;
    await onSave({
      ...payload,
      event_date: eventDate,
      event_type: form.event_type === "custom" ? custom_type : form.event_type,
    });
    setSubmitting(false);
  };

  return (
    <Modal
      title={event ? "Редактировать запись" : formatFullDate(new Date(`${date}T12:00:00`))}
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
                <span className="calendar-day-event__meta">{getEventTypeLabel(item.event_type)}{item.is_recurring !== false ? " · каждый год" : ""}</span>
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
          Название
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
                setDateError("");
                update("event_date", formatRussianDateInput(inputEvent.target.value));
              }}
            />
          </label>
          <label className="form-label">
            Тип события
            <select className="form-select" value={form.event_type} onChange={inputEvent => update("event_type", inputEvent.target.value)}>
              {EVENT_TYPE_OPTIONS.map(item => <option className="form-select__option" key={item.value} value={item.value}>{item.label}</option>)}
              <option className="form-select__option" value="custom">Свой тип…</option>
            </select>
          </label>
        </div>
        {form.event_type === "custom" && (
          <label className="form-label event-form__custom-type">
            Свой тип события
            <input
              className="form-input"
              type="text"
              required
              maxLength="60"
              placeholder="Например, день знакомства"
              value={form.custom_type}
              onChange={inputEvent => update("custom_type", inputEvent.target.value)}
            />
          </label>
        )}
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
        <label className="form-label radio-option">
          <input className="radio-option__input" type="checkbox" checked={form.is_recurring} onChange={inputEvent => update("is_recurring", inputEvent.target.checked)} />
          <span className="radio-option__label">Повторять каждый год</span>
        </label>
        <p className="form-hint">{form.is_recurring ? "Подходит для дней рождения и годовщин." : "Запись появится только в выбранный день."}</p>
        {(dateError || error) && <p className="form-error" role="alert">{dateError || error}</p>}
      </form>
    </Modal>
  );
}
