import { useEffect } from "react";

export default function Header({ eyebrow, title, description, actions, className = "" }) {
  useEffect(() => {
    document.title = `${title} — Семья`;
  }, [title]);

  return (
    <header className={`header${className ? ` ${className}` : ""}`}>
      <div className="header__container container">
        <div className="header__title">
          {eyebrow && <span className="header__eyebrow">{eyebrow}</span>}
          <h1>{title}</h1>
          {description && <p>{description}</p>}
        </div>
        {actions ? <div className="header__actions" role="group" aria-label={`Действия раздела «${title}»`}>{actions}</div> : null}
      </div>
    </header>
  );
}
