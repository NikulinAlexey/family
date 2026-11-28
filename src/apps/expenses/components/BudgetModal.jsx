import { useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import { formatMoney } from "../expenseUtils.js";

export default function BudgetModal({ categories, budgets, error, onSave, onCancel }) {
  const [values, setValues] = useState(() => Object.fromEntries(categories.map(category => [category, budgets[category] || ""])));
  const [saving, setSaving] = useState(false);
  const total = Object.values(values).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0);

  const handleSave = async () => {
    setSaving(true);
    await onSave(categories.map(category => ({ category, amount: Math.max(0, Number(values[category]) || 0) })));
    setSaving(false);
  };

  return (
    <Modal
      title="Бюджеты на месяц"
      onClose={onCancel}
      className="modal--budgets"
      footer={(
        <>
          <Button onClick={onCancel}>Отмена</Button>
          <Button variant="primary" onClick={handleSave} disabled={saving}>{saving ? "Сохранение…" : "Сохранить"}</Button>
        </>
      )}
    >
      <p className="budget-total"><span>Всего распределено</span><strong>{formatMoney(total)}</strong></p>
      <div className="budget-list">
        {categories.map(category => (
          <label key={category}>
            {category}
            <input
              type="number"
              min="0"
              max="100000000"
              step="1"
              inputMode="numeric"
              placeholder="Не задан"
              value={values[category]}
              onChange={event => setValues(current => ({ ...current, [category]: event.target.value }))}
            />
          </label>
        ))}
      </div>
      {error && <p className="form-error" role="alert">{error}</p>}
    </Modal>
  );
}
