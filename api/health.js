import { getPool, sendJson } from "../server/db.js";

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { error: "Method not allowed." });
  }

  const representativeAccess = Boolean(
    process.env.REP_AUTH_SECRET &&
    process.env.REP_YEAR1_PASSWORD &&
    process.env.REP_YEAR2_PASSWORD &&
    process.env.REP_YEAR3_PASSWORD &&
    process.env.REP_YEAR4_PASSWORD
  );

  try {
    await getPool().query("SELECT 1");
    return sendJson(res, 200, {
      status: "ok",
      database: "connected",
      representativeAccess: representativeAccess ? "configured" : "missing_environment_variables",
    });
  } catch (error) {
    console.error("PHASAKU health check failed:", error);
    return sendJson(res, 503, {
      status: "error",
      database: "unavailable",
      representativeAccess: representativeAccess ? "configured" : "missing_environment_variables",
    });
  }
}
