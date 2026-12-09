import { useState } from "react";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";

export default function ShoppingWizard({ categories, error, onFinish, onCancel }) {
  const [step, setStep] = useState(0);
  const [selected, setSelected] = useState(() => new Set());
  const [customItems, setCustomItems] = useState({});
  const [newItemName, setNewItemName] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const category = categories[step];
  const categoryItems = [...category.items, ...(customItems[category.id] || [])];
  const isLast = step === categories.length - 1;

  const toggleItem = itemId => {
    setSelected(current => {
      const next = new Set(current);
      if (next.has(itemId)) next.delete(itemId);
      else next.add(itemId);
      return next;
    });
  };

  const addCustomItem = event => {
    event.preventDefault();
    const name = newItemName.trim();
    if (!name) return;
    const item = { id: crypto.randomUUID(), name };
    setCustomItems(current => ({
      ...current,
      [category.id]: [...(current[category.id] || []), item],
    }));
    setSelected(current => new Set(current).add(item.id));
    setNewItemName("");
  };

  const changeStep = nextStep => {
    setStep(nextStep);
    setNewItemName("");
  };

  const finish = async () => {
    setSubmitting(true);
    const items = categories.flatMap(itemCategory => [...itemCategory.items, ...(customItems[itemCategory.id] || [])]
      .filter(item => selected.has(item.id))
      .map(item => ({ id: item.id, name: item.name, category: itemCategory.name, checked: false })));
    await onFinish(items);
    setSubmitting(false);
  };

  return (
    <section className="shopping-wizard">
      <header className="shopping-wizard__header">
        <div>
          <span className="shopping-wizard__progress-label">Категория {step + 1} из {categories.length}</span>
          <h2 className="shopping-wizard__title">{category.name}</h2>
        </div>
        <span className="shopping-wizard__selected">Выбрано: {selected.size}</span>
      </header>
      <div className="shopping-wizard__progress" aria-hidden="true">
        <span style={{ width: `${((step + 1) / categories.length) * 100}%` }} />
      </div>
      <div className="shopping-check-list">
        {categoryItems.map(item => (
          <label className="shopping-check" key={item.id}>
            <input className="shopping-check__input" type="checkbox" checked={selected.has(item.id)} onChange={() => toggleItem(item.id)} />
            <span className="shopping-check__text">{item.name}</span>
          </label>
        ))}
        {!categoryItems.length && <p className="empty">В этой категории пока нет продуктов.</p>}
      </div>
      <form className="shopping-add-item" onSubmit={addCustomItem}>
        <input
          className="form-input"
          type="text"
          required
          maxLength="200"
          aria-label={`Добавить свой товар в категорию ${category.name}`}
          placeholder="Добавить свой товар"
          value={newItemName}
          onChange={event => setNewItemName(event.target.value)}
        />
        <Button type="submit"><Icon name="plus" size={18} />Добавить</Button>
      </form>
      {error && <p className="form-error" role="alert">{error}</p>}
      <footer className="shopping-wizard__footer">
        <Button onClick={step === 0 ? onCancel : () => changeStep(step - 1)} disabled={submitting}>
          {step === 0 ? "Отмена" : "Назад"}
        </Button>
        <Button variant="primary" onClick={isLast ? finish : () => changeStep(step + 1)} disabled={submitting}>
          {submitting ? "Сохранение…" : isLast ? "Получить список" : "Следующая категория"}
          {!submitting && <Icon name={isLast ? "check" : "arrow-right"} size={18} />}
        </Button>
      </footer>
    </section>
  );
}
