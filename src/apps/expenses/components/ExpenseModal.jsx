import { useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import { localDateInput, normalizeItem } from "../expenseUtils.js";

export default function ExpenseModal({ expense, expenses, categories, error, onSave, onCancel, onAskDelete }) {
  const [form, setForm] = useState(() => ({
    item: expense?.item || "",
    category: expense?.category || categories[0] || "Прочее",
    amount: expense?.amount ?? "",
    date: expense?.date || localDateInput(),
    quantity: expense?.quantity ?? 1,
    unit: expense?.unit || "шт",
  }));
  const [submitting, setSubmitting] = useState(false);
  const [prediction, setPrediction] = useState("");
  const update = (field, value) => setForm(current => ({ ...current, [field]: value }));

  const predictCategory = () => {
    const normalized = normalizeItem(form.item);
    if (!normalized) return;
    const match = expenses.find(item => normalizeItem(item.item) === normalized);
    if (match) {
      update("category", match.category);
      setPrediction(`Категория взята из предыдущей покупки «${match.item}». Её можно изменить.`);
    }
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setSubmitting(true);
    await onSave({
      ...form,
      amount: Number(form.amount),
      quantity: Number(form.quantity),
    });
    setSubmitting(false);
  };

  return (
    <Modal
      title={expense ? "Изменить расход" : "Добавить расход"}
      onClose={onCancel}
      className="modal--expense"
      footer={(
        <>
          <Button onClick={onCancel}>Отмена</Button>
          {expense && <Button variant="danger" onClick={onAskDelete}>Удалить</Button>}
          <Button type="submit" form="expense-form" variant="primary" disabled={submitting}>
            {submitting ? "Сохранение…" : "Сохранить"}
          </Button>
        </>
      )}
    >
      <form id="expense-form" onSubmit={handleSubmit}>
        <label>
          Что купили
          <input
            type="text"
            name="item"
            required
            autoFocus
            maxLength="120"
            placeholder="Например, молоко"
            value={form.item}
            onChange={event => update("item", event.target.value)}
            onBlur={predictCategory}
          />
        </label>
        <label>
          Категория
          <input type="text" required maxLength="80" list="expense-categories" value={form.category} onChange={event => update("category", event.target.value)} />
          <datalist id="expense-categories">{categories.map(category => <option key={category} value={category} />)}</datalist>
        </label>
        {prediction && <p className="form-hint">{prediction}</p>}
        <div className="expense-form__row">
          <label>
            Сумма, ₽
            <input type="number" required min="0.01" max="100000000" step="0.01" inputMode="decimal" value={form.amount} onChange={event => update("amount", event.target.value)} />
          </label>
          <label>
            Дата
            <input type="date" required value={form.date} onChange={event => update("date", event.target.value)} />
          </label>
        </div>
        <div className="expense-form__row">
          <label>
            Количество
            <input type="number" required min="0.001" max="1000000" step="0.001" inputMode="decimal" value={form.quantity} onChange={event => update("quantity", event.target.value)} />
          </label>
          <label>
            Единица
            <select value={form.unit} onChange={event => update("unit", event.target.value)}>
              <option value="шт">шт</option>
              <option value="кг">кг</option>
              <option value="л">л</option>
            </select>
          </label>
        </div>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
