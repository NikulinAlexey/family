import { useEffect, useRef, useState } from "react";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import { localDateInput, normalizeItem } from "../expenseUtils.js";
import { extractReceiptDate, parseReceiptText } from "../receiptUtils.js";
import { isPdfFile, readReceiptDocument } from "../documentUtils.js";
import ExpenseRow from "./ExpenseRow.jsx";

let receiptRowSequence = 0;
function createRow(values = {}) {
  receiptRowSequence += 1;
  return {
    uid: `receipt-${Date.now()}-${receiptRowSequence}`,
    item: "",
    category: "Прочее",
    amount: "",
    quantity: 1,
    unit: "шт",
    ...values,
  };
}

export default function ReceiptPanel({ categories, expenses, error, onSave }) {
  const [date, setDate] = useState(localDateInput);
  const [rows, setRows] = useState([]);
  const [openIds, setOpenIds] = useState(new Set());
  const [categoryTouched, setCategoryTouched] = useState(new Set());
  const [preview, setPreview] = useState("");
  const [status, setStatus] = useState("");
  const [localError, setLocalError] = useState("");
  const [processing, setProcessing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileRef = useRef(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => () => {
    if (preview) URL.revokeObjectURL(preview);
  }, [preview]);

  const updateRow = (uid, field, value) => {
    if (field === "category") setCategoryTouched(current => new Set(current).add(uid));
    setRows(current => current.map(row => row.uid === uid ? { ...row, [field]: value } : row));
  };
  const toggleRow = uid => setOpenIds(current => {
    const next = new Set(current);
    if (next.has(uid)) next.delete(uid);
    else next.add(uid);
    return next;
  });
  const addRow = () => {
    const row = createRow({ category: categories[0] || "Прочее" });
    setRows(current => [...current, row]);
    setOpenIds(new Set([row.uid]));
  };
  const removeRow = uid => setRows(current => current.filter(row => row.uid !== uid));
  const predictCategory = uid => {
    if (categoryTouched.has(uid)) return;
    const row = rows.find(item => item.uid === uid);
    const match = expenses.find(item => normalizeItem(item.item) === normalizeItem(row.item));
    if (match) updateRow(uid, "category", match.category);
  };

  const recognizeReceipt = async file => {
    if (!file) return;
    setProcessing(true);
    setLocalError("");
    setStatus("Подготавливаем документ…");
    setRows([]);
    setPreview(isPdfFile(file) ? "" : URL.createObjectURL(file));
    try {
      const result = await readReceiptDocument(file, {
        shouldContinue: () => mounted.current,
        onProgress: ({ stage, page, pages, progress }) => {
          if (!mounted.current) return;
          if (stage === "text") setStatus(`Читаем текст PDF: страница ${page} из ${pages}`);
          else if (stage === "render") setStatus(`Подготавливаем страницу ${page} из ${pages}`);
          else if (progress !== undefined) {
            const pageText = pages > 1 ? `, страница ${page} из ${pages}` : "";
            setStatus(`Распознаём чек${pageText}: ${Math.round(progress * 100)}%`);
          }
        },
      });
      if (!mounted.current) return;
      if (result.preview) setPreview(result.preview);
      const items = parseReceiptText(result.text, expenses).map(item => createRow(item));
      setRows(items);
      setOpenIds(new Set(items.map(item => item.uid)));
      setDate(extractReceiptDate(result.text) || localDateInput());
      setStatus(items.length
        ? `Найдено позиций: ${items.length}. Проверьте значения перед сохранением.`
        : "Позиции не найдены. Добавьте их вручную ниже.");
    } catch (requestError) {
      if (mounted.current && requestError.name !== "AbortError") {
        const passwordProtected = requestError.name === "PasswordException" || /password/i.test(requestError.message);
        setLocalError(passwordProtected
          ? "PDF защищён паролем. Снимите защиту и загрузите файл снова."
          : `Не удалось обработать документ: ${requestError.message}`);
      }
    } finally {
      if (mounted.current) setProcessing(false);
    }
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setSubmitting(true);
    await onSave(rows.map(row => ({
      item: row.item,
      category: row.category,
      amount: Number(row.amount),
      date,
      quantity: Number(row.quantity),
      unit: row.unit,
    })));
    setSubmitting(false);
  };

  return (
    <div className="receipt-panel">
      <input
        ref={fileRef}
        className="visually-hidden"
        type="file"
        accept="image/*,.pdf,application/pdf"
        capture="environment"
        onChange={event => recognizeReceipt(event.target.files?.[0])}
      />
      <div className="receipt-upload">
        {preview && <img src={preview} alt="Превью загруженного чека" />}
        <div>
          <p>Фото и PDF обрабатываются только в браузере и не отправляются на сервер.</p>
          <Button onClick={() => fileRef.current?.click()} disabled={processing}><Icon name="camera" size={18} />{preview ? "Выбрать другой файл" : "Загрузить фото или PDF"}</Button>
        </div>
      </div>
      {status && <p className="receipt-status" aria-live="polite">{status}</p>}
      {localError && <p className="form-error" role="alert">{localError}</p>}
      {(rows.length > 0 || status) && (
        <form id="receipt-form" onSubmit={handleSubmit}>
          <label className="receipt-date">
            Общая дата всех позиций
            <input type="date" required value={date} onChange={event => setDate(event.target.value)} />
          </label>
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
                onRemove={removeRow}
                onPredict={predictCategory}
                showDate={false}
              />
            ))}
          </div>
          <div className="receipt-actions">
            <Button variant="text" onClick={addRow}><Icon name="plus" size={17} />Добавить позицию</Button>
            {rows.length > 0 && <Button type="submit" variant="primary" disabled={submitting || processing}>{submitting ? "Сохранение…" : `Сохранить ${rows.length} позиций`}</Button>}
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
        </form>
      )}
    </div>
  );
}
