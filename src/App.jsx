import {useCallback,useEffect,useMemo,useState} from "react";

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
 useEffect(()=>{function key(e){if(e.key==="Escape"&&!busy)onClose();}window.addEventListener("keydown",key);return()=>window.removeEventListener("keydown",key);},[busy,onClose]);
 return <div className="backdrop" onMouseDown={e=>e.target===e.currentTarget&&!busy&&onClose()}><section className="modal" role="dialog" aria-modal="true" aria-labelledby="registration-title">
  <button className="close" onClick={onClose} aria-label="Close" disabled={busy}>×</button><div className="kicker">● {year.toUpperCase()} SQUAD</div>
  <h2 id="registration-title">{sub?"Join the bench.":"Claim your shirt."}</h2><p>{sub?"Add your name to the substitutes list.":<>Register for <b>{position.label}</b>. This shirt is yours once registration is complete.</>}</p>
  <form onSubmit={submit}><label>Full name<input autoFocus autoComplete="name" value={name} onChange={e=>setName(e.target.value)} placeholder="Your full name" maxLength={80} required/></label>
  <label>Student registration number<input autoComplete="off" value={reg} onChange={e=>setReg(e.target.value)} placeholder="Your university registration no." maxLength={40} required/></label>
  {sub&&<label>Preferred position<select value={role} onChange={e=>setRole(e.target.value)}>{ROLES.map(r=><option key={r}>{r}</option>)}</select></label>}
  <div className="privacy"><span>◆</span> Your registration number is securely stored and never displayed on the public squad.</div>
  {(localError||error)&&<div className="error" role="alert">{localError||error}</div>}<button className="gold submit" disabled={busy}>{busy?"Securing your place…":"Confirm registration"} <span>→</span></button></form>
 </section></div>;
}

function Pitch({players,onChoose,onView}){
 const slots=useMemo(()=>Object.fromEntries(players.filter(p=>!p.is_substitute).map(p=>[p.position_slot,p])),[players]);
 return <div className="pitch-wrap"><div className="pitch" aria-label="Interactive 4-3-3 football pitch">
  <div className="half"/><div className="circle"/><div className="dot"/>
  <div className="box-area top"/><div className="six top"/><div className="goal top"/>
  <div className="box-area bottom"/><div className="six bottom"/><div className="goal bottom"/>
  {POSITIONS.map(p=>{const player=slots[p.slot];return <button key={p.slot} className={"marker "+(player?"taken":"open")} style={{left:p.x+"%",top:p.y+"%"}} onClick={()=>player?onView(player):onChoose(p)} aria-label={player?"View "+player.player_name+", "+player.position_label:"Register for "+p.label}>
   <span className="shirt">{player?player.player_name.trim().split(/\s+/).slice(-1)[0].slice(0,9):"+"}</span><small>{p.slot==="LCM"||p.slot==="RCM"?"CM":p.slot==="CDM"?"DM":p.slot==="LCB"||p.slot==="RCB"?"CB":p.slot}</small>{player&&<em>{player.player_name}</em>}
  </button>;})}
  <div className="attack">ATTACK ↓</div>
 </div><div className="legend"><span><i className="open-dot"/> Open position</span><span><i className="taken-dot"/> Registered</span><b>4 — 3 — 3</b></div></div>;
}

export default function App(){
 const [year,setYear]=useState("Year 1");const [players,setPlayers]=useState([]);const [showChristmas,setShowChristmas]=useState(true);const [loading,setLoading]=useState(true);const [modal,setModal]=useState(null);const [selectedPlayer,setSelectedPlayer]=useState(null);const [busy,setBusy]=useState(false);const [error,setError]=useState("");const [notice,setNotice]=useState("");const [loadError,setLoadError]=useState(false);
 const load=useCallback(async(signal)=>{try{const response=await fetch("/api/squads?year="+encodeURIComponent(year),{headers:{Accept:"application/json"},signal});const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Unable to load squads.");setPlayers(payload.players||[]);setLoadError(false);}catch(e){if(e.name!=="AbortError")setLoadError(true);}finally{if(!signal?.aborted)setLoading(false);}},[year]);
 useEffect(()=>{const controller=new AbortController();setLoading(true);load(controller.signal);const timer=window.setInterval(()=>load(),12000);return()=>{controller.abort();window.clearInterval(timer);};},[load]);
 const list=players.filter(p=>p.academic_year===year);const starters=list.filter(p=>!p.is_substitute);const subs=list.filter(p=>p.is_substitute);
 async function register(v){setBusy(true);setError("");try{const response=await fetch("/api/register",{method:"POST",headers:{"Content-Type":"application/json","Accept":"application/json"},body:JSON.stringify({academicYear:year,playerName:v.name,registrationNumber:v.reg,positionLabel:v.label,positionSlot:v.slot,isSubstitute:v.sub})});const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Registration could not be completed.");setModal(null);setNotice("Your place is confirmed. Welcome to the squad.");window.setTimeout(()=>setNotice(""),4500);await load();}catch(e){setError(e.message||"Something went wrong. Please try again.");}finally{setBusy(false);}}
 return <main className="shell">
  <header><a className="brand" href="#" aria-label="PHASAKU home"><span className="brand-icon">⚽</span><span>PHA<span>SAKU</span><small>THE CAMPUS CUP</small></span></a><div className="status"><b>● REGISTRATION OPEN</b><i/><span>05 DEC</span><strong>2026</strong></div></header>
  {showChristmas&&<aside className="christmas-ribbon" aria-label="PHASAKU Christmas greeting"><span className="christmas-sparkle" aria-hidden="true">✳</span><div><b>PHASAKU WISHES YOU</b><strong>A Merry December</strong><small>& a Merry Christmas in advance! <span>✦</span></small></div><button type="button" onClick={()=>setShowChristmas(false)} aria-label="Dismiss Christmas greeting">×</button></aside>}
  <section className="hero"><div><div className="eyebrow">THE SQUAD ROOM</div><h1>YOUR YEAR.<br/><em>YOUR</em> TEAM.</h1><p>The pitch is waiting. Pick your position, claim your shirt and represent your year at the PHASAKU tournament.</p><div className="meta">◷ SATURDAY, 5 DECEMBER 2026 <span/> ♙ YEAR 1 — YEAR 4</div></div><div className="stamp"><small>PHASAKU</small><strong>26</strong><small>ONE CAMPUS. ONE CUP.</small></div></section>
  <section className="squads"><div className="heading"><div><div className="eyebrow">SELECT YOUR SIDE</div><h2>THE SQUAD <span>BOARD</span></h2></div><nav aria-label="Select academic year">{YEARS.map((y,i)=><button key={y} className={year===y?"active":""} aria-pressed={year===y} onClick={()=>setYear(y)}>Y{i+1}<small>YEAR {i+1}</small></button>)}</nav></div>
  <div className="summary"><div className="team"><span>⚽</span><div><b>{year.toUpperCase()}</b><small>PHASAKU SELECT XI</small></div></div><div className="stats"><div><b>{starters.length}<i>/11</i></b><small>STARTING XI</small></div><div><b>{subs.length}<i>/7</i></b><small>SUBSTITUTES</small></div><div><b>{11-starters.length}</b><small>OPEN SHIRTS</small></div></div></div>
  {loadError&&<div className="connection-error" role="alert"><span>Connection interrupted.</span> Squad data could not be refreshed. <button onClick={()=>{setLoading(true);load();}}>Try again</button></div>}
  <div className="board"><section><div className="panel-title"><h3><small>01</small> THE PITCH</h3><span>TAP AN OPEN SHIRT TO JOIN</span></div>{loading&&players.length===0?<div className="skeleton-pitch" aria-label="Loading squad"><span/><span/><span/></div>:<Pitch players={list} onChoose={p=>{setError("");setModal({position:p,sub:false});}} onView={setSelectedPlayer}/>}<p className="footnote">Each starting position can only be claimed once per year group.</p></section>
  <aside><div className="panel-title"><h3><small>02</small> THE BENCH</h3><span>{subs.length} / 7</span></div><div className="bench"><div className="bench-caption"><b>SUBSTITUTES</b><small>READY TO COME ON</small></div>{Array.from({length:7},(_,i)=>{const p=subs[i];return <div className="sub-row" key={p?.id||i}><i>{String(i+12).padStart(2,"0")}</i><span className={p?"avatar":"avatar empty"}>{p?p.player_name.charAt(0).toUpperCase():"＋"}</span><div><b>{p?p.player_name:"Open spot"}</b><small>{p?p.position_label:"Waiting for a player"}</small></div>{p&&<strong>✓</strong>}</div>;})}<button className="gold join" disabled={subs.length>=7||loading} onClick={()=>{setError("");setModal({sub:true});}}>{subs.length>=7?"BENCH IS FULL":"JOIN AS A SUBSTITUTE"} <span>→</span></button></div><p className="bench-note">Every player counts. Register once and show up ready to play.</p></aside></div>
  <div className="progress"><div><b>BUILDING THE {year.toUpperCase()} SQUAD</b><small>{starters.length+subs.length} PLAYERS REGISTERED</small></div><div className="track"><span style={{width:((starters.length+subs.length)/18*100)+"%"}}/></div><footer><small>0</small><small>FULL SQUAD · 18 PLAYERS</small></footer></div>
  </section><footer className="site-footer"><b>PHASAKU<span>26</span></b><small>FOUR YEARS. ONE PITCH. ONE CHAMPION.</small><small>05.12.2026</small></footer>
  {notice&&<div className="toast" role="status">✓ {notice}</div>}{selectedPlayer&&<div className="backdrop" onMouseDown={e=>e.target===e.currentTarget&&setSelectedPlayer(null)}><section className="player-detail" role="dialog" aria-modal="true" aria-labelledby="player-detail-name"><button className="close" onClick={()=>setSelectedPlayer(null)} aria-label="Close">×</button><div className="kicker">{selectedPlayer.academic_year.toUpperCase()} SQUAD</div><h2 id="player-detail-name">{selectedPlayer.player_name}</h2><p>{selectedPlayer.position_label}</p><div className="player-detail-slot">{selectedPlayer.is_substitute?"SUBSTITUTE":"STARTING XI"}</div><button className="gold submit" onClick={()=>setSelectedPlayer(null)}>CLOSE</button></section></div>}{modal&&<Modal year={year} position={modal.position} sub={modal.sub} onClose={()=>setModal(null)} onSubmit={register} busy={busy} error={error}/>}
 </main>;
}
