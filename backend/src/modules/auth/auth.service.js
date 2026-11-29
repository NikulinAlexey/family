import jwt from "jsonwebtoken";
import { env } from "../../config/env.js";
import { withTransaction } from "../../config/transactions.js";
import { User } from "../users/user.model.js";
import { Family } from "../families/family.model.js";
import { createFamily } from "../families/family.service.js";
import { conflict, unauthorized, badRequest } from "../../utils/AppError.js";
import { logger } from "../../config/logger.js";

export async function register(payload) {
  const email = payload.email.toLowerCase().trim();
  const existing = await User.findOne({ email });
  if (existing) throw conflict("Пользователь с таким email уже зарегистрирован", "EMAIL_TAKEN");

  const result = await withTransaction(async session => {
    const [user] = await User.create(
      [{ email, name: payload.name.trim(), passwordHash: payload.password }],
      { session },
    );
    const family = await createFamily(
      { name: payload.family_name?.trim() || `Семья ${user.name}`, ownerId: user._id },
      session,
    );
    return { user, family };
  });

  logger.info(
    { userId: result.user._id.toString(), familyId: result.family._id.toString() },
    "Пользователь зарегистрирован",
  );

  return {
    user: result.user.toPublicJSON(),
    family: result.family.toPublicJSON(),
    access_token: signToken(result.user._id.toString()),
  };
}

export async function login({ email, password }) {
  const user = await User.findOne({ email: email.toLowerCase().trim() }).select("+passwordHash");
  if (!user) throw unauthorized("Неверный email или пароль", "INVALID_CREDENTIALS");

  const isValid = await user.verifyPassword(password);
  if (!isValid) throw unauthorized("Неверный email или пароль", "INVALID_CREDENTIALS");

  const family = await Family.findOne({ "members.user_id": user._id }).sort({ createdAt: 1 });
  return {
    user: user.toPublicJSON(),
    family: family ? family.toPublicJSON() : null,
    access_token: signToken(user._id.toString()),
  };
}

export function signToken(userId) {
  return jwt.sign({}, env.JWT_SECRET, {
    subject: userId,
    expiresIn: env.JWT_EXPIRES_IN,
    algorithm: "HS256",
    issuer: "family-api",
    audience: "family-web",
  });
}

export async function joinFamilyByInviteCode(userId, inviteCode) {
  const code = inviteCode.trim().toUpperCase();
  const family = await Family.findOneAndUpdate(
    { invite_code: code, "members.user_id": { $ne: userId } },
    { $push: { members: { user_id: userId, role: "member", joined_at: new Date() } } },
    { returnDocument: "after" },
  );

  if (!family) {
    const exists = await Family.exists({ invite_code: code });
    if (!exists) throw badRequest("Семья с таким кодом не найдена", "INVITE_CODE_INVALID");
    throw conflict("Вы уже состоите в этой семье", "ALREADY_MEMBER");
  }

  return family.toPublicJSON();
}
