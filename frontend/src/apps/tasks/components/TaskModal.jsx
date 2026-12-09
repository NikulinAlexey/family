import { useRef, useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";

export default function TaskModal({ editTask, categories, error, onSave, onCancel, onAskDelete }) {
  const isEdit = Boolean(editTask);
  const [chainTexts, setChainTexts] = useState(() => [editTask ? editTask.text : ""]);
  const [repeatMode, setRepeatMode] = useState(() => (editTask?.repeat_days ? "days" : ""));
  const [days, setDays] = useState(() => String(editTask?.repeat_days || 7));
  const [urgency, setUrgency] = useState(() => (editTask?.urgency === "urgent" ? "urgent" : "not_urgent"));
  const [category, setCategory] = useState(() => editTask?.category || "Без категории");
  const [submitting, setSubmitting] = useState(false);
  const fieldsRef = useRef(null);

  const updateChainText = (index, value) => {
    setChainTexts(previous => previous.map((text, current) => current === index ? value : text));
  };

  const addChainField = () => {
    setChainTexts(previous => [...previous, ""]);
    requestAnimationFrame(() => {
      const areas = fieldsRef.current?.querySelectorAll(".chain-text");
      if (areas?.length) areas[areas.length - 1].focus();
    });
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setSubmitting(true);
    await onSave({
      editId: editTask?.id || null,
      texts: chainTexts.map(text => text.trim()).filter(Boolean),
      repeatMode,
      days,
      urgency,
      category,
    });
    setSubmitting(false);
  };

  return (
    <Modal
      title={isEdit ? "Редактировать задание" : "Новое задание"}
      onClose={onCancel}
      footer={
        <>
          <Button onClick={onCancel} disabled={submitting}>Отмена</Button>
          {isEdit && <Button variant="danger" onClick={onAskDelete} disabled={submitting}>Удалить</Button>}
          <Button type="submit" form="task-form" variant="primary" disabled={submitting}>
            {submitting ? "Сохранение…" : isEdit ? "Сохранить" : "Добавить"}
          </Button>
        </>
      }
    >
      <form className="task-form" id="task-form" onSubmit={handleSubmit}>
        <label className="form-label">
          Задание
          <div className="chain-fields" ref={fieldsRef}>
            {chainTexts.map((value, index) => (
              <div className="chain-field" key={index}>
                <textarea
                  className="form-textarea chain-text"
                  rows="3"
                  maxLength="500"
                  value={value}
                  placeholder={index === 0 ? "Напишите задание" : "Следующее задание в цепочке"}
                  autoFocus={index === 0}
                  onChange={event => updateChainText(index, event.target.value)}
                />
                {index > 0 && (
                  <Button
                    className="chain-remove"
                    isSquare
                    variant="ghost"
                    size="sm"
                    title="Убрать это задание из цепочки"
                    aria-label="Убрать это задание из цепочки"
                    onClick={() => setChainTexts(previous => previous.length > 1 ? previous.filter((_, current) => current !== index) : previous)}
                  >
                    <Icon name="close" size={16} />
                  </Button>
                )}
              </div>
            ))}
          </div>
          {!isEdit && (
            <Button className="chain-add" variant="text" onClick={addChainField}>
              <Icon name="plus" size={16} /> Добавить следующее задание
            </Button>
          )}
        </label>
        <label className="form-label">
          Категория
          <input
            className="form-input"
            type="text"
            list="task-category-options"
            required
            maxLength="60"
            placeholder="Например, Дом или Новый год"
            value={category}
            onFocus={() => {
              if (category === "Без категории") setCategory("");
            }}
            onChange={event => setCategory(event.target.value)}
          />
          <datalist id="task-category-options">
            {categories.map(item => <option key={item} value={item} />)}
          </datalist>
          <span className="form-hint">Выберите существующую категорию или введите новую.</span>
        </label>
        <label className="form-label">
          Повторение
          <select className="form-select" value={repeatMode} onChange={event => setRepeatMode(event.target.value)}>
            <option className="form-select__option" value="">Не повторять</option>
            <option className="form-select__option" value="days">Через N дней после выполнения</option>
          </select>
        </label>
        {repeatMode === "days" && (
          <label className="form-label task-form__repeat-days">Количество дней<input className="form-input" type="number" min="1" max="365" value={days} onChange={event => setDays(event.target.value)} /></label>
        )}
        <fieldset className="urgency">
          <legend className="urgency__legend">Срочность</legend>
          <label className="form-label radio-option">
            <input className="radio-option__input" type="radio" name="urgency" value="not_urgent" checked={urgency === "not_urgent"} onChange={() => setUrgency("not_urgent")} />
            <span className="radio-option__label">Не срочно</span>
          </label>
          <label className="form-label radio-option">
            <input className="radio-option__input" type="radio" name="urgency" value="urgent" checked={urgency === "urgent"} onChange={() => setUrgency("urgent")} />
            <span className="radio-option__label">Срочно</span>
          </label>
        </fieldset>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
