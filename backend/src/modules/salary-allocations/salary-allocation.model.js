import mongoose from "mongoose";

const salaryAllocationSchema = new mongoose.Schema(
  {
    family_id: { type: mongoose.Schema.Types.ObjectId, ref: "Family", required: true, index: true },
    month: { type: String, required: true, match: /^\d{4}-\d{2}$/ },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    amount: { type: Number, required: true, min: 0.01, max: 100_000_000 },
  },
  { timestamps: true, versionKey: false },
);

salaryAllocationSchema.index({ family_id: 1, month: 1, category: 1 });

salaryAllocationSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    month: this.month,
    category: this.category,
    amount: this.amount,
  };
};

export const SalaryAllocation = mongoose.model("SalaryAllocation", salaryAllocationSchema);
