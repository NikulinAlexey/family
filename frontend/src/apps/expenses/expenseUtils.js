export const DEFAULT_CATEGORIES = [
  "Коммунальные услуги",
  "Услуги",
  "Кредиты",
  "Подписки",
  "Транспорт",
  "Вредности",
  "Развлечения",
  "Продукты питания",
  "Питание вне дома",
  "Бытовые товары",
  "Кошки",
  "Одежда Леша",
  "Увлечения Леша",
  "Одежда Настя",
  "Увлечения Настя",
  "Уход-косметика",
  "Бьюти-процедуры",
  "Дети",
  "Медицина",
  "Дом",
  "Ремонт",
  "Машина",
  "Прочее",
  "Накопления",
];

export function localDateInput(value = new Date()) {
  const date = new Date(value);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function currentMonthKey() {
  return localDateInput().slice(0, 7);
}

export function shiftMonth(month, offset) {
  const [year, monthNumber] = month.split("-").map(Number);
  return localDateInput(new Date(year, monthNumber - 1 + offset, 1)).slice(0, 7);
}

export function monthLabel(month) {
  const [year, monthNumber] = month.split("-").map(Number);
  const label = new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" })
    .format(new Date(year, monthNumber - 1, 1));
  return label[0].toUpperCase() + label.slice(1);
}

export function formatMoney(value) {
  return new Intl.NumberFormat("ru-RU", {
    style: "currency",
    currency: "RUB",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(Number(value) || 0);
}

export function formatExpenseDate(value) {
  return new Intl.DateTimeFormat("ru-RU", { day: "numeric", month: "long", year: "numeric" })
    .format(new Date(`${value}T12:00:00`))
    .replace(/\s*г\.$/, "");
}

export function expenseTotal(expenses) {
  return expenses.reduce((total, expense) => total + Number(expense.amount), 0);
}

export function categoryBalanceThroughMonth(expenses, allocations, category, month) {
  const allocated = allocations
    .filter(item => item.category === category && item.month <= month)
    .reduce((sum, item) => sum + Number(item.amount), 0);
  const spent = expenseTotal(expenses.filter(expense => expense.category === category && expense.date.slice(0, 7) <= month));
  return allocated - spent;
}

export function normalizeItem(value) {
  return value.toLocaleLowerCase("ru-RU").replace(/ё/g, "е").replace(/[^\p{L}\p{N}]+/gu, " ").trim().replace(/\s+/g, " ");
}
