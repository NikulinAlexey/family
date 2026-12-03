import { useEffect, useRef, useState } from "react";
import { useOutletContext } from "react-router";
import { cn } from "@/shared/lib/cn";
import Button from "./Button.jsx";
import Icon from "./Icon.jsx";

export default function Header({ title, description, actions, className = "" }) {
  const { sidebarCollapsed, toggleSidebar } = useOutletContext();
  const actionsRef = useRef(null);
  const [hasMoreActions, setHasMoreActions] = useState(false);

  useEffect(() => {
    document.title = `${title} — Семья`;
  }, [title]);

  useEffect(() => {
    const element = actionsRef.current;
    if (!element) {
      setHasMoreActions(false);
      return;
    }

    const updateOverflow = () => {
      const canScroll = element.scrollWidth > element.clientWidth + 1;
      const reachedEnd = element.scrollLeft + element.clientWidth >= element.scrollWidth - 4;
      setHasMoreActions(canScroll && !reachedEnd);
    };

    updateOverflow();
    const observer = new ResizeObserver(updateOverflow);
    observer.observe(element);
    Array.from(element.children).forEach(child => observer.observe(child));
    element.addEventListener("scroll", updateOverflow, { passive: true });
    window.addEventListener("resize", updateOverflow);

    return () => {
      observer.disconnect();
      element.removeEventListener("scroll", updateOverflow);
      window.removeEventListener("resize", updateOverflow);
    };
  }, [actions]);

  return (
    <header className={cn("header", actions && "header--with-actions", className)}>
      <div className="header__container container">
        <div className="header__main">
          <Button
            className={cn("sidebar-toggle", sidebarCollapsed && "sidebar-toggle--collapsed")}
            isSquare
            variant="ghost"
            title={sidebarCollapsed ? "Показать меню" : "Скрыть меню"}
            aria-label={sidebarCollapsed ? "Показать меню" : "Скрыть меню"}
            aria-expanded={!sidebarCollapsed}
            aria-controls="sidebar-nav"
            onClick={toggleSidebar}
          >
            <Icon name={sidebarCollapsed ? "menu" : "chevron-left"} />
          </Button>
          <div className="header__title">
            <h1 className="header__heading">{title}</h1>
            {description && <p className="header__description">{description}</p>}
          </div>
        </div>
        {actions ? (
          <div className={cn("header__actions-shell", hasMoreActions && "header__actions-shell--more")}>
            <div ref={actionsRef} className="header__actions" role="group" aria-label={`Действия раздела «${title}»`}>
              {actions}
            </div>
          </div>
        ) : null}
      </div>
    </header>
  );
}
