export const EVENT_TYPE_OPTIONS = [
  { value: "birthday", label: "День рождения" },
  { value: "wedding", label: "Годовщина свадьбы" },
  { value: "anniversary", label: "Годовщина" },
  { value: "graduation", label: "Выпускной" },
  { value: "vacation", label: "Отпуск" },
  { value: "holiday", label: "Праздник" },
  { value: "memorial", label: "Дата памяти" },
  { value: "other", label: "Семейная дата" },
];

export const EVENT_TYPE_LABELS = Object.fromEntries(EVENT_TYPE_OPTIONS.map(item => [item.value, item.label]));

export function getEventTypeLabel(type) {
  return EVENT_TYPE_LABELS[type] || type || EVENT_TYPE_LABELS.other;
}

export function getEventTypeClass(type) {
  return EVENT_TYPE_LABELS[type] ? `event-card--${type}` : "event-card--custom";
}

export function pluralDays(count) {
  const rest = count % 100;
  const last = count % 10;
  if (rest >= 11 && rest <= 14) return "дней";
  if (last === 1) return "день";
  if (last >= 2 && last <= 4) return "дня";
  return "дней";
}

export function countdownLabel(count) {
  if (count === 0) return "Сегодня";
  if (count === 1) return "Завтра";
  return `Через ${count} ${pluralDays(count)}`;
}

export function formatEventDate(value, withYear = true) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(new Date(value));
}

export function toInputDate(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}
