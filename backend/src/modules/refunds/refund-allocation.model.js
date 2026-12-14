import mongoose from "mongoose";

const refundAllocationSchema = new mongoose.Schema(
  {
    family_id: { type: mongoose.Schema.Types.ObjectId, ref: "Family", required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    account: { type: String, required: true, trim: true, maxlength: 80 },
    refunded_amount: { type: Number, required: true, min: 0, max: 100_000_000, default: 0 },
    overbudget_amount: { type: Number, required: true, min: 0, max: 100_000_000, default: 0 },
    completed: { type: Boolean, required: true, default: false },
  },
  { timestamps: true, versionKey: false },
);

refundAllocationSchema.index({ family_id: 1, date: 1, account: 1 }, { unique: true });

refundAllocationSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    date: this.date,
    account: this.account,
    refunded_amount: this.refunded_amount,
    overbudget_amount: this.overbudget_amount,
    completed: this.completed === true,
  };
};

export const RefundAllocation = mongoose.model("RefundAllocation", refundAllocationSchema);
