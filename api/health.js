import { getPool, sendJson } from "../server/db.js";

const YEARS = ["Year 1", "Year 2", "Year 3", "Year 4"];

export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { error: "Method not allowed." });
  }

  const configuredYears = YEARS.filter((year) => {
    const key = "REP_YEAR" + year.slice(-1) + "_PASSWORD";
    return Boolean(process.env[key] && String(process.env[key]).trim());
  });
  const signingSecretConfigured = Boolean(
    process.env.REP_AUTH_SECRET && String(process.env.REP_AUTH_SECRET).trim()
  );

  const representativeAccess = {
    signingSecretConfigured,
    configuredYears,
    missingYears: YEARS.filter((year) => !configuredYears.includes(year)),
    ready: signingSecretConfigured && configuredYears.length === YEARS.length,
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
