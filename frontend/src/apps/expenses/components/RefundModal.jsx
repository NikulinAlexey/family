import { useEffect, useMemo, useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import { apiRequest } from "@/shared/api/client.js";
import { useAuth } from "@/app/AuthContext.jsx";
import { expenseTotal, formatExpenseDate, formatMoney } from "../expenseUtils.js";
import { getRefundBreakdown } from "../budgetUtils.js";

export default function RefundModal({ expenses, categories, onCancel }) {
  const { familyId } = useAuth();
  const [selectedDate, setSelectedDate] = useState(null);
  const [completedDates, setCompletedDates] = useState(() => new Set());
  const [statusError, setStatusError] = useState("");
  const dates = useMemo(
    () => [...new Set(expenses.map(expense => expense.date))].sort((a, b) => b.localeCompare(a)),
    [expenses],
  );
  const visibleDates = useMemo(() => [
    ...dates.filter(date => !completedDates.has(date)),
    ...dates.filter(date => completedDates.has(date)).slice(0, 3),
  ].sort((a, b) => b.localeCompare(a)), [dates, completedDates]);
  const selectedResult = useMemo(
    () => selectedDate ? getRefundBreakdown(expenses, categories, selectedDate, selectedDate) : null,
    [expenses, categories, selectedDate],
  );

  useEffect(() => {
    if (!familyId) return;
    apiRequest(`/families/${familyId}/refunds`)
      .then(data => setCompletedDates(new Set(data.items.filter(item => item.completed).map(item => item.date))))
      .catch(error => setStatusError(error.message));
  }, [familyId]);

  useEffect(() => {
    if (selectedDate && !dates.includes(selectedDate)) setSelectedDate(null);
  }, [dates, selectedDate]);

  const toggleCompleted = async date => {
    const completed = !completedDates.has(date);
    const previous = completedDates;
    setStatusError("");
    setCompletedDates(current => {
      const next = new Set(current);
      if (completed) next.add(date);
      else next.delete(date);
      return next;
    });
    try {
      await apiRequest(`/families/${familyId}/refunds/${date}`, {
        method: "PUT",
        body: { completed },
      });
    } catch (error) {
      setCompletedDates(previous);
      setStatusError(error.message);
    }
  };

  return (
    <Modal
      title="Возврат средств"
      onClose={onCancel}
      className="modal--refund"
      footer={<Button variant="primary" onClick={onCancel}>Закрыть</Button>}
    >
      {statusError && <p className="form-error" role="alert">{statusError}</p>}
      {dates.length ? (
        <div className="refund-days">
          {visibleDates.map(date => {
            const completed = completedDates.has(date);
            const dayTotal = expenseTotal(expenses.filter(expense => expense.date === date));
            return (
              <div className={completed ? "refund-day refund-day--completed" : "refund-day"} key={date}>
                <input
                  className="refund-day__checkbox"
                  type="checkbox"
                  checked={completed}
                  aria-label={`Возврат за ${formatExpenseDate(date)} оформлен`}
                  onChange={() => toggleCompleted(date)}
                />
                <button
                  type="button"
                  className="refund-day__button"
                  aria-pressed={selectedDate === date}
                  onClick={() => setSelectedDate(date)}
                >
                  <span className="refund-day__date">{formatExpenseDate(date)}</span>
                  <strong className="refund-day__amount">{formatMoney(dayTotal)}</strong>
                </button>
              </div>
            );
          })}
        </div>
      ) : <p className="empty">Пока нет расходов</p>}
      {selectedResult && (
        <Modal
          title={`Возврат за ${formatExpenseDate(selectedDate)}`}
          onClose={() => setSelectedDate(null)}
          className="modal--refund-details"
          footer={<Button variant="primary" onClick={() => setSelectedDate(null)}>Закрыть</Button>}
        >
          <div className="salary-pockets refund-pockets">
            {selectedResult.pockets.filter(pocket => pocket.total > 0).map(pocket => (
              <section className="salary-pocket" key={pocket.name}>
                <header className="salary-pocket__header">
                  <strong className="salary-pocket__title">{pocket.name}</strong>
                  <span className="salary-pocket__total">{formatMoney(pocket.total)}</span>
                </header>
                {pocket.categories.map(category => (
                  <div className="salary-pocket__row" key={category.name}>
                    <span className="salary-pocket__category">{category.name}</span>
                    <strong className="salary-pocket__amount">{formatMoney(category.amount)}</strong>
                  </div>
                ))}
              </section>
            ))}
          </div>
        </Modal>
      )}
    </Modal>
  );
}
