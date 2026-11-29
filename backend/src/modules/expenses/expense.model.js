import mongoose from "mongoose";

const expenseSchema = new mongoose.Schema(
  {
    family_id: { type: mongoose.Schema.Types.ObjectId, ref: "Family", required: true, index: true },
    created_by: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: undefined },
    external_id: { type: String, maxlength: 100 },
    item: { type: String, required: true, trim: true, maxlength: 120 },
    category: { type: String, required: true, trim: true, maxlength: 80, index: true },
    amount: { type: Number, required: true, min: 0.01, max: 100_000_000 },
    date: { type: Date, required: true, index: true },
    quantity: { type: Number, required: true, min: 0.001, max: 1_000_000, default: 1 },
    unit: { type: String, enum: ["шт", "кг", "л"], default: "шт" },
  },
  { timestamps: true, versionKey: false },
);

expenseSchema.index(
  { family_id: 1, external_id: 1 },
  { unique: true, partialFilterExpression: { external_id: { $exists: true } } },
);
expenseSchema.index({ family_id: 1, date: -1, createdAt: -1 });

expenseSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    family_id: this.family_id.toString(),
    external_id: this.external_id || null,
    item: this.item,
    category: this.category,
    amount: this.amount,
    date: this.date.toISOString().slice(0, 10),
    quantity: this.quantity,
    unit: this.unit,
    created_at: this.createdAt,
    updated_at: this.updatedAt,
  };
};

export const Expense = mongoose.model("Expense", expenseSchema);
