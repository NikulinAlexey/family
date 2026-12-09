import { useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";

export default function NoteModal({ note, error, onSave, onCancel, onAskDelete }) {
  const [text, setText] = useState(note?.text || "");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async event => {
    event.preventDefault();
    setSubmitting(true);
    await onSave({ text });
    setSubmitting(false);
  };

  return (
    <Modal
      title={note ? "Редактировать заметку" : "Новая заметка"}
      onClose={onCancel}
      footer={(
        <>
          <Button onClick={onCancel} disabled={submitting}>Отмена</Button>
          {note && <Button variant="danger" onClick={onAskDelete} disabled={submitting}>Удалить</Button>}
          <Button type="submit" form="note-form" variant="primary" disabled={submitting}>
            {submitting ? "Сохранение…" : "Сохранить"}
          </Button>
        </>
      )}
    >
      <form id="note-form" onSubmit={handleSubmit}>
        <label className="form-label">
          Текст заметки
          <textarea
            className="form-textarea"
            rows="8"
            required
            autoFocus
            maxLength="2000"
            placeholder={"Например:\nКупить продукты\nПозвонить бабушке"}
            value={text}
            onChange={event => setText(event.target.value)}
          />
        </label>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
