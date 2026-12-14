export const DISH_TYPE_OPTIONS = [
  { value: "breakfast", label: "Завтрак" },
  { value: "main", label: "Основное блюдо" },
  { value: "dessert", label: "Десерт" },
  { value: "drink", label: "Напиток" },
];

export function getDishTypeLabel(type) {
  return DISH_TYPE_OPTIONS.find(item => item.value === type)?.label || "Основное блюдо";
}

function parseAmount(value) {
  const match = /^\s*(\d+(?:[.,]\d+)?)(.*)$/.exec(value || "");
  if (!match) return null;
  const amount = Number(match[1].replace(",", "."));
  return amount > 0 ? { amount, suffix: match[2] } : null;
}

function formatAmount(value) {
  return value.toLocaleString("ru-RU", { maximumFractionDigits: 2, useGrouping: false });
}

export function scaleIngredients(ingredients, changedIndex, previousAmount, nextAmount) {
  const previous = parseAmount(previousAmount);
  const next = parseAmount(nextAmount);
  if (!previous || !next || previous.amount === next.amount) return ingredients;
  const ratio = next.amount / previous.amount;
  return ingredients.map((item, index) => {
    if (index === changedIndex) return { ...item, amount: nextAmount };
    const parsed = parseAmount(item.amount);
    if (!parsed) return item;
    return { ...item, amount: `${formatAmount(parsed.amount * ratio)}${parsed.suffix}` };
  });
}
