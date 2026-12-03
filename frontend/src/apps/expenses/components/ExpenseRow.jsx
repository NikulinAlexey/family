import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import { formatMoney } from "../expenseUtils.js";

export default function ExpenseRow({ row, index, open, categories, onToggle, onChange, onRemove, onPredict, showDate = true }) {
  const update = (field, value) => onChange(row.uid, field, value);
  const handleNumberWheel = event => {
    if (document.activeElement === event.currentTarget) event.currentTarget.blur();
  };

  return (
    <section className={open ? "expense-draft expense-draft--open" : "expense-draft"}>
      <div className="expense-draft__header">
        <button className="expense-draft__toggle" type="button" onClick={() => onToggle(row.uid)} aria-expanded={open}>
          <span className="expense-draft__description"><small className="expense-draft__number">Трата {index + 1}</small><strong className="expense-draft__item">{row.item || "Новая покупка"}</strong></span>
          <span className="expense-draft__summary">{row.amount ? formatMoney(row.amount) : ""}<Icon name="chevron-down" size={17} /></span>
        </button>
        {onRemove && <Button isSquare size="sm" variant="danger-ghost" aria-label={`Удалить трату ${index + 1}`} onClick={() => onRemove(row.uid)}><Icon name="delete" size={16} /></Button>}
      </div>
      {open && (
        <div className="expense-draft__body">
          {showDate && (
            <label className="form-label">
              Дата
              <input className="form-input" type="date" required value={row.date} onChange={event => update("date", event.target.value)} />
            </label>
          )}
          <label className="form-label">
            Что купили
            <input
              className="form-input"
              type="text"
              required
              maxLength="120"
              placeholder="Например, молоко"
              value={row.item}
              onChange={event => update("item", event.target.value)}
              onBlur={() => onPredict(row.uid)}
            />
          </label>
          <label className="form-label">
            Категория
            <select className="form-select" required value={row.category} onChange={event => update("category", event.target.value)}>
              {categories.map(category => <option className="form-select__option" key={category} value={category}>{category}</option>)}
            </select>
          </label>
          <div className="expense-draft__numbers">
            <label className="form-label">
              Сумма, ₽
              <input className="form-input" type="number" required min="0.01" max="100000000" step="0.01" inputMode="decimal" value={row.amount} onChange={event => update("amount", event.target.value)} onWheel={handleNumberWheel} />
            </label>
            <label className="form-label">
              Количество
              <input className="form-input" type="number" required min="0.001" max="1000000" step="0.001" inputMode="decimal" value={row.quantity} onChange={event => update("quantity", event.target.value)} onWheel={handleNumberWheel} />
            </label>
            <label className="form-label">
              Единица
              <select className="form-select" value={row.unit} onChange={event => update("unit", event.target.value)}>
                <option className="form-select__option" value="шт">шт</option>
                <option className="form-select__option" value="кг">кг</option>
                <option className="form-select__option" value="л">л</option>
              </select>
            </label>
          </div>
        </div>
      )}
    </section>
  );
}
