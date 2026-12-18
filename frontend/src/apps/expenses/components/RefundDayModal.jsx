import { useEffect, useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import { apiRequest } from "@/shared/api/client.js";
import { useAuth } from "@/app/AuthContext.jsx";
import { formatExpenseDate, formatMoney } from "../expenseUtils.js";

const EMPTY_ALLOCATION = { refunded_amount: "", overbudget_amount: "", completed: false };
const EXCLUDED_ACCOUNTS = new Set(["Основное", "Накопления"]);

export default function RefundDayModal({ result, date, onCancel, onCompletedChange }) {
  const { familyId } = useAuth();
  const [allocations, setAllocations] = useState({});
  const [loading, setLoading] = useState(true);
  const [savingAccount, setSavingAccount] = useState(null);
  const [error, setError] = useState("");
  const pockets = result.pockets.filter(pocket => pocket.total > 0 && !EXCLUDED_ACCOUNTS.has(pocket.name));

  useEffect(() => {
    let active = true;
    apiRequest(`/families/${familyId}/refunds/allocations`)
      .then(data => {
        if (!active) return;
        const byAccount = {};
        data.items.filter(item => item.date === date).forEach(item => {
          byAccount[item.account] = {
            ...item,
            refunded_amount: item.refunded_amount > 0 ? item.refunded_amount : "",
            overbudget_amount: item.overbudget_amount > 0 ? item.overbudget_amount : "",
          };
        });
        setAllocations(byAccount);
        onCompletedChange(date, pockets.length > 0 && pockets.every(pocket => byAccount[pocket.name]?.completed === true))
          .catch(requestError => {
            if (active) setError(requestError.message);
          });
      })
      .catch(requestError => {
        if (active) setError(requestError.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [familyId, date]);

  const changeRefund = (pocket, value) => {
    const allocation = { ...EMPTY_ALLOCATION, ...allocations[pocket.name] };
    setAllocations(current => ({
      ...current,
      [pocket.name]: {
        ...allocation,
        refunded_amount: value,
        overbudget_amount: value === "" ? "" : Math.max(0, pocket.total - Number(value)),
      },
    }));
  };

  const saveAllocation = async (pocket, values) => {
    const refundedAmount = Number(values.refunded_amount) || 0;
    const overbudgetAmount = Number(values.overbudget_amount) || 0;
    if (refundedAmount + overbudgetAmount > pocket.total) {
      setError("Возврат не может превышать расходы по счёту");
      return;
    }
    setSavingAccount(pocket.name);
    setError("");
    try {
      const data = await apiRequest(`/families/${familyId}/refunds/allocations`, {
        method: "PUT",
        body: {
          date,
          account: pocket.name,
          total: pocket.total,
          refunded_amount: refundedAmount,
          overbudget_amount: overbudgetAmount,
          completed: values.completed === true,
        },
      });
      setAllocations(current => ({ ...current, [pocket.name]: data }));
      const allCompleted = pockets.every(item => (
        item.name === pocket.name ? data.completed : allocations[item.name]?.completed === true
      ));
      await onCompletedChange(date, allCompleted);
      window.dispatchEvent(new Event("family:overspending-changed"));
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSavingAccount(null);
    }
  };

  return (
    <Modal
      title={`Возврат за ${formatExpenseDate(date)}`}
      onClose={onCancel}
      className="modal--refund-details"
      footer={<Button variant="primary" onClick={onCancel}>Закрыть</Button>}
    >
      {error && <p className="form-error" role="alert">{error}</p>}
      {loading ? <div className="loading"><span className="spinner" /><span className="loading__text">Загрузка</span></div> : (
        <div className="salary-pockets refund-pockets">
          {pockets.map(pocket => {
            const allocation = { ...EMPTY_ALLOCATION, ...allocations[pocket.name] };
            return (
              <section className={allocation.completed ? "salary-pocket refund-account refund-account--completed" : "salary-pocket refund-account"} key={pocket.name}>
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
                <div className="refund-account__fields">
                  <label className="form-label">
                    Возврат
                    <input
                      className="form-input"
                      type="number"
                      min="0"
                      max={pocket.total}
                      step="1"
                      value={allocation.refunded_amount}
                      disabled={savingAccount === pocket.name}
                      onChange={event => changeRefund(pocket, event.target.value)}
                      onBlur={() => saveAllocation(pocket, { ...EMPTY_ALLOCATION, ...allocations[pocket.name] })}
                    />
                  </label>
                  <label className="form-label">
                    Сверх бюджета
                    <input
                      className="form-input"
                      type="number"
                      readOnly
                      aria-readonly="true"
                      value={allocation.overbudget_amount}
                      disabled={savingAccount === pocket.name}
                    />
                  </label>
                </div>
                <div className="refund-account__actions">
                  <Button
                    size="sm"
                    disabled={savingAccount === pocket.name}
                    onMouseDown={event => event.preventDefault()}
                    onClick={() => saveAllocation(pocket, { ...allocation, completed: true })}
                  >
                    {allocation.completed ? "Возврат завершен" : "Совершить возврат"}
                  </Button>
                </div>
              </section>
            );
          })}
        </div>
      )}
    </Modal>
  );
}
