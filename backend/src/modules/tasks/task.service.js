import { randomUUID } from "node:crypto";
import { Task, MAX_PERIODIC_DATES } from "./task.model.js";
import { TaskHistory } from "./taskHistory.model.js";
import { withTransaction } from "../../config/transactions.js";
import { notFound, conflict } from "../../utils/AppError.js";

const DAY_MS = 24 * 60 * 60 * 1000;

function computeUrgencyLevel(task, now = Date.now()) {
  if (task.urgency !== "urgent") return "";
  const startedAt = new Date(task.urgent_started_at ?? task.createdAt).getTime();
  const age = now - startedAt;
  if (age >= 6 * DAY_MS) return "urgent-red";
  if (age >= 4 * DAY_MS) return "urgent-orange";
  return "";
}

function decorate(task, now = Date.now(), chainStats = null) {
  const json = task.toPublicJSON();
  const dueAt = task.next_due_at ? new Date(task.next_due_at).getTime() : null;
  json.is_due = dueAt === null || dueAt <= now;
  json.urgency_level = computeUrgencyLevel(task, now);
  json.chain_position = chainStats?.position ?? null;
  json.chain_total = chainStats?.total ?? null;
  return json;
}

async function getChainStats(task, session) {
  if (!task.chain_id) return null;
  const chain = await Task.find({ family_id: task.family_id, chain_id: task.chain_id })
    .sort({ chain_order: 1 })
    .session(session ?? null);
  const position = chain.findIndex(item => item._id.equals(task._id)) + 1;
  return { position, total: chain.length };
}

export async function listTasks(familyId, options = {}) {
  const filter = { family_id: familyId };
  if (options.onlyDue) {
    filter.$or = [{ next_due_at: null }, { next_due_at: { $lte: new Date() } }];
  }

  const tasks = await Task.find(filter).sort({ createdAt: -1, chain_order: 1, _id: -1 });
  const byChain = new Map();
  for (const task of tasks) {
    if (!task.chain_id) continue;
    if (!byChain.has(task.chain_id)) byChain.set(task.chain_id, []);
    byChain.get(task.chain_id).push(task);
  }

  const visible = [];
  const now = Date.now();
  for (const task of tasks) {
    let chainStats = null;
    if (task.chain_id) {
      const chain = byChain.get(task.chain_id).sort((a, b) => a.chain_order - b.chain_order);
      const currentIndex = chain.findIndex(item => !item.chain_done);
      if (currentIndex === -1 || !chain[currentIndex]._id.equals(task._id)) continue;
      chainStats = { position: currentIndex + 1, total: chain.length };
    }
    visible.push(decorate(task, now, chainStats));
  }
  return visible;
}

export async function getTaskById(familyId, taskId) {
  const task = await Task.findOne({ _id: taskId, family_id: familyId });
  if (!task) throw notFound("Задание не найдено", "TASK_NOT_FOUND");
  return decorate(task, Date.now(), await getChainStats(task));
}

export async function createTask(familyId, payload) {
  const texts = payload.texts?.length ? payload.texts : [payload.text];
  const repeatDays = payload.repeat_days ?? null;
  const now = new Date();
  const chainId = texts.length > 1 ? randomUUID() : null;

  return withTransaction(async session => {
    const created = await Task.insertMany(
      texts.map((text, index) => ({
        text,
        category: payload.category || "Без категории",
        family_id: familyId,
        repeat_days: repeatDays,
        next_due_at: null,
        urgency: payload.urgency ?? "not_urgent",
        urgent_started_at: now,
        completed_dates: [],
        chain_id: chainId,
        chain_order: index,
        chain_done: false,
        chain_repeat_days: repeatDays,
      })),
      { session },
    );

    return created.map((task, index) =>
      decorate(task, Date.now(), chainId ? { position: index + 1, total: created.length } : null),
    );
  });
}

export async function updateTask(familyId, taskId, payload) {
  return withTransaction(async session => {
    const task = await Task.findOne({ _id: taskId, family_id: familyId }).session(session ?? null);
    if (!task) throw notFound("Задание не найдено", "TASK_NOT_FOUND");

    const urgency = payload.urgency ?? task.urgency;
    const urgencyChanged = urgency !== task.urgency;
    if (payload.text !== undefined) task.text = payload.text;
    if (payload.category !== undefined) task.category = payload.category;
    if (payload.urgency !== undefined) task.urgency = urgency;
    if (urgencyChanged) task.urgent_started_at = new Date();
    if (payload.repeat_days !== undefined) task.repeat_days = payload.repeat_days;

    if (task.chain_id) {
      const chainUpdate = {};
      if (payload.repeat_days !== undefined) {
        chainUpdate.repeat_days = payload.repeat_days;
        chainUpdate.chain_repeat_days = payload.repeat_days;
      }
      if (payload.category !== undefined) chainUpdate.category = payload.category;
      if (Object.keys(chainUpdate).length) {
        await Task.updateMany(
          { family_id: familyId, chain_id: task.chain_id },
          { $set: chainUpdate },
          { session },
        );
      }
    }

    await task.save({ session });
    return decorate(task, Date.now(), await getChainStats(task, session));
  });
}

export async function completeTask(familyId, taskId) {
  return withTransaction(async session => {
    const task = await Task.findOne({ _id: taskId, family_id: familyId }).session(session ?? null);
    if (!task) throw notFound("Задание не найдено", "TASK_NOT_FOUND");

    const completedAt = new Date();
    let chainStats = null;

    if (task.chain_id) {
      const chain = await Task.find({ family_id: familyId, chain_id: task.chain_id })
        .sort({ chain_order: 1 })
        .session(session ?? null);
      const currentIndex = chain.findIndex(item => !item.chain_done);
      if (currentIndex === -1 || !chain[currentIndex]._id.equals(task._id)) {
        throw conflict("Этот шаг цепочки сейчас недоступен", "TASK_NOT_ACTIVE");
      }
      const current = chain[currentIndex];
      chainStats = { position: currentIndex + 1, total: chain.length };

      if (currentIndex === chain.length - 1) {
        const repeatDays = current.chain_repeat_days ?? current.repeat_days;
        if (repeatDays) {
          const nextDue = new Date(completedAt.getTime() + repeatDays * DAY_MS);
          await Task.updateMany(
            { family_id: familyId, chain_id: task.chain_id },
            {
              $set: {
                chain_done: false,
                next_due_at: null,
                repeat_days: repeatDays,
                chain_repeat_days: repeatDays,
                completed_at: completedAt,
              },
            },
            { session },
          );
          await Task.updateOne(
            { _id: chain[0]._id },
            { $set: { next_due_at: nextDue, urgent_started_at: nextDue } },
            { session },
          );
        } else {
          await Task.deleteMany({ family_id: familyId, chain_id: task.chain_id }, { session });
        }
      } else {
        const updated = await Task.updateOne(
          { _id: task._id, chain_done: false },
          { $set: { chain_done: true, completed_at: completedAt } },
          { session },
        );
        if (!updated.modifiedCount) throw conflict("Задание уже выполнено", "TASK_STATE_CHANGED");
      }
    } else if (task.repeat_days) {
      const nextDueAt = new Date(completedAt.getTime() + task.repeat_days * DAY_MS);
      const completedDates = [...task.completed_dates, completedAt].slice(-MAX_PERIODIC_DATES);
      const updated = await Task.updateOne(
        { _id: task._id, completed_at: task.completed_at },
        {
          $set: {
            next_due_at: nextDueAt,
            urgent_started_at: nextDueAt,
            completed_dates: completedDates,
            completed_at: completedAt,
          },
        },
        { session },
      );
      if (!updated.modifiedCount) throw conflict("Задание уже выполнено", "TASK_STATE_CHANGED");
    } else {
      const deleted = await Task.deleteOne({ _id: task._id }, { session });
      if (!deleted.deletedCount) throw conflict("Задание уже выполнено", "TASK_STATE_CHANGED");
    }

    const [history] = await TaskHistory.create(
      [{ task_id: task._id, family_id: familyId, text: task.text, completed_at: completedAt }],
      { session },
    );
    const updated = await Task.findById(task._id).session(session ?? null);
    return {
      task: updated ? decorate(updated, Date.now(), chainStats) : null,
      history: history.toPublicJSON(),
    };
  });
}

export async function deleteTask(familyId, taskId) {
  const task = await Task.findOne({ _id: taskId, family_id: familyId });
  if (!task) throw notFound("Задание не найдено", "TASK_NOT_FOUND");

  if (task.chain_id) {
    await Task.deleteMany({ family_id: familyId, chain_id: task.chain_id });
  } else {
    await Task.deleteOne({ _id: taskId });
  }
  return { id: taskId, deleted: true };
}

export { decorate, computeUrgencyLevel };
