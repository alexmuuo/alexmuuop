import {useCallback,useEffect,useMemo,useState} from "react";
import {hasSupabaseConfig,supabase} from "./lib/supabase.js";

const YEARS=["Year 1","Year 2","Year 3","Year 4"];
const POSITIONS=[
 {slot:"LW",label:"Left wing",x:23,y:15},{slot:"ST",label:"Striker",x:50,y:9},{slot:"RW",label:"Right wing",x:77,y:15},
 {slot:"LCM",label:"Left central midfield",x:34,y:36},{slot:"CDM",label:"Defensive midfield",x:50,y:42},{slot:"RCM",label:"Right central midfield",x:66,y:36},
 {slot:"LB",label:"Left back",x:15,y:65},{slot:"LCB",label:"Left centre back",x:40,y:69},{slot:"RCB",label:"Right centre back",x:60,y:69},{slot:"RB",label:"Right back",x:85,y:65},{slot:"GK",label:"Goalkeeper",x:50,y:89}
];
const ROLES=["Goalkeeper","Defender","Midfielder","Forward"];

function Modal({year,position,sub,onClose,onSubmit,busy,error}){
 const [name,setName]=useState("");const [reg,setReg]=useState("");const [role,setRole]=useState("Midfielder");const [localError,setLocalError]=useState("");
 function submit(e){e.preventDefault();if(name.trim().length<2)return setLocalError("Enter your full name.");if(reg.trim().length<3)return setLocalError("Enter your student registration number.");setLocalError("");onSubmit({name:name.trim(),reg:reg.trim(),label:sub?role:position.label,slot:sub?"SUB":position.slot,sub});}
 return <div className="backdrop" onMouseDown={e=>e.target===e.currentTarget&&onClose()}><section className="modal" role="dialog" aria-modal="true">
  <button className="close" onClick={onClose} aria-label="Close">×</button><div className="kicker">● {year.toUpperCase()} SQUAD</div>
  <h2>{sub?"Join the bench.":"Claim your shirt."}</h2><p>{sub?"Add your name to the substitutes list.":<>Register for <b>{position.label}</b>. This shirt is yours once registration is complete.</>}</p>
  <form onSubmit={submit}><label>Full name<input autoFocus value={name} onChange={e=>setName(e.target.value)} placeholder="Your full name" maxLength={80}/></label>
  <label>Student registration number<input value={reg} onChange={e=>setReg(e.target.value)} placeholder="Your university registration no." maxLength={40}/></label>
  {sub&&<label>Preferred position<select value={role} onChange={e=>setRole(e.target.value)}>{ROLES.map(r=><option key={r}>{r}</option>)}</select></label>}
  <div className="privacy">♢ Your registration number is private and never appears on the public squad list.</div>
  {(localError||error)&&<div className="error">{localError||error}</div>}<button className="gold submit" disabled={busy}>{busy?"Registering…":"Confirm registration"} <span>→</span></button></form>
 </section></div>;
}

function Pitch({players,onChoose}){
 const slots=useMemo(()=>Object.fromEntries(players.filter(p=>!p.is_substitute).map(p=>[p.position_slot,p])),[players]);
 return <div className="pitch-wrap"><div className="pitch">
  <div className="half"/><div className="circle"/><div className="dot"/>
  <div className="box-area top"/><div className="six top"/><div className="goal top"/>
  <div className="box-area bottom"/><div className="six bottom"/><div className="goal bottom"/>
  {POSITIONS.map(p=>{const player=slots[p.slot];return <button key={p.slot} className={"marker "+(player?"taken":"open")} style={{left:p.x+"%",top:p.y+"%"}} onClick={()=>!player&&onChoose(p)} aria-label={player?p.label+": "+player.player_name:"Register for "+p.label}>
   <span className="shirt">{player?player.player_name.trim().split(/\s+/).slice(-1)[0].slice(0,9):"+"}</span><small>{p.slot==="LCM"||p.slot==="RCM"?"CM":p.slot==="CDM"?"DM":p.slot==="LCB"||p.slot==="RCB"?"CB":p.slot}</small>{player&&<em>{player.player_name}</em>}
  </button>;})}
  <div className="attack">ATTACK ↓</div>
 </div><div className="legend"><span><i className="open-dot"/> Open position</span><span><i className="taken-dot"/> Registered</span><b>4 — 3 — 3</b></div></div>;
}

export default function App(){
 const [year,setYear]=useState("Year 1");const [players,setPlayers]=useState([]);const [loading,setLoading]=useState(true);const [modal,setModal]=useState(null);const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [notice,setNotice]=useState("");const [dbError,setDbError]=useState("");
 const load=useCallback(async()=>{if(!supabase){setLoading(false);return;}const {data,error}=await supabase.from("public_squad_players").select("*").order("created_at",{ascending:true});if(error)setDbError(error.message);else{setPlayers(data||[]);setDbError("");}setLoading(false);},[]);
 useEffect(()=>{load();},[load]);
 useEffect(()=>{if(!supabase)return;const channel=supabase.channel("phasaku-squad-live").on("postgres_changes",{event:"*",schema:"public",table:"squad_players"},load).subscribe();return()=>{supabase.removeChannel(channel);};},[load]);
 const list=players.filter(p=>p.academic_year===year);const starters=list.filter(p=>!p.is_substitute);const subs=list.filter(p=>p.is_substitute);
 async function register(v){if(!supabase){setError("Supabase is not configured yet. Add the project URL and anon key.");return;}setBusy(true);setError("");const {error}=await supabase.rpc("register_squad_player",{p_academic_year:year,p_player_name:v.name,p_registration_number:v.reg,p_position_label:v.label,p_position_slot:v.slot,p_is_substitute:v.sub});setBusy(false);if(error){setError(error.message.replace(/^.*?: /,""));return;}setModal(null);setNotice("You're on the team. Welcome to the squad.");window.setTimeout(()=>setNotice(""),4000);await load();}
 return <main className="shell">
  <header><a className="brand" href="#"><span className="brand-icon">⚽</span><span>PHA<span>SAKU</span><small>THE CAMPUS CUP</small></span></a><div className="status"><b>● REGISTRATION OPEN</b><i/>05 DEC <strong>2026</strong></div></header>
  <section className="hero"><div><div className="eyebrow">THE SQUAD ROOM</div><h1>YOUR YEAR.<br/><em>YOUR</em> TEAM.</h1><p>The pitch is waiting. Pick your position, claim your shirt and represent your year at the PHASAKU tournament.</p><div className="meta">◷ SATURDAY, 5 DECEMBER 2026 <span/> ♙ YEAR 1 — YEAR 4</div></div><div className="stamp"><small>PHASAKU</small><strong>26</strong><small>ONE CAMPUS. ONE CUP.</small></div></section>
  <section className="squads"><div className="heading"><div><div className="eyebrow">SELECT YOUR SIDE</div><h2>THE SQUAD <span>BOARD</span></h2></div><nav>{YEARS.map((y,i)=><button key={y} className={year===y?"active":""} onClick={()=>{setYear(y);setNotice("");}}>Y{i+1}<small>YEAR {i+1}</small></button>)}</nav></div>
  <div className="summary"><div className="team"><span>⚽</span><div><b>{year.toUpperCase()}</b><small>PHASAKU SELECT XI</small></div></div><div className="stats"><div><b>{starters.length}<i>/11</i></b><small>STARTING XI</small></div><div><b>{subs.length}<i>/7</i></b><small>SUBSTITUTES</small></div><div><b>{11-starters.length}</b><small>OPEN SHIRTS</small></div></div></div>
  {dbError&&<div className="warning">Could not load the live squad: {dbError}</div>}
  {!hasSupabaseConfig&&<div className="warning">Registration preview is ready. Connect Supabase and run the included SQL migration to enable live registration.</div>}
  <div className="board"><section><div className="panel-title"><h3><small>01</small> THE PITCH</h3><span>TAP AN OPEN SHIRT TO JOIN</span></div><Pitch players={list} onChoose={p=>{setError("");setModal({position:p,sub:false});}}/><p className="footnote">* Each starting position can only be claimed once per year group.</p></section>
  <aside><div className="panel-title"><h3><small>02</small> THE BENCH</h3><span>{subs.length} / 7</span></div><div className="bench"><div className="bench-caption"><b>SUBSTITUTES</b><small>READY TO COME ON</small></div>{Array.from({length:7},(_,i)=>{const p=subs[i];return <div className="sub-row" key={p?.id||i}><i>{String(i+12).padStart(2,"0")}</i><span className={p?"avatar":"avatar empty"}>{p?p.player_name.charAt(0).toUpperCase():"＋"}</span><div><b>{p?p.player_name:"Open spot"}</b><small>{p?p.position_label:"Waiting for a player"}</small></div>{p&&<strong>✓</strong>}</div>;})}<button className="gold join" disabled={subs.length>=7} onClick={()=>{setError("");setModal({sub:true});}}>{subs.length>=7?"BENCH IS FULL":"JOIN AS A SUBSTITUTE"} <span>→</span></button></div><p className="bench-note">♢ Every player counts. Register once and show up ready to play.</p></aside></div>
  <div className="progress"><div><b>BUILDING THE {year.toUpperCase()} SQUAD</b><small>{starters.length+subs.length} PLAYERS REGISTERED</small></div><div className="track"><span style={{width:((starters.length+subs.length)/18*100)+"%"}}/></div><footer><small>0</small><small>FULL SQUAD · 18 PLAYERS</small></footer></div>
  </section><footer className="site-footer"><b>PHASAKU<span>26</span></b><small>FOUR YEARS. ONE PITCH. ONE CHAMPION.</small><small>05.12.2026</small></footer>
  {loading&&<div className="loading">◌ LOADING SQUADS</div>}{notice&&<div className="toast">✓ {notice}</div>}{modal&&<Modal year={year} position={modal.position} sub={modal.sub} onClose={()=>setModal(null)} onSubmit={register} busy={busy} error={error}/>}
 </main>;
}
