import crypto from "node:crypto";
import { getPool } from "./db.js";

const b64 = value => Buffer.from(value).toString("base64url");

const safeEqual = (a, b) => {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

// The current PBKDF2 password hash in Neon is the signing key. This avoids
// requiring a separate Vercel secret, and changing the admin password
// automatically invalidates every previously issued admin token.
export function createAdminToken(username, passwordHash) {
  const body = b64(JSON.stringify({
    role: "tournament_admin",
    username,
    exp: Date.now() + 8 * 60 * 60 * 1000,
  }));
  return body + "." + crypto.createHmac("sha256", passwordHash).update(body).digest("base64url");
}

export async function authenticateAdmin(req) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra) return null;

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  if (payload.role !== "tournament_admin" ||
      typeof payload.username !== "string" || !payload.username ||
      !Number.isFinite(payload.exp) || payload.exp <= Date.now()) return null;

  try {
    const result = await getPool().query(
      "SELECT password_hash FROM public.tournament_admins WHERE username = $1 AND is_active = true LIMIT 1",
      [payload.username]
    );
    if (!result.rowCount) return null;

    const expected = crypto.createHmac("sha256", result.rows[0].password_hash)
      .update(body).digest("base64url");
    if (!safeEqual(signature, expected)) return null;
    return payload;
  } catch (error) {
    console.error("PHASAKU admin token verification failed:", error);
    return null;
  }
}
