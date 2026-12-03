import { useState } from "react";
import Button from "@/shared/ui/Button.jsx";
import { useAuth } from "./AuthContext.jsx";

export default function AuthPage() {
  const { login, register } = useAuth();
  const [mode, setMode] = useState("login");
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async event => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    const data = new FormData(event.currentTarget);
    const payload = Object.fromEntries(data);
    if (mode === "register" && !payload.family_name.trim()) delete payload.family_name;
    try {
      if (mode === "login") await login(payload);
      else await register(payload);
    } catch (requestError) {
      setError(requestError.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <main className="auth-page">
      <section className="auth-card" aria-labelledby="auth-title">
        <p className="auth-card__eyebrow">Семья</p>
        <h1 className="auth-card__title" id="auth-title">{mode === "login" ? "С возвращением" : "Создать аккаунт"}</h1>
        <form className="auth-card__form" onSubmit={handleSubmit}>
          {mode === "register" && (
            <>
              <label className="form-label auth-card__label">
                Имя
                <input className="form-input auth-card__input" name="name" type="text" autoComplete="name" required maxLength="80" />
              </label>
              <label className="form-label auth-card__label">
                Название семьи
                <input className="form-input auth-card__input" name="family_name" type="text" maxLength="120" placeholder="Например, Наша семья" />
              </label>
            </>
          )}
          <label className="form-label auth-card__label">
            Email
            <input className="form-input auth-card__input" name="email" type="email" autoComplete="email" required maxLength="200" />
          </label>
          <label className="form-label auth-card__label">
            Пароль
            <input
              className="form-input auth-card__input"
              name="password"
              type="password"
              autoComplete={mode === "login" ? "current-password" : "new-password"}
              minLength={mode === "register" ? 8 : 1}
              required
              maxLength="128"
            />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <Button className="auth-card__submit" type="submit" variant="primary" wide disabled={submitting}>
            {submitting ? "Подождите…" : mode === "login" ? "Войти" : "Зарегистрироваться"}
          </Button>
        </form>
        <div className="auth-switch">
          <span className="auth-switch__text">{mode === "login" ? "Нет аккаунта?" : "Уже есть аккаунт?"}</span>
          <Button
            variant="text"
            onClick={() => {
              setMode(current => current === "login" ? "register" : "login");
              setError("");
            }}
          >
            {mode === "login" ? "Зарегистрироваться" : "Войти"}
          </Button>
        </div>
      </section>
    </main>
  );
}
