import { RefundStatus } from "./refund.model.js";
import { RefundAllocation } from "./refund-allocation.model.js";
import { OverspendEntry } from "../overspending/overspend.model.js";
import { withTransaction } from "../../config/transactions.js";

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

export async function listRefundAllocations(familyId) {
  const allocations = await RefundAllocation.find({ family_id: familyId }).sort({ date: -1, account: 1 });
  return allocations.map(allocation => allocation.toPublicJSON());
}

export async function setRefundAllocation(familyId, payload) {
  return withTransaction(async session => {
    const filter = { family_id: familyId, date: payload.date, account: payload.account };
    const previous = await RefundAllocation.findOne(filter).session(session ?? null);
    const debtDelta = payload.overbudget_amount - (previous?.overbudget_amount || 0);
    const allocation = await RefundAllocation.findOneAndUpdate(
      filter,
      {
        $set: { refunded_amount: payload.refunded_amount, overbudget_amount: payload.overbudget_amount, completed: payload.completed },
        $setOnInsert: filter,
      },
      { returnDocument: "after", upsert: true, runValidators: true, session },
    );

    if (debtDelta !== 0) {
      const debtFilter = { family_id: familyId, category: payload.account, target_category: "Основное" };
      const debt = await OverspendEntry.findOne(debtFilter).session(session ?? null);
      if (debt) {
        debt.amount = Math.max(0, debt.amount + debtDelta);
        if (debt.amount === 0) await debt.deleteOne({ session });
        else await debt.save({ session });
      } else if (debtDelta > 0) {
        await OverspendEntry.create([{
          ...debtFilter,
          amount: debtDelta,
        }], { session });
      }
    }

    return allocation.toPublicJSON();
  });
}
