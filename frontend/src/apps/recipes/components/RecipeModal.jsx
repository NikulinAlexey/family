import { useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";

function initialState(recipe) {
  return {
    title: recipe?.title || "",
    description: recipe?.description || "",
    ingredients: recipe?.ingredients.map(item => `${item.name} | ${item.amount}`).join("\n") || "",
    steps: recipe?.steps.map(step => step.text).join("\n") || "",
    cooking_minutes: recipe?.cooking_minutes ?? "",
    servings: recipe?.servings ?? "",
    tags: recipe?.tags.join(", ") || "",
    is_favorite: recipe?.is_favorite || false,
  };
}

export default function RecipeModal({ recipe, error, onSave, onCancel, onAskDelete }) {
  const [form, setForm] = useState(() => initialState(recipe));
  const [submitting, setSubmitting] = useState(false);
  const update = (field, value) => setForm(current => ({ ...current, [field]: value }));

  const handleSubmit = async event => {
    event.preventDefault();
    setSubmitting(true);
    const payload = {
      title: form.title,
      description: form.description,
      ingredients: form.ingredients.split("\n").map(line => line.trim()).filter(Boolean).map(line => {
        const [name, ...amount] = line.split("|");
        return { name: name.trim(), amount: amount.join("|").trim() };
      }),
      steps: form.steps.split("\n").map(line => line.trim()).filter(Boolean).map((text, order) => ({ order, text })),
      cooking_minutes: form.cooking_minutes === "" ? null : Number(form.cooking_minutes),
      servings: form.servings === "" ? null : Number(form.servings),
      tags: form.tags.split(",").map(tag => tag.trim()).filter(Boolean),
      is_favorite: form.is_favorite,
    };
    await onSave(payload);
    setSubmitting(false);
  };

  return (
    <Modal
      title={recipe ? "Редактировать рецепт" : "Новый рецепт"}
      onClose={onCancel}
      className="modal--recipe"
      footer={
        <>
          <Button onClick={onCancel}>Отмена</Button>
          {recipe && <Button variant="danger" onClick={onAskDelete}>Удалить</Button>}
          <Button type="submit" form="recipe-form" variant="primary" disabled={submitting}>
            {submitting ? "Сохранение…" : "Сохранить"}
          </Button>
        </>
      }
    >
      <form className="recipe-form" id="recipe-form" onSubmit={handleSubmit}>
        <label className="form-label">Название<input className="form-input" type="text" required maxLength="200" value={form.title} onChange={event => update("title", event.target.value)} /></label>
        <label className="form-label">Описание<textarea className="form-textarea" rows="3" maxLength="2000" value={form.description} onChange={event => update("description", event.target.value)} /></label>
        <label className="form-label">
          Ингредиенты
          <textarea className="form-textarea" rows="5" placeholder={"Свёкла | 2 шт.\nКапуста | 300 г"} value={form.ingredients} onChange={event => update("ingredients", event.target.value)} />
          <small className="recipe-form__hint">Один ингредиент на строку, количество — после |</small>
        </label>
        <label className="form-label">Приготовление<textarea className="form-textarea" rows="6" placeholder="Каждый шаг с новой строки" value={form.steps} onChange={event => update("steps", event.target.value)} /></label>
        <div className="recipe-form__numbers">
          <label className="form-label">Время, мин<input className="form-input" type="number" min="0" max="10000" value={form.cooking_minutes} onChange={event => update("cooking_minutes", event.target.value)} /></label>
          <label className="form-label">Порций<input className="form-input" type="number" min="1" max="100" value={form.servings} onChange={event => update("servings", event.target.value)} /></label>
        </div>
        <label className="form-label">Теги через запятую<input className="form-input" type="text" maxLength="400" value={form.tags} onChange={event => update("tags", event.target.value)} /></label>
        <label className="form-label radio-option"><input className="radio-option__input" type="checkbox" checked={form.is_favorite} onChange={event => update("is_favorite", event.target.checked)} /><span className="radio-option__label">В избранное</span></label>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
