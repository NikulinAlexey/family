import { useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import { EVENT_TYPE_OPTIONS, toInputDate } from "../dateUtils.js";

export default function EventModal({ event, error, onSave, onCancel, onAskDelete }) {
  const [form, setForm] = useState(() => {
    const hasCustomType = event?.event_type && !EVENT_TYPE_OPTIONS.some(item => item.value === event.event_type);
    return {
      title: event?.title || "",
      event_date: toInputDate(event?.event_date),
      event_type: hasCustomType ? "custom" : event?.event_type || "birthday",
      custom_type: hasCustomType ? event.event_type : "",
      notes: event?.notes || "",
    };
  });
  const [submitting, setSubmitting] = useState(false);
  const update = (field, value) => setForm(current => ({ ...current, [field]: value }));

  const handleSubmit = async submitEvent => {
    submitEvent.preventDefault();
    setSubmitting(true);
    const { custom_type, ...payload } = form;
    await onSave({
      ...payload,
      event_type: form.event_type === "custom" ? custom_type : form.event_type,
    });
    setSubmitting(false);
  };

  return (
    <Modal
      title={event ? "Редактировать дату" : "Новая семейная дата"}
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
      <form className="event-form" id="event-form" onSubmit={handleSubmit}>
        <label className="form-label">
          Название
          <input
            className="form-input"
            type="text"
            required
            autoFocus
            maxLength="120"
            placeholder="Например, день рождения мамы"
            value={form.title}
            onChange={inputEvent => update("title", inputEvent.target.value)}
          />
        </label>
        <div className="event-form__row">
          <label className="form-label">
            Дата
            <input
              className="form-input"
              type="date"
              required
              value={form.event_date}
              onChange={inputEvent => update("event_date", inputEvent.target.value)}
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
              autoFocus
              maxLength="60"
              placeholder="Например, день знакомства"
              value={form.custom_type}
              onChange={inputEvent => update("custom_type", inputEvent.target.value)}
            />
          </label>
        )}
        <label className="form-label">
          Заметка
          <textarea
            className="form-textarea"
            rows="3"
            maxLength="500"
            placeholder="Подарок, традиция или важная деталь"
            value={form.notes}
            onChange={inputEvent => update("notes", inputEvent.target.value)}
          />
        </label>
        <p className="form-hint">Событие будет повторяться каждый год. Год нужен для истории и будущих поздравлений.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
