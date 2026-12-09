import { useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";

function createId() {
  return crypto.randomUUID();
}

export default function CatalogEditor({ categories, error, onSave, onCancel }) {
  const [draft, setDraft] = useState(() => categories.map(category => ({
    ...category,
    items: category.items.map(item => ({ ...item })),
  })));
  const [localError, setLocalError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const updateCategory = (categoryId, name) => {
    setDraft(current => current.map(category => category.id === categoryId ? { ...category, name } : category));
  };

  const updateItem = (categoryId, itemId, name) => {
    setDraft(current => current.map(category => category.id === categoryId ? {
      ...category,
      items: category.items.map(item => item.id === itemId ? { ...item, name } : item),
    } : category));
  };

  const addCategory = () => {
    setDraft(current => [...current, { id: createId(), name: "", items: [{ id: createId(), name: "" }] }]);
  };

  const addItem = categoryId => {
    setDraft(current => current.map(category => category.id === categoryId ? {
      ...category,
      items: [...category.items, { id: createId(), name: "" }],
    } : category));
  };

  const handleSubmit = async event => {
    event.preventDefault();
    if (!draft.length || draft.some(category => !category.name.trim() || category.items.some(item => !item.name.trim()))) {
      setLocalError("Заполните названия всех категорий и продуктов");
      return;
    }
    setLocalError("");
    setSubmitting(true);
    await onSave({
      categories: draft.map(category => ({
        ...category,
        name: category.name.trim(),
        items: category.items.map(item => ({ ...item, name: item.name.trim() })),
      })),
    });
    setSubmitting(false);
  };

  return (
    <Modal
      title="Общий список продуктов"
      onClose={onCancel}
      className="modal--shopping-catalog"
      footer={(
        <>
          <Button onClick={onCancel} disabled={submitting}>Отмена</Button>
          <Button type="submit" form="catalog-editor-form" variant="primary" disabled={submitting}>
            {submitting ? "Сохранение…" : "Сохранить"}
          </Button>
        </>
      )}
    >
      <form className="catalog-editor" id="catalog-editor-form" onSubmit={handleSubmit}>
        {draft.map((category, categoryIndex) => (
          <section className="catalog-editor__category" key={category.id}>
            <div className="catalog-editor__category-header">
              <input
                className="form-input catalog-editor__category-name"
                type="text"
                required
                maxLength="80"
                aria-label={`Название категории ${categoryIndex + 1}`}
                placeholder="Название категории"
                value={category.name}
                onChange={event => updateCategory(category.id, event.target.value)}
              />
              <Button
                isSquare
                size="sm"
                variant="danger-ghost"
                aria-label={`Удалить категорию ${category.name || categoryIndex + 1}`}
                onClick={() => setDraft(current => current.filter(item => item.id !== category.id))}
              >
                <Icon name="delete" size={18} />
              </Button>
            </div>
            <div className="catalog-editor__items">
              {category.items.map((item, itemIndex) => (
                <div className="catalog-editor__item" key={item.id}>
                  <input
                    className="form-input"
                    type="text"
                    required
                    maxLength="200"
                    aria-label={`Продукт ${itemIndex + 1} в категории ${category.name || categoryIndex + 1}`}
                    placeholder="Название продукта"
                    value={item.name}
                    onChange={event => updateItem(category.id, item.id, event.target.value)}
                  />
                  <Button
                    isSquare
                    size="sm"
                    variant="ghost"
                    aria-label={`Удалить продукт ${item.name || itemIndex + 1}`}
                    onClick={() => setDraft(current => current.map(itemCategory => itemCategory.id === category.id ? {
                      ...itemCategory,
                      items: itemCategory.items.filter(categoryItem => categoryItem.id !== item.id),
                    } : itemCategory))}
                  >
                    <Icon name="close" size={17} />
                  </Button>
                </div>
              ))}
            </div>
            <Button size="sm" variant="text" onClick={() => addItem(category.id)}><Icon name="plus" size={16} />Добавить продукт</Button>
          </section>
        ))}
        <Button variant="ghost" wide onClick={addCategory}><Icon name="plus" size={18} />Добавить категорию</Button>
        {(localError || error) && <p className="form-error" role="alert">{localError || error}</p>}
      </form>
    </Modal>
  );
}
