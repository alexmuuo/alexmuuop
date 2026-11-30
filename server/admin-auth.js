import crypto from "node:crypto";

const b64 = value => Buffer.from(value).toString("base64url");

function getSigningKey() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) return null;
  return crypto.createHmac("sha256", databaseUrl)
    .update("phasaku:tournament-admin-session:v1")
    .digest();
}

const safeEqual = (a, b) => {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
};

// Reuse DATABASE_URL, which the API already requires for Neon access.
// No additional Vercel environment variable is needed.
export function createAdminToken(username) {
  const signingKey = getSigningKey();
  if (!signingKey) throw new Error("Database configuration is unavailable.");
  const body = b64(JSON.stringify({
    role: "tournament_admin",
    username,
    exp: Date.now() + 8 * 60 * 60 * 1000,
  }));
  return body + "." + crypto.createHmac("sha256", signingKey).update(body).digest("base64url");
}

export function authenticateAdmin(req) {
  const signingKey = getSigningKey();
  if (!signingKey) return null;

  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra) return null;

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }

  const expected = crypto.createHmac("sha256", signingKey).update(body).digest("base64url");
  if (!safeEqual(signature, expected)) return null;
  if (payload.role !== "tournament_admin" ||
      typeof payload.username !== "string" || !payload.username ||
      !Number.isFinite(payload.exp) || payload.exp <= Date.now()) return null;
  return payload;
}
