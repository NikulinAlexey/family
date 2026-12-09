import { useState } from "react";
import { NavLink } from "react-router";
import { cn } from "@/shared/lib/cn";
import Button from "@/shared/ui/Button.jsx";
import Icon from "@/shared/ui/Icon.jsx";
import FamilyCalendar from "@/apps/dates/FamilyCalendar.jsx";
import { apps } from "./apps.js";
import { useAuth } from "./AuthContext.jsx";

export default function Sidebar({ className, collapsed, onToggle }) {
  const { user, families, family, familyId, selectFamily, joinFamily, logout } = useAuth();
  const [joinError, setJoinError] = useState("");
  const [joining, setJoining] = useState(false);

  const handleNavClick = () => {
    if (!collapsed) onToggle();
  };

  const handleJoin = async event => {
    event.preventDefault();
    setJoinError("");
    setJoining(true);
    const form = event.currentTarget;
    try {
      await joinFamily(new FormData(form).get("invite_code"));
      form.reset();
    } catch (error) {
      setJoinError(error.message);
    } finally {
      setJoining(false);
    }
  };

  return (
    <>
      <div
        className={cn("sidebar-backdrop", !collapsed && "sidebar-backdrop--visible")}
        onClick={onToggle}
        aria-hidden="true"
      />
      <aside className={cn(className, "sidebar", collapsed && "sidebar--collapsed")}>
        <div className="sidebar__container">
          <div className="sidebar__top">
            <NavLink to="/" className="sidebar-brand" onClick={handleNavClick} aria-label="Семья — на главную">
              <span className="sidebar-brand__mark"><Icon name="pulse" size={25} /></span>
              <span className="sidebar-brand__text"><strong className="sidebar-brand__name">Семья</strong><small className="sidebar-brand__caption">общее пространство</small></span>
            </NavLink>
          </div>

          <nav className="sidebar__nav" id="sidebar-nav" aria-label="Разделы">
            <NavLink
              to="/"
              end
              onClick={handleNavClick}
              className={({ isActive }) => cn("sidebar-link", isActive && "sidebar-link--active")}
            >
              <span className="sidebar-link__icon"><Icon name="pulse" size={22} /></span>
              <span className="sidebar-link__text"><strong className="sidebar-link__label">Главная</strong></span>
            </NavLink>
            <span className="sidebar__section-label">Приложения</span>
            {apps.filter(app => !app.utility).map(app => (
              <NavLink
                key={app.id}
                to={`/${app.id}`}
                onClick={handleNavClick}
                className={({ isActive }) => cn("sidebar-link", isActive && "sidebar-link--active")}
              >
                <span className="sidebar-link__icon"><Icon name={app.icon} size={22} /></span>
                <span className="sidebar-link__text"><strong className="sidebar-link__label">{app.label}</strong></span>
              </NavLink>
            ))}
          </nav>

          <FamilyCalendar variant="month" />

          <details className="account">
            <summary className="account__summary">
              <span className="account__avatar">{user.name?.[0]?.toUpperCase()}</span>
              <span className="account__identity"><strong className="account__name">{user.name}</strong><small className="account__family">{family?.name || "Настройки аккаунта"}</small></span>
              <Icon className="account__chevron" name="chevron-down" size={16} />
            </summary>
            <div className="account__body">
              <label className="form-label account__label">
                Текущая семья
                <select className="form-select account__control" value={familyId || ""} onChange={event => selectFamily(event.target.value)}>
                  {families.map(item => <option className="form-select__option" key={item.id} value={item.id}>{item.name}</option>)}
                </select>
              </label>
              {family && (
                <span className="account__invite" title="Код приглашения">
                  Код семьи: <strong className="account__invite-code">{family.invite_code}</strong>
                </span>
              )}
              <form className="account__join" onSubmit={handleJoin}>
                <label className="form-label account__label">
                  Присоединиться по коду
                  <input className="form-input account__control" name="invite_code" type="text" required minLength="4" maxLength="16" placeholder="Введите код" />
                </label>
                {joinError && <p className="form-error" role="alert">{joinError}</p>}
                <Button type="submit" wide disabled={joining}>
                  {joining ? "Подключение…" : "Присоединиться"}
                </Button>
              </form>
              <Button wide variant="ghost" onClick={logout}><Icon name="logout" size={18} />Выйти</Button>
            </div>
          </details>
        </div>
      </aside>
    </>
  );
}
