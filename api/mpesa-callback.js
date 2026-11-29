import {getPool,sendJson} from "../server/db.js";
export default async function handler(req,res){
 if(req.method!=="POST"){res.setHeader("Allow","POST");return sendJson(res,405,{ResultCode:1,ResultDesc:"Method not allowed"});}
 const callback=req.body?.Body?.stkCallback;if(!callback?.CheckoutRequestID)return sendJson(res,200,{ResultCode:0,ResultDesc:"Accepted"});
 const checkout=callback.CheckoutRequestID;const resultCode=Number(callback.ResultCode);
 try{
  if(resultCode!==0){await getPool().query("UPDATE public.squad_payment_attempts SET status='failed',result_description=$1 WHERE checkout_request_id=$2 AND status='pending'",[String(callback.ResultDesc||"Payment failed").slice(0,250),checkout]);return sendJson(res,200,{ResultCode:0,ResultDesc:"Accepted"});}
  const items=callback.CallbackMetadata?.Item||[];const meta=Object.fromEntries(items.map(x=>[x.Name,x.Value]));
  const amount=Number(meta.Amount),receipt=String(meta.MpesaReceiptNumber||""),phone=String(meta.PhoneNumber||"");
  if(amount!==100||!receipt||!phone)return sendJson(res,200,{ResultCode:0,ResultDesc:"Accepted for review"});
  const client=await getPool().connect();try{
   await client.query("BEGIN");const found=await client.query("SELECT * FROM public.squad_payment_attempts WHERE checkout_request_id=$1 FOR UPDATE",[checkout]);if(found.rowCount)await client.query("SELECT pg_advisory_xact_lock(hashtext($1))",[found.rows[0].academic_year]);
   if(!found.rowCount||found.rows[0].status==="paid"){await client.query("COMMIT");return sendJson(res,200,{ResultCode:0,ResultDesc:"Accepted"});}
   const a=found.rows[0];if(a.amount!==amount||a.phone_number!==phone||a.expires_at<new Date()){await client.query("UPDATE public.squad_payment_attempts SET status='failed',result_description='Payment details did not match reservation' WHERE id=$1",[a.id]);await client.query("COMMIT");return sendJson(res,200,{ResultCode:0,ResultDesc:"Accepted"});}
   const dupe=await client.query("SELECT 1 FROM public.squad_payment_attempts WHERE mpesa_receipt=$1 AND id<>$2",[receipt,a.id]);if(dupe.rowCount){await client.query("ROLLBACK");return sendJson(res,200,{ResultCode:0,ResultDesc:"Duplicate receipt"});}
   if(!a.is_substitute){const taken=await client.query("SELECT 1 FROM public.squad_players WHERE academic_year=$1 AND position_slot=$2 AND is_substitute=false",[a.academic_year,a.position_slot]);if(taken.rowCount){await client.query("UPDATE public.squad_payment_attempts SET status='failed',result_description='Position was no longer available' WHERE id=$1",[a.id]);await client.query("COMMIT");return sendJson(res,200,{ResultCode:0,ResultDesc:"Accepted"});}}
   else{const count=await client.query("SELECT count(*)::int AS total FROM public.squad_players WHERE academic_year=$1 AND is_substitute=true",[a.academic_year]);if(count.rows[0].total>=7){await client.query("UPDATE public.squad_payment_attempts SET status='failed',result_description='Substitutes bench is full' WHERE id=$1",[a.id]);await client.query("COMMIT");return sendJson(res,200,{ResultCode:0,ResultDesc:"Accepted"});}}
   const player=await client.query("INSERT INTO public.squad_players(academic_year,player_name,position_label,position_slot,is_substitute) VALUES($1,$2,$3,$4,$5) RETURNING id",[a.academic_year,a.player_name,a.position_label,a.position_slot,a.is_substitute]);
   await client.query("INSERT INTO public.squad_player_private(player_id,registration_number) VALUES($1,$2)",[player.rows[0].id,a.registration_number]);
   await client.query("UPDATE public.squad_payment_attempts SET status='paid',mpesa_receipt=$1,paid_at=now(),player_id=$2,result_description='Payment confirmed' WHERE id=$3",[receipt,player.rows[0].id,a.id]);
   await client.query("COMMIT");
  }catch(e){await client.query("ROLLBACK").catch(()=>{});throw e;}finally{client.release();}
  return sendJson(res,200,{ResultCode:0,ResultDesc:"Accepted"});
 }catch(e){console.error("PHASAKU callback processing failed:",e);return sendJson(res,500,{ResultCode:1,ResultDesc:"Temporary processing failure"});}
}