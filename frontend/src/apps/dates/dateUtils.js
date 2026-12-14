export const EVENT_TYPE_OPTIONS = [
  { value: "holiday", label: "Праздник" },
  { value: "payments", label: "Оплаты" },
  { value: "nastya", label: "Настя" },
  { value: "lesha", label: "Леша" },
  { value: "children", label: "Дети" },
  { value: "other", label: "Другое" },
];

export const EVENT_TYPE_LABELS = Object.fromEntries(EVENT_TYPE_OPTIONS.map(item => [item.value, item.label]));
export const WEEKDAY_LABELS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];

export function getEventTypeLabel(type) {
  return EVENT_TYPE_LABELS[type] || EVENT_TYPE_LABELS.other;
}

export function getEventTypeClass(type) {
  return EVENT_TYPE_LABELS[type] ? `family-calendar__event--${type}` : "family-calendar__event--custom";
}

export function getEventRecurrenceLabel(event) {
  const type = event.recurrence_type || (event.is_recurring === false ? "none" : "yearly");
  if (type === "monthly") return "каждый месяц";
  if (type === "interval") return `каждые ${event.repeat_interval_days} дн.`;
  if (type === "yearly") return "каждый год";
  return "один раз";
}

export function toInputDate(value) {
  return value ? new Date(value).toISOString().slice(0, 10) : "";
}

export function toRussianDate(value) {
  if (!value) return "";
  const key = typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value)
    ? value.slice(0, 10)
    : toInputDate(value);
  const [year, month, day] = key.split("-");
  return `${day}.${month}.${year}`;
}

export function formatRussianDateInput(value) {
  const digits = value.replace(/\D/g, "").slice(0, 8);
  if (digits.length <= 2) return digits;
  if (digits.length <= 4) return `${digits.slice(0, 2)}.${digits.slice(2)}`;
  return `${digits.slice(0, 2)}.${digits.slice(2, 4)}.${digits.slice(4)}`;
}

export function fromRussianDate(value) {
  const match = /^(\d{2})\.(\d{2})\.(\d{4})$/.exec(value);
  if (!match) return "";
  const [, day, month, year] = match;
  const date = new Date(Date.UTC(Number(year), Number(month) - 1, Number(day)));
  if (date.getUTCFullYear() !== Number(year) || date.getUTCMonth() !== Number(month) - 1 || date.getUTCDate() !== Number(day)) return "";
  return `${year}-${month}-${day}`;
}

export function toDateKey(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function formatEventDate(value, withYear = true) {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(new Date(value));
}

export function formatFullDate(value, withYear = true) {
  return new Intl.DateTimeFormat("ru-RU", {
    weekday: "long",
    day: "numeric",
    month: "long",
    ...(withYear ? { year: "numeric" } : {}),
  }).format(value);
}

export function formatMonth(date) {
  const label = new Intl.DateTimeFormat("ru-RU", { month: "long", year: "numeric" }).format(date);
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function isToday(date) {
  return toDateKey(date) === toDateKey(new Date());
}

function startOfWeek(date) {
  const result = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  result.setDate(result.getDate() - (result.getDay() + 6) % 7);
  return result;
}

function addDays(date, count) {
  const result = new Date(date);
  result.setDate(result.getDate() + count);
  return result;
}

export function getFourWeekDays(referenceDate = new Date()) {
  const start = startOfWeek(referenceDate);
  return Array.from({ length: 28 }, (_, index) => addDays(start, index));
}

export function getMonthDays(month) {
  const start = startOfWeek(new Date(month.getFullYear(), month.getMonth(), 1));
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

function utcDayFromKey(key) {
  const [year, month, day] = key.split("-").map(Number);
  return Date.UTC(year, month - 1, day);
}

export function getEventsForDate(events, date) {
  const key = toDateKey(date);
  const monthDay = key.slice(5);
  const targetUtcDay = utcDayFromKey(key);
  return events.filter(event => {
    const eventKey = toInputDate(event.event_date);
    const eventUtcDay = utcDayFromKey(eventKey);
    const recurrenceType = event.recurrence_type || (event.is_recurring === false ? "none" : "yearly");
    if (recurrenceType === "none") return eventKey === key;
    if (recurrenceType === "monthly") {
      const originalDay = Number(eventKey.slice(8, 10));
      const daysInMonth = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
      return Number(key.slice(8, 10)) === Math.min(originalDay, daysInMonth) && targetUtcDay >= eventUtcDay;
    }
    if (recurrenceType === "interval") {
      const interval = Number(event.repeat_interval_days);
      if (!Number.isInteger(interval) || interval < 1) return false;
      const difference = (targetUtcDay - eventUtcDay) / 86_400_000;
      return difference >= 0 && difference % interval === 0;
    }
    const eventMonthDay = eventKey.slice(5);
    if (eventMonthDay === "02-29" && monthDay === "02-28") {
      const nextDay = new Date(date.getFullYear(), 1, 29);
      if (nextDay.getMonth() !== 1) return true;
    }
    return eventMonthDay === monthDay;
  });
}
