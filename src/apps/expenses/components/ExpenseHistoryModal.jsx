import { useMemo, useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import { expenseTotal, formatExpenseDate, formatMoney, monthLabel } from "../expenseUtils.js";

export default function ExpenseHistoryModal({ expenses, months, onEdit, onDelete, onCancel }) {
  const [month, setMonth] = useState("all");
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => expenses.filter(expense => {
    const monthMatches = month === "all" || expense.date.startsWith(month);
    const searchMatches = !search.trim() || `${expense.item} ${expense.category}`.toLocaleLowerCase("ru-RU").includes(search.trim().toLocaleLowerCase("ru-RU"));
    return monthMatches && searchMatches;
  }), [expenses, month, search]);

  return (
    <Modal
      title="История расходов"
      onClose={onCancel}
      className="modal--expense-history"
      footer={<Button onClick={onCancel}>Закрыть</Button>}
    >
      <div className="expense-history__filters">
        <label>
          Месяц
          <select value={month} onChange={event => setMonth(event.target.value)}>
            <option value="all">Все месяцы</option>
            {months.map(item => <option value={item} key={item}>{monthLabel(item)}</option>)}
          </select>
        </label>
        <label>
          Поиск
          <input type="text" placeholder="Покупка или категория" value={search} onChange={event => setSearch(event.target.value)} />
        </label>
      </div>
      <p className="expense-history__total">{filtered.length} записей · {formatMoney(expenseTotal(filtered))}</p>
      {filtered.length ? (
        <ul className="expense-history__list">
          {filtered.map(expense => (
            <li key={expense.id}>
              <button type="button" className="expense-history__edit" onClick={() => onEdit(expense)}>
                <span><strong>{expense.item}</strong><small>{formatExpenseDate(expense.date)} · {expense.category}</small></span>
                <span><strong>{formatMoney(expense.amount)}</strong><small>{expense.quantity} {expense.unit}</small></span>
              </button>
              <Button isSquare size="sm" variant="danger-ghost" aria-label={`Удалить расход ${expense.item}`} onClick={() => onDelete(expense.id)}>
                <Icon name="delete" size={17} />
              </Button>
            </li>
          ))}
        </ul>
      ) : <p className="empty">Ничего не найдено</p>}
    </Modal>
  );
}
