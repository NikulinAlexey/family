import { useRef, useState } from "react";
import Modal from "@/shared/ui/Modal.jsx";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import { DISH_TYPE_OPTIONS, scaleIngredients } from "../recipeUtils.js";

export default function RecipeModal({ recipe, error, onSave, onCancel, onAskDelete }) {
  const [title, setTitle] = useState(recipe?.title || "");
  const [ingredients, setIngredients] = useState(() => recipe?.ingredients.map(item => ({ ...item })) || [{ name: "", amount: "" }]);
  const [steps, setSteps] = useState(() => recipe?.steps.map(step => ({ text: step.text })) || [{ text: "" }]);
  const [dishType, setDishType] = useState(recipe?.dish_type || "main");
  const [isFavorite, setIsFavorite] = useState(recipe?.is_favorite || false);
  const [submitting, setSubmitting] = useState(false);
  const amountStartRef = useRef("");

  const updateIngredient = (index, field, value) => {
    setIngredients(current => current.map((item, currentIndex) => currentIndex === index ? { ...item, [field]: value } : item));
  };

  const updateStep = (index, value) => {
    setSteps(current => current.map((step, currentIndex) => currentIndex === index ? { text: value } : step));
  };

  const handleSubmit = async event => {
    event.preventDefault();
    setSubmitting(true);
    await onSave({
      title,
      description: "",
      ingredients: ingredients.filter(item => item.name.trim()).map(item => ({ name: item.name.trim(), amount: item.amount.trim() })),
      steps: steps.filter(step => step.text.trim()).map((step, order) => ({ order, text: step.text.trim() })),
      cooking_minutes: null,
      servings: null,
      tags: [],
      dish_type: dishType,
      is_favorite: isFavorite,
    });
    setSubmitting(false);
  };

  return (
    <Modal
      title={recipe ? "Редактировать рецепт" : "Новый рецепт"}
      onClose={onCancel}
      className="modal--recipe"
      footer={(
        <>
          <Button onClick={onCancel}>Отмена</Button>
          {recipe && <Button variant="danger" onClick={onAskDelete}>Удалить</Button>}
          <Button type="submit" form="recipe-form" variant="primary" disabled={submitting}>
            {submitting ? "Сохранение…" : "Сохранить"}
          </Button>
        </>
      )}
    >
      <form className="recipe-form" id="recipe-form" onSubmit={handleSubmit}>
        <label className="form-label">Название<input className="form-input" type="text" required maxLength="200" value={title} onChange={event => setTitle(event.target.value)} /></label>
        <label className="form-label">
          Тип блюда
          <select className="form-select" value={dishType} onChange={event => setDishType(event.target.value)}>
            {DISH_TYPE_OPTIONS.map(item => <option className="form-select__option" key={item.value} value={item.value}>{item.label}</option>)}
          </select>
        </label>

        <fieldset className="recipe-fields">
          <legend className="urgency__legend">Ингредиенты</legend>
          <div className="recipe-fields__list">
            {ingredients.map((item, index) => (
              <div className="recipe-ingredient" key={index}>
                <input className="form-input" type="text" maxLength="120" aria-label={`Ингредиент ${index + 1}`} placeholder="Ингредиент" value={item.name} onChange={event => updateIngredient(index, "name", event.target.value)} />
                <input
                  className="form-input"
                  type="text"
                  inputMode="decimal"
                  maxLength="60"
                  aria-label={`Количество ингредиента ${index + 1}`}
                  placeholder="2 шт."
                  value={item.amount}
                  onFocus={() => { amountStartRef.current = item.amount; }}
                  onChange={event => updateIngredient(index, "amount", event.target.value)}
                  onBlur={event => setIngredients(current => scaleIngredients(current, index, amountStartRef.current, event.target.value))}
                />
                <Button isSquare size="sm" variant="ghost" aria-label={`Удалить ингредиент ${index + 1}`} onClick={() => setIngredients(current => current.filter((_, currentIndex) => currentIndex !== index))}><Icon name="close" size={16} /></Button>
              </div>
            ))}
          </div>
          <Button className="recipe-fields__add" variant="text" onClick={() => setIngredients(current => [...current, { name: "", amount: "" }])}><Icon name="plus" size={16} />Добавить ингредиент</Button>
        </fieldset>

        <fieldset className="recipe-fields">
          <legend className="urgency__legend">Приготовление</legend>
          <div className="recipe-fields__list">
            {steps.map((step, index) => (
              <div className="recipe-step" key={index}>
                <textarea className="form-textarea" rows="2" maxLength="1000" aria-label={`Этап приготовления ${index + 1}`} placeholder={`Этап ${index + 1}`} value={step.text} onChange={event => updateStep(index, event.target.value)} />
                <Button isSquare size="sm" variant="ghost" aria-label={`Удалить этап ${index + 1}`} onClick={() => setSteps(current => current.filter((_, currentIndex) => currentIndex !== index))}><Icon name="close" size={16} /></Button>
              </div>
            ))}
          </div>
          <Button className="recipe-fields__add" variant="text" onClick={() => setSteps(current => [...current, { text: "" }])}><Icon name="plus" size={16} />Добавить этап</Button>
        </fieldset>

        <label className="form-label radio-option"><input className="radio-option__input" type="checkbox" checked={isFavorite} onChange={event => setIsFavorite(event.target.checked)} /><span className="radio-option__label">В избранное</span></label>
        {error && <p className="form-error" role="alert">{error}</p>}
      </form>
    </Modal>
  );
}
