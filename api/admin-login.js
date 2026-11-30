import crypto from "node:crypto";
import { getPool, sendJson } from "../server/db.js";
import { createAdminToken, requireAdminConfiguration } from "../server/admin-auth.js";

function verifyPassword(password, encoded) {
  const [algorithm, iterationsText, saltText, hashText] = String(encoded || "").split("$");
  const iterations = Number(iterationsText);
  if (algorithm !== "pbkdf2_sha256" || !Number.isInteger(iterations) || iterations < 100000 || iterations > 1000000 || !saltText || !hashText) return false;
  try {
    const expected = Buffer.from(hashText, "base64url");
    const actual = crypto.pbkdf2Sync(password, Buffer.from(saltText, "base64url"), iterations, expected.length, "sha256");
    return expected.length === actual.length && crypto.timingSafeEqual(expected, actual);
  } catch {
    return false;
  }
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed." });
  }
  if (!requireAdminConfiguration(res)) return;
  const username = String(req.body?.username || "").trim();
  const password = String(req.body?.password || "");
  if (!username || !password || username.length > 80 || password.length > 200) {
    return sendJson(res, 400, { error: "Enter your tournament admin username and password." });
  }
  try {
    const result = await getPool().query(
      "SELECT username, password_hash FROM public.tournament_admins WHERE username = $1 AND is_active = true LIMIT 1",
      [username]
    );
    if (!result.rowCount || !verifyPassword(password, result.rows[0].password_hash)) {
      return sendJson(res, 401, { error: "Incorrect tournament admin username or password." });
    }
    return sendJson(res, 200, {
      token: createAdminToken(result.rows[0].username, process.env.REP_AUTH_SECRET),
      username: result.rows[0].username,
      expiresIn: 28800,
    });
  } catch (error) {
    console.error("PHASAKU admin login failed:", error);
    return sendJson(res, error.statusCode || 500, { error: "Tournament admin sign-in could not be completed. Please try again." });
  }
}
