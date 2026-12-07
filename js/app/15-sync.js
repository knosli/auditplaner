// ═══ SUPABASE LIVE-SYNC ═══
const SB_URL_KEY='sb_url',SB_KEY_KEY='sb_key';
// Merkt pro Gerät, ob es lokale Änderungen gibt, die der Server noch nicht bestätigt hat, und auf welchem Server-Stand
// (updated_at) sie beruhen – damit ein Neustart (z.B. nach Arbeit ohne Netz) sie nicht mit dem Server-Stand überschreibt.
const SB_SYNC_KEY='anliker_sb_sync';
// Custom departments
// Beim ersten Start die bisher fest hinterlegten Abteilungen übernehmen -> ab jetzt vollständig verwaltbar
let customDepts=JSON.parse(localStorage.getItem('anliker_depts')||'null')||[...ALL_DEPTS];
// Zusatzdaten pro Abteilung, z.B. {"Hochbau Luzern":{ma:{"2026":120}}} - Mitarbeitende pro Jahr
let deptMeta=JSON.parse(localStorage.getItem('anliker_dept_meta')||'{}');
function saveDepts(){try{localStorage.setItem('anliker_depts',JSON.stringify(customDepts));localStorage.setItem('anliker_dept_meta',JSON.stringify(deptMeta));}catch(e){}if(typeof saveNow==='function')saveNow();}
function deptParts(s){return(s||'').split(' + ').map(x=>x.trim()).filter(Boolean);}
function getAllDepts(){
  const fromData=[...new Set(data.flatMap(e=>deptParts(e.dept)))];
  return[...new Set([...fromData,...customDepts])].sort();
}
const SB_DEFAULT_URL='https://hepaappbedytamgdrzoo.supabase.co';
const SB_DEFAULT_KEY='sb_publishable_IOlsz5OGeF8HUzF0yE1kpQ_x6lM_Jd9';
// Test-Kopie: der Upload (.github/workflows/deploy-test.yml) setzt SB_LOCK auf true. Dann gilt NUR das eingebaute
// Projekt: gespeicherte (sb_url/sb_key) und im Dialog eingegebene Zugangsdaten werden ignoriert bzw. abgelehnt.
// Gleiche Prüfung für Anmeldung, Verbindungstest und Sync: sbCfg() / sbUrlAllowed().
const SB_LOCK=false;
function sbCfg(){
  if(SB_LOCK)return{url:SB_DEFAULT_URL,key:SB_DEFAULT_KEY};
  return{url:localStorage.getItem(SB_URL_KEY)||SB_DEFAULT_URL,key:localStorage.getItem(SB_KEY_KEY)||SB_DEFAULT_KEY};
}
function sbUrlAllowed(u){return !SB_LOCK||String(u||'').trim().replace(/\/+$/,'')===SB_DEFAULT_URL;}
let sbUrl=sbCfg().url;
let sbKey=sbCfg().key;
let sbConnected=false;
let sbPollTimer=null;
let sbLastStatus=0,sbLastErr='';

async function getAuthToken(){
  if(sbAuth){
    const {data:{session}}=await sbAuth.auth.getSession();
    if(session?.access_token)return session.access_token;
  }
  return sbKey;
}

async function sbHeadersAuth(){
  const token=await getAuthToken();
  return{'Content-Type':'application/json','apikey':sbKey,'Authorization':'Bearer '+token,'Prefer':'resolution=merge-duplicates'};
}

async function sbFetch(path,opts={}){
  if(!sbUrl||!sbKey)return null;
  if(!sbUrlAllowed(sbUrl)){sbLastStatus=0;sbLastErr='Datenbank in dieser Kopie nicht erlaubt';console.warn('Supabase: fremde Datenbank blockiert');return null;}
  try{
    const headers=await sbHeadersAuth();
    const r=await fetch(sbUrl+'/rest/v1/'+path,{...opts,headers:{...headers,...(opts.headers||{})}});
    sbLastStatus=r.status;
    if(!r.ok){sbLastErr=await r.text();console.warn('Supabase error:',r.status,sbLastErr);return null;}
    if(r.status===204||r.headers.get('content-length')==='0')return true;
    const text=await r.text();
    if(!text||!text.trim())return true;
    return JSON.parse(text);
  }catch(ex){sbLastStatus=0;console.warn('Supabase fetch error:',ex);return null;}
}

async function sbInit(){
  if(!sbUrl||!sbKey){updateSBStatus(false);return;}
  // Test connection + ensure tables exist
  const test=await sbFetch('audit_state?select=id&limit=1');
  if(test!==null){
    sbConnected=true;
    updateSBStatus(true);
    await sbPull();
    startSBPoll();
    if(currentUser)startPresence();
  } else {
    sbConnected=false;
    updateSBStatus(false);
  }
}

function updateSBStatus(ok){
  const lbl=document.getElementById('sb-status-lbl');
  const btn=document.getElementById('sb-btn');
  if(lbl)lbl.textContent=ok?'Live-Sync aktiv':'Supabase einrichten';
  if(btn)btn.style.color=ok?'#3ECF8E':'';
  renderSyncState();
}

// ═══ SYNC: Zusammenführen statt Überschreiben ═══
// Alle Daten liegen in audit_state (Zeile id=1). Jeder Client merkt sich den zuletzt vom
// Server gelesenen Stand (sbBase). Beim Speichern wird nur geschrieben, wenn der Server noch
// auf diesem Stand ist (updated_at unverändert). Hat inzwischen jemand anderes gespeichert,
// werden die Änderungen beider Seiten zusammengeführt (js/merge.js) und erneut gespeichert.
let sbBase=null,sbBaseUpdatedAt=null,sbBusy=false,sbPushAgain=false,sbRetryT=null;
let sbSync={state:'idle',at:0,msg:''};
// Spalten, die in der Datenbank (noch) fehlen: werden nicht geschrieben, Daten bleiben dann nur lokal → Warnung
const sbMissingCols=new Set();let sbLogMissing=false,sbMissingWarned=false;
// Datenfelder = Spalten in audit_state. raw: Spalte enthält den Wert direkt (nicht als JSON-Text).
const SB_FIELDS={
  data:{get:()=>data,set:v=>{data=v;ensureCreatedAt();ensurePersonalHistory();}},
  plans:{get:()=>plans,set:v=>{plans=v;}},
  auditors:{get:()=>auditors,set:v=>{auditors=v;}},
  ferien:{get:()=>ferien,set:v=>{ferien=v;}},
  ghostAudits:{get:()=>window._ghostAudits||[],set:v=>{window._ghostAudits=v;}},
  personAudits:{get:()=>personAudits,set:v=>{personAudits=v;}},
  beratPlan:{get:()=>beratPlan,set:v=>{beratPlan=v;}},
  persons:{get:()=>persons,set:v=>{persons=v;}},
  auditorMeta:{get:()=>auditorMeta,set:v=>{auditorMeta=v;}},
  auditorColors:{get:()=>auditorColors,set:v=>{auditorColors=v;}},
  piCollectBox:{get:()=>window._piCollectBox||[],set:v=>{window._piCollectBox=v;},opt:1},
  auditTarget:{get:()=>window._auditTarget||0,set:v=>{window._auditTarget=+v||0;},raw:1,opt:1},
  tempWorkers:{get:()=>window._tempWorkers||[],set:v=>{window._tempWorkers=v;},opt:1},
  ferienWunsch:{get:()=>ferienWunsch||[],set:v=>{ferienWunsch=v;},opt:1},
  orsKey:{get:()=>window._orsKey||'',set:v=>{window._orsKey=v||'';},raw:1,opt:1},
  deptMeta:{get:()=>({customDepts,deptMeta}),set:v=>{if(v&&Array.isArray(v.customDepts))customDepts=v.customDepts;if(v&&v.deptMeta)deptMeta=v.deptMeta;},opt:1},
  rapporte:{get:()=>rapporte||[],set:v=>{rapporte=v;normalizeRapporte();},opt:1}
};
function sbCollect(){const o={};for(const f in SB_FIELDS)o[f]=SB_FIELDS[f].get();return o;}
// Server-Zeile → Werte (fehlende oder unlesbare Spalten bleiben undefined)
function sbParseRow(row){
  const o={};
  for(const f in SB_FIELDS){
    const v=row[f];
    if(v===undefined||v===null)continue;
    if(SB_FIELDS[f].raw){o[f]=f==='auditTarget'?(+v||0):v;continue;}
    if(v==='')continue;
    try{o[f]=typeof v==='string'?JSON.parse(v):v;}catch(e){console.warn('Spalte '+f+' nicht lesbar',e);}
  }
  return mgSafe(o);
}
function sbRowFrom(vals){
  const row={};
  for(const f in vals){
    if(!SB_FIELDS[f])continue;
    if(sbMissingCols.has(f))continue;
    row[f]=SB_FIELDS[f].raw?vals[f]:JSON.stringify(vals[f]);
  }
  return row;
}
// Werte in den App-Zustand übernehmen (nur geänderte Felder), lokal sichern
function sbApply(vals){
  vals=mgSafe(vals);
  for(const f in vals){
    if(!SB_FIELDS[f]||vals[f]===undefined)continue;
    if(mgEq(vals[f],SB_FIELDS[f].get()))continue;
    SB_FIELDS[f].set(mgClone(vals[f]));
  }
  try{if(rematchCurrentUser()&&typeof updateUserUI==="function")updateUserUI();}catch(e){}
  saveLocal();
}
// Lokale Kopie (für schnellen Start), immer vollständig
function saveLocal(){
  try{pauseTrack();}catch(e){}
  try{
    localStorage.setItem(SK,JSON.stringify({data,plans,tlog,auditors,ferien,ferienWunsch,rapporte,ghostAudits:window._ghostAudits||[],personAudits,v:4}));
    localStorage.setItem('anliker_persons',JSON.stringify(persons));
    localStorage.setItem('anliker_berat_plan',JSON.stringify(beratPlan));
    localStorage.setItem('anliker_pi_collectbox',JSON.stringify(window._piCollectBox||[]));
    localStorage.setItem('anliker_temp_workers',JSON.stringify(window._tempWorkers||[]));
    localStorage.setItem('anliker_aud_meta',JSON.stringify(auditorMeta));
    localStorage.setItem('auditorColors',JSON.stringify(auditorColors));
    localStorage.setItem('anliker_depts',JSON.stringify(customDepts));
    localStorage.setItem('anliker_dept_meta',JSON.stringify(deptMeta));
    localStorage.setItem('anliker_ors_key',window._orsKey||'');
    localStorage.setItem('anliker_audit_target',String(window._auditTarget||0));
    if(sbLocalErr){sbLocalErr=null;renderSyncState();}
  }catch(e){
    // z.B. Browser-Speicher voll: nicht still schlucken – sichtbar machen (Anzeige oben, einmal ein Hinweis)
    const first=!sbLocalErr;sbLocalErr=String(e&&e.name==='QuotaExceededError'?'Browser-Speicher voll':(e&&e.message)||e);
    console.warn('saveLocal:',e);renderSyncState();
    if(first)showToast('⚠ Auf diesem Gerät konnte nicht gesichert werden ('+sbLocalErr+'). Anzeige oben antippen für eine Sicherungsdatei.',7000);
  }
}
let sbLocalErr=null;   // letzter Fehler beim Sichern im Browser (null = in Ordnung)
// Sicherungsdatei der eigenen, lokalen Arbeit (z.B. wenn weder Gerät noch Team gespeichert haben)
function sbRescueDownload(){dlJSON({...backupVals(sbCollect()),tlog,savedAt:new Date().toISOString(),type:'team',v:2,note:'Lokale Kopie (noch nicht im Team gespeichert)'},'anliker_lokal_ungesichert_'+today()+'.json');}
// Eigene Daten von gefährlichen Zeichen befreien (siehe mgSafe in js/merge.js)
function sbSanitizeState(){
  for(const f in SB_FIELDS){const v=SB_FIELDS[f].get(),c=mgSafe(v);if(!mgEq(v,c))SB_FIELDS[f].set(c);}
}
// Daten-Schlüssel im Browser (werden beim Abmelden gelöscht)
const LOCAL_DATA_KEYS=[SB_SYNC_KEY,SK,'anliker_persons','anliker_berat_plan','anliker_pi_collectbox','anliker_temp_workers','anliker_aud_meta','auditorColors','anliker_depts','anliker_dept_meta','anliker_ors_key','anliker_audit_target'];
// Gibt es eigene Änderungen, die noch nicht auf dem Server sind?
function sbSyncInfo(){try{return JSON.parse(localStorage.getItem(SB_SYNC_KEY)||'null');}catch(e){return null;}}
let sbPendingMem=false;   // dasselbe im Arbeitsspeicher – gilt auch, wenn der Browser-Speicher voll ist und der Merker nicht geschrieben werden kann
function sbSyncMark(pending,fields){
  sbPendingMem=!!pending;
  try{const prev=sbSyncInfo()||{};
    const o={at:sbBase?sbBaseUpdatedAt:(prev.at||null),url:sbUrl,user:(_authUser&&_authUser.email)||prev.user||'',pending:!!pending};
    // Welche Listen sind lokal geändert? (für die Rettungsabfrage nach einem Neustart; reine Nutzungszähler zählen nicht)
    // ohne Angabe (save() direkt nach einer Änderung) = unbekannt → im Zweifel alle Listen vergleichen; sbMarkDirty trägt sie kurz danach ein
    if(pending&&Array.isArray(fields))o.fields=fields;
    localStorage.setItem(SB_SYNC_KEY,JSON.stringify(o));
  }catch(e){}
}
// deptMeta ohne die anonyme Nutzungsstatistik (die allein ist keine «Arbeit», die gerettet werden müsste)
function sbNoUsage(f,v){if(f!=='deptMeta'||!v||!v.deptMeta||!v.deptMeta._usage)return v;const dm={...v.deptMeta};delete dm._usage;return{...v,deptMeta:dm};}
function sbDirtyFields(){
  if(!sbBase)return undefined;const cur=sbCollect();
  return Object.keys(cur).filter(f=>!sbMissingCols.has(f)&&!mgEq(sbNoUsage(f,cur[f]),sbNoUsage(f,sbBase[f])));
}
// Nach save()/saveNow() (verzögert, nicht bei jedem Tastendruck): geänderte Listen im Merker festhalten
function sbMarkDirty(){try{if(sbBase&&sbPendingMem)sbSyncMark(true,sbDirtyFields());}catch(e){}}
// Lohnt sich die Rettungsabfrage? Nur wenn sich eine lokal geänderte Liste vom Server-Stand unterscheidet
// (ohne Feldliste aus älteren Versionen: irgendeine Liste ausser den Nutzungszählern)
function sbLostWorth(info,local,remote){
  const fields=Array.isArray(info&&info.fields)?info.fields:Object.keys(local);
  return fields.some(f=>f in local&&remote[f]!==undefined&&!mgEq(sbNoUsage(f,local[f]),sbNoUsage(f,remote[f])));
}
function sbHasPending(){
  if(!sbBase)return false;
  const cur=sbCollect();
  for(const f in cur){if(sbMissingCols.has(f))continue;if(!mgEq(cur[f],sbBase[f]))return true;}
  return false;
}
function sbRefreshUI(){
  renderAll();buildDF();buildAudSels();ekRefreshBadge();
  // Handy-Ansicht offen: neue/geänderte Planungen anderer Geräte sofort zeigen
  try{const mv=document.getElementById('mobile-view');if(mv&&mv.style.display!=='none'&&typeof renderMobPlan==='function')renderMobPlan();}catch(e){console.warn(e);}
  if(curView==='aud'){renderAuditors();renderAudTotals();}
  if(curView==='pa'){renderPersonRegister();renderPersonMatrix();}
  const fp=document.getElementById('aud-panel-ferien');
  if(curView==='aud'&&fp&&fp.style.display!=='none'){renderFerList();renderFerChart();renderWunschList();renderWunschChart();}
}

// Schreiben mit Konflikt-Erkennung. Rückgabe: Zeile | 'conflict' | null (Fehler)
async function sbWrite(vals,expectAt){
  const tries=[];
  for(let i=0;i<3;i++){
    if(sbMissingCols.size>20)return null;
    const row=sbRowFrom(vals);
    row.updated_at=new Date().toISOString();
    if(!sbMissingCols.has('updated_by'))row.updated_by=currentUser||'';
    const filter=expectAt?'updated_at=eq.'+encodeURIComponent(expectAt):'updated_at=is.null';
    const res=await sbFetch('audit_state?id=eq.1&'+filter,{method:'PATCH',body:JSON.stringify(row),headers:{'Prefer':'return=representation'}});
    if(Array.isArray(res))return res.length?res[0]:'conflict';
    // Fehler 400 «Spalte fehlt» (PGRST204): genau diese Spalte weglassen und nochmals versuchen
    const miss=sbLastStatus===400&&(sbLastErr.match(/'([A-Za-z_]+)' column/)||[])[1];
    if(miss&&(SB_FIELDS[miss]||miss==='updated_by')&&!sbMissingCols.has(miss)){sbMissingCols.add(miss);sbWarnMissing();i--;continue;}
    return null;
  }
  return null;
}

async function sbPush(){
  if(!sbConnected||!sbBase)return;
  if(sbBusy){sbPushAgain=true;return;}
  sbBusy=true;clearTimeout(sbRetryT);
  sbSanitizeState();
  let baseBefore=sbBase;
  if(!sbHasPending()){sbBusy=false;setSyncState('saved');sbSyncMark(false);return;}
  setSyncState('saving');
  let ok=false,written=null;
  try{
    for(let attempt=0;attempt<5&&!ok;attempt++){
      // Schnappschuss VOR dem Senden: Änderungen, die während der Anfrage dazukommen, bleiben «offen» (nicht als gespeichert verbucht)
      const vals=mgClone(sbCollect());
      baseBefore=sbBase;   // Protokoll: nur was DIESER Schreibversuch gegenüber dem (ggf. frisch zusammengeführten) Server-Stand ändert
      const res=await sbWrite(vals,sbBaseUpdatedAt);
      if(res===null)break;
      if(res!=='conflict'){
        written=sbAcceptWritten(vals,res);sbBaseUpdatedAt=res.updated_at;ok=true;break;
      }
      // Jemand anderes hat gespeichert → neuesten Stand holen und zusammenführen
      const rows=await sbFetch('audit_state?id=eq.1&select=*');
      if(rows===null)break;
      if(!rows.length){ // Zeile fehlt → neu anlegen
        const row=sbRowFrom(vals);row.id=1;row.updated_at=new Date().toISOString();
        const ins=await sbFetch('audit_state',{method:'POST',body:JSON.stringify(row),headers:{'Prefer':'return=representation'}});
        if(Array.isArray(ins)&&ins.length){written=sbAcceptWritten(vals,ins[0]);sbBaseUpdatedAt=ins[0].updated_at;ok=true;}
        break;
      }
      sbMergeRemote(rows[0]);
    }
  }catch(ex){console.warn('sbPush:',ex);}
  if(ok){
    // Während der Anfrage Neues dazugekommen? Dann noch nicht «Im Team gespeichert», sondern gleich weiter speichern
    const more=sbHasPending();
    setSyncState(more?'saving':'saved');if(more)sbPushAgain=true;
    sbSyncMark(more);
    sbWriteLog(mgDescribe(baseBefore,written));
  }else{
    setSyncState('error');
    sbRetryT=setTimeout(sbPush,15000);
  }
  sbBusy=false;
  if(sbPushAgain){sbPushAgain=false;sbPush();}
}

// Nach erfolgreichem Schreiben: Vergleichsbasis = was der Server WIRKLICH gespeichert hat (Antwortzeile), nicht das Gesendete.
// Der Admin-Schutz in der Datenbank (admin-schutz.sql) kann einzelne Felder auf dem alten Stand lassen: solche Felder werden
// lokal zurückgenommen (3-Wege: eigene Änderungen, die während der Anfrage dazukamen, bleiben offen). Rückgabe: tatsächlicher Stand.
function sbAcceptWritten(vals,row){
  const srv=sbParseRow(row||{}),actual={...vals},kept=[];
  // Spalte vorhanden, aber leer (SQL NULL) ≠ Spalte fehlt: der Server hat dann «nichts» behalten → leerer Wert gleicher Art
  for(const f in vals){
    if(!row||!(f in row)||row[f]!==null||sbMissingCols.has(f)||f==='deptMeta')continue;
    const v=vals[f];srv[f]=Array.isArray(v)?[]:typeof v==='string'?'':typeof v==='number'?0:(v&&typeof v==='object')?{}:v;
  }
  for(const f in vals){
    if(sbMissingCols.has(f)||srv[f]===undefined)continue;   // Spalte fehlt/nicht geliefert: Gesendetes gilt
    if(!mgEq(srv[f],vals[f])){actual[f]=srv[f];kept.push(f);}
  }
  const oldBase=sbBase;sbBase=actual;
  if(kept.length){
    const cur=sbCollect(),b={},l={},r={};kept.forEach(f=>{b[f]=vals[f];l[f]=cur[f];r[f]=srv[f];});
    sbApply(mgMergeAll(b,l,r));
    // Bewilligung verworfen (fixe Ferien nicht gespeichert), das Entfernen des Wunschs aber angenommen → Wunsch zurückholen
    if(kept.includes('ferien')&&!kept.includes('ferienWunsch')&&oldBase&&Array.isArray(oldBase.ferienWunsch)&&Array.isArray(vals.ferienWunsch)){
      const srvF=Array.isArray(srv.ferien)?srv.ferien:[],rej=(Array.isArray(vals.ferien)?vals.ferien:[]).filter(x=>!srvF.some(y=>String(y.id)===String(x.id)));
      const back=oldBase.ferienWunsch.filter(w=>!vals.ferienWunsch.some(x=>String(x.id)===String(w.id))&&!ferienWunsch.some(x=>String(x.id)===String(w.id))
        &&rej.some(f=>f.auditor===w.auditor&&f.von===w.von&&f.bis===w.bis));
      if(back.length){ferienWunsch=[...ferienWunsch,...mgClone(back)];saveLocal();sbPushAgain=true;}
    }
    try{sbRefreshUI();}catch(e){console.warn(e);}
    const names=kept.map(f=>(typeof MG_LABELS!=='undefined'&&MG_LABELS[f])||f);
    showToast('⚠ Nicht gespeichert (keine Berechtigung): '+names.join(', ')+' – wieder auf dem Stand des Servers',7000);
  }
  return actual;
}
// Server-Stand übernehmen und mit eigenen, noch nicht gespeicherten Änderungen zusammenführen
function sbMergeRemote(row){
  const before=sbMissingCols.size;
  [...Object.keys(SB_FIELDS),'updated_by'].forEach(f=>{if(!(f in row))sbMissingCols.add(f);else sbMissingCols.delete(f);});
  if(sbMissingCols.size&&sbMissingCols.size!==before)sbWarnMissing();
  const remote=sbParseRow(row);
  const first=!sbBase;
  const local=sbCollect();
  // Erster Abgleich nach Start/Login: Server-Stand gilt, lokale Kopie nur für fehlende Felder – AUSSER dieses Gerät hat noch
  // unbestätigte Änderungen (sbSyncInfo) auf genau diesem Server-Stand: dann bleiben sie erhalten und werden gespeichert.
  // Hat inzwischen jemand anderes gespeichert, gilt der Server-Stand; die lokale Kopie kann als Datei gesichert werden.
  const info=first?sbSyncInfo():null,me=(_authUser&&_authUser.email)||'';
  const mineHere=!!(info&&info.pending&&info.at&&info.url===sbUrl&&(!info.user||!me||info.user===me));
  const resume=mineHere&&info.at===row.updated_at,lostCopy=mineHere&&!resume&&sbLostWorth(info,local,remote)?mgClone(local):null;
  const next=first?(resume?{...remote,...local}:{...local,...remote}):mgMergeAll(sbBase,local,remote);
  const changes=first?[]:mgDescribe(sbBase,remote);
  const selBefore=selId?JSON.stringify(data.find(e=>e.id===selId)||null):null;
  sbBase=mgClone(remote);sbBaseUpdatedAt=row.updated_at;
  sbApply(next);
  sbRefreshUI();
  sbSyncMark(sbHasPending());
  if(changes.length)sbNotifyRemote(changes,row.updated_by,selBefore);
  if(resume)showToast('☁ Nicht gespeicherte Änderungen von diesem Gerät werden jetzt gespeichert',4000);
  if(lostCopy){sbKeepLostCopy(lostCopy,me);setTimeout(sbOfferLostCopy,800);}
}
// Lokale Kopie, die der Server-Stand ersetzt hat: bleibt gespeichert, bis sie heruntergeladen oder ausdrücklich verworfen wurde
// (auch über ein Neuladen hinweg). Nur dem Benutzer angeboten, dem sie gehört.
const SB_LOST_KEY='anliker_lost_copy';let _sbLostMem=null,_sbLostOpen=false;
function sbKeepLostCopy(vals,user){
  const rec={at:new Date().toISOString(),user:user||'',vals:backupVals(vals)};_sbLostMem=rec;
  try{localStorage.setItem(SB_LOST_KEY,JSON.stringify(rec));}catch(e){console.warn('Lokale Kopie nur im Arbeitsspeicher:',e);}
}
function sbLostCopy(){
  let rec=_sbLostMem;if(!rec){try{rec=JSON.parse(localStorage.getItem(SB_LOST_KEY)||'null');}catch(e){rec=null;}}
  const me=(_authUser&&_authUser.email)||'';
  if(!rec||!rec.vals||(rec.user&&me&&rec.user!==me))return null;
  return rec;
}
function sbDropLostCopy(){_sbLostMem=null;try{localStorage.removeItem(SB_LOST_KEY);}catch(e){}}
async function sbOfferLostCopy(){
  const rec=sbLostCopy();if(!rec||_sbLostOpen)return;_sbLostOpen=true;
  try{
    const r=await uiDialog({msg:'⚠ Auf diesem Gerät gab es Änderungen, die noch nicht gespeichert waren. Inzwischen hat jemand anderes gespeichert, darum gilt jetzt der Server-Stand.\n\nDeine lokale Kopie kannst du als Datei sichern und Einzelnes daraus nachtragen.',ok:'Lokale Kopie herunterladen',cancel:'Verwerfen'});
    if(r){dlJSON({...rec.vals,savedAt:rec.at,type:'team',v:2},'anliker_lokal_ungesichert_'+String(rec.at).slice(0,10)+'.json');sbDropLostCopy();}
    else if(await askConfirm('Lokale Kopie wirklich verwerfen? Die nicht gespeicherten Änderungen sind dann weg.',{ok:'Verwerfen',danger:true}))sbDropLostCopy();
  }finally{_sbLostOpen=false;}
}

async function sbPull(){
  if(!sbConnected||sbBusy)return;
  // Zuerst nur den Zeitstempel prüfen (klein), ganze Zeile nur bei Änderungen laden
  if(sbBase){
    const t=await sbFetch('audit_state?id=eq.1&select=updated_at');
    if(!Array.isArray(t)||!t.length||t[0].updated_at===sbBaseUpdatedAt)return;
  }
  if(sbBusy)return;
  sbBusy=true;
  try{
    const rows=await sbFetch('audit_state?id=eq.1&select=*');
    if(Array.isArray(rows)&&rows.length){
      const first=!sbBase;
      sbMergeRemote(rows[0]);
      if(first){setSyncState('saved');setTimeout(autoResumeExpired,500);setTimeout(sbOfferLostCopy,1500);}
    }else if(Array.isArray(rows)&&!sbBase){
      // Noch keine Daten auf dem Server: eigener Stand wird der erste
      sbBase={};sbBaseUpdatedAt=null;
    }
  }catch(ex){console.warn('sbPull:',ex);}
  sbBusy=false;
  if(sbPushAgain||sbHasPending()){sbPushAgain=false;sbPush();}
}

// Fehlende Datenbank-Spalten: was dort gespeichert würde, bleibt nur auf diesem Gerät
const SB_COL_LABELS={...MG_LABELS,data:'Baustellen',updated_by:'«zuletzt geändert von»'};
function sbMissingText(){return[...sbMissingCols].filter(f=>f!=='updated_by').map(f=>SB_COL_LABELS[f]||f).join(', ');}
function sbWarnMissing(){
  const t=sbMissingText();if(!t)return;
  console.warn('Supabase: fehlende Spalten in audit_state:',[...sbMissingCols]);
  if(!sbMissingWarned&&document.body.classList.contains('admin-mode')){sbMissingWarned=true;
    setTimeout(()=>showToast('⚠ Datenbank unvollständig – nur lokal gespeichert: '+t+'. Admin → Anleitung & SQL → Skript ausführen',8000),1500);}
}
// Hinweis, wenn jemand anderes etwas geändert hat
function sbNotifyRemote(changes,who,selBefore){
  const name=who&&who!==currentUser?who:'Jemand';
  if(who&&who===currentUser)return; // eigene Änderung von einem anderen Gerät
  const more=changes.length>1?` (+${changes.length-1} weitere)`:'';
  showToast(`☁ ${name}: ${changes[0]}${more}`,4500);
  if(selId&&selBefore!==null){
    const now=JSON.stringify(data.find(e=>e.id===selId)||null);
    if(now!==selBefore){
      const dp=document.getElementById('dp');
      const typing=dp&&dp.contains(document.activeElement)&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
      if(!typing&&data.some(e=>e.id===selId))selEntry(selId);
      setTimeout(()=>showToast(`⚠ Diese Baustelle wurde soeben von ${name} geändert`,4500),4600);
    }
  }
}

// Änderungsprotokoll (für Admins sichtbar, Tabelle audit_log)
async function sbWriteLog(lines){
  if(sbLogMissing||!lines||!lines.length)return;
  const summary=lines.slice(0,40).join('\n')+(lines.length>40?`\n… und ${lines.length-40} weitere`:'');
  const r=await sbFetch('audit_log',{method:'POST',body:JSON.stringify({user_name:currentUser||'',summary}),headers:{'Prefer':'return=minimal'}});
  if(r===null)sbLogMissing=true;
}

// Speicher-Status im Header
function setSyncState(state){sbSync.state=state;if(state==='saved')sbSync.at=Date.now();renderSyncState();}
function renderSyncState(){
  const dot=document.getElementById('sb-dot'),lbl=document.getElementById('sb-indicator-lbl'),box=document.getElementById('sb-indicator');
  const mob=document.getElementById('mob-sync');
  let txt,col,tip;
  // Drei Zustände klar trennen: mit dem Team abgeglichen · nur auf diesem Gerät gesichert · Speichern fehlgeschlagen
  const pend=(()=>{try{return sbConnected&&sbHasPending();}catch(e){return false;}})();
  if(sbLocalErr&&(!sbConnected||sbSync.state==='error'||pend)){txt='⚠ Speichern fehlgeschlagen';col='#F87171';tip='Weder auf diesem Gerät ('+sbLocalErr+') noch im Team gespeichert. Antippen = Sicherungsdatei herunterladen';}
  else if(!sbConnected){txt='Offline';col='#6B7280';tip='Keine Verbindung zur Datenbank – Änderungen nur auf diesem Gerät';}
  else if(sbSync.state==='saving'){txt='Speichert…';col='#FBBF24';tip='Änderungen werden gespeichert';}
  else if(sbSync.state==='error'){txt='💾 Nur auf diesem Gerät';col='#FBBF24';tip='Auf diesem Gerät gesichert, aber noch nicht im Team (keine Verbindung?) – neuer Versuch läuft automatisch. Antippen = jetzt erneut versuchen';}
  else if(sbSync.at){const s=Math.round((Date.now()-sbSync.at)/1000);txt='Im Team gespeichert ✓';col='#3ECF8E';tip='Mit dem Team abgeglichen '+(s<60?'vor '+s+' Sek.':new Date(sbSync.at).toLocaleTimeString('de-CH'))+(sbLocalErr?' · Achtung: Kopie auf diesem Gerät fehlgeschlagen ('+sbLocalErr+')':'');}
  else{txt='Live';col='#3ECF8E';tip='Live-Sync aktiv';}
  if(dot)dot.style.background=col;
  if(lbl){lbl.textContent=txt;lbl.style.color=col;}
  if(box)box.title=tip;
  if(mob){mob.textContent=txt;mob.style.color=col;mob.title=tip;}
}
function sbIndicatorClick(){
  if(sbLocalErr&&(!sbConnected||sbSync.state==='error'||sbHasPending())){sbRescueDownload();return;}
  if(sbConnected&&sbSync.state==='error'){sbPush();return;}
  if(document.body.classList.contains('admin-mode'))openSupabaseConfig();
  else showToast(document.getElementById('sb-indicator')?.title||'',3000);
}
setInterval(()=>{if(sbSync.state==='saved')renderSyncState();},15000);
window.addEventListener('online',()=>{if(sbConnected)sbPush();});
window.addEventListener('beforeunload',e=>{
  if(sbConnected&&(sbSync.state==='saving'||sbSync.state==='error'||saveT||sbHasPending())){e.preventDefault();e.returnValue='';}
});

