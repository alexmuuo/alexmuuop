import crypto from "node:crypto";
import {sendJson,validYear} from "../server/db.js";
const USERNAMES={"Year 1":"class rep yr1","Year 2":"class rep yr2","Year 3":"class rep yr3","Year 4":"class rep yr4"};
const b64=value=>Buffer.from(value).toString("base64url");
function sign(payload){const body=b64(JSON.stringify(payload));return body+"."+crypto.createHmac("sha256",process.env.REP_AUTH_SECRET).update(body).digest("base64url");}
function safeEqual(a,b){const left=Buffer.from(String(a)),right=Buffer.from(String(b));return left.length===right.length&&crypto.timingSafeEqual(left,right);}
export default async function handler(req,res){
 if(req.method!=="POST"){res.setHeader("Allow","POST");return sendJson(res,405,{error:"Method not allowed."});}
 if(!process.env.REP_AUTH_SECRET)return sendJson(res,503,{error:"Representative access is not configured."});
 const year=String(req.body?.academicYear||""),username=String(req.body?.username||""),password=String(req.body?.password||"");
 if(!validYear(year))return sendJson(res,400,{error:"Choose a valid year."});
 const n=year.slice(-1),expectedUser=USERNAMES[year],expectedPass=process.env["REP_YEAR"+n+"_PASSWORD"]||"";
 if(!expectedPass||!safeEqual(username,expectedUser)||!safeEqual(password,expectedPass))return sendJson(res,401,{error:"Incorrect representative username or password."});
 const token=sign({year,username,exp:Date.now()+8*60*60*1000});
 return sendJson(res,200,{token,academicYear:year,username,expiresIn:28800});
}