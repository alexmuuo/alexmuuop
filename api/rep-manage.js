import crypto from "node:crypto";
import { getPool, sendJson, validYear, getRepSigningKey } from "../server/db.js";

const STARTING_POSITIONS = {
  GK: "Goalkeeper",
  LB: "Left back",
  LCB: "Left centre back",
  RCB: "Right centre back",
  RB: "Right back",
  CDM: "Defensive midfield",
  LCM: "Left central midfield",
  RCM: "Right central midfield",
  LW: "Left wing",
  ST: "Striker",
  RW: "Right wing",
};
const SUBSTITUTE_ROLES = ["Goalkeeper", "Defender", "Midfielder", "Forward"];
const FORMATIONS = ["4-3-3","4-4-2","4-2-3-1","4-1-4-1","3-5-2","3-4-3","5-3-2","5-4-1","4-3-2-1","4-5-1"];

function authenticate(req) {
  const token = String(req.headers.authorization || "").replace(/^Bearer\s+/i, "");
  const [body, signature, extra] = token.split(".");
  if (!body || !signature || extra) return null;

  let payload;
  try {
    payload = JSON.parse(Buffer.from(body, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!validYear(payload.year)) return null;
  const signingKey = getRepSigningKey(payload.year);
  if (!signingKey.trim()) return null;
  const expected = crypto
    .createHmac("sha256", signingKey)
    .update(body)
    .digest("base64url");
  const suppliedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    suppliedBuffer.length !== expectedBuffer.length ||
    !crypto.timingSafeEqual(suppliedBuffer, expectedBuffer)
  ) return null;

  try {
    if (
      !validYear(payload.year) ||
      typeof payload.username !== "string" ||
      payload.username !== (payload.year === "Year 4 & 5" ? "class rep yr4&5" : "class rep yr" + payload.year.slice(-1)) ||
      !Number.isFinite(payload.exp) ||
      payload.exp <= Date.now()
    ) return null;
    return payload;
  } catch {
    return null;
  }
}

function validatePlayer(body = {}) {
  const playerName = String(body.playerName || "").trim().replace(/\s+/g, " ");
  const positionSlot = String(body.positionSlot || "");
  const positionLabel = String(body.positionLabel || "");
  const isSubstitute = body.isSubstitute === true;

  const validPosition = isSubstitute
    ? positionSlot === "SUB" && SUBSTITUTE_ROLES.includes(positionLabel)
    : STARTING_POSITIONS[positionSlot] === positionLabel;

  if (playerName.length < 2 || playerName.length > 80 || !validPosition) {
    return { error: "Check the player name and selected position." };
  }
  return { playerName, positionSlot, positionLabel, isSubstitute };
}

export default async function handler(req, res) {
  const representative = authenticate(req);
  if (!representative) {
    return sendJson(res, 401, { error: "Sign in as your year representative." });
  }

  if (!["GET", "POST", "PATCH", "DELETE"].includes(req.method)) {
    res.setHeader("Allow", "GET, POST, PATCH, DELETE");
    return sendJson(res, 405, { error: "Method not allowed." });
  }

  try {
    const pool = getPool();

    if (req.method === "GET") {
      const result = await pool.query(
        `SELECT id, player_name, position_label, position_slot, is_substitute, created_at
         FROM public.squad_players
         WHERE academic_year = $1
         ORDER BY is_substitute ASC, created_at ASC`,
        [representative.year]
      );
      return sendJson(res, 200, {
        players: result.rows,
        formation: (await pool.query("SELECT formation FROM public.squad_team_settings WHERE academic_year = $1", [representative.year])).rows[0]?.formation || "4-3-3",
        academicYear: representative.year,
      });
    }

    if (req.method === "PATCH" && req.body?.action === "set_formation") {
      const formation = String(req.body.formation || "");
      if (!FORMATIONS.includes(formation)) return sendJson(res, 400, { error: "Choose one of the available formations." });
      await pool.query("INSERT INTO public.squad_team_settings (academic_year, formation, updated_at) VALUES ($1, $2, now()) ON CONFLICT (academic_year) DO UPDATE SET formation = EXCLUDED.formation, updated_at = now()", [representative.year, formation]);
      return sendJson(res, 200, { success: true, formation });
    }

    const playerId = String(req.body?.playerId || "");
    if (req.method !== "POST" && !/^[0-9a-f-]{36}$/i.test(playerId)) {
      return sendJson(res, 400, { error: "Invalid player." });
    }

    const player = req.method === "DELETE" ? null : validatePlayer(req.body);
    if (player?.error) return sendJson(res, 400, { error: player.error });

    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [
        representative.year,
      ]);

      if (req.method !== "POST") {
        const existing = await client.query(
          "SELECT id FROM public.squad_players WHERE id = $1 AND academic_year = $2 FOR UPDATE",
          [playerId, representative.year]
        );
        if (!existing.rowCount) {
          await client.query("ROLLBACK");
          return sendJson(res, 404, {
            error: "Player not found in your year group.",
          });
        }
      }

      if (req.method !== "DELETE" && player.isSubstitute) {
        const count = await client.query(
          `SELECT count(*)::int AS total
           FROM public.squad_players
           WHERE academic_year = $1 AND is_substitute = true
             AND ($2::uuid IS NULL OR id <> $2)`,
          [representative.year, req.method === "PATCH" ? playerId : null]
        );
        if (count.rows[0].total >= 7) {
          await client.query("ROLLBACK");
          return sendJson(res, 409, { error: "The substitutes bench is full." });
        }
      }

      if (req.method !== "DELETE" && !player.isSubstitute) {
        const occupied = await client.query(
          `SELECT 1 FROM public.squad_players
           WHERE academic_year = $1 AND position_slot = $2
             AND is_substitute = false
             AND ($3::uuid IS NULL OR id <> $3)`,
          [representative.year, player.positionSlot, req.method === "PATCH" ? playerId : null]
        );
        if (occupied.rowCount) {
          await client.query("ROLLBACK");
          return sendJson(res, 409, { error: "That starting position is already occupied." });
        }
      }

      if (req.method === "POST") {
        const created = await client.query(
          `INSERT INTO public.squad_players
             (academic_year, player_name, position_label, position_slot, is_substitute)
           VALUES ($1, $2, $3, $4, $5)
           RETURNING id`,
          [
            representative.year,
            player.playerName,
            player.positionLabel,
            player.positionSlot,
            player.isSubstitute,
          ]
        );
        await client.query(
          `INSERT INTO public.squad_rep_audit
             (academic_year, action, player_id, changed_by, details)
           VALUES ($1, 'add_player', $2, $3, $4::jsonb)`,
          [
            representative.year,
            created.rows[0].id,
            representative.username,
            JSON.stringify(player),
          ]
        );
      } else if (req.method === "PATCH") {
        await client.query(
          `UPDATE public.squad_players
           SET player_name = $1, position_label = $2, position_slot = $3, is_substitute = $4
           WHERE id = $5 AND academic_year = $6`,
          [
            player.playerName,
            player.positionLabel,
            player.positionSlot,
            player.isSubstitute,
            playerId,
            representative.year,
          ]
        );
        await client.query(
          `INSERT INTO public.squad_rep_audit
             (academic_year, action, player_id, changed_by, details)
           VALUES ($1, 'edit_player', $2, $3, $4::jsonb)`,
          [
            representative.year,
            playerId,
            representative.username,
            JSON.stringify(player),
          ]
        );
      } else {
        await client.query(
          "DELETE FROM public.squad_players WHERE id = $1 AND academic_year = $2",
          [playerId, representative.year]
        );
        await client.query(
          `INSERT INTO public.squad_rep_audit
             (academic_year, action, player_id, changed_by)
           VALUES ($1, 'remove_player', $2, $3)`,
          [representative.year, playerId, representative.username]
        );
      }

      await client.query("COMMIT");
      return sendJson(res, 200, { success: true });
    } catch (error) {
      await client.query("ROLLBACK").catch(() => {});
      throw error;
    } finally {
      client.release();
    }
  } catch (error) {
    console.error("PHASAKU representative API failed:", error);
    return sendJson(res, error.statusCode || 500, {
      error: "Could not complete the squad request. Please try again.",
    });
  }
}
