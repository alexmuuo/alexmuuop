import { getPool, sendJson, validYear } from "../server/db.js";
export default async function handler(req, res) {
  if (req.method !== "GET") { res.setHeader("Allow","GET"); return sendJson(res,405,{error:"Method not allowed."}); }
  const year = typeof req.query.year === "string" ? req.query.year : "";
  if (!validYear(year)) return sendJson(res,400,{error:"Choose a valid year group."});
  try {
    const result = await getPool().query(
      "select id, academic_year, player_name, position_label, position_slot, is_substitute, created_at from public.squad_players where academic_year = $1 order by is_substitute asc, created_at asc",
      [year]
    );
    const settings = await getPool().query("select formation from public.squad_team_settings where academic_year = $1", [year]);
    return sendJson(res,200,{players:result.rows,formation:settings.rows[0]?.formation || "4-3-3"});
  } catch (error) {
    console.error("PHASAKU squad query failed:",error);
    return sendJson(res,error.statusCode || 500,{error:"Unable to load this squad right now."});
  }
}
