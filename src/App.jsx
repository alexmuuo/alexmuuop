import {useCallback,useEffect,useMemo,useState} from "react";
const YEARS=["Year 1","Year 2","Year 3","Year 4 & 5"];
const USERNAMES={"Year 1":"class rep yr1","Year 2":"class rep yr2","Year 3":"class rep yr3","Year 4 & 5":"class rep yr4&5"};
const POSITIONS=[
 {slot:"LW",label:"Left wing",x:23,y:15},{slot:"ST",label:"Striker",x:50,y:9},{slot:"RW",label:"Right wing",x:77,y:15},
 {slot:"LCM",label:"Left central midfield",x:34,y:36},{slot:"CDM",label:"Defensive midfield",x:50,y:42},{slot:"RCM",label:"Right central midfield",x:66,y:36},
 {slot:"LB",label:"Left back",x:15,y:65},{slot:"LCB",label:"Left centre back",x:40,y:69},{slot:"RCB",label:"Right centre back",x:60,y:69},{slot:"RB",label:"Right back",x:85,y:65},{slot:"GK",label:"Goalkeeper",x:50,y:89}
];
const ROLES=["Goalkeeper","Defender","Midfielder","Forward"];
const FORMATIONS=["4-3-3","4-4-2","4-2-3-1","4-1-4-1","3-5-2","3-4-3","5-3-2","5-4-1","4-3-2-1","4-5-1"];
const EMPTY={playerName:"",positionSlot:"GK",positionLabel:"Goalkeeper",isSubstitute:false};
const ROLE_GROUPS={GK:"goalkeeper",LB:"defender",LWB:"defender",LCB:"defender",CB:"defender",RCB:"defender",RWB:"defender",RB:"defender",LDM:"midfielder",CDM:"midfielder",LM:"midfielder",LCM:"midfielder",CM:"midfielder",RCM:"midfielder",RM:"midfielder",RDM:"midfielder",CAM:"midfielder",LAM:"midfielder",RAM:"midfielder",LW:"forward",LWF:"forward",SS:"forward",CF:"forward",ST:"forward",RW:"forward",RWF:"forward"};
const ROLE_SUGGESTIONS={
 GK:["GK"],LB:["LB","LWB","LCB","RB"],LCB:["LCB","CB","RCB","LB"],RCB:["RCB","CB","LCB","RB"],CB:["CB","LCB","RCB"],RB:["RB","RWB","RCB","LB"],LWB:["LWB","LB","LCB","LW"],RWB:["RWB","RB","RCB","RW"],
 LDM:["LDM","CDM","CM","LCM"],CDM:["CDM","LDM","RDM","CM"],RDM:["RDM","CDM","CM","RCM"],LM:["LM","LW","LWB","LCM"],LCM:["LCM","CM","CDM","CAM","LM"],CM:["CM","LCM","RCM","CDM"],RCM:["RCM","CM","CDM","CAM","RM"],RM:["RM","RW","RWB","RCM"],
 CAM:["CAM","SS","CF","CM"],LAM:["LAM","LW","SS","CAM"],RAM:["RAM","RW","SS","CAM"],LW:["LW","LWF","LAM","SS"],RW:["RW","RWF","RAM","SS"],SS:["SS","CAM","CF","LW","RW"],CF:["CF","SS","ST","CAM"],ST:["ST","CF","SS"]
};
function formationSlots(formation){
 const counts=String(formation||"4-3-3").split("-").map(Number);
 const slots=[{slot:"GK",group:"goalkeeper",x:50,y:89,label:"Goalkeeper"}];
 const lineY=counts.length===3?[69,45,17]:[69,53,32,14];
 const lineXs=(count,lineIndex)=>{
  if(count===1)return [50];
  if(count===2)return lineIndex===counts.length-1?[43,57]:[39,61];
  if(count===3)return lineIndex===0?[29,50,71]:lineIndex===counts.length-1?[22,50,78]:[27,50,73];
  if(count===4)return lineIndex===0?[14,38,62,86]:[15,38,62,85];
  if(count===5)return [9,29,50,71,91];
  return Array.from({length:count},(_,i)=>12+(76*i/(count-1)));
 };
 counts.forEach((count,lineIndex)=>{
  let names;
  if(lineIndex===0) names=count===3?["LCB","CB","RCB"]:count===5?["LWB","LCB","CB","RCB","RWB"]:count===4?["LB","LCB","RCB","RB"]:Array.from({length:count},()=>"CB");
  else if(lineIndex===1) names=count===1?["CDM"]:count===2?["LDM","RDM"]:count===3?["LCM","CDM","RCM"]:count===4?["LM","LCM","RCM","RM"]:count===5?["LM","LCM","CM","RCM","RM"]:Array.from({length:count},()=>"CM");
  else if(lineIndex===2 && counts.length===4) names=count===1?["ST"]:count===2?["LAM","RAM"]:count===3?["LW","CAM","RW"]:count===4?["LM","LCM","RCM","RM"]:Array.from({length:count},()=>"CAM");
  else names=count===1?["ST"]:count===2?(counts.length===3?["ST","ST"]:["SS","CF"]):count===3?["LW","ST","RW"]:Array.from({length:count},()=>"ST");
  const xs=lineXs(count,lineIndex);
  names.forEach((slot,i)=>{
   let y=lineY[lineIndex]??17;
   if(lineIndex===0 && ["LCB","CB","RCB"].includes(slot)) y=slot==="CB"?72:69;
   if(lineIndex===1 && ["LCM","RCM"].includes(slot)) y=42;
   if(lineIndex===1 && ["CDM","LDM","RDM"].includes(slot)) y=50;
   if(lineIndex===1 && ["LM","RM"].includes(slot)) y=49;
   if(lineIndex===2 && ["LW","RW"].includes(slot)) y=19;
   if(lineIndex===2 && ["CAM","LAM","RAM"].includes(slot)) y=28;
   if(lineIndex===counts.length-1 && ["ST","CF","SS"].includes(slot)) y=slot==="ST"?11:15;
   if(["LB","RB","LWB","RWB"].includes(slot)) y=slot==="LWB"||slot==="RWB"?64:67;
   slots.push({slot,group:ROLE_GROUPS[slot]||"forward",x:xs[i],y,label:slot});
  });
 });
 return slots;
}
function playerGroup(player){return ROLE_GROUPS[player.position_slot]||({Goalkeeper:"goalkeeper",Defender:"defender",Midfielder:"midfielder",Forward:"forward"}[player.position_label]||"midfielder");}
function assignFormationPlayers(players,formation){
 const slots=formationSlots(formation),available=players.filter(p=>!p.is_substitute),used=new Set();
 return slots.map(slot=>{
  const candidates=available.filter(p=>!used.has(p.id)).sort((a,b)=>{
   const accepted=ROLE_SUGGESTIONS[slot.slot]||[slot.slot];
   const score=p=>p.position_slot===slot.slot?0:accepted.includes(p.position_slot)?1:playerGroup(p)===slot.group?2:3;
   return score(a)-score(b);
  });
  const player=candidates[0]||null;
  if(player)used.add(player.id);
  const mismatch=!!player&&!(ROLE_SUGGESTIONS[slot.slot]||[slot.slot]).includes(player.position_slot);
  return {...slot,player,mismatch,suggestions:ROLE_SUGGESTIONS[slot.slot]||[slot.slot]};
 });
}
function Pitch({players,onView,formation="4-3-3"}){
 const assigned=useMemo(()=>assignFormationPlayers(players,formation),[players,formation]);
 return <div className="pitch-wrap"><div className="pitch" aria-label={formation+" football pitch"}><div className="half"/><div className="circle"/><div className="dot"/><div className="box-area top"/><div className="six top"/><div className="goal top"/><div className="box-area bottom"/><div className="six bottom"/><div className="goal bottom"/>
 {assigned.map(p=>{const player=p.player;return <button key={p.slot+"-"+p.x} type="button" disabled={!player} className={"marker "+(player?"taken":"open")+(p.mismatch?" position-mismatch":"")} style={{left:p.x+"%",top:p.y+"%"}} onClick={()=>player&&onView({...player,assignedPosition:p.slot,positionWarning:p.mismatch,suggestedPositions:p.suggestions})} aria-label={player?"View "+player.player_name+" at "+p.slot+(p.mismatch?", position mismatch":""):p.label+" — vacant"}><span className="shirt">{player?player.player_name.trim().split(/\s+/).slice(-1)[0].slice(0,9):"＋"}</span><small>{p.slot}</small>{player&&p.mismatch&&<b className="position-warning" title={"Unnatural position. Suggested: "+p.suggestions.join(", ")} aria-label="Position mismatch warning">⚠</b>}{player&&<em>{player.player_name}</em>}</button>;})}<div className="attack">ATTACK ↑</div></div><div className="legend"><span><i className="open-dot"/> Vacant position</span><span><i className="taken-dot"/> Squad member</span><span><i className="warning-dot"/> Position mismatch</span><b>{formation}</b></div></div>;
}
function RepPanel({onClose,onChanged}){
 const [year,setYear]=useState("Year 1"),[password,setPassword]=useState(""),[showPassword,setShowPassword]=useState(false),[token,setToken]=useState(""),[players,setPlayers]=useState([]),[formation,setFormation]=useState("4-3-3"),[error,setError]=useState(""),[busy,setBusy]=useState(false),[edit,setEdit]=useState(null),[form,setForm]=useState(EMPTY);
 const auth=useMemo(()=>({Authorization:"Bearer "+token,"Content-Type":"application/json"}),[token]);
 const load=useCallback(async(t=token)=>{const r=await fetch("/api/rep-manage",{headers:{Authorization:"Bearer "+t}});const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to load your squad.");setPlayers(d.players||[]);setFormation(d.formation||"4-3-3");},[token]);
 async function login(e){e.preventDefault();setBusy(true);setError("");try{const r=await fetch("/api/rep-login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({academicYear:year,username:USERNAMES[year],password})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Sign-in failed.");setToken(d.token);setPassword("");const q=await fetch("/api/rep-manage",{headers:{Authorization:"Bearer "+d.token}});const data=await q.json();if(!q.ok)throw new Error(data.error||"Unable to load your squad.");setPlayers(data.players||[]);setFormation(data.formation||"4-3-3");}catch(e){setError(e.message);setToken("");}finally{setBusy(false);}}
 function changePosition(value){if(value==="SUB")setForm(f=>({...f,positionSlot:"SUB",positionLabel:"Midfielder",isSubstitute:true}));else{const p=POSITIONS.find(x=>x.slot===value);setForm(f=>({...f,positionSlot:p.slot,positionLabel:p.label,isSubstitute:false}));}}
 async function save(e){e.preventDefault();setBusy(true);setError("");try{const payload={playerName:(edit||form).playerName?.trim(),positionLabel:(edit||form).positionLabel,positionSlot:(edit||form).positionSlot,isSubstitute:(edit||form).isSubstitute};if(edit)payload.playerId=edit.id;const r=await fetch("/api/rep-manage",{method:edit?"PATCH":"POST",headers:auth,body:JSON.stringify(payload)});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not save player.");setEdit(null);setForm(EMPTY);await load();onChanged();}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function saveFormation(value){setBusy(true);setError("");try{const r=await fetch("/api/rep-manage",{method:"PATCH",headers:auth,body:JSON.stringify({action:"set_formation",formation:value})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not save formation.");setFormation(d.formation);onChanged();}catch(e){setError(e.message);}finally{setBusy(false);}}
 async function remove(p){if(!window.confirm("Remove "+p.player_name+" from your year squad?"))return;setBusy(true);setError("");try{const r=await fetch("/api/rep-manage",{method:"DELETE",headers:auth,body:JSON.stringify({playerId:p.id})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not remove player.");await load();onChanged();}catch(e){setError(e.message);}finally{setBusy(false);}}
 const current=edit||form;
 return <div className="backdrop"><section className="rep-panel" role="dialog" aria-modal="true" aria-labelledby="rep-title"><button className="close" onClick={onClose} aria-label="Close">×</button><div className="kicker">PHASAKU · CLASS REPRESENTATIVE</div><h2 id="rep-title">{token?year+" squad":"Representative login"}</h2>{!token?<form onSubmit={login}><label>Academic year<select value={year} onChange={e=>setYear(e.target.value)}>{YEARS.map(y=><option key={y}>{y}</option>)}</select></label><div className="rep-username"><small>YOUR USERNAME</small><b>{USERNAMES[year]}</b></div><label>Password<div className="password-field"><input type={showPassword?"text":"password"} autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required/><button type="button" className="password-toggle" onClick={()=>setShowPassword(v=>!v)} aria-label={showPassword?"Hide password":"Show password"} aria-pressed={showPassword}>{showPassword?"HIDE":"SHOW"}</button></div></label><button className="gold submit" disabled={busy}>{busy?"SIGNING IN…":"SIGN IN"} <span>→</span></button></form>:<><div className="rep-session"><span>{USERNAMES[year]}</span><button onClick={()=>{setToken("");setPlayers([]);setEdit(null);}}>SIGN OUT</button></div><div className="rep-edit formation-settings"><h3>TEAM FORMATION</h3><p>Choose the tactical setup for your year team. Your selection appears on the public squad board.</p><label>Preferred formation<select value={formation} disabled={busy} onChange={e=>saveFormation(e.target.value)}>{FORMATIONS.map(f=><option key={f} value={f}>{f}</option>)}</select></label><small className="formation-saved">CURRENT FORMATION · {formation}</small></div><div className="rep-player-list">{players.map(p=><div className="rep-player" key={p.id}><span><b>{p.player_name}</b><small>{p.position_label} · {p.is_substitute?"SUBSTITUTE":"STARTING XI"}</small></span><button disabled={busy} onClick={()=>setEdit({id:p.id,playerName:p.player_name,positionSlot:p.position_slot,positionLabel:p.position_label,isSubstitute:p.is_substitute})}>EDIT</button><button disabled={busy} onClick={()=>remove(p)}>REMOVE</button></div>)}{!players.length&&<p className="rep-empty">No players added yet. Start building your squad below.</p>}</div><form onSubmit={save} className="rep-edit"><h3>{edit?"EDIT PLAYER":"ADD A PLAYER"}</h3><label>Player's full name<input value={current.playerName} onChange={e=>edit?setEdit({...edit,playerName:e.target.value}):setForm({...form,playerName:e.target.value})} maxLength={80} required/></label><label>Squad place<select value={current.positionSlot} onChange={e=>{if(edit){const v=e.target.value;if(v==="SUB")setEdit({...edit,positionSlot:"SUB",positionLabel:"Midfielder",isSubstitute:true});else{const p=POSITIONS.find(x=>x.slot===v);setEdit({...edit,positionSlot:p.slot,positionLabel:p.label,isSubstitute:false});}}else changePosition(e.target.value);}}>{POSITIONS.map(p=><option key={p.slot} value={p.slot}>{p.label}</option>)}<option value="SUB">Substitute</option></select></label>{current.isSubstitute&&<label>Substitute role<select value={current.positionLabel} onChange={e=>edit?setEdit({...edit,positionLabel:e.target.value}):setForm({...form,positionLabel:e.target.value})}>{ROLES.map(r=><option key={r}>{r}</option>)}</select></label>}<button className="gold submit" disabled={busy}>{busy?"SAVING…":edit?"SAVE CHANGES":"ADD TO SQUAD"} <span>→</span></button>{edit&&<button type="button" className="rep-cancel" onClick={()=>setEdit(null)}>CANCEL EDIT</button>}</form></>}{error&&<p className="error" role="alert">{error}</p>}<button className="rep-close" onClick={onClose}>CLOSE</button></section></div>;
}

const FIXTURE_STATUSES=["upcoming","live","completed","postponed","cancelled"];
const EMPTY_FIXTURE={homeTeam:"",awayTeam:"",kickoffAt:"",venue:"",status:"upcoming",homeScore:"",awayScore:"",notes:""};
function localDateTime(value){
 if(!value)return "";
 const date=new Date(value);
 if(Number.isNaN(date.getTime()))return "";
 const local=new Date(date.getTime()-date.getTimezoneOffset()*60000);
 return local.toISOString().slice(0,16);
}
function FixtureCard({fixture}){
 const kickoff=new Date(fixture.kickoff_at);
 const dateLabel=Number.isNaN(kickoff.getTime())?"Date TBC":new Intl.DateTimeFormat("en-KE",{weekday:"short",day:"2-digit",month:"short",year:"numeric"}).format(kickoff);
 const timeLabel=Number.isNaN(kickoff.getTime())?"":new Intl.DateTimeFormat("en-KE",{hour:"2-digit",minute:"2-digit"}).format(kickoff);
 const status=fixture.status||"upcoming";
 return <article className={"fixture-card fixture-"+status}>
  <div className="fixture-meta"><span className={"fixture-status status-"+status}>{status.toUpperCase()}</span><span>{dateLabel} · {timeLabel}</span></div>
  <div className="fixture-match"><b>{fixture.home_team}</b><strong>{fixture.home_score===null||fixture.home_score===undefined?"VS":fixture.home_score+" — "+fixture.away_score}</strong><b>{fixture.away_team}</b></div>
  <div className="fixture-venue">{fixture.venue||"Venue to be confirmed"}</div>
  {fixture.notes&&<p className="fixture-notes">{fixture.notes}</p>}
 </article>;
}
function FixturesSection(){
 const [fixtures,setFixtures]=useState([]),[loading,setLoading]=useState(true),[error,setError]=useState(false),[filter,setFilter]=useState("all");
 const load=useCallback(async()=>{try{const r=await fetch("/api/fixtures",{headers:{Accept:"application/json"}});const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to load fixtures.");setFixtures(d.fixtures||[]);setError(false);}catch{setError(true);}finally{setLoading(false);}},[]);
 useEffect(()=>{load();const timer=window.setInterval(load,15000);return()=>window.clearInterval(timer);},[load]);
 const visible=fixtures.filter(f=>filter==="all"?(f.status!=="cancelled"):filter==="results"?f.status==="completed":filter==="live"?f.status==="live":f.status==="upcoming"||f.status==="postponed");
 return <section className="match-centre" id="fixtures">
  <div className="match-heading"><div><div className="eyebrow">THE TOURNAMENT SCHEDULE</div><h2>MATCH <span>CENTRE</span></h2><p>Every fixture. Every result. One place.</p></div><div className="match-count"><b>{fixtures.length}</b><small>FIXTURES</small></div></div>
  <div className="fixture-tabs" role="group" aria-label="Filter fixtures">
   {[["all","ALL MATCHES"],["upcoming","UPCOMING"],["live","LIVE"],["results","RESULTS"]].map(([key,label])=><button key={key} className={filter===key?"active":""} onClick={()=>setFilter(key)}>{label}</button>)}
  </div>
  {error&&<div className="connection-error"><span>Fixtures unavailable.</span> Please try again. <button onClick={load}>Refresh</button></div>}
  {loading?<div className="fixture-empty">Loading tournament fixtures…</div>:visible.length?<div className="fixture-grid">{visible.map(f=><FixtureCard key={f.id} fixture={f}/>)}</div>:<div className="fixture-empty">{fixtures.length?"No matches in this section yet.":"Fixtures will appear here once the tournament admin publishes the schedule."}</div>}
 </section>;
}
function TournamentAdminPanel({onClose}){
 const [username,setUsername]=useState("tournamentadmin"),[password,setPassword]=useState(""),[showPassword,setShowPassword]=useState(false),[token,setToken]=useState(""),[fixtures,setFixtures]=useState([]),[form,setForm]=useState(EMPTY_FIXTURE),[editing,setEditing]=useState(null),[error,setError]=useState(""),[busy,setBusy]=useState(false);
 const headers=useMemo(()=>({Authorization:"Bearer "+token,"Content-Type":"application/json"}),[token]);
 const load=useCallback(async(t=token)=>{const r=await fetch("/api/fixtures",{headers:{Authorization:"Bearer "+t}});const d=await r.json();if(!r.ok)throw new Error(d.error||"Unable to load fixtures.");setFixtures(d.fixtures||[]);},[token]);
 async function login(e){e.preventDefault();setBusy(true);setError("");try{const r=await fetch("/api/admin-login",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({username,password})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Sign-in failed.");setToken(d.token);setPassword("");const q=await fetch("/api/fixtures",{headers:{Authorization:"Bearer "+d.token}});const data=await q.json();if(!q.ok)throw new Error(data.error||"Unable to load fixtures.");setFixtures(data.fixtures||[]);}catch(e){setError(e.message);setToken("");}finally{setBusy(false);}}
 function editFixture(f){setEditing(f.id);setForm({homeTeam:f.home_team,awayTeam:f.away_team,kickoffAt:localDateTime(f.kickoff_at),venue:f.venue||"",status:f.status,homeScore:f.home_score??"",awayScore:f.away_score??"",notes:f.notes||""});}
 async function save(e){e.preventDefault();setBusy(true);setError("");try{const payload={...form,kickoffAt:new Date(form.kickoffAt).toISOString()};if(payload.homeScore==="")payload.homeScore=null;if(payload.awayScore==="")payload.awayScore=null;if(editing)payload.fixtureId=editing;const r=await fetch("/api/fixtures",{method:editing?"PATCH":"POST",headers,body:JSON.stringify(payload)});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not save fixture.");setEditing(null);setForm(EMPTY_FIXTURE);await load();}catch(e){setError(e.message||"Enter a valid kick-off date and time.");}finally{setBusy(false);}}
 async function removeFixture(f){if(!window.confirm("Delete "+f.home_team+" vs "+f.away_team+"?"))return;setBusy(true);setError("");try{const r=await fetch("/api/fixtures",{method:"DELETE",headers,body:JSON.stringify({fixtureId:f.id})});const d=await r.json();if(!r.ok)throw new Error(d.error||"Could not delete fixture.");await load();if(editing===f.id){setEditing(null);setForm(EMPTY_FIXTURE);}}catch(e){setError(e.message);}finally{setBusy(false);}}
 const update=(key,value)=>setForm(f=>({...f,[key]:value}));
 return <div className="backdrop"><section className="rep-panel admin-panel" role="dialog" aria-modal="true" aria-labelledby="admin-title">
  <button className="close" onClick={onClose} aria-label="Close">×</button><div className="kicker">PHASAKU · TOURNAMENT CONTROL</div><h2 id="admin-title">{token?"FIXTURE MANAGER":"TOURNAMENT ADMIN"}</h2>
  {!token?<form onSubmit={login}><label>Admin username<input value={username} onChange={e=>setUsername(e.target.value)} autoComplete="username" required/></label><label>Password<div className="password-field"><input type={showPassword?"text":"password"} value={password} onChange={e=>setPassword(e.target.value)} autoComplete="current-password" required/><button type="button" className="password-toggle" onClick={()=>setShowPassword(v=>!v)}>{showPassword?"HIDE":"SHOW"}</button></div></label><button className="gold submit" disabled={busy}>{busy?"SIGNING IN…":"SIGN IN"} <span>→</span></button></form>:
  <>
   <div className="rep-session"><span>{username}</span><button onClick={()=>{setToken("");setFixtures([]);setEditing(null);}}>SIGN OUT</button></div>
   <div className="admin-fixture-list"><div className="admin-list-heading"><b>MANAGE FIXTURES</b><small>{fixtures.length} MATCHES</small></div>
    {fixtures.map(f=><div className="admin-fixture-row" key={f.id}><span><b>{f.home_team} <i>vs</i> {f.away_team}</b><small>{new Date(f.kickoff_at).toLocaleString("en-KE")} · {f.status}</small></span><button disabled={busy} onClick={()=>editFixture(f)}>EDIT</button><button disabled={busy} onClick={()=>removeFixture(f)}>DELETE</button></div>)}
    {!fixtures.length&&<p className="rep-empty">No fixtures added yet. Create the first match below.</p>}
   </div>
   <form className="rep-edit fixture-form" onSubmit={save}>
    <h3>{editing?"EDIT FIXTURE":"ADD FIXTURE"}</h3>
    <div className="fixture-form-grid"><label>Home team<select value={form.homeTeam} onChange={e=>update("homeTeam",e.target.value)} required><option value="">Choose team</option>{YEARS.map(team=><option key={team} value={team}>{team}</option>)}</select></label><label>Away team<select value={form.awayTeam} onChange={e=>update("awayTeam",e.target.value)} required><option value="">Choose team</option>{YEARS.map(team=><option key={team} value={team}>{team}</option>)}</select></label></div>
    <label>Kick-off date & time<input type="datetime-local" value={form.kickoffAt} onChange={e=>update("kickoffAt",e.target.value)} required/></label>
    <label>Venue<input value={form.venue} onChange={e=>update("venue",e.target.value)} maxLength={120} placeholder="e.g. Main field"/></label>
    <label>Match status<select value={form.status} onChange={e=>update("status",e.target.value)}>{FIXTURE_STATUSES.map(s=><option key={s} value={s}>{s.charAt(0).toUpperCase()+s.slice(1)}</option>)}</select></label>
    <div className="fixture-form-grid"><label>Home score<input type="number" min="0" max="99" value={form.homeScore} onChange={e=>update("homeScore",e.target.value)} placeholder="—"/></label><label>Away score<input type="number" min="0" max="99" value={form.awayScore} onChange={e=>update("awayScore",e.target.value)} placeholder="—"/></label></div>
    <label>Match notes (optional)<input value={form.notes} onChange={e=>update("notes",e.target.value)} maxLength={500} placeholder="Any useful match information"/></label>
    <button className="gold submit" disabled={busy}>{busy?"SAVING…":editing?"SAVE FIXTURE CHANGES":"PUBLISH FIXTURE"} <span>→</span></button>
    {editing&&<button type="button" className="rep-cancel" onClick={()=>{setEditing(null);setForm(EMPTY_FIXTURE);}}>CANCEL EDIT</button>}
   </form>
  </>}
  {error&&<p className="error" role="alert">{error}</p>}<button className="rep-close" onClick={onClose}>CLOSE</button>
 </section></div>;
}

export default function App(){
 const [year,setYear]=useState("Year 1"),[players,setPlayers]=useState([]),[formation,setFormation]=useState("4-3-3"),[loading,setLoading]=useState(true),[selectedPlayer,setSelectedPlayer]=useState(null),[loadError,setLoadError]=useState(false),[showRep,setShowRep]=useState(false),[showAdmin,setShowAdmin]=useState(false);
 const load=useCallback(async(signal)=>{try{const response=await fetch("/api/squads?year="+encodeURIComponent(year),{headers:{Accept:"application/json"},signal});const payload=await response.json();if(!response.ok)throw new Error(payload.error||"Unable to load squads.");setPlayers(payload.players||[]);setFormation(payload.formation||"4-3-3");setLoadError(false);}catch(e){if(e.name!=="AbortError")setLoadError(true);}finally{if(!signal?.aborted)setLoading(false);}},[year]);
 useEffect(()=>{const controller=new AbortController();setLoading(true);load(controller.signal);const timer=window.setInterval(()=>load(),12000);return()=>{controller.abort();window.clearInterval(timer);};},[load]);
 const list=players.filter(p=>p.academic_year===year),starters=list.filter(p=>!p.is_substitute),subs=list.filter(p=>p.is_substitute);
 return <main className="shell"><header><a className="brand" href="#" aria-label="PHASAKU home"><span className="brand-icon">⚽</span><span>PHA<span>SAKU</span><small>THE CAMPUS CUP</small></span></a><div className="status"><div className="access-actions"><button className="rep-access" onClick={()=>setShowRep(true)}>CLASS REP LOGIN</button><button className="rep-access admin-access" onClick={()=>setShowAdmin(true)}>TOURNAMENT ADMIN</button></div><i/><span>05 DEC</span><strong>2026</strong></div></header><div className="holiday-trim" aria-hidden="true"><span>✦</span><i/><span>✧</span><i/><span>✦</span></div>
 <section className="hero"><div><div className="eyebrow">THE SQUAD ROOM</div><h1>YOUR YEAR.<br/><em>YOUR</em> TEAM.</h1><p>Four year groups. One pitch. Follow the squads representing each team at the PHASAKU campus tournament.</p><div className="meta">◷ SATURDAY, 5 DECEMBER 2026 <span/> ♙ YEAR 1 — YEAR 4 & 5</div><div className="holiday-greeting"><span aria-hidden="true">✦</span> HAPPY HOLIDAYS <span aria-hidden="true">✦</span></div></div><div className="stamp"><small>PHASAKU</small><strong>26</strong><small>ONE CAMPUS. ONE CUP.</small></div></section>
 <section className="squads"><div className="heading"><div><div className="eyebrow">MEET THE TEAMS</div><h2>THE SQUAD <span>BOARD</span></h2></div><nav aria-label="Select academic year">{YEARS.map((y,i)=><button key={y} className={year===y?"active":""} aria-pressed={year===y} onClick={()=>setYear(y)}>{i===3?"Y4&5":"Y"+(i+1)}<small>{i===3?"YEAR 4 & 5":"YEAR "+(i+1)}</small></button>)}</nav></div>
 <div className="summary"><div className="team"><span>⚽</span><div><b>{year.toUpperCase()}</b><small>PHASAKU SELECT XI</small></div></div><div className="stats"><div><b>{starters.length}<i>/11</i></b><small>STARTING XI</small></div><div><b>{subs.length}<i>/7</i></b><small>SUBSTITUTES</small></div><div><b>{11-starters.length}</b><small>VACANT PLACES</small></div></div></div>
 {loadError&&<div className="connection-error" role="alert"><span>Connection interrupted.</span> Squad data could not be refreshed. <button onClick={()=>{setLoading(true);load();}}>Try again</button></div>}
 <div className="board"><section><div className="panel-title"><h3><small>01</small> THE PITCH</h3><span>STARTING XI · {formation}</span></div>{loading&&players.length===0?<div className="skeleton-pitch" aria-label="Loading squad"/>:<Pitch players={list} formation={formation} onView={setSelectedPlayer}/>}<p className="footnote">The pitch shows the current starting eleven for {year}. Vacant positions are managed by the class representative.</p></section>
 <aside><div className="panel-title"><h3><small>02</small> THE BENCH</h3><span>{subs.length} / 7</span></div><div className="bench"><div className="bench-caption"><b>SUBSTITUTES</b><small>READY TO COME ON</small></div>{Array.from({length:7},(_,i)=>{const p=subs[i];return <div className="sub-row" key={p?.id||i}><i>{String(i+12).padStart(2,"0")}</i><span className={p?"avatar":"avatar empty"}>{p?p.player_name.charAt(0).toUpperCase():"—"}</span><div><b>{p?p.player_name:"Vacant place"}</b><small>{p?p.position_label:"Awaiting squad selection"}</small></div>{p&&<strong>✓</strong>}</div>;})}</div><p className="bench-note">The squad is selected by the class representative for each year.</p></aside></div>
 <div className="progress"><div><b>{year.toUpperCase()} SQUAD</b><small>{starters.length+subs.length} PLAYERS SELECTED</small></div><div className="track"><span style={{width:((starters.length+subs.length)/18*100)+"%"}}/></div><footer><small>0</small><small>FULL SQUAD · 18 PLAYERS</small></footer></div></section>
 <FixturesSection/><footer className="site-footer"><b>PHASAKU<span>26</span></b><small>FOUR YEARS. ONE PITCH. ONE CHAMPION.</small><small>05.12.2026</small></footer>
 {showRep&&<RepPanel onClose={()=>setShowRep(false)} onChanged={()=>load()}/>}
 {showAdmin&&<TournamentAdminPanel onClose={()=>setShowAdmin(false)}/>}
 {selectedPlayer&&<div className="backdrop" onMouseDown={e=>e.target===e.currentTarget&&setSelectedPlayer(null)}><section className="player-detail" role="dialog" aria-modal="true" aria-labelledby="player-detail-name"><button className="close" onClick={()=>setSelectedPlayer(null)} aria-label="Close">×</button><div className="kicker">{selectedPlayer.academic_year.toUpperCase()} SQUAD</div><h2 id="player-detail-name">{selectedPlayer.player_name}</h2><p>{selectedPlayer.position_label}</p><div className="player-detail-slot">{selectedPlayer.is_substitute?"SUBSTITUTE":"STARTING XI"}</div>{selectedPlayer.assignedPosition&&<div className="player-position-advice"><b>TACTICAL POSITION · {selectedPlayer.assignedPosition}</b>{selectedPlayer.positionWarning&&<p>⚠ This player is being used outside their natural role.</p>}<small>POSITION OPTIONS: {(selectedPlayer.suggestedPositions||[selectedPlayer.assignedPosition]).join(" · ")}</small><p>Registered role: {selectedPlayer.position_label} ({selectedPlayer.position_slot})</p></div>}<button className="gold submit" onClick={()=>setSelectedPlayer(null)}>CLOSE</button></section></div>}
 </main>;
}