import { getPool, sendJson, getRepSigningKey } from "../server/db.js";

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4"];

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { error: "Method not allowed." });
  }

  // Use the same shared lookup as rep-login so health and login cannot
  // disagree about whether a representative password is configured.
  const configuredYears = YEARS.filter((year) =>
    getRepSigningKey(year).trim().length > 0
  );

  const representativeAccess = {
    configuredYears,
    missingYears: YEARS.filter((year) => !configuredYears.includes(year)),
    ready: configuredYears.length === YEARS.length,
  };

  try {
    await getPool().query("SELECT 1");
    return sendJson(res, 200, {
      status: "ok",
      database: "connected",
      representativeAccess,
    });
  } catch (error) {
    console.error("PHASAKU health check failed:", error);
    return sendJson(res, 503, {
      status: "error",
      database: "unavailable",
      representativeAccess,
    });
  }
}
