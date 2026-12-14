import { RefundStatus } from "./refund.model.js";

export async function listCompletedRefundDates(familyId) {
  const statuses = await RefundStatus.find({ family_id: familyId, completed: true }).sort({ date: -1 });
  return statuses.map(status => status.toPublicJSON());
}

export async function setRefundCompleted(familyId, date, completed) {
  if (!completed) {
    await RefundStatus.deleteOne({ family_id: familyId, date });
    return { date, completed: false };
  }
  const status = await RefundStatus.findOneAndUpdate(
    { family_id: familyId, date },
    { $set: { completed: true }, $setOnInsert: { family_id: familyId, date } },
    { returnDocument: "after", upsert: true, runValidators: true },
  );
  return status.toPublicJSON();
}
