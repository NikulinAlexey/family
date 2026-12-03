import { useEffect, useRef, useState } from "react";
import { cn } from "@/shared/lib/cn";

export default function Header({ eyebrow, title, description, actions, className = "" }) {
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
        <div className="header__title">
          {eyebrow && <span className="header__eyebrow">{eyebrow}</span>}
          <h1>{title}</h1>
          {description && <p>{description}</p>}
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
