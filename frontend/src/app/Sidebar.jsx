import { NavLink } from "react-router-dom";
import { useAuth } from "./AuthContext";
import { apps } from "./apps";
import { cn } from "@/shared/lib/cn";
import Icon from "@/shared/ui/Icon";

export default function Sidebar({ collapsed, onToggle, mobileOpen, onMobileClose }) {
  const { user, family, logout } = useAuth();

  return (
    <>
      <div
        className={cn("sidebar-backdrop", mobileOpen && "sidebar-backdrop--visible")}
        onClick={onMobileClose}
      />
      <aside className={cn("sidebar", collapsed && "sidebar--collapsed", mobileOpen && "sidebar--mobile-open")}>
        <div className="sidebar__header">
          <div className="sidebar__brand">
            <span className="sidebar__brand-mark">
              <Icon name="home" size={20} strokeWidth={1.75} />
            </span>
            {!collapsed && (
              <div>
                <strong>Семья</strong>
                <small>общее пространство</small>
              </div>
            )}
          </div>
          <button
            className="sidebar__toggle"
            onClick={onToggle}
            aria-label={collapsed ? "Развернуть меню" : "Свернуть меню"}
            title={collapsed ? "Развернуть меню" : "Свернуть меню"}
          >
            <Icon name={collapsed ? "chevron-right" : "chevron-left"} size={18} />
          </button>
        </div>

        {family && !collapsed && (
          <div className="sidebar__family">
            <span>Семья</span>
            <strong>{family.name}</strong>
          </div>
        )}

        <nav className="sidebar__nav">
          <NavLink to="/" end className={({ isActive }) => cn("sidebar-link", isActive && "sidebar-link--active")} title={collapsed ? "Главная" : undefined} onClick={onMobileClose}>
            <Icon name="home" size={20} strokeWidth={1.75} />
            {!collapsed && (
              <span className="sidebar-link__text">
                <strong>Главная</strong>
              </span>
            )}
          </NavLink>
          {apps.map(app => (
            <NavLink
              key={app.id}
              to={app.path}
              className={({ isActive }) => cn("sidebar-link", isActive && "sidebar-link--active")}
              title={collapsed ? app.label : undefined}
              onClick={onMobileClose}
            >
              <Icon name={app.icon} size={20} strokeWidth={1.75} />
              {!collapsed && (
                <span className="sidebar-link__text">
                  <strong>{app.label}</strong>
                </span>
              )}
            </NavLink>
          ))}
        </nav>

        <div className="sidebar__bottom">
          {!collapsed && (
            <div className="sidebar__user">
              <div className="sidebar__user-avatar">
                {user?.display_name?.charAt(0)?.toUpperCase() || "?"}
              </div>
              <div className="sidebar__user-info">
                <strong>{user?.display_name || "Без имени"}</strong>
                <span>{user?.email}</span>
              </div>
            </div>
          )}
          <button className="sidebar__logout" onClick={logout} title="Выйти из аккаунта">
            <Icon name="log-out" size={18} />
            {!collapsed && <span>Выйти</span>}
          </button>
        </div>
      </aside>
    </>
  );
}
