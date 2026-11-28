import { useEffect, useRef } from "react";
import { cn } from "@/shared/lib/cn";
import Button from "./Button.jsx";
import Icon from "./Icon.jsx";

// Универсальное модальное окно — БЭМ-блок modal на нативном <dialog> + showModal():
// диалог в top-layer, затемнение — на ::backdrop, ESC — событие cancel,
// role/aria-modal, запирание и возврат фокуса — нативные (см. scss/blocks/_modal.scss).
// Слоты:
// - __head   — шапка: заголовок (title) + кнопка закрытия;
// - __body   — контент: children — самостоятельные БЭМ-блоки подприложений;
// - __footer — футер с кнопками: мобилка — колонкой, с sm — ряд справа.
// Параметры:
// - title — заголовок в шапке и aria-label диалога;
// - onClose — закрытие по крестику/ESC/оверлею (если не передан — закрыть нельзя);
// - overlayClosable — клик по затемнению снаружи карточки закрывает окно;
// - className — модификатор корня (например, modal--history);
// - footerClassName — модификатор футера (например, modal__footer--divider);
// - children — контент карточки;
// - footer — ReactNode с кнопками внизу карточки (обычно фрагмент с кнопками).
// Окно видимо, пока оно смонтировано: контент каждый раз начинается с чистого состояния.
export default function Modal({
  title,
  onClose,
  overlayClosable = false,
  className = "",
  footerClassName = "",
  children,
  footer
}) {
  const dialogRef = useRef(null);

  // Смонтирован → showModal() (диалог в top-layer), размонтирован → close()
  // (страховка: при удалении из документа браузер снимает диалог и сам).
  useEffect(() => {
    const dialog = dialogRef.current;
    if (dialog && !dialog.open) dialog.showModal();
    return () => dialog?.close();
  }, []);

  const handleOverlayClick = event => {
    if (!overlayClosable || !onClose) return;
    // Клик по затемнению приходит на сам <dialog> (карточка — его ребёнок),
    // клик по карточке — на вложенные элементы.
    if (event.target === event.currentTarget) onClose();
  };

  const handleCancel = event => {
    // ESC нативно закрыл бы диалог мимо React-состояния владельца (state и DOM
    // разошлись бы) — запрещаем стандартное действие и отдаём закрытие владельцу.
    // Если onClose не передан, окно считается нескрываемым — ESC не работает.
    event.preventDefault();
    onClose?.();
  };

  return (
    <dialog
      ref={dialogRef}
      className={cn("modal", className)}
      aria-label={title}
      onClick={handleOverlayClick}
      onCancel={handleCancel}
    >
      <div className="modal__card">
        <div className="modal__head">
          <h2 className="modal__title">{title}</h2>
          {onClose && (
            <Button className="modal__close" isSquare variant="ghost" aria-label="Закрыть" onClick={onClose}>
              <Icon name="close" />
            </Button>
          )}
        </div>

        {children ? <div className="modal__body">{children}</div> : null}

        {footer ? <div className={cn("modal__footer", footerClassName)}>{footer}</div> : null}
      </div>
    </dialog>
  );
}