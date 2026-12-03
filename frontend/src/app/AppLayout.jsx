import { Suspense, useEffect, useState } from "react";
import { Outlet } from "react-router";
import Sidebar from "./Sidebar.jsx";
import AuthPage from "./AuthPage.jsx";
import { useAuth } from "./AuthContext.jsx";
import Button from "@/shared/ui/Button.jsx";
import { logError } from "@/shared/lib/log.js";

const SIDEBAR_STORAGE_KEY = "family:sidebar-collapsed";

function readInitialCollapsed() {
  const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
  if (saved !== null) return saved === "1";
  return !window.matchMedia("(min-width: 768px)").matches;
}

export default function AppLayout() {
  const { user, loading, sessionError, retrySession } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(readInitialCollapsed);
  const toggleSidebar = () => setSidebarCollapsed(previous => !previous);

  useEffect(() => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, sidebarCollapsed ? "1" : "0");
  }, [sidebarCollapsed]);

  useEffect(() => {
    const onGlobalError = event => logError("GLOBAL JS ERROR", event.error || event.message);
    window.addEventListener("error", onGlobalError);
    return () => window.removeEventListener("error", onGlobalError);
  }, []);

  if (loading) {
    return (
      <main className="auth-page">
        <div className="loading" aria-live="polite"><span className="spinner" /><span className="loading__text">Загрузка</span></div>
      </main>
    );
  }
  if (sessionError && !user) {
    return (
      <main className="auth-page">
        <section className="auth-card">
          <h1 className="auth-card__title">Сервер недоступен</h1>
          <p className="form-error" role="alert">{sessionError}</p>
          <Button variant="primary" wide onClick={() => retrySession().catch(() => {})}>Повторить</Button>
        </section>
      </main>
    );
  }
  if (!user) return <AuthPage />;

  return (
    <div className={sidebarCollapsed ? "page page--sidebar-collapsed" : "page"}>
      <Sidebar className="page__sidebar" collapsed={sidebarCollapsed} onToggle={toggleSidebar} />
      <div className="page__content">
        <Suspense
          fallback={<div className="loading" aria-live="polite"><span className="spinner" /><span className="loading__text">Загрузка</span></div>}
        >
          <Outlet context={{ sidebarCollapsed, toggleSidebar }} />
        </Suspense>
      </div>
    </div>
  );
}
