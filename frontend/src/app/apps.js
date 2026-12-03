import { lazy } from "react";

export const apps = [
  {
    id: "tasks",
    label: "Задачи",
    icon: "check",
    component: lazy(() => import("../apps/tasks/TasksApp.jsx")),
  },
  {
    id: "expenses",
    label: "Расходы",
    icon: "wallet",
    component: lazy(() => import("../apps/expenses/ExpensesApp.jsx")),
  },
  {
    id: "dates",
    label: "Семейные даты",
    icon: "calendar-heart",
    component: lazy(() => import("../apps/dates/DatesApp.jsx")),
  },
  {
    id: "recipes",
    label: "Рецепты",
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
