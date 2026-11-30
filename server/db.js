import pg from "pg";
const { Pool } = pg;
let pool;

export function getPool() {
  if (!process.env.DATABASE_URL) {
    const error = new Error("Database unavailable");
    error.statusCode = 503;
    throw error;
  }

  if (!pool) {
    pool = new Pool({
      connectionString: process.env.DATABASE_URL,
      ssl: { rejectUnauthorized: false },
      max: 5,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
      statement_timeout: 10000,
    });
  }

  return pool;
}

export function sendJson(res, status, payload) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "same-origin");
  return res.json(payload);
}

export const validYear = (value) =>
  ["Year 1", "Year 2", "Year 3", "Year 4 & 5"].includes(value);

/**
 * Representative credentials:
 * Environment variables override the built-in fallback when configured.
 *
 * Fallback convention requested for this tournament:
 * Year 1 -> GoldenBoot1!
 * Year 2 -> GoldenBoot2!
 * Year 3 -> GoldenBoot3!
 * Year 4 & 5 -> GoldenBoot4!
 *
 * NOTE: this fallback is intentionally convenient, not secret. Anyone with
 * access to this public source can discover it. Use environment variables
 * again before treating the representative panel as a secure private system.
 */
export function getRepSigningKey(year) {
  if (!validYear(year)) return "";

  const number = year === "Year 4 & 5" ? "4" : year.slice(-1);
  const candidates = [
    "REP_YEAR" + number + "_PASSWORD",
    "REP_YEAR_" + number + "_PASSWORD",
    "YEAR" + number + "_REP_PASSWORD",
    "YEAR_" + number + "_REP_PASSWORD",
    "CLASS_REP_YEAR" + number + "_PASSWORD",
    "CLASS_REP_YEAR_" + number + "_PASSWORD",
    "YEAR" + number + "_PASSWORD",
    "YEAR_" + number + "_PASSWORD",
  ];

  for (const name of candidates) {
    const value = process.env[name];
    if (typeof value === "string" && value.length > 0) return value;
  }

  return "GoldenBoot" + number + "!";
}
