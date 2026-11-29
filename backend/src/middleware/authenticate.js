import jwt from "jsonwebtoken";
import { env } from "../config/env.js";
import { unauthorized } from "../utils/AppError.js";

function extractToken(req) {
  const header = req.headers.authorization;
  if (!header || typeof header !== "string") return null;
  const [scheme, token] = header.split(" ");
  if (!token || scheme.toLowerCase() !== "bearer") return null;
  return token.trim();
}

export function authenticate(req, _res, next) {
  const token = extractToken(req);
  if (!token) {
    next(unauthorized("Отсутствует токен доступа", "TOKEN_MISSING"));
    return;
  }

  try {
    const payload = jwt.verify(token, env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: "family-api",
      audience: "family-web",
    });
    req.auth = { userId: payload.sub, payload };
    next();
  } catch (error) {
    const code = error.name === "TokenExpiredError" ? "TOKEN_EXPIRED" : "TOKEN_INVALID";
    next(unauthorized("Токен доступа недействителен или истёк", code));
  }
}
