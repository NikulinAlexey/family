import { TaskHistory } from "./taskHistory.model.js";

/**
 * История выполненных заданий семьи.
 * @param {string} familyId
 * @param {object} [options] { limit, skip }
 */
export async function listHistory(familyId, options = {}) {
  const { limit = 100, skip = 0 } = options;
  const [items, total] = await Promise.all([
    TaskHistory.find({ family_id: familyId })
      .sort({ completed_at: -1 })
      .skip(skip)
      .limit(limit),
    TaskHistory.countDocuments({ family_id: familyId }),
  ]);

  return {
    items: items.map(item => item.toPublicJSON()),
    total,
    limit,
    skip,
  };
}

/**
 * Очистить всю историю семьи.
 */
export async function clearHistory(familyId) {
  const result = await TaskHistory.deleteMany({ family_id: familyId });
  return { deleted: result.deletedCount ?? 0 };
}
