import { FamilyEvent } from "./event.model.js";
import { notFound } from "../../utils/AppError.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function utcDay(value) {
  const date = new Date(value);
  return Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}

export function getNextOccurrence(eventDate, now = new Date()) {
  const original = new Date(eventDate);
  const today = utcDay(now);
  const todayYear = new Date(today).getUTCFullYear();

  for (let year = todayYear; year <= todayYear + 1; year += 1) {
    const month = original.getUTCMonth();
    const day = original.getUTCDate();
    const isLeapDay = month === 1 && day === 29;
    const isLeapYear = new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1;
    const candidate = Date.UTC(year, month, isLeapDay && !isLeapYear ? 28 : day);
    if (candidate >= today) return new Date(candidate);
  }

  return new Date(Date.UTC(todayYear + 1, original.getUTCMonth(), original.getUTCDate()));
}

export function decorateEvent(event, now = new Date()) {
  const json = event.toPublicJSON();
  const nextOccurrence = event.is_recurring === false ? new Date(event.event_date) : getNextOccurrence(event.event_date, now);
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
  const event = await FamilyEvent.create({ ...payload, family_id: familyId });
  return decorateEvent(event);
}

export async function updateEvent(familyId, eventId, payload) {
  const event = await FamilyEvent.findOne({ _id: eventId, family_id: familyId });
  if (!event) throw notFound("Событие не найдено", "EVENT_NOT_FOUND");
  event.set(payload);
  await event.save();
  return decorateEvent(event);
}

export async function deleteEvent(familyId, eventId) {
  const event = await FamilyEvent.findOneAndDelete({ _id: eventId, family_id: familyId });
  if (!event) throw notFound("Событие не найдено", "EVENT_NOT_FOUND");
  return { id: eventId, deleted: true };
}
