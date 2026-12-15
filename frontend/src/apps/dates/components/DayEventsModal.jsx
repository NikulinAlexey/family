import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import { formatFullDate, getEventRecurrenceLabel, getEventTypeLabel } from "../dateUtils.js";

export default function DayEventsModal({ date, events, onCancel, onAdd, onEdit }) {
  return (
    <Modal
      title={formatFullDate(new Date(`${date}T12:00:00`), false)}
      onClose={onCancel}
      className="modal--event"
      footer={<Button variant="primary" onClick={onAdd}><Icon name="plus" size={18} />Добавить событие</Button>}
    >
      {events.length ? (
        <div className="calendar-day-events__list">
          {events.map(event => (
            <button className="calendar-day-event" type="button" key={event.id} onClick={() => onEdit(event)}>
              <strong className="calendar-day-event__name">{event.title}</strong>
              <span className="calendar-day-event__meta">{getEventTypeLabel(event.event_type)} · {getEventRecurrenceLabel(event)}</span>
              {event.notes && <span className="calendar-day-event__notes">{event.notes}</span>}
            </button>
          ))}
        </div>
      ) : <p className="empty">Событий на этот день нет</p>}
    </Modal>
  );
}
