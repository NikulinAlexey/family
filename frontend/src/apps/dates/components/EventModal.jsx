import { useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import { toInputDate } from "../dateUtils.js";

export default function EventModal({ event, error, onSave, onCancel, onAskDelete }) {
  const [form, setForm] = useState(() => ({
    title: event?.title || "",
    event_date: toInputDate(event?.event_date),
    event_type: event?.event_type || "birthday",
    notes: event?.notes || "",
  }));
  const [submitting, setSubmitting] = useState(false);
  const update = (field, value) => setForm(current => ({ ...current, [field]: value }));

  const handleSubmit = async submitEvent => {
    submitEvent.preventDefault();
    setSubmitting(true);
    await onSave(form);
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
      <form id="event-form" onSubmit={handleSubmit}>
        <label>
          Название
          <input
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
          <label>
            Дата
            <input
              type="date"
              required
              value={form.event_date}
              onChange={inputEvent => update("event_date", inputEvent.target.value)}
            />
          </label>
          <label>
            Тип события
            <select value={form.event_type} onChange={inputEvent => update("event_type", inputEvent.target.value)}>
              <option value="birthday">День рождения</option>
              <option value="wedding">Годовщина свадьбы</option>
              <option value="other">Другая семейная дата</option>
            </select>
          </label>
        </div>
        <label>
          Заметка
          <textarea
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
