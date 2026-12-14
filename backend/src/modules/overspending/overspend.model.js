import mongoose from "mongoose";

const overspendEntrySchema = new mongoose.Schema(
  {
    family_id: { type: mongoose.Schema.Types.ObjectId, ref: "Family", required: true, index: true },
    category: { type: String, required: true, trim: true, maxlength: 80 },
    amount: { type: Number, required: true, min: 0.01, max: 100_000_000 },
    target_category: { type: String, required: true, trim: true, maxlength: 80 },
  },
  { timestamps: true, versionKey: false },
);

overspendEntrySchema.index({ family_id: 1, createdAt: -1 });

overspendEntrySchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    family_id: this.family_id.toString(),
    category: this.category,
    amount: this.amount,
    target_category: this.target_category,
    created_at: this.createdAt,
    updated_at: this.updatedAt,
  };
};

export const OverspendEntry = mongoose.model("OverspendEntry", overspendEntrySchema);
