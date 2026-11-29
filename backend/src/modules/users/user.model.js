import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import { env } from "../../config/env.js";

/**
 * Пользователь приложения.
 * Пароль хранится только в виде bcrypt-хэша и не возвращается наружу
 * (поле скрыто через select: false — нужно явно запросить .select("+passwordHash")).
 */
const userSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    passwordHash: {
      type: String,
      required: true,
      select: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  },
);

/**
 * Хэширование пароля перед сохранением.
 *
 * Хук объявлен как async-функция без параметра next: в Mongoose 9
 * async pre-хуки не получают next — при попытке вызвать next() возникает
 * "TypeError: next is not a function". Ошибки промиса Mongoose обрабатывает
 * сам и пробрасывает их в обработчик ошибок.
 */
userSchema.pre("save", async function hashPassword() {
  if (!this.isModified("passwordHash")) return;
  this.passwordHash = await bcrypt.hash(this.passwordHash, env.BCRYPT_SALT_ROUNDS);
});

/**
 * Сверка пароля с хэшем.
 * @param {string} candidatePassword проверяемый пароль
 * @returns {Promise<boolean>}
 */
userSchema.methods.verifyPassword = function verifyPassword(candidatePassword) {
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

/** Публичное представление пользователя (без хэша пароля). */
userSchema.methods.toPublicJSON = function toPublicJSON() {
  return {
    id: this._id.toString(),
    email: this.email,
    name: this.name,
    created_at: this.createdAt,
  };
};

export const User = mongoose.model("User", userSchema);
