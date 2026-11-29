import { z } from "zod";

/** Схема регистрации. */
export const registerSchema = z.object({
  email: z.email("Некорректный email").max(200),
  name: z.string().trim().min(1, "Укажите имя").max(80),
  password: z.string().min(8, "Пароль должен быть не короче 8 символов").max(128),
  family_name: z.string().trim().min(1).max(120).optional(),
});

/** Схема входа. */
export const loginSchema = z.object({
  email: z.email("Некорректный email").max(200),
  password: z.string().min(1, "Укажите пароль").max(128),
});

/** Схема присоединения к семье по коду приглашения. */
export const joinFamilySchema = z.object({
  invite_code: z.string().trim().min(4, "Код приглашения слишком короткий").max(16),
});
