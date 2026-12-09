import mongoose from "mongoose";

export const URGENCY_VALUES = ["not_urgent", "urgent"];
export const MAX_PERIODIC_DATES = 4;

const nullableRepeatDays = {
  type: Number,
  default: null,
  min: 1,
  max: 365,
  validate: {
    validator: value => value === null || Number.isInteger(value),
    message: "Количество дней должно быть целым числом",
  },
};

const taskSchema = new mongoose.Schema(
  {
    text: { type: String, required: true, trim: true, maxlength: 500 },
    category: { type: String, trim: true, maxlength: 60, default: "Без категории" },
    family_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Family",
      required: true,
      index: true,
    },
    repeat_days: nullableRepeatDays,
    next_due_at: { type: Date, default: null, index: true },
    urgency: { type: String, enum: URGENCY_VALUES, default: "not_urgent" },
    urgent_started_at: { type: Date, default: Date.now },
    completed_dates: {
      type: [Date],
      default: [],
      validate: {
        validator: value => value.length <= MAX_PERIODIC_DATES,
        message: `completed_dates не может содержать больше ${MAX_PERIODIC_DATES} элементов`,
      },
    },
    chain_id: { type: String, default: null, index: true },
    chain_order: { type: Number, default: 0, min: 0 },
    chain_done: { type: Boolean, default: false },
    chain_repeat_days: nullableRepeatDays,
    completed_at: { type: Date, default: null },
  },
  { timestamps: true, versionKey: false },
);

taskSchema.index({ family_id: 1, next_due_at: 1, createdAt: 1 });
taskSchema.index(
  { family_id: 1, chain_id: 1, chain_order: 1 },
  { unique: true, partialFilterExpression: { chain_id: { $type: "string" } } },
);

taskSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    text: this.text,
    category: this.category || "Без категории",
    family_id: this.family_id.toString(),
    created_at: this.createdAt,
    repeat_days: this.repeat_days ?? null,
    next_due_at: this.next_due_at ?? null,
    urgency: this.urgency,
    urgent_started_at: this.urgent_started_at,
    completed_dates: this.completed_dates.map(date => new Date(date).toISOString()),
    chain_id: this.chain_id ?? null,
    chain_order: this.chain_order,
    chain_done: this.chain_done,
    chain_repeat_days: this.chain_repeat_days ?? null,
  };
};

export const Task = mongoose.model("Task", taskSchema);
