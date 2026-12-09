import { lazy } from "react";
import { Navigate } from "react-router";
import AppLayout from "./AppLayout.jsx";
import { apps } from "./apps.js";

const NotFoundPage = lazy(() => import("./NotFoundPage.jsx"));
const DashboardHome = lazy(() => import("../apps/dashboard/DashboardHome.jsx"));

export const routes = [
  {
    path: "/",
    element: <AppLayout />,
    children: [
      { index: true, element: <DashboardHome /> },
      ...apps.map(app => {
        const Component = app.component;
        return { path: `${app.id}/*`, element: <Component /> };
      }),
      { path: "dates/*", element: <Navigate to="/" replace /> },
      { path: "reciept/*", element: <Navigate to="/recipes" replace /> },
      { path: "*", element: <NotFoundPage /> },
    ],
  },
];
