import mongoose from "mongoose";

const refundStatusSchema = new mongoose.Schema(
  {
    family_id: { type: mongoose.Schema.Types.ObjectId, ref: "Family", required: true },
    date: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    completed: { type: Boolean, required: true, default: true },
  },
  { timestamps: true, versionKey: false },
);

refundStatusSchema.index({ family_id: 1, date: 1 }, { unique: true });

refundStatusSchema.methods.toPublicJSON = function toPublicJSON() {
  return { date: this.date, completed: this.completed };
};

export const RefundStatus = mongoose.model("RefundStatus", refundStatusSchema);
