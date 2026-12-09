import mongoose from "mongoose";

const noteSchema = new mongoose.Schema(
  {
    family_id: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Family",
      required: true,
      index: true,
    },
    text: { type: String, required: true, trim: true, maxlength: 2000 },
  },
  { timestamps: true, versionKey: false },
);

noteSchema.index({ family_id: 1, createdAt: -1 });

noteSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    family_id: this.family_id.toString(),
    text: this.text,
    created_at: this.createdAt,
    updated_at: this.updatedAt,
  };
};

export const Note = mongoose.model("Note", noteSchema);
