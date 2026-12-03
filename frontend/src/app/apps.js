import { lazy } from "react";

export const apps = [
  {
    id: "tasks",
    path: "/tasks",
    label: "Задачи",
    icon: "check-square",
    component: lazy(() => import("@/apps/tasks/TasksApp")),
  },
  {
    id: "expenses",
    path: "/expenses",
    label: "Расходы",
    icon: "wallet",
    component: lazy(() => import("@/apps/expenses/ExpensesApp")),
  },
  {
    id: "dates",
    path: "/dates",
    label: "Даты",
    icon: "calendar-heart",
    component: lazy(() => import("@/apps/dates/DatesApp")),
  },
  {
    id: "recipes",
    path: "/recipes",
    label: "Рецепты",
    icon: "book-open",
    component: lazy(() => import("@/apps/recipes/RecipesApp")),
  },
];
