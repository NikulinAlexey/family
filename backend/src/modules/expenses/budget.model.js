import mongoose from "mongoose";

const categoryBudgetSchema = new mongoose.Schema(
  {
    category: { type: String, required: true, trim: true, maxlength: 80 },
    amount: { type: Number, required: true, min: 0, max: 100_000_000 },
  },
  { _id: false },
);

const familyBudgetSchema = new mongoose.Schema(
  {
    family_id: { type: mongoose.Schema.Types.ObjectId, ref: "Family", required: true, unique: true },
    categories: { type: [categoryBudgetSchema], default: [] },
  },
  { timestamps: true, versionKey: false },
);

export const FamilyBudget = mongoose.model("FamilyBudget", familyBudgetSchema);
