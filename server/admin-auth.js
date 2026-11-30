import crypto from "node:crypto";
import { sendJson } from "./db.js";

const b64 = value => Buffer.from(value).toString("base64url");
const safeEqual = (a, b) => {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

export function createAdminToken(username, secret) {
  const body = b64(JSON.stringify({
    role: "tournament_admin",
    username,
    exp: Date.now() + 8 * 60 * 60 * 1000,
  }));
  return body + "." + crypto.createHmac("sha256", secret).update(body).digest("base64url");
}

export function authenticateAdmin(req) {
  const signingSecret = process.env.REP_AUTH_SECRET || "";
  if (!signingSecret) return null;
  const token = String(req.headers.authorization || "").replace(/^Bearer\\s+/i, "");
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra) return null;
  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  const expected = crypto.createHmac("sha256", signingSecret).update(body).digest("base64url");
  if (!safeEqual(signature, expected)) return null;
  if (payload.role !== "tournament_admin" || typeof payload.username !== "string" ||
      !payload.username || !Number.isFinite(payload.exp) || payload.exp <= Date.now()) return null;
  return payload;
}

export function requireAdminConfiguration(res) {
  if (!process.env.REP_AUTH_SECRET) {
    sendJson(res, 503, { error: "Tournament admin sign-in is unavailable because REP_AUTH_SECRET is not configured in Vercel." });
    return false;
  }
  return true;
}
