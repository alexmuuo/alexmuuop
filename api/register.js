import { getPool, sendJson, validYear } from "../server/db.js";

const STARTING = {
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
const SUBSTITUTE_ROLES = new Set(["Goalkeeper", "Defender", "Midfielder", "Forward"]);

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { error: "Method not allowed." });
  }

  const body = req.body && typeof req.body === "object" && !Array.isArray(req.body)
    ? req.body
    : {};
  const year = typeof body.academicYear === "string" ? body.academicYear.trim() : "";
  const name = typeof body.playerName === "string"
    ? body.playerName.trim().replace(/\s+/gu, " ")
    : "";
  const registrationNumber = typeof body.registrationNumber === "string"
    ? body.registrationNumber.trim().toUpperCase().replace(/\s+/gu, "")
    : "";
  const slot = typeof body.positionSlot === "string" ? body.positionSlot.trim() : "";
  const label = typeof body.positionLabel === "string" ? body.positionLabel.trim() : "";
  const isSubstitute = body.isSubstitute === true;

  if (!validYear(year)) {
    return sendJson(res, 400, { error: "Choose a valid year group." });
  }
  if (name.length < 2 || name.length > 80) {
    return sendJson(res, 400, { error: "Enter your full name (2–80 characters)." });
  }
  if (registrationNumber.length < 3 || registrationNumber.length > 40) {
    return sendJson(res, 400, { error: "Enter a valid student registration number." });
  }

  const validPosition = isSubstitute
    ? slot === "SUB" && SUBSTITUTE_ROLES.has(label)
    : Object.hasOwn(STARTING, slot) && STARTING[slot] === label;

  if (!validPosition) {
    return sendJson(res, 400, { error: "The selected position is not valid." });
  }

  let client;
  try {
    client = await getPool().connect();
  } catch (error) {
    console.error("PHASAKU database connection failed:", error);
    return sendJson(res, 503, {
      error: "Registration is temporarily unavailable. Please try again.",
    });
  }

  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [year]);

    const duplicate = await client.query(
      "SELECT 1 FROM public.squad_player_private WHERE registration_number = $1 LIMIT 1",
      [registrationNumber],
    );
    if (duplicate.rowCount > 0) {
      await client.query("ROLLBACK");
      return sendJson(res, 409, {
        error: "That student registration number has already been used.",
      });
    }

    if (isSubstitute) {
      const count = await client.query(
        "SELECT count(*)::int AS total FROM public.squad_players WHERE academic_year = $1 AND is_substitute = true",
        [year],
      );
      if (count.rows[0].total >= 7) {
        await client.query("ROLLBACK");
        return sendJson(res, 409, { error: "The substitutes bench is full." });
      }
    } else {
      const occupied = await client.query(
        "SELECT 1 FROM public.squad_players WHERE academic_year = $1 AND position_slot = $2 AND is_substitute = false LIMIT 1",
        [year, slot],
      );
      if (occupied.rowCount > 0) {
        await client.query("ROLLBACK");
        return sendJson(res, 409, {
          error: "That position has already been taken. Choose another open shirt.",
        });
      }
    }

    const inserted = await client.query(
      "INSERT INTO public.squad_players (academic_year, player_name, position_label, position_slot, is_substitute) VALUES ($1, $2, $3, $4, $5) RETURNING id",
      [year, name, label, isSubstitute ? "SUB" : slot, isSubstitute],
    );

    await client.query(
      "INSERT INTO public.squad_player_private (player_id, registration_number) VALUES ($1, $2)",
      [inserted.rows[0].id, registrationNumber],
    );
    await client.query("COMMIT");

    return sendJson(res, 201, {
      success: true,
      message: "Your place is confirmed.",
    });
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    console.error("PHASAKU registration failed:", error);

    if (error.code === "23505") {
      const isDuplicateRegistration = String(error.constraint || "").includes("registration");
      return sendJson(res, 409, {
        error: isDuplicateRegistration
          ? "That student registration number has already been used."
          : "That position is no longer available. Refresh and choose another.",
      });
    }

    return sendJson(res, 500, {
      error: "Registration could not be completed. Please try again.",
    });
  } finally {
    client.release();
  }
}
