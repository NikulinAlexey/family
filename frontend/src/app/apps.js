import { lazy } from "react";

export const apps = [
  {
    id: "tasks",
    label: "Задачи",
    icon: "check",
    component: lazy(() => import("../apps/tasks/TasksApp.jsx")),
  },
  {
    id: "notes",
    label: "Заметки",
    icon: "note",
    component: lazy(() => import("../apps/notes/NotesApp.jsx")),
  },
  {
    id: "content",
    label: "Контент",
    icon: "content",
    component: lazy(() => import("../apps/content/ContentApp.jsx")),
  },
  {
    id: "shopping",
    label: "Покупки",
    icon: "shopping-cart",
    component: lazy(() => import("../apps/shopping/ShoppingApp.jsx")),
  },
  {
    id: "expenses",
    label: "Расходы",
    icon: "wallet",
    component: lazy(() => import("../apps/expenses/ExpensesApp.jsx")),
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
