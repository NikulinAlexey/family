import { useMemo, useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import { formatExpenseDate, formatMoney, localDateInput } from "../expenseUtils.js";
import { getRefundBreakdown } from "../budgetUtils.js";

export default function RefundModal({ expenses, categories, onCancel }) {
  const [startDate, setStartDate] = useState(localDateInput);
  const [endDate, setEndDate] = useState(localDateInput);
  const validPeriod = startDate <= endDate;
  const result = useMemo(
    () => validPeriod ? getRefundBreakdown(expenses, categories, startDate, endDate) : null,
    [expenses, categories, startDate, endDate, validPeriod],
  );

  return (
    <Modal
      title="Возврат средств"
      onClose={onCancel}
      className="modal--refund"
      footer={<Button variant="primary" onClick={onCancel}>Закрыть</Button>}
    >
      <div className="refund-period">
        <label className="form-label">
          Первый день
          <input className="form-input" type="date" required value={startDate} onChange={event => setStartDate(event.target.value)} />
        </label>
        <label className="form-label">
          Последний день
          <input className="form-input" type="date" required value={endDate} onChange={event => setEndDate(event.target.value)} />
        </label>
      </div>
      {!validPeriod && <p className="form-error" role="alert">Последний день не может быть раньше первого.</p>}
      {result && (
        <>
          <div className="refund-summary">
            <span className="refund-summary__period">
              {startDate === endDate ? formatExpenseDate(startDate) : `${formatExpenseDate(startDate)} — ${formatExpenseDate(endDate)}`}
            </span>
            <strong className="refund-summary__total">{formatMoney(result.total)}</strong>
          </div>
          {result.count ? (
            <div className="salary-pockets refund-pockets">
              {result.pockets.map(pocket => (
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
          ) : <p className="empty">За выбранный период трат нет</p>}
        </>
      )}
    </Modal>
  );
}
