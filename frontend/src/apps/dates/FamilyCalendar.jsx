import { useMemo, useState } from "react";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import ConfirmModal from "@/shared/ui/ConfirmModal.jsx";
import { apiRequest } from "@/shared/api/client.js";
import { useAuth } from "@/app/AuthContext.jsx";
import EventModal from "./components/EventModal.jsx";
import { notifyEventsChanged, useFamilyEvents } from "./useFamilyEvents.js";
import {
  WEEKDAY_LABELS,
  formatFullDate,
  formatMonth,
  getEventTypeClass,
  getEventsForDate,
  getFourWeekDays,
  getMonthDays,
  isToday,
  toDateKey,
} from "./dateUtils.js";
import "./dates.scss";

export default function FamilyCalendar({ variant = "weeks" }) {
  const { familyId } = useAuth();
  const { events, loading, error, setError, refresh } = useFamilyEvents(familyId);
  const [visibleMonth, setVisibleMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });
  const [editor, setEditor] = useState(null);
  const [deleteEvent, setDeleteEvent] = useState(null);
  const isMonth = variant === "month";

  const days = useMemo(
    () => isMonth ? getMonthDays(visibleMonth) : getFourWeekDays(),
    [isMonth, visibleMonth],
  );

  if (!familyId) return null;

  const openDay = date => {
    setError("");
    setEditor({ date: toDateKey(date), event: null });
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

  const selectedDate = editor ? new Date(`${editor.date}T12:00:00`) : null;
  const selectedEvents = selectedDate ? getEventsForDate(events, selectedDate) : [];

  return (
    <>
      <section className={`family-calendar family-calendar--${variant}`} aria-label="Семейный календарь" aria-busy={loading}>
        <header className="family-calendar__header">
          <div className="family-calendar__heading">
            <h2 className="family-calendar__title">{isMonth ? formatMonth(visibleMonth) : "Семейный календарь"}</h2>
            {isMonth && <p className="family-calendar__caption">Выберите день для заметки</p>}
          </div>
          <div className="family-calendar__actions">
            {isMonth && (
              <>
                <Button isSquare variant="ghost" size="sm" onClick={() => changeMonth(-1)} aria-label="Предыдущий месяц"><Icon name="chevron-left" size={18} /></Button>
                <Button variant="ghost" size="sm" onClick={() => setVisibleMonth(new Date(new Date().getFullYear(), new Date().getMonth(), 1))}>Сегодня</Button>
                <Button isSquare variant="ghost" size="sm" onClick={() => changeMonth(1)} aria-label="Следующий месяц"><Icon name="chevron-right" size={18} /></Button>
              </>
            )}
            {!isMonth && (
              <Button isSquare variant="ghost" size="sm" onClick={refresh} disabled={loading} aria-label="Обновить календарь"><Icon name="refresh" size={18} /></Button>
            )}
          </div>
        </header>

        {error && !editor && <p className="form-error family-calendar__error" role="alert">{error}</p>}
        <div className="family-calendar__grid family-calendar__weekdays" aria-hidden="true">
          {WEEKDAY_LABELS.map(label => <span className="family-calendar__weekday" key={label}>{label}</span>)}
        </div>
        <div className="family-calendar__grid family-calendar__days">
          {days.map(date => {
            const key = toDateKey(date);
            const dayEvents = getEventsForDate(events, date);
            const outside = isMonth && date.getMonth() !== visibleMonth.getMonth();
            const label = `${formatFullDate(date)}${dayEvents.length ? `. Записей: ${dayEvents.length}` : ". Нет записей"}`;
            return (
              <button
                type="button"
                className={`family-calendar__day${isToday(date) ? " family-calendar__day--today" : ""}${outside ? " family-calendar__day--outside" : ""}${dayEvents.length ? " family-calendar__day--has-events" : ""}`}
                key={key}
                onClick={() => openDay(date)}
                aria-label={label}
              >
                <span className="family-calendar__day-date">
                  <span className="family-calendar__day-number">{date.getDate()}</span>
                  {!isMonth && <span className="family-calendar__day-month">{date.toLocaleDateString("ru-RU", { month: "short" }).replace(".", "")}</span>}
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

      {editor && (
        <EventModal
          key={editor.event?.id || editor.date}
          event={editor.event}
          date={editor.date}
          dayEvents={selectedEvents}
          error={error}
          onSave={saveEvent}
          onCancel={() => setEditor(null)}
          onEdit={event => setEditor(current => ({ ...current, event }))}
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
