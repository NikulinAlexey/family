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
          {dates.map(date => {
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
        <section className="refund-day-detail">
          <h3 className="refund-day-detail__title">{formatExpenseDate(selectedDate)}</h3>
          <div className="salary-pockets refund-pockets">
            {selectedResult.pockets.map(pocket => (
              <section className="salary-pocket" key={pocket.name}>
                <header className="salary-pocket__header">
                  <strong className="salary-pocket__title">{pocket.name}</strong>
                  <span className="salary-pocket__total">{formatMoney(pocket.total)}</span>
                </header>
                {pocket.categories.length ? pocket.categories.map(category => (
                  <div className="salary-pocket__row" key={category.name}>
                    <span className="salary-pocket__category">{category.name}</span>
                    <strong className="salary-pocket__amount">{formatMoney(category.amount)}</strong>
                  </div>
                )) : <p className="refund-pocket__empty">Трат нет</p>}
              </section>
            ))}
          </div>
        </section>
      )}
    </Modal>
  );
}
