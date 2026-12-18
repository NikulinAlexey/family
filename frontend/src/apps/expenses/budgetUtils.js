import { expenseTotal } from "./expenseUtils.js";

export const SALARY_POCKETS = [
  { name: "Оплаты", categories: ["Коммунальные услуги", "Услуги", "Кредиты", "Подписки", "Транспорт"] },
  { name: "Развлечения", categories: ["Вредности", "Развлечения", "Питание вне дома"] },
  { name: "Основное", categories: ["Продукты питания", "Бытовые товары", "Кошки"] },
  { name: "Леша", categories: ["Одежда Леша", "Увлечения Леша"] },
  { name: "Настя", categories: ["Одежда Настя", "Увлечения Настя", "Уход-косметика", "Бьюти-процедуры"] },
  { name: "Дети", categories: ["Дети"] },
  { name: "Медицина", categories: ["Медицина"] },
  { name: "Дом", categories: ["Дом", "Ремонт"] },
  { name: "Машина", categories: ["Машина"] },
  { name: "Прочее", categories: ["Прочее"] },
  { name: "Накопления", categories: ["Накопления"] },
];

const TRANSFER_EXCLUDED = new Set(["Основное", "Леша", "Накопления"]);

function completedMonths(expenses) {
  const now = new Date();
  const previous = new Date(now.getFullYear(), now.getMonth(), 1);
  previous.setMonth(previous.getMonth() - 1);
  const last = `${previous.getFullYear()}-${String(previous.getMonth() + 1).padStart(2, "0")}`;
  return [...new Set(expenses.map(expense => expense.date.slice(0, 7)))]
    .filter(month => month <= last).sort((a, b) => b.localeCompare(a)).slice(0, 6);
}

export function getBudgetOptimization(expenses, categories, budgets, totalOverride = null) {
  const months = completedMonths(expenses);
  const spending = Object.fromEntries(categories.map(category => [category, 0]));
  expenses.forEach(expense => {
    if (months.includes(expense.date.slice(0, 7)) && Object.hasOwn(spending, expense.category)) {
      spending[expense.category] += Number(expense.amount) || 0;
    }
  });
  const spendingTotal = Object.values(spending).reduce((sum, amount) => sum + amount, 0);
  const budgetTotal = totalOverride === null
    ? categories.reduce((sum, category) => sum + Number(budgets[category] || 0), 0)
    : Math.max(0, Number(totalOverride) || 0);
  const suggestions = Object.fromEntries(categories.map(category => [category, 0]));
  if (!months.length || spendingTotal <= 0 || budgetTotal <= 0) {
    return { months, spending, suggestions, hasData: false, budgetTotal };
  }

  const allocations = categories.map(category => {
    const exact = budgetTotal * spending[category] / spendingTotal;
    suggestions[category] = Math.floor(exact);
    return { category, remainder: exact - Math.floor(exact) };
  });
  let remainder = Math.round(budgetTotal) - allocations.reduce((sum, item) => sum + suggestions[item.category], 0);
  allocations.sort((a, b) => b.remainder - a.remainder);
  for (let index = 0; index < remainder; index += 1) suggestions[allocations[index % allocations.length].category] += 1;
  return { months, spending, suggestions, hasData: true, budgetTotal };
}

export function getAverageMonthlySpending(expenses, categories) {
  const now = new Date();
  const currentIndex = now.getFullYear() * 12 + now.getMonth();
  const recorded = expenses.map(expense => expense.date.slice(0, 7)).filter(Boolean);
  const averages = Object.fromEntries(categories.map(category => [category, 0]));
  if (!recorded.length) return { averages, monthsCount: 0 };
  const earliestIndex = Math.min(...recorded.map(key => {
    const [year, month] = key.split("-").map(Number);
    return year * 12 + month - 1;
  }));
  const startIndex = Math.max(currentIndex - 11, earliestIndex);
  const monthsCount = currentIndex - startIndex + 1;
  expenses.forEach(expense => {
    if (!Object.hasOwn(averages, expense.category)) return;
    const [year, month] = expense.date.slice(0, 7).split("-").map(Number);
    const index = year * 12 + month - 1;
    if (index >= startIndex && index <= currentIndex) averages[expense.category] += Number(expense.amount) || 0;
  });
  categories.forEach(category => { averages[category] /= monthsCount; });
  return { averages, monthsCount };
}

export function getSalaryPockets(categories) {
  const known = new Set(SALARY_POCKETS.flatMap(pocket => pocket.categories));
  return SALARY_POCKETS.map(pocket => ({
    ...pocket,
    categories: pocket.name === "Прочее"
      ? [...pocket.categories, ...categories.filter(category => !known.has(category))]
      : pocket.categories,
  }));
}

export function getRefundBreakdown(expenses, categories, startDate, endDate) {
  const selectedExpenses = expenses.filter(expense => expense.date >= startDate && expense.date <= endDate);
  const pockets = getSalaryPockets(categories).map(pocket => {
    const categoryRows = pocket.categories.map(category => ({
      name: category,
      amount: expenseTotal(selectedExpenses.filter(expense => expense.category === category)),
    })).filter(category => category.amount > 0);
    return {
      name: pocket.name,
      categories: categoryRows,
      total: categoryRows.reduce((sum, category) => sum + category.amount, 0),
    };
  });
  return {
    pockets,
    total: pockets.reduce((sum, pocket) => sum + pocket.total, 0),
    count: selectedExpenses.length,
  };
}

export function calculatePocketAllocation(salaryInput, categories, budgets, pocketName) {
  const salary = Math.max(0, Math.floor(Number(salaryInput) || 0));
  const pocket = getSalaryPockets(categories).find(item => item.name === pocketName);
  if (!pocket) return null;
  const budgetTotal = pocket.categories.reduce((sum, category) => sum + Math.max(0, Number(budgets[category]) || 0), 0);
  if (!salary || !budgetTotal) return null;
  const exact = pocket.categories.map(category => {
    const raw = salary * Number(budgets[category] || 0) / budgetTotal;
    return { category, amount: Math.floor(raw), remainder: raw - Math.floor(raw) };
  });
  const remainder = salary - exact.reduce((sum, item) => sum + item.amount, 0);
  [...exact].sort((a, b) => b.remainder - a.remainder).slice(0, remainder).forEach(item => { item.amount += 1; });
  return {
    name: pocket.name,
    total: salary,
    categories: exact.map(item => ({
      name: item.category,
      amount: item.amount,
      share: Number(budgets[item.category] || 0) / budgetTotal * 100,
    })),
  };
}

export function calculateSalary(salaryInput, categories, budgets) {
  const salary = Math.max(0, Math.floor(Number(salaryInput) || 0));
  const budgetTotal = categories.reduce((sum, category) => sum + Math.max(0, Number(budgets[category]) || 0), 0);
  if (!salary || !budgetTotal) return null;

  const exact = categories.map(category => {
    const raw = salary * Number(budgets[category] || 0) / budgetTotal;
    return { category, amount: Math.floor(raw), remainder: raw - Math.floor(raw) };
  });
  const remainder = salary - exact.reduce((sum, item) => sum + item.amount, 0);
  [...exact].sort((a, b) => b.remainder - a.remainder).slice(0, remainder).forEach(item => { item.amount += 1; });
  const amounts = Object.fromEntries(exact.map(item => [item.category, item.amount]));
  const pockets = getSalaryPockets(categories).map(pocket => {
    const pocketCategories = pocket.categories.map(category => ({
      name: category,
      amount: amounts[category] || 0,
      share: budgetTotal ? Number(budgets[category] || 0) / budgetTotal * 100 : 0,
    }));
    return { name: pocket.name, total: pocketCategories.reduce((sum, item) => sum + item.amount, 0), categories: pocketCategories };
  });
  const transferTotal = pockets.filter(pocket => !TRANSFER_EXCLUDED.has(pocket.name)).reduce((sum, pocket) => sum + pocket.total, 0);
  return { salary, budgetTotal, transferTotal, pockets };
}
