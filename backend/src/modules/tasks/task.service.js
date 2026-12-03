import { Task } from "./task.model.js";
import { env } from "../../config/env.js";
import { notifyFamily, notifyUsers, recurringTaskCompleted } from "../notifications/notification.service.js";

const DEFAULT_TTL_MINUTES = 60 * 24 * 7; // неделя

export function publicTask(doc) {
  if (!doc) return doc;
  const obj = typeof doc.toObject === "function" ? doc.toObject() : doc;
  const { _id, family_id, author_id, assignee_id, createdAt, updatedAt, completed_at, expires_at, ...rest } = obj;
  return {
    ...rest,
    id: String(_id),
    family_id: String(family_id),
    author_id: String(author_id),
    assignee_id: assignee_id ? String(assignee_id) : null,
    created_at: createdAt,
    updated_at: updatedAt,
    completed_at,
    expires_at,
  };
}

function expiryFromTtl(ttlMinutes) {
  const ttl = Number.isFinite(ttlMinutes) && ttlMinutes > 0 ? ttlMinutes : DEFAULT_TTL_MINUTES;
  return new Date(Date.now() + ttl * 60 * 1000);
}

export async function listTasks(familyId, { includeDone = false } = {}) {
  const filter = { family_id: familyId };
  if (!includeDone) filter.done = false;
  const tasks = await Task.find(filter).sort({ createdAt: -1, chain_order: 1, _id: -1 });
  return tasks.map((t) => {
    const pub = publicTask(t);
    return { ...pub, is_due: isDue(pub) };
  });
}

export async function createTask({ familyId, authorId, input }) {
  const dueDate = input.due_date ? new Date(input.due_date) : null;
  const expiresAt = dueDate ? new Date(dueDate) : expiryFromTtl(input.ttl_minutes);
  const task = await Task.create({
    family_id: familyId,
    author_id: authorId,
    text: input.text,
    assignee_id: input.assignee_id || null,
    due_date: dueDate,
    expires_at: expiresAt,
    recurrence: input.recurrence || "none",
  });
  if (task.assignee_id) {
    await notifyUsers([task.assignee_id], {
      type: "task_assigned",
      title: "Новая задача",
      body: input.text,
      entity_type: "task",
      entity_id: task._id,
      dedupeKey: `task_assigned:${task._id}:${authorId}`,
    });
  }
  return publicTask(task);
}

export async function updateTask({ familyId, taskId, input }) {
  const allowed = ["text", "assignee_id", "due_date", "recurrence", "ttl_minutes", "done"];
  const patch = {};
  for (const key of allowed) {
    if (key in input && key !== "ttl_minutes") patch[key] = input[key];
  }
  if (input.due_date) patch.due_date = new Date(input.due_date);
  if (input.ttl_minutes && !input.due_date) patch.expires_at = expiryFromTtl(input.ttl_minutes);
  if (input.done === true) patch.completed_at = new Date();
  if (input.done === false) patch.completed_at = null;

  const task = await Task.findOneAndUpdate({ _id: taskId, family_id: familyId }, patch, { new: true });
  if (task && input.done === true && task.recurrence && task.recurrence !== "none") {
    await recurringTaskCompleted(task);
  }
  if (task && input.assignee_id) {
    await notifyUsers([input.assignee_id], {
      type: "task_assigned",
      title: "Задача назначена вам",
      body: task.text,
      entity_type: "task",
      entity_id: task._id,
      dedupeKey: `task_assigned:${task._id}:${input.assignee_id}`,
    });
  }
  return publicTask(task);
}

export async function deleteTask({ familyId, taskId }) {
  await Task.deleteOne({ _id: taskId, family_id: familyId });
}

export async function getFamilyTasks(familyId) {
  return listTasks(familyId, { includeDone: true });
}

export async function listChain(familyId, taskId) {
  const task = await Task.findOne({ _id: taskId, family_id: familyId });
  if (!task) return [];
  const rootId = task.chain_id || task._id;
  const items = await Task.find({ family_id: familyId, $or: [{ _id: rootId }, { chain_id: rootId }] }).sort({ chain_order: 1 });
  return items.map(publicTask);
}

export async function createChainStep({ familyId, authorId, taskId, input }) {
  const parent = await Task.findOne({ _id: taskId, family_id: familyId });
  if (!parent) return null;
  const rootId = parent.chain_id || parent._id;
  const max = await Task.findOne({ family_id: familyId, $or: [{ _id: rootId }, { chain_id: rootId }] }).sort({ chain_order: -1 });
  const step = await Task.create({
    family_id: familyId,
    author_id: authorId,
    text: input.text,
    assignee_id: input.assignee_id || null,
    chain_id: rootId,
    chain_order: (max?.chain_order || 0) + 1,
    expires_at: expiryFromTtl(input.ttl_minutes),
  });
  if (!parent.chain_id) {
    parent.chain_id = rootId;
    await parent.save();
  }
  if (step.assignee_id) {
    await notifyUsers([step.assignee_id], {
      type: "task_assigned",
      title: "Шаг цепочки назначен вам",
      body: step.text,
      entity_type: "task",
      entity_id: step._id,
      dedupeKey: `task_assigned:${step._id}:${authorId}`,
    });
  }
  return publicTask(step);
}

export async function getStats(familyId) {
  const [open, done, overdue, expiringSoon] = await Promise.all([
    Task.countDocuments({ family_id: familyId, done: false }),
    Task.countDocuments({ family_id: familyId, done: true }),
    Task.countDocuments({ family_id: familyId, done: false, due_date: { $ne: null, $lt: new Date() } }),
    Task.countDocuments({
      family_id: familyId,
      done: false,
      expires_at: { $ne: null, $gte: new Date(), $lte: new Date(Date.now() + 24 * 60 * 60 * 1000) },
    }),
  ]);
  return { open, done, overdue, expiring_soon: expiringSoon };
}

export function isDue(task) {
  if (!task.expires_at) return true;
  return new Date(task.expires_at) > new Date();
}

export async function expireTasks() {
  const now = new Date();
  const result = await Task.updateMany(
    { done: false, expires_at: { $ne: null, $lte: now }, notified_expiring: false },
    { notified_expiring: true }
  );
  return result.modifiedCount;
}
