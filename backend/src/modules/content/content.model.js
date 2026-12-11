import mongoose from "mongoose";

export const CONTENT_COLUMNS = ["idea", "text", "shooting", "editing", "export"];

const contentItemSchema = new mongoose.Schema(
  {
    family_id: { type: mongoose.Schema.Types.ObjectId, ref: "Family", required: true, index: true },
    text: { type: String, required: true, trim: true, maxlength: 1000 },
    column: { type: String, enum: CONTENT_COLUMNS, required: true, default: "idea" },
    order: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true, versionKey: false },
);

contentItemSchema.index({ family_id: 1, column: 1, order: 1 });

contentItemSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    family_id: this.family_id.toString(),
    text: this.text,
    column: this.column,
    order: this.order,
    created_at: this.createdAt,
    updated_at: this.updatedAt,
  };
};

export const ContentItem = mongoose.model("ContentItem", contentItemSchema);
