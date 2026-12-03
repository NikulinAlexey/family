import { useEffect, useState } from "react";

export default function OfflineNotice() {
  const [offline, setOffline] = useState(() => !navigator.onLine);

  useEffect(() => {
    const handleOnline = () => setOffline(false);
    const handleOffline = () => setOffline(true);

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  if (!offline) return null;

  return (
    <div className="offline-notice" role="status" aria-live="polite">
      <span className="offline-notice__dot" aria-hidden="true" />
      <span className="offline-notice__text">Вы офлайн. Интерфейс загружен из кэша; загрузка и изменение данных временно недоступны.</span>
    </div>
  );
}
