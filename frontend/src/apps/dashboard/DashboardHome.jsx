import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router";
import Header from "@/shared/ui/Header.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import { apiRequest } from "@/shared/api/client.js";
import { useAuth } from "@/app/AuthContext.jsx";
import { countdownLabel, formatEventDate, getEventTypeLabel, pluralDays } from "@/apps/dates/dateUtils.js";
import { currentMonthKey, formatMoney } from "@/apps/expenses/expenseUtils.js";
import "./dashboard.scss";

export default function DashboardHome() {
  const { familyId, family } = useAuth();
  const [snapshot, setSnapshot] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const refresh = useCallback(async () => {
    if (!familyId) {
      setSnapshot(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    setError("");
    try {
      const month = currentMonthKey();
      const [taskData, eventData, recipeData, expenseData] = await Promise.all([
        apiRequest(`/families/${familyId}/tasks`),
        apiRequest(`/families/${familyId}/events`),
        apiRequest(`/families/${familyId}/recipes?limit=100`),
        apiRequest(`/families/${familyId}/expenses?month=${month}`),
      ]);
      setSnapshot({
        tasks: taskData.items,
        events: eventData.items,
        recipes: recipeData.items,
        monthExpenses: expenseData.total_amount,
      });
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setLoading(false);
    }
  }, [familyId]);

  useEffect(() => {
    setSnapshot(null);
    refresh().catch(() => {});
  }, [refresh]);

  const content = useMemo(() => {
    if (!snapshot) return null;
    return {
      urgentTasks: snapshot.tasks.filter(task => task.is_due && task.urgency === "urgent"),
      nextEvent: snapshot.events[0] || null,
      upcomingEvents: snapshot.events.slice(0, 4),
      featuredRecipe: snapshot.recipes.find(recipe => recipe.is_favorite) || snapshot.recipes[0] || null,
    };
  }, [snapshot]);

  return (
    <>
      <Header
        title={family?.name || "Семья"}
        actions={(
          <Button className="btn--text-md" onClick={refresh} disabled={loading} aria-label="Обновить данные" title="Обновить данные">
            <Icon name="refresh" size={18} className={loading ? "icon--spinning" : undefined} />
            <span className="btn__label">Обновить</span>
          </Button>
        )}
      />
      <main className="page__main">
        <div className="page__scroll">
          <div className="container dashboard" aria-busy={loading}>
            {!familyId && <p className="empty">Выберите семью в меню аккаунта</p>}
            {error && (
              <div className="dashboard-error" role="alert">
                <span className="dashboard-error__message">{error}</span>
                <Button size="sm" onClick={refresh}>Повторить</Button>
              </div>
            )}
            {loading && !snapshot && <div className="loading"><span className="spinner" /><span className="loading__text">Загрузка</span></div>}

            {content && (
              <div className="home-layout">
                <section className="home-panel home-panel--expense">
                  <span className="home-panel__kicker">Расходы в этом месяце</span>
                  <Link to="/expenses" className="expense-tip">
                    <span className="expense-tip__icon"><Icon name="wallet" size={25} /></span>
                    <strong className="expense-tip__amount">{formatMoney(snapshot.monthExpenses)}</strong>
                    <span className="expense-tip__action">Открыть семейный бюджет <Icon name="arrow-right" size={17} /></span>
                  </Link>
                </section>

                {content.nextEvent ? (
                  <section className="home-next">
                    <div className="home-next__content">
                      <span className="home-next__label">Ближайший семейный праздник</span>
                      <h2 className="home-next__title">{content.nextEvent.title}</h2>
                      <p className="home-next__meta">{formatEventDate(content.nextEvent.next_occurrence)} · {getEventTypeLabel(content.nextEvent.event_type)}</p>
                      <Button to="/dates" className="home-next__link">Все семейные даты <Icon name="arrow-right" size={18} /></Button>
                    </div>
                    <div className="home-next__count">
                      <strong className="home-next__count-value">{content.nextEvent.days_until}</strong>
                      <span className="home-next__count-label">{pluralDays(content.nextEvent.days_until)}</span>
                      <small className="home-next__count-caption">до события</small>
                    </div>
                  </section>
                ) : (
                  <section className="home-next home-next--empty">
                    <div className="home-next__content">
                      <span className="home-next__label">Семейный календарь</span>
                      <h2 className="home-next__title">Добавьте важную дату</h2>
                      <p className="home-next__meta">Дни рождения и годовщины будут появляться здесь заранее.</p>
                      <Button to="/dates" className="home-next__link">Добавить первую дату <Icon name="arrow-right" size={18} /></Button>
                    </div>
                    <span className="home-next__empty-icon"><Icon name="calendar-heart" size={56} /></span>
                  </section>
                )}

                <section className="home-panel home-panel--urgent">
                  <header className="home-panel__header">
                    <div className="home-panel__heading"><span className="home-panel__kicker">Требуют внимания</span><h2 className="home-panel__title">Срочные дела</h2></div>
                    <Button to="/tasks" isSquare variant="ghost" aria-label="Открыть все задачи"><Icon name="arrow-right" /></Button>
                  </header>
                  {content.urgentTasks.length ? (
                    <ul className="urgent-list">
                      {content.urgentTasks.map(task => (
                        <li className="urgent-list__item" key={task.id}>
                          <Link to="/tasks" className={`urgent-item ${task.urgency_level}`}>
                            <span className="urgent-item__marker" />
                            <span className="urgent-item__text">{task.text}</span>
                            {task.repeat_days && <Icon className="urgent-item__icon" name="repeat" size={17} />}
                            <Icon className="urgent-item__icon" name="arrow-right" size={17} />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <div className="home-empty"><Icon name="check" size={28} /><p className="home-empty__text">Срочных дел нет</p></div>
                  )}
                  <Button className="home-panel__action" to="/tasks" wide variant="primary">Перейти к задачам</Button>
                </section>

                <div className="home-column">
                  <section className="home-panel home-panel--dates">
                    <header className="home-panel__header">
                      <div className="home-panel__heading"><span className="home-panel__kicker">Скоро</span><h2 className="home-panel__title">Семейные даты</h2></div>
                      <Icon className="home-panel__header-icon" name="calendar-heart" size={25} />
                    </header>
                    {content.upcomingEvents.length ? (
                      <ul className="home-events">
                        {content.upcomingEvents.map(event => (
                          <li className="home-events__item" key={event.id}>
                            <Link className="home-events__link" to="/dates">
                              <span className="home-events__info"><strong className="home-events__title">{event.title}</strong><small className="home-events__date">{formatEventDate(event.next_occurrence, false)}</small></span>
                              <span className="home-events__countdown">{countdownLabel(event.days_until)}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    ) : <p className="home-panel__empty">Добавьте первую важную дату</p>}
                  </section>

                  <section className="home-panel home-panel--recipe">
                    <span className="home-panel__kicker">Идея для семейного меню</span>
                    {content.featuredRecipe ? (
                      <Link to="/recipes" className="recipe-tip">
                        <span className="recipe-tip__icon"><Icon name="cooking" size={28} /></span>
                        <h2 className="recipe-tip__title">{content.featuredRecipe.title}</h2>
                        {content.featuredRecipe.description && <p className="recipe-tip__description">{content.featuredRecipe.description}</p>}
                        <span className="recipe-tip__action">{content.featuredRecipe.cooking_minutes ? `${content.featuredRecipe.cooking_minutes} мин` : "Открыть рецепт"}<Icon name="arrow-right" size={17} /></span>
                      </Link>
                    ) : (
                      <Link to="/recipes" className="recipe-tip">
                        <span className="recipe-tip__icon"><Icon name="cooking" size={28} /></span>
                        <h2 className="recipe-tip__title">Создайте семейную книгу рецептов</h2>
                        <span className="recipe-tip__action">Добавить рецепт<Icon name="arrow-right" size={17} /></span>
                      </Link>
                    )}
                  </section>
                </div>
              </div>
            )}
          </div>
        </div>
      </main>
    </>
  );
}
