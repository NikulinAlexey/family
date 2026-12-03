import { useCallback, useEffect, useState } from "react";
import Header from "@/shared/ui/Header.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import ConfirmModal from "@/shared/ui/ConfirmModal.jsx";
import { apiRequest } from "@/shared/api/client.js";
import { useAuth } from "@/app/AuthContext.jsx";
import EventModal from "./components/EventModal.jsx";
import { countdownLabel, formatEventDate, getEventTypeClass, getEventTypeLabel, pluralDays } from "./dateUtils.js";
import "./dates.scss";

export default function DatesApp() {
  const { familyId } = useAuth();
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState(null);
  const [deleteId, setDeleteId] = useState(null);

  const refresh = useCallback(async () => {
    if (!familyId) return;
    const data = await apiRequest(`/families/${familyId}/events`);
    setEvents(data.items);
  }, [familyId]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    refresh().catch(requestError => {
      if (active) setError(requestError.message);
    }).finally(() => {
      if (active) setLoading(false);
    });
    return () => { active = false; };
  }, [refresh]);

  const saveEvent = async payload => {
    setError("");
    try {
      await apiRequest(editor?.id ? `/families/${familyId}/events/${editor.id}` : `/families/${familyId}/events`, {
        method: editor?.id ? "PATCH" : "POST",
        body: payload,
      });
      await refresh();
      setEditor(null);
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const removeEvent = async () => {
    try {
      await apiRequest(`/families/${familyId}/events/${deleteId}`, { method: "DELETE" });
      setDeleteId(null);
      await refresh();
    } catch (requestError) {
      setError(requestError.message);
    }
  };

  const nextEvent = events[0];

  return (
    <>
      <Header
        title="Семейные даты"
        actions={(
          <Button variant="primary" className="btn--text-md" onClick={() => setEditor({})} aria-label="Добавить семейную дату" title="Добавить семейную дату">
            <Icon name="plus" size={18} /> <span className="btn__label">Добавить дату</span>
          </Button>
        )}
      />
      <main className="page__main">
        <div className="page__scroll">
          <div className="container dates">
            {loading && <div className="loading"><span className="spinner" /><span className="loading__text">Загрузка</span></div>}
            {error && <p className="form-error" role="alert">{error}</p>}
            {!loading && nextEvent && (
              <section className="dates-next">
                <div className="dates-next__content">
                  <span className="dates-next__label">Ближайшее событие</span>
                  <h2 className="dates-next__title">{nextEvent.title}</h2>
                  <p className="dates-next__meta">{formatEventDate(nextEvent.next_occurrence)} · {getEventTypeLabel(nextEvent.event_type)}</p>
                </div>
                <div className="countdown-badge">
                  <strong className="countdown-badge__value">{nextEvent.days_until}</strong>
                  <span className="countdown-badge__label">{pluralDays(nextEvent.days_until)}</span>
                </div>
              </section>
            )}
            {!loading && !events.length && (
              <section className="dates-empty">
                <Icon className="dates-empty__icon" name="calendar-heart" size={36} />
                <h2 className="dates-empty__title">Сохраните важные семейные даты</h2>
                <p className="dates-empty__text">Дни рождения, годовщины свадеб и другие ежегодные события.</p>
                <Button className="dates-empty__action" variant="primary" onClick={() => setEditor({})}><Icon name="plus" size={18} />Добавить первую дату</Button>
              </section>
            )}
            <div className="dates__grid">
              {events.map(event => (
                <button type="button" className={`event-card ${getEventTypeClass(event.event_type)}`} key={event.id} onClick={() => setEditor(event)}>
                  <span className="event-card__top">
                    <span className="event-card__type">{getEventTypeLabel(event.event_type)}</span>
                    <Icon className="event-card__icon" name="calendar-heart" size={22} />
                  </span>
                  <span className="event-card__details">
                    <span className="event-card__title">{event.title}</span>
                    <span className="event-card__date">{formatEventDate(event.next_occurrence)}</span>
                    <span className="event-card__edit">Изменить <Icon className="event-card__edit-icon" name="arrow-right" size={16} /></span>
                  </span>
                  <span className="event-card__countdown">{countdownLabel(event.days_until)}</span>
                  {event.notes && <span className="event-card__notes">{event.notes}</span>}
                </button>
              ))}
            </div>
          </div>
        </div>
      </main>
      {editor && (
        <EventModal
          event={editor.id ? editor : null}
          error={error}
          onSave={saveEvent}
          onCancel={() => setEditor(null)}
          onAskDelete={() => {
            setDeleteId(editor.id);
            setEditor(null);
          }}
        />
      )}
      {deleteId && (
        <ConfirmModal
          title="Удалить семейную дату?"
          text="Событие исчезнет из календаря и с главной страницы."
          onConfirm={removeEvent}
          onCancel={() => setDeleteId(null)}
        />
      )}
    </>
  );
}
