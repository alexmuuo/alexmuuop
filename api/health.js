import { getPool, sendJson } from "../server/db.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { error: "Method not allowed." });
  }

  try {
    await getPool().query("SELECT 1");
    return sendJson(res, 200, { status: "ok", database: "connected" });
  } catch (error) {
    console.error("PHASAKU health check failed:", error);
    return sendJson(res, 503, {
      status: "error",
      database: "unavailable",
    });
  }
}
