import { useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import { localDateInput, normalizeItem } from "../expenseUtils.js";
import ExpenseRow from "./ExpenseRow.jsx";
import ReceiptPanel from "./ReceiptPanel.jsx";

let rowSequence = 0;
function createRow(values = {}) {
  rowSequence += 1;
  return {
    uid: `expense-${Date.now()}-${rowSequence}`,
    item: "",
    category: "Прочее",
    amount: "",
    date: localDateInput(),
    quantity: 1,
    unit: "шт",
    ...values,
  };
}

export default function ExpenseModal({ expense, expenses, categories, error, onSave, onCancel, onAskDelete }) {
  const [mode, setMode] = useState("manual");
  const [rows, setRows] = useState(() => [createRow(expense ? { ...expense } : { category: categories[0] || "Прочее" })]);
  const [openIds, setOpenIds] = useState(() => new Set([rows[0].uid]));
  const [categoryTouched, setCategoryTouched] = useState(() => new Set());
  const [submitting, setSubmitting] = useState(false);

  const toggleRow = uid => setOpenIds(current => {
    const next = new Set(current);
    if (next.has(uid)) next.delete(uid);
    else next.add(uid);
    return next;
  });
  const updateRow = (uid, field, value) => {
    if (field === "category") setCategoryTouched(current => new Set(current).add(uid));
    setRows(current => current.map(row => row.uid === uid ? { ...row, [field]: value } : row));
  };
  const addRow = () => {
    const row = createRow({ category: categories[0] || "Прочее" });
    setRows(current => [...current, row]);
    setOpenIds(new Set([row.uid]));
  };
  const removeRow = uid => {
    setRows(current => current.filter(row => row.uid !== uid));
    setOpenIds(current => {
      const next = new Set(current);
      next.delete(uid);
      return next;
    });
  };
  const predictCategory = uid => {
    if (categoryTouched.has(uid)) return;
    const row = rows.find(item => item.uid === uid);
    const match = expenses.find(item => normalizeItem(item.item) === normalizeItem(row.item));
    if (match) updateRow(uid, "category", match.category);
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setSubmitting(true);
    await onSave(rows.map(row => ({
      item: row.item,
      category: row.category,
      amount: Number(row.amount),
      date: row.date,
      quantity: Number(row.quantity),
      unit: row.unit,
    })));
    setSubmitting(false);
  };

  return (
    <Modal
      title={expense ? "Изменить расход" : "Добавить расходы"}
      onClose={onCancel}
      className="modal--expense"
      footer={(
        <>
          <Button onClick={onCancel}>Отмена</Button>
          {expense && <Button variant="danger" onClick={onAskDelete}>Удалить</Button>}
          {mode === "manual" && (
            <Button type="submit" form="expense-form" variant="primary" disabled={submitting}>
              {submitting ? "Сохранение…" : rows.length > 1 ? `Сохранить ${rows.length} траты` : "Сохранить"}
            </Button>
          )}
        </>
      )}
    >
      {!expense && (
        <div className="expense-modes" role="tablist" aria-label="Способ добавления расходов">
          <Button variant={mode === "manual" ? "primary" : "default"} onClick={() => setMode("manual")} role="tab" aria-selected={mode === "manual"}>Вручную</Button>
          <Button variant={mode === "receipt" ? "primary" : "default"} onClick={() => setMode("receipt")} role="tab" aria-selected={mode === "receipt"}><Icon name="camera" size={18} />По фото чека</Button>
        </div>
      )}
      {mode === "receipt" && !expense ? (
        <ReceiptPanel categories={categories} expenses={expenses} error={error} onSave={onSave} />
      ) : (
        <form id="expense-form" onSubmit={handleSubmit}>
          <div className="expense-drafts">
            {rows.map((row, index) => (
              <ExpenseRow
                key={row.uid}
                row={row}
                index={index}
                open={openIds.has(row.uid)}
                categories={categories}
                onToggle={toggleRow}
                onChange={updateRow}
                onRemove={rows.length > 1 ? removeRow : null}
                onPredict={predictCategory}
              />
            ))}
          </div>
          {!expense && <Button variant="text" onClick={addRow}><Icon name="plus" size={17} />Добавить ещё трату</Button>}
          {error && <p className="form-error" role="alert">{error}</p>}
        </form>
      )}
    </Modal>
  );
}
