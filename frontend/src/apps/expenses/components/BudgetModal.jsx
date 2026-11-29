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
        <div className="budget-table__head"><span>Категория</span><span>Бюджет</span><span>Среднее за 12 мес.</span><span>Оптимизация</span></div>
        {categories.map(category => (
          <div className="budget-table__row" key={category}>
            <strong>{category}</strong>
            <input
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
            <span title={average.monthsCount ? `Среднее за ${average.monthsCount} мес. в пределах последних 12 месяцев` : "Нет данных"}>
              {average.monthsCount ? formatMoney(average.averages[category]) : "—"}
            </span>
            <span title={`Фактические расходы за анализируемый период: ${formatMoney(optimization.spending[category] || 0)}`}>
              {optimization.hasData ? formatMoney(optimization.suggestions[category]) : "—"}
            </span>
          </div>
        ))}
      </div>
      <p className="budget-total"><span>Всего распределено</span><strong>{formatMoney(total)}</strong></p>
      {error && <p className="form-error" role="alert">{error}</p>}
    </Modal>
  );
}
