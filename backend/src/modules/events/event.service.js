import { FamilyEvent } from "./event.model.js";
import { notFound } from "../../utils/AppError.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function utcDay(value) {
  const date = new Date(value);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

function getRecurrenceType(event) {
  return event.recurrence_type || (event.is_recurring === false ? "none" : "yearly");
}

function getNextYearlyOccurrence(eventDate, today) {
  const original = new Date(eventDate);
  const todayYear = new Date(today).getUTCFullYear();
  for (let year = todayYear; year <= todayYear + 1; year += 1) {
    const month = original.getUTCMonth();
    const day = original.getUTCDate();
    const isLeapDay = month === 1 && day === 29;
    const isLeapYear = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
    const candidate = Date.UTC(year, month, isLeapDay && !isLeapYear ? 28 : day);
    if (candidate >= today) return candidate;
  }
  return Date.UTC(todayYear + 1, original.getUTCMonth(), original.getUTCDate());
}

function getNextMonthlyOccurrence(eventDate, today) {
  const original = new Date(eventDate);
  const current = new Date(today);
  for (let offset = 0; offset <= 1; offset += 1) {
    const monthStart = new Date(Date.UTC(current.getUTCFullYear(), current.getUTCMonth() + offset, 1));
    const year = monthStart.getUTCFullYear();
    const month = monthStart.getUTCMonth();
    const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
    const candidate = Date.UTC(year, month, Math.min(original.getUTCDate(), daysInMonth));
    if (candidate >= today) return candidate;
  }
  return today;
}

export function getNextOccurrence(eventDate, now = new Date(), recurrenceType = "yearly", intervalDays = null) {
  const original = utcDay(eventDate);
  const today = utcDay(now);
  if (recurrenceType === "none") return new Date(original);
  if (recurrenceType === "monthly") return new Date(getNextMonthlyOccurrence(original, today));
  if (recurrenceType === "interval" && intervalDays > 0) {
    if (original >= today) return new Date(original);
    const steps = Math.floor((today - original) / (intervalDays * DAY_MS)) + 1;
    return new Date(original + steps * intervalDays * DAY_MS);
  }
  return new Date(getNextYearlyOccurrence(original, today));
}

export function decorateEvent(event, now = new Date()) {
  const json = event.toPublicJSON();
  const recurrenceType = getRecurrenceType(event);
  const nextOccurrence = getNextOccurrence(event.event_date, now, recurrenceType, event.repeat_interval_days);
  return {
    ...json,
    next_occurrence: nextOccurrence,
    days_until: Math.round((utcDay(nextOccurrence) - utcDay(now)) / DAY_MS),
  };
}

export async function listEvents(familyId) {
  const events = await FamilyEvent.find({ family_id: familyId });
  return events.map(event => decorateEvent(event)).sort((a, b) => a.days_until - b.days_until);
}

export async function getEventById(familyId, eventId) {
  const event = await FamilyEvent.findOne({ _id: eventId, family_id: familyId });
  if (!event) throw notFound("Событие не найдено", "EVENT_NOT_FOUND");
  return decorateEvent(event);
}

export async function createEvent(familyId, payload) {
  const recurrenceType = getRecurrenceType(payload);
  const event = await FamilyEvent.create({
    ...payload,
    family_id: familyId,
    recurrence_type: recurrenceType,
    is_recurring: recurrenceType !== "none",
    repeat_interval_days: recurrenceType === "interval" ? payload.repeat_interval_days : null,
  });
  return decorateEvent(event);
}

export async function updateEvent(familyId, eventId, payload) {
  const event = await FamilyEvent.findOne({ _id: eventId, family_id: familyId });
  if (!event) throw notFound("Событие не найдено", "EVENT_NOT_FOUND");
  const recurrenceType = payload.recurrence_type === undefined && payload.is_recurring !== undefined
    ? getRecurrenceType({ is_recurring: payload.is_recurring })
    : getRecurrenceType({ ...event.toObject(), ...payload });
  event.set({
    ...payload,
    recurrence_type: recurrenceType,
    is_recurring: recurrenceType !== "none",
    ...(recurrenceType !== "interval" ? { repeat_interval_days: null } : {}),
  });
  await event.save();
  return decorateEvent(event);
}

export async function deleteEvent(familyId, eventId) {
  const event = await FamilyEvent.findOneAndDelete({ _id: eventId, family_id: familyId });
  if (!event) throw notFound("Событие не найдено", "EVENT_NOT_FOUND");
  return { id: eventId, deleted: true };
}
