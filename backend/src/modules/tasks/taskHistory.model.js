import mongoose from "mongoose";

/**
 * Запись истории выполненного задания.
 * Отделена от Task: выполненные задания не должны исчезать из истории
 * при редактировании или удалении самого задания.
 */
const historySchema = new mongoose.Schema(
  {
    task_id: { type: mongoose.Schema.Types.ObjectId, index: true },
    family_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Family",
      required: true,
      index: true,
    },
    text: { type: String, required: true, trim: true, maxlength: 500 },
    completed_at: { type: Date, required: true, default: Date.now, index: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

// История семьи читается по убыванию даты выполнения.
historySchema.index({ family_id: 1, completed_at: -1 });

historySchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    task_id: this.task_id ? this.task_id.toString() : null,
    family_id: this.family_id.toString(),
    text: this.text,
    completed_at: this.completed_at,
  };
};

export const TaskHistory = mongoose.model("TaskHistory", historySchema);
