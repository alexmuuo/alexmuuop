import crypto from "node:crypto";
import { sendJson } from "../server/db.js";
import { adminCredentials, createAdminToken, requireAdminConfiguration } from "../server/admin-auth.js";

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
  if (!requireAdminConfiguration(res)) return;
  const { username: expectedUsername, password: expectedPassword, signingSecret } = adminCredentials();
  const username = String(req.body?.username || "");
  const password = String(req.body?.password || "");
  if (!safeEqual(username, expectedUsername) || !safeEqual(password, expectedPassword)) {
    return sendJson(res, 401, { error: "Incorrect tournament admin username or password." });
  }
  return sendJson(res, 200, {
    token: createAdminToken(username, signingSecret),
    username,
    expiresIn: 28800,
  });
}
