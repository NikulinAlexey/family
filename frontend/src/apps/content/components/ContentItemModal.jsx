import { useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import { CONTENT_COLUMNS } from "../contentColumns.js";

export default function ContentItemModal({ item, initialColumn, error, onSave, onCancel, onAskDelete }) {
  const [text, setText] = useState(item?.text || "");
  const [column, setColumn] = useState(item?.column || initialColumn || "idea");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async event => {
    event.preventDefault();
    setSubmitting(true);
    await onSave({ text, column });
    setSubmitting(false);
  };

  return (
    <Modal
      title={item ? "Редактировать карточку" : "Новая карточка"}
      onClose={onCancel}
      footer={(
        <>
          <Button onClick={onCancel} disabled={submitting}>Отмена</Button>
          {item && <Button variant="danger" onClick={onAskDelete} disabled={submitting}>Удалить</Button>}
          <Button type="submit" form="content-item-form" variant="primary" disabled={submitting}>
            {submitting ? "Сохранение…" : "Сохранить"}
          </Button>
        </>
      )}
    >
      <form className="content-item-form" id="content-item-form" onSubmit={handleSubmit}>
        <label className="form-label">
          Задача
          <textarea
            className="form-textarea"
            rows="6"
            required
            autoFocus
            maxLength="1000"
            placeholder="Например, записать видео о семейном дне"
            value={text}
            onChange={event => setText(event.target.value)}
          />
        </label>
        <label className="form-label">
          Колонка
          <select className="form-select" value={column} onChange={event => setColumn(event.target.value)}>
            {CONTENT_COLUMNS.map(itemColumn => <option className="form-select__option" key={itemColumn.id} value={itemColumn.id}>{itemColumn.label}</option>)}
          </select>
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
