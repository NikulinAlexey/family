import { SalaryAllocation } from "./salary-allocation.model.js";

export async function listSalaryAllocations(familyId) {
  const allocations = await SalaryAllocation.find({ family_id: familyId }).sort({ month: 1, createdAt: 1 });
  return allocations.map(allocation => allocation.toPublicJSON());
}

export async function createSalaryAllocations(familyId, payload) {
  const allocations = await SalaryAllocation.insertMany(payload.items.map(item => ({
    ...item,
    month: payload.month,
    family_id: familyId,
  })));
  return allocations.map(allocation => allocation.toPublicJSON());
}
