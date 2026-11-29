import { getPool, sendJson, validYear } from "../server/db.js";
import { darajaToken, normalizePhone, startStkPush } from "../server/mpesa.js";
const STARTING={GK:"Goalkeeper",LB:"Left back",LCB:"Left centre back",RCB:"Right centre back",RB:"Right back",CDM:"Defensive midfield",LCM:"Left central midfield",RCM:"Right central midfield",LW:"Left wing",ST:"Striker",RW:"Right wing"};
const ROLES=new Set(["Goalkeeper","Defender","Midfielder","Forward"]);
export default async function handler(req,res){
 if(req.method!=="POST"){res.setHeader("Allow","POST");return sendJson(res,405,{error:"Method not allowed."});}
 const b=req.body&&typeof req.body==="object"?req.body:{};
 const year=String(b.academicYear||"").trim(),name=String(b.playerName||"").trim().replace(/\s+/g," ");
 const reg=String(b.registrationNumber||"").trim().toUpperCase().replace(/\s+/g,"");
 const phone=normalizePhone(b.phoneNumber),slot=String(b.positionSlot||"").trim(),label=String(b.positionLabel||"").trim(),sub=b.isSubstitute===true;
 if(!validYear(year)||name.length<2||name.length>80||reg.length<3||reg.length>40||!phone)return sendJson(res,400,{error:"Check your year, full name, registration number and Kenyan M-Pesa phone number."});
 if(sub?slot!=="SUB"||!ROLES.has(label):!Object.hasOwn(STARTING,slot)||STARTING[slot]!==label)return sendJson(res,400,{error:"The selected position is invalid."});
 if(!process.env.DARAJA_CONSUMER_KEY||!process.env.DARAJA_CONSUMER_SECRET||!process.env.DARAJA_SHORTCODE||!process.env.DARAJA_PASSKEY||!process.env.DARAJA_CALLBACK_URL)return sendJson(res,503,{error:"M-Pesa payments are not configured yet. Please try again later."});
 let client;try{client=await getPool().connect();}catch{return sendJson(res,503,{error:"Registration is temporarily unavailable."});}
 let attempt;
 try{
  await client.query("BEGIN");\n  await client.query("SELECT pg_advisory_xact_lock(hashtext($1))",[year]);
  await client.query("UPDATE public.squad_payment_attempts SET status='expired',result_description='Payment request expired' WHERE status='pending' AND expires_at<now()");
  const duplicate=await client.query("SELECT 1 FROM public.squad_player_private WHERE registration_number=$1 UNION ALL SELECT 1 FROM public.squad_payment_attempts WHERE registration_number=$1 AND status='paid' LIMIT 1",[reg]);
  if(duplicate.rowCount){await client.query("ROLLBACK");return sendJson(res,409,{error:"That student registration number has already been used."});}
  if(!sub){const occupied=await client.query("SELECT 1 FROM public.squad_players WHERE academic_year=$1 AND position_slot=$2 AND is_substitute=false UNION ALL SELECT 1 FROM public.squad_payment_attempts WHERE academic_year=$1 AND position_slot=$2 AND status='pending' AND expires_at>now() AND is_substitute=false LIMIT 1",[year,slot]);if(occupied.rowCount){await client.query("ROLLBACK");return sendJson(res,409,{error:"That shirt is already taken or currently awaiting payment."});}}
  else{const count=await client.query("SELECT (SELECT count(*) FROM public.squad_players WHERE academic_year=$1 AND is_substitute=true)+(SELECT count(*) FROM public.squad_payment_attempts WHERE academic_year=$1 AND is_substitute=true AND status='pending' AND expires_at>now()) AS total",[year]);if(Number(count.rows[0].total)>=7){await client.query("ROLLBACK");return sendJson(res,409,{error:"The substitutes bench is full or all remaining places are awaiting payment."});}}
  const inserted=await client.query("INSERT INTO public.squad_payment_attempts(academic_year,player_name,registration_number,phone_number,position_label,position_slot,is_substitute,amount) VALUES($1,$2,$3,$4,$5,$6,$7,100) RETURNING id",[year,name,reg,phone,label,sub?"SUB":slot,sub]);
  attempt=inserted.rows[0];await client.query("COMMIT");
 }catch(e){await client.query("ROLLBACK").catch(()=>{});if(e.code==="23505")return sendJson(res,409,{error:"That position is currently being claimed. Refresh and try another."});console.error("PHASAKU payment reservation:",e);return sendJson(res,500,{error:"Could not reserve this position for payment."});}finally{client.release();}
 try{
  const token=await darajaToken();const push=await startStkPush(token,{phone,accountReference:process.env.MPESA_ACCOUNT_REFERENCE||"PHASAKU"});
  const saved=await getPool().query("UPDATE public.squad_payment_attempts SET merchant_request_id=$1,checkout_request_id=$2 WHERE id=$3 RETURNING checkout_request_id",[push.MerchantRequestID,push.CheckoutRequestID,attempt.id]);
  return sendJson(res,200,{success:true,paymentId:attempt.id,checkoutRequestId:saved.rows[0].checkout_request_id,message:"M-Pesa prompt sent. Enter your PIN to pay KSh 100."});
 }catch(e){console.error("PHASAKU STK push:",e);await getPool().query("UPDATE public.squad_payment_attempts SET status='failed',result_description='Unable to initiate M-Pesa prompt' WHERE id=$1",[attempt.id]).catch(()=>{});return sendJson(res,502,{error:e.message||"Could not send the M-Pesa prompt. Please try again."});}
}