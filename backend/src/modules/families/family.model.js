import mongoose from "mongoose";

/**
 * Участник семьи — встроенный документ.
 * Роль: "owner" (владелец) | "member" (участник).
 */
const memberSchema = new mongoose.Schema(
  {
    user_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    role: { type: String, enum: ["owner", "member"], default: "member" },
    joined_at: { type: Date, default: Date.now },
  },
  { _id: false },
);

/**
 * Семья — контейнер данных для всех разделов (задачи, рецепты).
 * Идентификатор семьи приходит из фронтенда как family_id.
 */
const familySchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    owner_id: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    members: { type: [memberSchema], default: [] },
    invite_code: { type: String, unique: true, sparse: true, index: true },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

/** Публичное представление семьи. */
familySchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    name: this.name,
    owner_id: this.owner_id.toString(),
    members: this.members.map(member => ({
      user_id: member.user_id.toString(),
      role: member.role,
      joined_at: member.joined_at,
    })),
    invite_code: this.invite_code ?? null,
    created_at: this.createdAt,
  };
};

export const Family = mongoose.model("Family", familySchema);
