import { useMemo, useState } from "react";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import ConfirmModal from "@/shared/ui/ConfirmModal.jsx";
import { apiRequest } from "@/shared/api/client.js";
import { useAuth } from "@/app/AuthContext.jsx";
import EventModal from "./components/EventModal.jsx";
import DayEventsModal from "./components/DayEventsModal.jsx";
import { notifyEventsChanged, useFamilyEvents } from "./useFamilyEvents.js";
import {
  WEEKDAY_LABELS,
  formatFullDate,
  formatMonth,
  getEventTypeClass,
  getEventsForDate,
  getMonthDays,
  isToday,
  toDateKey,
} from "./dateUtils.js";
import "./dates.scss";

export default function FamilyCalendar({ variant = "weeks" }) {
  const { familyId } = useAuth();
  const { events, loading, error, setError } = useFamilyEvents(familyId);
  const [visibleMonth, setVisibleMonth] = useState(() => new Date());
  const [editor, setEditor] = useState(null);
  const [dayPanel, setDayPanel] = useState(null);
  const [deleteEvent, setDeleteEvent] = useState(null);
  const isMonth = variant === "month";

  const days = useMemo(
    () => getMonthDays(visibleMonth),
    [isMonth, visibleMonth],
  );

  if (!familyId) return null;

  const openDay = date => {
    setError("");
    setDayPanel(toDateKey(date));
  };

  const changeMonth = offset => {
    setVisibleMonth(current => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  };

  const saveEvent = async payload => {
    setError("");
    try {
      await apiRequest(editor?.event ? `/families/${familyId}/events/${editor.event.id}` : `/families/${familyId}/events`, {
        method: editor?.event ? "PATCH" : "POST",
        body: payload,
      });
      await refresh();
      notifyEventsChanged(familyId);
      setEditor(null);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const removeEvent = async () => {
    setError("");
    try {
      await apiRequest(`/families/${familyId}/events/${deleteEvent.id}`, { method: "DELETE" });
      setDeleteEvent(null);
      await refresh();
      notifyEventsChanged(familyId);
    } catch (requestError) {
      setDeleteEvent(null);
      setError(requestError.message);
    }
  };

  const selectedDate = dayPanel ? new Date(`${dayPanel}T12:00:00`) : editor ? new Date(`${editor.date}T12:00:00`) : null;
  const selectedEvents = selectedDate ? getEventsForDate(events, selectedDate) : [];

  return (
    <>
      <section className={`family-calendar family-calendar--${variant}`} aria-label="Семейный календарь" aria-busy={loading}>
        <header className="family-calendar__header">
          <div className="family-calendar__actions">
            <Button isSquare variant="ghost" size="sm" onClick={() => changeMonth(-1)} aria-label="Предыдущие четыре недели"><Icon name="chevron-left" size={18} /></Button>
          </div>
          <div className="family-calendar__heading">
            <h2 className="family-calendar__title">{formatMonth(visibleMonth)}</h2>
          </div>
          <div className="family-calendar__actions family-calendar__actions--next">
            <Button isSquare variant="ghost" size="sm" onClick={() => changeMonth(1)} aria-label="Следующие четыре недели"><Icon name="chevron-right" size={18} /></Button>
          </div>
        </header>

        {error && !editor && <p className="form-error family-calendar__error" role="alert">{error}</p>}
        <div className="family-calendar__grid family-calendar__weekdays" aria-hidden="true">
          {WEEKDAY_LABELS.map(label => <span className="family-calendar__weekday" key={label}>{label}</span>)}
        </div>
        <div className="family-calendar__grid family-calendar__days">
          {days.map(date => {
            const key = toDateKey(date);
            const dayEvents = [...getEventsForDate(events, date)].sort((a, b) => Number(b.event_type === "holiday") - Number(a.event_type === "holiday"));
            const outside = date.getMonth() !== visibleMonth.getMonth() || date.getFullYear() !== visibleMonth.getFullYear();
            const label = `${formatFullDate(date)}${dayEvents.length ? `. Записей: ${dayEvents.length}` : ". Нет записей"}`;
            return (
              <button
                type="button"
                className={`family-calendar__day${isToday(date) ? " family-calendar__day--today" : ""}${outside ? " family-calendar__day--outside" : ""}${dayEvents.some(event => event.event_type === "holiday") ? " family-calendar__day--has-events" : ""}`}
                key={key}
                onClick={() => openDay(date)}
                aria-label={label}
              >
                <span className="family-calendar__day-date">
                  <span className="family-calendar__day-number">{date.getDate()}</span>
                </span>
                {isMonth ? (
                  <span className="family-calendar__dots" aria-hidden="true">
                    {dayEvents.slice(0, 3).map(event => <span className={`family-calendar__dot ${getEventTypeClass(event.event_type)}`} key={event.id} />)}
                  </span>
                ) : (
                  <span className="family-calendar__day-events">
                    {dayEvents.slice(0, 2).map(event => <span className={`family-calendar__event ${getEventTypeClass(event.event_type)}`} key={event.id}>{event.title}</span>)}
                    {dayEvents.length > 2 && <span className="family-calendar__more">Ещё {dayEvents.length - 2}</span>}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </section>

      {dayPanel && selectedDate && (
        <DayEventsModal
          date={dayPanel}
          events={selectedEvents}
          onCancel={() => setDayPanel(null)}
          onAdd={() => {
            setEditor({ date: dayPanel, event: null });
            setDayPanel(null);
          }}
          onEdit={event => {
            setEditor({ date: dayPanel, event });
            setDayPanel(null);
          }}
        />
      )}
      {editor && (
        <EventModal
          key={editor.event?.id || editor.date}
          event={editor.event}
          date={editor.date}
          error={error}
          onSave={saveEvent}
          onCancel={() => setEditor(null)}
          onAskDelete={() => {
            setDeleteEvent(editor.event);
            setEditor(null);
          }}
        />
      )}
      {deleteEvent && (
        <ConfirmModal
          title="Удалить запись?"
          text={`«${deleteEvent.title}» исчезнет из семейного календаря.`}
          onConfirm={removeEvent}
          onCancel={() => setDeleteEvent(null)}
        />
      )}
    </>
  );
}
