import { useMemo, useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import { formatMoney } from "../expenseUtils.js";
import { calculatePocketAllocation, SALARY_POCKETS } from "../budgetUtils.js";

export default function SeparateSalaryModal({ categories, budgets, error, onDistribute, onCancel }) {
  const [account, setAccount] = useState(SALARY_POCKETS[0].name);
  const [amount, setAmount] = useState("");
  const [saving, setSaving] = useState(false);
  const result = useMemo(
    () => calculatePocketAllocation(amount, categories, budgets, account),
    [amount, categories, budgets, account],
  );

  const distribute = async () => {
    setSaving(true);
    const saved = await onDistribute(result);
    setSaving(false);
    if (saved) onCancel();
  };

  return (
    <Modal
      title="Добавить отдельно"
      onClose={onCancel}
      footer={(
        <>
          <Button onClick={onCancel}>Отмена</Button>
          <Button variant="primary" disabled={!result || saving} onClick={distribute}>{saving ? "Добавление…" : "Добавить"}</Button>
        </>
      )}
    >
      <div className="separate-salary-form">
        <label className="form-label">
          Счёт
          <select className="form-select" value={account} onChange={event => setAccount(event.target.value)}>
            {SALARY_POCKETS.map(pocket => <option className="form-select__option" key={pocket.name} value={pocket.name}>{pocket.name}</option>)}
          </select>
        </label>
        <label className="form-label">
          Сумма
          <input className="form-input" type="number" min="1" step="1" inputMode="numeric" autoFocus placeholder="0" value={amount} onChange={event => setAmount(event.target.value)} />
        </label>
      </div>
      {result ? (
        <section className="salary-pocket separate-salary-result">
          <header className="salary-pocket__header"><strong className="salary-pocket__title">{result.name}</strong><span className="salary-pocket__total">{formatMoney(result.total)}</span></header>
          {result.categories.filter(category => category.amount > 0).map(category => (
            <div className="salary-pocket__row" key={category.name}>
              <span className="salary-pocket__category">{category.name}<small className="salary-pocket__share">{category.share.toFixed(1).replace(".", ",")}%</small></span>
              <strong className="salary-pocket__amount">{formatMoney(category.amount)}</strong>
            </div>
          ))}
        </section>
      ) : <p className="empty">Введите сумму, чтобы увидеть распределение</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
    </Modal>
  );
}
