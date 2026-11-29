import Modal from "@/shared/ui/Modal.jsx";
import { formatMoney, monthLabel } from "../expenseUtils.js";

export default function CategoryDetailsModal({ category, month, expenses, onCancel }) {
  const grouped = new Map();
  expenses.filter(expense => expense.category === category && expense.date.startsWith(month)).forEach(expense => {
    const key = expense.item.toLocaleLowerCase("ru-RU");
    const current = grouped.get(key) || { item: expense.item, amount: 0 };
    current.amount += Number(expense.amount) || 0;
    grouped.set(key, current);
  });
  const items = [...grouped.values()].sort((a, b) => b.amount - a.amount || a.item.localeCompare(b.item, "ru"));
  const total = items.reduce((sum, item) => sum + item.amount, 0);

  return (
    <Modal title={category} onClose={onCancel} className="modal--category-details">
      <p className="category-details__month">{monthLabel(month)}</p>
      <p className="category-details__total">Итого: <strong>{formatMoney(total)}</strong></p>
      {items.length ? (
        <ul className="category-details__list">
          {items.map(item => (
            <li key={item.item.toLocaleLowerCase("ru-RU")}><strong>{item.item}</strong><span>{formatMoney(item.amount)}</span></li>
          ))}
        </ul>
      ) : <p className="empty">В этом месяце покупок в категории не было</p>}
    </Modal>
  );
}
