import { getPool, sendJson, validYear } from "../server/db.js";
const STARTING = { GK:"Goalkeeper", LB:"Left back", LCB:"Left centre back", RCB:"Right centre back", RB:"Right back", CDM:"Defensive midfield", LCM:"Left central midfield", RCM:"Right central midfield", LW:"Left wing", ST:"Striker", RW:"Right wing" };
const SUBS = new Set(["Goalkeeper","Defender","Midfielder","Forward"]);
export default async function handler(req,res) {
  if (req.method !== "POST") { res.setHeader("Allow","POST"); return sendJson(res,405,{error:"Method not allowed."}); }
  const b=req.body || {};
  const year=typeof b.academicYear==="string"?b.academicYear.trim():"";
  const name=typeof b.playerName==="string"?b.playerName.trim().replace(/\\s+/g," "):"";
  const reg=typeof b.registrationNumber==="string"?b.registrationNumber.trim().toUpperCase().replace(/\\s+/g,""):"";
  const slot=typeof b.positionSlot==="string"?b.positionSlot.trim():"";
  const label=typeof b.positionLabel==="string"?b.positionLabel.trim():"";
  const sub=b.isSubstitute===true;
  if(!validYear(year)) return sendJson(res,400,{error:"Choose a valid year group."});
  if(name.length<2||name.length>80) return sendJson(res,400,{error:"Enter your full name (2–80 characters)."});
  if(reg.length<3||reg.length>40) return sendJson(res,400,{error:"Enter a valid student registration number."});
  if(sub ? (slot!=="SUB"||!SUBS.has(label)) : (!Object.hasOwn(STARTING,slot)||STARTING[slot]!==label))
    return sendJson(res,400,{error:"The selected position is not valid."});
  let client;
  try { client=await getPool().connect(); }
  catch(error) { console.error("PHASAKU database connection failed:",error); return sendJson(res,503,{error:"Registration is temporarily unavailable. Please try again."}); }
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))",[year]);
    const duplicate=await client.query("SELECT 1 FROM public.squad_player_private WHERE registration_number=$1 LIMIT 1",[reg]);
    if(duplicate.rowCount){await client.query("ROLLBACK");return sendJson(res,409,{error:"That student registration number has already been used."});}
    if(sub){
      const count=await client.query("SELECT count(*)::int AS total FROM public.squad_players WHERE academic_year=$1 AND is_substitute=true",[year]);
      if(count.rows[0].total>=7){await client.query("ROLLBACK");return sendJson(res,409,{error:"The substitutes bench is full."});}
    } else {
      const occupied=await client.query("SELECT 1 FROM public.squad_players WHERE academic_year=$1 AND position_slot=$2 AND is_substitute=false LIMIT 1",[year,slot]);
      if(occupied.rowCount){await client.query("ROLLBACK");return sendJson(res,409,{error:"That position has already been taken. Choose another open shirt."});}
    }
    const inserted=await client.query("INSERT INTO public.squad_players (academic_year,player_name,position_label,position_slot,is_substitute) VALUES ($1,$2,$3,$4,$5) RETURNING id",[year,name,label,sub?"SUB":slot,sub]);
    await client.query("INSERT INTO public.squad_player_private (player_id,registration_number) VALUES ($1,$2)",[inserted.rows[0].id,reg]);
    await client.query("COMMIT");
    return sendJson(res,201,{success:true,message:"Your place is confirmed."});
  } catch(error) {
    await client.query("ROLLBACK").catch(()=>{});
    console.error("PHASAKU registration failed:",error);
    if(error.code==="23505") return sendJson(res,409,{error:String(error.constraint||"").includes("registration")?"That student registration number has already been used.":"That position is no longer available. Refresh and choose another."});
    return sendJson(res,500,{error:"Registration could not be completed. Please try again."});
  } finally { client.release(); }
}
