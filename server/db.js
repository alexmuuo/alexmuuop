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
  ["Year 1", "Year 2", "Year 3", "Year 4"].includes(value);

// Keep these references explicit so the deployment bundler can reliably
// include each configured Vercel environment variable in the server function.
const REPRESENTATIVE_PASSWORDS = Object.freeze({
  "Year 1": process.env.REP_YEAR1_PASSWORD,
  "Year 2": process.env.REP_YEAR2_PASSWORD,
  "Year 3": process.env.REP_YEAR3_PASSWORD,
  "Year 4": process.env.REP_YEAR4_PASSWORD,
});

export function getRepSigningKey(year) {
  if (!validYear(year)) return "";
  return String(REPRESENTATIVE_PASSWORDS[year] ?? "");
}
