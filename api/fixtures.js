import { getPool, sendJson } from "../server/db.js";
import { authenticateAdmin, requireAdminConfiguration } from "../server/admin-auth.js";

const STATUSES = ["upcoming", "live", "completed", "postponed", "cancelled"];
const TEAMS = ["Year 1", "Year 2", "Year 3", "Year 4 & 5"];

function validateFixture(body = {}) {
  const homeTeam = String(body.homeTeam || "").trim().replace(/\s+/g, " ");
  const awayTeam = String(body.awayTeam || "").trim().replace(/\s+/g, " ");
  const venue = String(body.venue || "").trim().replace(/\s+/g, " ");
  const kickoff = new Date(body.kickoffAt);
  const status = String(body.status || "upcoming").toLowerCase();
  const score = value => value === "" || value === null || value === undefined ? null :
    Number.isInteger(Number(value)) && Number(value) >= 0 && Number(value) <= 99 ? Number(value) : NaN;
  const homeScore = score(body.homeScore);
  const awayScore = score(body.awayScore);
  if (!TEAMS.includes(homeTeam) || !TEAMS.includes(awayTeam) ||
      homeTeam === awayTeam || !Number.isFinite(kickoff.getTime()) ||
      venue.length > 120 || !STATUSES.includes(status) ||
      Number.isNaN(homeScore) || Number.isNaN(awayScore) ||
      ((homeScore === null) !== (awayScore === null)) ||
      (status === "completed" && homeScore === null)) {
    return { error: "Choose two different year teams, a valid date and time, and matching scores. Completed matches require a score." };
  }
  return {
    homeTeam, awayTeam, venue: venue || null, kickoffAt: kickoff.toISOString(),
    status, homeScore, awayScore,
    notes: String(body.notes || "").trim().slice(0, 500) || null,
  };
}

export default async function handler(req, res) {
  if (!["GET", "POST", "PATCH", "DELETE"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST, PATCH, DELETE");
    return sendJson(res, 405, { error: "Method not allowed." });
  }
  if (req.method !== "GET") {
    if (!requireAdminConfiguration(res)) return;
    if (!authenticateAdmin(req)) return sendJson(res, 401, { error: "Sign in as tournament admin to manage fixtures." });
  }
  try {
    const pool = getPool();
    if (req.method === "GET") {
      const result = await pool.query(
        "SELECT id, home_team, away_team, venue, kickoff_at, status, home_score, away_score, notes, created_at, updated_at " +
        "FROM public.tournament_fixtures " +
        "ORDER BY CASE status WHEN 'live' THEN 0 WHEN 'upcoming' THEN 1 WHEN 'postponed' THEN 2 WHEN 'completed' THEN 3 ELSE 4 END, " +
        "CASE WHEN status='completed' THEN kickoff_at END DESC, kickoff_at ASC"
      );
      return sendJson(res, 200, { fixtures: result.rows });
    }

    const fixtureId = String(req.body?.fixtureId || "");
    if (req.method !== "POST" && !/^[0-9a-f-]{36}$/i.test(fixtureId)) {
      return sendJson(res, 400, { error: "Select a valid fixture." });
    }
    if (req.method === "DELETE") {
      const deleted = await pool.query(
        "DELETE FROM public.tournament_fixtures WHERE id = $1 RETURNING id",
        [fixtureId]
      );
      if (!deleted.rowCount) return sendJson(res, 404, { error: "Fixture not found." });
      return sendJson(res, 200, { success: true });
    }

    const fixture = validateFixture(req.body);
    if (fixture.error) return sendJson(res, 400, { error: fixture.error });
    const values = [
      fixture.homeTeam, fixture.awayTeam, fixture.venue, fixture.kickoffAt,
      fixture.status, fixture.homeScore, fixture.awayScore, fixture.notes,
    ];
    if (req.method === "POST") {
      const result = await pool.query(
        "INSERT INTO public.tournament_fixtures " +
        "(home_team, away_team, venue, kickoff_at, status, home_score, away_score, notes) " +
        "VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id",
        values
      );
      return sendJson(res, 201, { success: true, fixtureId: result.rows[0].id });
    }
    const result = await pool.query(
      "UPDATE public.tournament_fixtures SET " +
      "home_team=$1, away_team=$2, venue=$3, kickoff_at=$4, status=$5, " +
      "home_score=$6, away_score=$7, notes=$8, updated_at=now() WHERE id=$9 RETURNING id",
      [...values, fixtureId]
    );
    if (!result.rowCount) return sendJson(res, 404, { error: "Fixture not found." });
    return sendJson(res, 200, { success: true, fixtureId });
  } catch (error) {
    console.error("PHASAKU fixtures API failed:", error);
    return sendJson(res, error.statusCode || 500, { error: "Could not complete the fixtures request. Please try again." });
  }
}
