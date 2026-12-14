import { useRef, useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import { getDishTypeLabel, scaleIngredients } from "../recipeUtils.js";

export default function RecipeDetailsModal({ recipe, error, onCancel, onEdit, onSaveIngredients }) {
  const [ingredients, setIngredients] = useState(() => recipe.ingredients.map(item => ({ ...item })));
  const [saving, setSaving] = useState(false);
  const amountStartRef = useRef("");

  const changeAmount = (index, value) => {
    setIngredients(current => current.map((item, currentIndex) => currentIndex === index ? { ...item, amount: value } : item));
  };

  const saveAmount = async (index, value) => {
    if (amountStartRef.current === value) return;
    const updated = scaleIngredients(ingredients, index, amountStartRef.current, value);
    setIngredients(updated);
    setSaving(true);
    await onSaveIngredients(updated);
    setSaving(false);
  };
  return (
    <Modal
      title={recipe.title}
      onClose={onCancel}
      className="modal--recipe-details"
      footer={<Button onClick={onCancel}>Закрыть</Button>}
    >
      <Button className="recipe-details__edit" size="sm" onClick={onEdit}>Изменить</Button>
      <p className="recipe-details__type">{getDishTypeLabel(recipe.dish_type)}</p>
      {recipe.description && <p className="recipe-details__description">{recipe.description}</p>}
      {error && <p className="form-error" role="alert">{error}</p>}
      <section className="recipe-details__section">
        <h3>Ингредиенты</h3>
        {recipe.ingredients.length ? (
          <ul className="recipe-details__ingredients">
            {ingredients.map((item, index) => (
              <li key={item.name}>
                <span>{item.name}</span>
                <input
                  className="form-input recipe-details__amount-input"
                  type="text"
                  inputMode="decimal"
                  maxLength="60"
                  aria-label={`Количество: ${item.name}`}
                  value={item.amount}
                  disabled={saving}
                  onFocus={() => { amountStartRef.current = item.amount; }}
                  onChange={event => changeAmount(index, event.target.value)}
                  onBlur={event => saveAmount(index, event.target.value)}
                />
              </li>
            ))}
          </ul>
        ) : <p className="empty">Ингредиенты не указаны</p>}
      </section>
      <section className="recipe-details__section">
        <h3>Приготовление</h3>
        {recipe.steps.length ? (
          <ol className="recipe-details__steps">
            {[...recipe.steps].sort((a, b) => a.order - b.order).map(step => <li key={step.order}>{step.text}</li>)}
          </ol>
        ) : <p className="empty">Этапы приготовления не указаны</p>}
      </section>
    </Modal>
  );
}
