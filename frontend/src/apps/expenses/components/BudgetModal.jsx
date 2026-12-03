import { useMemo, useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import { formatMoney } from "../expenseUtils.js";
import { getAverageMonthlySpending, getBudgetOptimization } from "../budgetUtils.js";

export default function BudgetModal({ categories, budgets, expenses, error, onSave, onCancel }) {
  const [values, setValues] = useState(() => Object.fromEntries(categories.map(category => [category, budgets[category] || ""])));
  const [saving, setSaving] = useState(false);
  const total = Object.values(values).reduce((sum, value) => sum + Math.max(0, Number(value) || 0), 0);
  const numericBudgets = useMemo(() => Object.fromEntries(categories.map(category => [category, Math.max(0, Number(values[category]) || 0)])), [categories, values]);
  const optimization = useMemo(() => getBudgetOptimization(expenses, categories, budgets, total), [expenses, categories, budgets, total]);
  const average = useMemo(() => getAverageMonthlySpending(expenses, categories), [expenses, categories]);

  const handleSave = async () => {
    setSaving(true);
    await onSave(categories.map(category => ({ category, amount: numericBudgets[category] })));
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
      <p className="budget-note">
        {optimization.hasData
          ? `Оптимизация рассчитана по ${optimization.months.length} последним завершённым месяцам. Общая сумма не меняется.`
          : "Для оптимизации нужны расходы хотя бы за один завершённый месяц."}
      </p>
      <div className="budget-table">
        <div className="budget-table__head"><span className="budget-table__heading">Категория</span><span className="budget-table__heading">Бюджет</span><span className="budget-table__heading">Среднее за 12 мес.</span><span className="budget-table__heading">Оптимизация</span></div>
        {categories.map(category => (
          <div className="budget-table__row" key={category}>
            <strong className="budget-table__category">{category}</strong>
            <input
              className="form-input budget-table__input"
              aria-label={`Бюджет для категории ${category}`}
              type="number"
              min="0"
              max="100000000"
              step="1"
              inputMode="numeric"
              placeholder="Не задан"
              value={values[category]}
              onChange={event => setValues(current => ({ ...current, [category]: event.target.value }))}
            />
            <span className="budget-table__average" title={average.monthsCount ? `Среднее за ${average.monthsCount} мес. в пределах последних 12 месяцев` : "Нет данных"}>
              {average.monthsCount ? formatMoney(average.averages[category]) : "—"}
            </span>
            <span className="budget-table__suggestion" title={`Фактические расходы за анализируемый период: ${formatMoney(optimization.spending[category] || 0)}`}>
              {optimization.hasData ? formatMoney(optimization.suggestions[category]) : "—"}
            </span>
          </div>
        ))}
      </div>
      <p className="budget-total"><span className="budget-total__label">Всего распределено</span><strong className="budget-total__value">{formatMoney(total)}</strong></p>
      {error && <p className="form-error" role="alert">{error}</p>}
    </Modal>
  );
}
