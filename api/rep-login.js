import crypto from "node:crypto";
import { sendJson, validYear } from "../server/db.js";

const USERNAMES = {
  "Year 1": "class rep yr1",
  "Year 2": "class rep yr2",
  "Year 3": "class rep yr3",
  "Year 4": "class rep yr4",
};

const b64 = value => Buffer.from(value).toString("base64url");

function sign(payload) {
  const body = b64(JSON.stringify(payload));
  const signature = crypto
    .createHmac("sha256", process.env.REP_AUTH_SECRET)
    .update(body)
    .digest("base64url");
  return body + "." + signature;
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && crypto.timingSafeEqual(left, right);
}

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed." });
  }

  const year = String(req.body?.academicYear || "");
  const username = String(req.body?.username || "");
  const password = String(req.body?.password || "");

  if (!validYear(year)) {
    return sendJson(res, 400, { error: "Choose a valid academic year." });
  }

  // Each representative only depends on their own year's password.
  // A missing password for another year must not block this account.
  const passwordKey = "REP_YEAR" + year.slice(-1) + "_PASSWORD";
  const secret = process.env.REP_AUTH_SECRET;
  const expectedPassword = process.env[passwordKey];

  const missing = [];
  if (!secret || !String(secret).trim()) missing.push("REP_AUTH_SECRET");
  if (!expectedPassword || !String(expectedPassword).trim()) missing.push(passwordKey);

  if (missing.length) {
    return sendJson(res, 503, {
      error: "Representative sign-in is not configured for " + year + ".",
      missing,
    });
  }

  if (!safeEqual(username, USERNAMES[year]) || !safeEqual(password, expectedPassword)) {
    return sendJson(res, 401, { error: "Incorrect representative username or password." });
  }

  const token = sign({
    year,
    username,
    exp: Date.now() + 8 * 60 * 60 * 1000,
  });

  return sendJson(res, 200, {
    token,
    academicYear: year,
    username,
    expiresIn: 28800,
  });
}
