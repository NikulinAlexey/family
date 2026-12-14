import { useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import { SALARY_POCKETS } from "../budgetUtils.js";

const accounts = SALARY_POCKETS.map(pocket => pocket.name);

export default function OverspendModal({ entry, error, onSave, onCancel, onAskDelete }) {
  const [category, setCategory] = useState(entry?.category || accounts[0] || "");
  const [amount, setAmount] = useState(entry ? String(entry.amount) : "");
  const [targetCategory, setTargetCategory] = useState(entry?.target_category || accounts[0] || "");
  const [customTarget, setCustomTarget] = useState(() => Boolean(entry?.target_category && !accounts.includes(entry.target_category)));
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async event => {
    event.preventDefault();
    setSubmitting(true);
    await onSave({ category, amount: Number(amount), target_category: targetCategory });
    setSubmitting(false);
  };

  return (
    <Modal
      title={entry ? "Изменить запись" : "Добавить запись"}
      onClose={onCancel}
      footer={(
        <>
          <Button onClick={onCancel} disabled={submitting}>Отмена</Button>
          {entry && <Button variant="danger" onClick={onAskDelete} disabled={submitting}>Удалить</Button>}
          <Button type="submit" form="overspend-form" variant="primary" disabled={submitting}>
            {submitting ? "Сохранение…" : "Сохранить"}
          </Button>
        </>
      )}
    >
      <form className="overspend-form" id="overspend-form" onSubmit={handleSubmit}>
        <label className="form-label">
          Счёт
          <select className="form-select" required value={category} onChange={event => setCategory(event.target.value)}>
            {accounts.map(item => <option className="form-select__option" key={item} value={item}>{item}</option>)}
          </select>
        </label>
        <label className="form-label">
          Сумма
          <input className="form-input" type="number" min="0.01" step="0.01" inputMode="decimal" required autoFocus placeholder="0" value={amount} onChange={event => setAmount(event.target.value)} />
        </label>
        <label className="form-label">
          Какому счёту должен
          <select
            className="form-select"
            required
            value={customTarget ? "custom" : targetCategory}
            onChange={event => {
              const isCustom = event.target.value === "custom";
              setCustomTarget(isCustom);
              if (isCustom) setTargetCategory("");
              else setTargetCategory(event.target.value);
            }}
          >
            {accounts.map(item => <option className="form-select__option" key={item} value={item}>{item}</option>)}
            <option className="form-select__option" value="custom">Другой счёт…</option>
          </select>
        </label>
        {customTarget && (
          <label className="form-label">
            Новый счёт
            <input
              className="form-input"
              type="text"
              required
              autoFocus
              maxLength="80"
              placeholder="Введите название счёта"
              value={targetCategory}
              onChange={event => setTargetCategory(event.target.value)}
            />
          </label>
        )}
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
