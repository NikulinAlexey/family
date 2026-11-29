import { lazy } from "react";

export const apps = [
  {
    id: "tasks",
    label: "Задачи",
    description: "Планы и регулярные дела",
    icon: "check",
    component: lazy(() => import("../apps/tasks/TasksApp.jsx")),
  },
  {
    id: "expenses",
    label: "Расходы",
    description: "Покупки и семейный бюджет",
    icon: "wallet",
    component: lazy(() => import("../apps/expenses/ExpensesApp.jsx")),
  },
  {
    id: "dates",
    label: "Семейные даты",
    description: "Дни рождения и годовщины",
    icon: "calendar-heart",
    component: lazy(() => import("../apps/dates/DatesApp.jsx")),
  },
  {
    id: "recipes",
    label: "Рецепты",
    description: "Семейная кулинарная книга",
    icon: "cooking",
    component: lazy(() => import("../apps/recipes/RecipesApp.jsx")),
  },
  {
    id: "ui-kit",
    label: "UI-кит",
    icon: "diamond",
    utility: true,
    component: lazy(() => import("../apps/uikit/pages/UiKitPage.jsx")),
  },
];
