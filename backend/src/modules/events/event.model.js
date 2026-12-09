import mongoose from "mongoose";

const eventSchema = new mongoose.Schema(
  {
    family_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Family",
      required: true,
      index: true,
    },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    event_date: { type: Date, required: true },
    event_type: { type: String, required: true, trim: true, maxlength: 60, default: "other" },
    notes: { type: String, trim: true, maxlength: 500, default: "" },
    is_recurring: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

eventSchema.index({ family_id: 1, event_date: 1 });

eventSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    family_id: this.family_id.toString(),
    title: this.title,
    event_date: this.event_date,
    event_type: this.event_type,
    notes: this.notes,
    is_recurring: this.is_recurring !== false,
    created_at: this.createdAt,
    updated_at: this.updatedAt,
  };
};

export const FamilyEvent = mongoose.model("FamilyEvent", eventSchema);
