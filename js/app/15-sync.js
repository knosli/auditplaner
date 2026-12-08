// ═══ SUPABASE LIVE-SYNC ═══
const SB_URL_KEY='sb_url',SB_KEY_KEY='sb_key';
// Merkt pro Gerät, ob es lokale Änderungen gibt, die der Server noch nicht bestätigt hat, und auf welchem Server-Stand
// (updated_at) sie beruhen – damit ein Neustart (z.B. nach Arbeit ohne Netz) sie nicht mit dem Server-Stand überschreibt.
const SB_SYNC_KEY='anliker_sb_sync';
// Rettungskopie konnte nicht dauerhaft gesichert werden (Speicher voll): id der Kopie – solange bleibt die alte lokale Kopie samt Merker im Browser
let _sbHoldLocal=null;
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
let _sbRestoring=false;   // gerade eine Sicherung geladen (loadJSON): teilweise verworfene Übernahme deutlich melden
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
// Leerer Wert eines Datenfelds (Spalte vorhanden, aber SQL NULL = der Server hat «nichts»)
function sbEmptyOf(f){
  if(f==='auditTarget')return 0;if(f==='orsKey')return '';
  if(f==='deptMeta')return{customDepts:[],deptMeta:{}};
  if(f==='auditorMeta'||f==='auditorColors')return{};
  return[];
}
// Server-Zeile → Werte. Fehlende oder unlesbare Spalten bleiben undefined; vorhandene Spalte mit NULL = Leerwert (sbEmptyOf) –
// gleich beim Abrufen und bei der Antwort auf das Schreiben (Review v3.65 M1)
function sbParseRow(row){
  const o={};
  for(const f in SB_FIELDS){
    const v=row[f];
    if(v===undefined)continue;
    if(v===null){o[f]=sbEmptyOf(f);continue;}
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
  // Rettungskopie konnte nicht gesichert werden (Speicher knapp): die bisherige lokale Kopie bleibt, bis sie heruntergeladen oder verworfen ist
  if(_sbHoldLocal)return;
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
    // Versionsstempel der lokalen Kopie: die Feldliste im Merker gilt nur für genau diese Version (Review v3.65 M3)
    _sbLocalRev=Date.now().toString(36)+Math.random().toString(36).slice(2,6);localStorage.setItem(SB_REV_KEY,_sbLocalRev);
    // v3.67: Merker sofort zur neuen Version passend nachführen – sonst fehlt nach einem Neustart die genaue Liste der eigenen
    // Änderungen und fremde Server-Änderungen sähen wie verlorene eigene Arbeit aus (unnötige Frage «lokale Kopie»)
    if(sbBase&&sbPendingMem)sbSyncMark(true,sbDirtyInfo());
    if(sbLocalErr){sbLocalErr=null;renderSyncState();}
  }catch(e){
    // z.B. Browser-Speicher voll: nicht still schlucken – sichtbar machen (Anzeige oben, einmal ein Hinweis)
    const first=!sbLocalErr;sbLocalErr=String(e&&e.name==='QuotaExceededError'?'Browser-Speicher voll':(e&&e.message)||e);
    console.warn('saveLocal:',e);renderSyncState();
    if(first)showToast('⚠ Auf diesem Gerät konnte nicht gesichert werden ('+sbLocalErr+'). Anzeige oben antippen für eine Sicherungsdatei.',7000);
  }
}
let sbLocalErr=null;   // letzter Fehler beim Sichern im Browser (null = in Ordnung)
const SB_REV_KEY='anliker_local_rev';let _sbLocalRev=null;
function sbStoredRev(){try{return localStorage.getItem(SB_REV_KEY);}catch(e){return null;}}
// Sicherungsdatei der eigenen, lokalen Arbeit (z.B. wenn weder Gerät noch Team gespeichert haben)
function sbRescueDownload(){dlJSON({...backupVals(sbCollect()),tlog,savedAt:new Date().toISOString(),type:'team',v:2,note:'Lokale Kopie (noch nicht im Team gespeichert)'},'anliker_lokal_ungesichert_'+today()+'.json');}
// Eigene Daten von gefährlichen Zeichen befreien (siehe mgSafe in js/merge.js)
function sbSanitizeState(){
  for(const f in SB_FIELDS){const v=SB_FIELDS[f].get(),c=mgSafe(v);if(!mgEq(v,c))SB_FIELDS[f].set(c);}
}
// Daten-Schlüssel im Browser (werden beim Abmelden gelöscht)
const LOCAL_DATA_KEYS=[SB_SYNC_KEY,SB_REV_KEY,SK,'anliker_persons','anliker_berat_plan','anliker_pi_collectbox','anliker_temp_workers','anliker_aud_meta','auditorColors','anliker_depts','anliker_dept_meta','anliker_ors_key','anliker_audit_target'];
// Gibt es eigene Änderungen, die noch nicht auf dem Server sind?
function sbSyncInfo(){try{return JSON.parse(localStorage.getItem(SB_SYNC_KEY)||'null');}catch(e){return null;}}
let sbPendingMem=false;   // dasselbe im Arbeitsspeicher – gilt auch, wenn der Browser-Speicher voll ist und der Merker nicht geschrieben werden kann
function sbSyncMark(pending,dirty){
  sbPendingMem=!!pending;
  if(_sbHoldLocal)return;   // alte lokale Kopie samt Merker bleibt unverändert, bis die Rettung entschieden ist
  try{const prev=sbSyncInfo()||{};
    const o={at:sbBase?sbBaseUpdatedAt:(prev.at||null),url:sbUrl,user:(_authUser&&_authUser.email)||prev.user||'',pending:!!pending};
    // Zeitpunkt der ältesten offenen eigenen Änderung (für die Anzeige «Stand …» in der Rettungsabfrage)
    if(pending)o.t=prev.pending&&prev.t?prev.t:Date.now();
    // Spalten, die in der Datenbank fehlten: deren Daten liegen nur lokal (M1: wird die Spalte angelegt, ist sie zuerst NULL)
    const miss=sbBase?[...sbMissingCols]:prev.miss;if(Array.isArray(miss)&&miss.length)o.miss=miss;
    // Welche Listen/Einträge sind lokal geändert? (für die Rettungsabfrage nach einem Neustart; reine Nutzungszähler zählen nicht)
    // rev = Version der lokalen Kopie, zu der die Angabe gehört (M3)
    // v3.67: ohne Angabe nicht «unbekannt» schreiben: passt die bisherige Angabe noch zur gespeicherten Kopie, bleibt sie;
    // sonst (z.B. nach Abgleich mit neuem Server-Stand) neu bestimmen
    // (war nichts offen, entspricht die gespeicherte Kopie dem Server-Stand: noch keine geänderte Liste – günstig, save() ruft das bei jeder Änderung)
    if(pending&&!dirty&&sbBase)dirty=!prev.pending&&prev.at===sbBaseUpdatedAt?{fields:[],ids:{},rev:sbStoredRev()}
      :prev.pending&&Array.isArray(prev.fields)&&prev.rev&&prev.rev===sbStoredRev()?prev:sbDirtyInfo();
    if(pending&&dirty&&Array.isArray(dirty.fields)){o.fields=dirty.fields;if(dirty.ids)o.ids=dirty.ids;if(dirty.rev)o.rev=dirty.rev;}
    localStorage.setItem(SB_SYNC_KEY,JSON.stringify(o));
  }catch(e){}
}
// deptMeta ohne die anonyme Nutzungsstatistik (die allein ist keine «Arbeit», die gerettet werden müsste)
function sbNoUsage(f,v){if(f!=='deptMeta'||!v||!v.deptMeta||!v.deptMeta._usage)return v;const dm={...v.deptMeta};delete dm._usage;return{...v,deptMeta:dm};}
// Lokal geänderte Listen gegenüber dem Server-Stand; bei Listen mit ids zusätzlich die geänderten/neuen/gelöschten Einträge (M2)
function sbDirtyInfo(){
  if(!sbBase)return undefined;const cur=sbCollect(),ids={};
  const fields=Object.keys(cur).filter(f=>!sbMissingCols.has(f)&&!mgEq(sbNoUsage(f,cur[f]),sbNoUsage(f,sbBase[f])));
  fields.forEach(f=>{const l=cur[f],b=sbBase[f];
    if(Array.isArray(l)&&Array.isArray(b)&&mgHasIds(l)&&mgHasIds(b)){const B=new Map(b.map(x=>[String(x.id),x])),L=new Map(l.map(x=>[String(x.id),x]));
      ids[f]=[...new Set([...L.keys(),...B.keys()])].filter(id=>!mgEq(L.get(id),B.get(id)));}});
  return{fields,ids,rev:_sbLocalRev||sbStoredRev()};
}
function sbDirtyFields(){const d=sbDirtyInfo();return d&&d.fields;}
// Nach save()/saveNow() (verzögert, nicht bei jedem Tastendruck): geänderte Listen im Merker festhalten
function sbMarkDirty(){try{if(sbBase&&sbPendingMem)sbSyncMark(true,sbDirtyInfo());}catch(e){}}
// Lohnt sich die Rettungsabfrage? Nur wenn sich eine lokal geänderte Liste vom Server-Stand unterscheidet.
// Feldliste/Einträge nur verwenden, wenn sie zur gespeicherten lokalen Kopie gehören (rev), sonst alle Listen vergleichen.
// Listen mit ids: nur eigene Einträge zählen – ein zusätzlicher fremder Eintrag auf dem Server allein ist kein Verlust (M2).
function sbLostWorth(info,local,remote){
  const exact=!!(info&&Array.isArray(info.fields)&&info.rev&&info.rev===sbStoredRev());
  const fields=exact?info.fields:Object.keys(local);
  return fields.some(f=>{
    if(!(f in local)||remote[f]===undefined)return false;
    const l=sbNoUsage(f,local[f]),r=sbNoUsage(f,remote[f]);if(mgEq(l,r))return false;
    if(Array.isArray(l)&&Array.isArray(r)&&mgHasIds(l)&&mgHasIds(r)){
      const L=new Map(l.map(x=>[String(x.id),x])),R=new Map(r.map(x=>[String(x.id),x]));
      const ids=exact&&info.ids&&Array.isArray(info.ids[f])?info.ids[f]:null;
      if(ids)return ids.some(id=>!mgEq(L.get(String(id)),R.get(String(id))));
      return l.some(x=>!mgEq(x,R.get(String(x.id))));
    }
    return true;
  });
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
        written=sbAcceptWritten(vals,res);sbBaseUpdatedAt=res.updated_at;ok=true;_sbRestoring=false;break;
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

// ─── Admin-Vorgänge als EIN Datenbank-Vorgang (supabase/admin-funktionen.sql, ab v3.66) ───
// Sync kurz anhalten (kein eigenes Speichern dazwischen), Datenbank-Funktion aufrufen, ihre Antwortzeile wie einen Abruf übernehmen.
async function sbLock(ms=20000){const t0=Date.now();while(sbBusy){if(Date.now()-t0>ms)return false;await new Promise(r=>setTimeout(r,200));}sbBusy=true;clearTimeout(sbRetryT);return true;}
function sbUnlock(){sbBusy=false;if(sbPushAgain||sbHasPending()){sbPushAgain=false;sbPush();}}
// Rückgabe {row} | {missing:true} (Skript noch nicht ausgeführt) | {err:'AP_…' oder Text}
async function sbRpcRow(fn,args){
  const res=await sbFetch('rpc/'+fn,{method:'POST',body:JSON.stringify(args)});
  if(res&&typeof res==='object'&&!Array.isArray(res)&&'id' in res&&'updated_at' in res)return{row:res};
  if(sbLastStatus===404||/PGRST202|Could not find the function/i.test(sbLastErr||''))return{missing:true};
  let m='';try{m=JSON.parse(sbLastErr).message||'';}catch(e){m=sbLastErr||'';}
  return{err:m||(sbLastStatus?'Fehler '+sbLastStatus:'keine Verbindung')};
}
const SB_RPC_ERR={AP_NOT_ADMIN:'keine Admin-Berechtigung in der Datenbank',AP_NO_ROW:'Datenzeile fehlt in der Datenbank',AP_BAD_INPUT:'ungültige Angaben',
  AP_WISH_GONE:'der Wunsch ist auf dem Server nicht mehr vorhanden',AP_WISH_CHANGED:'der Wunsch wurde inzwischen geändert'};
function sbRpcErrText(e){return SB_RPC_ERR[e]||e;}
// Warten, bis eine Bedingung auf dem bestätigten Server-Stand (sbBase) erfüllt ist – z.B. «Ferien gespeichert».
// Rückgabe false bei Zeitüberschreitung oder wenn das Speichern fehlgeschlagen ist und nichts mehr läuft.
async function sbWaitSaved(cond,ms){
  const t0=Date.now();
  while(Date.now()-t0<ms){
    if(!sbBusy&&!saveT&&!sbPushAgain){try{if(cond())return true;}catch(e){}
      if(sbSync.state==='error'||!sbConnected)return false;
      if(!sbHasPending())return!!cond();}
    await new Promise(r=>setTimeout(r,250));
  }
  try{return!!cond();}catch(e){return false;}
}
// Nach erfolgreichem Schreiben: Vergleichsbasis = was der Server WIRKLICH gespeichert hat (Antwortzeile), nicht das Gesendete.
// Der Admin-Schutz in der Datenbank (admin-schutz.sql) kann einzelne Felder auf dem alten Stand lassen: solche Felder werden
// lokal zurückgenommen (3-Wege: eigene Änderungen, die während der Anfrage dazukamen, bleiben offen). Rückgabe: tatsächlicher Stand.
function sbAcceptWritten(vals,row){
  // Spalte vorhanden, aber leer (SQL NULL) ≠ Spalte fehlt: sbParseRow liefert dann den Leerwert des Felds (auch für deptMeta)
  const srv=sbParseRow(row||{}),actual={...vals},kept=[];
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
    // Backup laden (H5): wurde nur ein Teil übernommen, deutlich melden
    if(_sbRestoring){_sbRestoring=false;uiDialog({msg:'⚠ Die Sicherung wurde NICHT vollständig übernommen: Der Server hat '+names.join(', ')+' verworfen (keine Admin-Berechtigung).\n\nDen vorherigen Stand gibt es unter Admin → Verlauf & Wiederherstellen.',ok:'OK',cancel:'Schliessen'});}
    else showToast('⚠ Nicht gespeichert (keine Berechtigung): '+names.join(', ')+' – wieder auf dem Stand des Servers',7000);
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
  // Review v3.65 H2: auch ohne bekannten Server-Stand (at=null, z.B. erste Änderung offline) ist offene Arbeit kein Beleg fürs Verwerfen →
  // weiterarbeiten nur bei genau demselben Server-Stand, sonst Rettungskopie
  const mineHere=!!(info&&info.pending&&info.url===sbUrl&&(!info.user||!me||info.user===me));
  const resume=mineHere&&!!info.at&&info.at===row.updated_at,lostCopy=mineHere&&!resume&&sbLostWorth(info,local,remote)?mgClone(local):null;
  const next=first?(resume?{...remote,...local}:{...local,...remote}):mgMergeAll(sbBase,local,remote);
  // M1: Spalte, die beim letzten Mal in der Datenbank fehlte und jetzt NULL ist (gerade angelegt): lokale Daten weiterführen (werden gespeichert)
  if(first&&info&&Array.isArray(info.miss))info.miss.forEach(f=>{if(row[f]===null&&f in local)next[f]=local[f];});
  const changes=first?[]:mgDescribe(sbBase,remote);
  const selBefore=selId?JSON.stringify(data.find(e=>e.id===selId)||null):null;
  // H1: Rettungskopie dauerhaft sichern, BEVOR der Server-Stand die lokale Kopie überschreibt. Geht das nicht (Speicher voll),
  // bleibt die bisherige lokale Kopie samt Merker im Browser (_sbHoldLocal), bis sie heruntergeladen oder verworfen ist.
  if(lostCopy){const rec=sbKeepLostCopy(lostCopy,info.user||me,info.t);
    if(!rec.saved){_sbHoldLocal=rec.id;console.warn('Rettungskopie nur im Arbeitsspeicher – lokale Kopie bleibt unverändert');}}
  sbBase=mgClone(remote);sbBaseUpdatedAt=row.updated_at;
  sbApply(next);
  sbRefreshUI();
  sbSyncMark(sbHasPending());
  if(changes.length)sbNotifyRemote(changes,row.updated_by,selBefore);
  if(resume)showToast('☁ Nicht gespeicherte Änderungen von diesem Gerät werden jetzt gespeichert',4000);
}
// Lokale Kopie, die der Server-Stand ersetzt hat: bleibt gespeichert, bis sie heruntergeladen oder ausdrücklich verworfen wurde
// (auch über ein Neuladen hinweg). Review v3.65 H3: mehrere Kopien nebeneinander (Liste), jede mit Datenbank, Konto und eigener id;
// angeboten nur dem Konto, dem sie gehört (positiver Vergleich), entfernt wird nur die gewählte.
const SB_LOST_KEY='anliker_lost_copy';let _sbLostMem=[],_sbLostOpen=false;
function sbLostStored(){
  let a;try{a=JSON.parse(localStorage.getItem(SB_LOST_KEY)||'null');}catch(e){a=null;}
  if(a&&!Array.isArray(a))a=a.vals?[{...a,id:a.id||'alt'}]:[];   // Format bis v3.65: ein einzelner Eintrag
  return Array.isArray(a)?a.filter(r=>r&&r.vals):[];
}
function sbKeepLostCopy(vals,user,t){
  const rec={id:Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,7),at:new Date(t||Date.now()).toISOString(),url:sbUrl,user:user||'',vals:backupVals(vals)};
  try{localStorage.setItem(SB_LOST_KEY,JSON.stringify([...sbLostStored(),rec]));rec.saved=true;}
  catch(e){console.warn('Lokale Kopie nur im Arbeitsspeicher:',e);rec.saved=false;}
  _sbLostMem.push(rec);
  return rec;
}
// Kopien des angemeldeten Kontos (gleiche Datenbank). Ohne Eigentümer (sehr alte Kopie): nur für Admins.
function sbLostCopies(){
  const me=(_authUser&&_authUser.email)||'',admin=document.body.classList.contains('admin-mode');
  const all=[..._sbLostMem],seen=new Set(all.map(r=>r.id));sbLostStored().forEach(r=>{if(!seen.has(r.id))all.push(r);});
  return all.filter(r=>(!r.url||r.url===sbUrl)&&(r.user?(!!me&&r.user===me):admin));
}
function sbLostCopy(){return sbLostCopies()[0]||null;}
function sbDropLostCopy(id){
  _sbLostMem=_sbLostMem.filter(r=>r.id!==id);
  try{const rest=sbLostStored().filter(r=>r.id!==id);if(rest.length)localStorage.setItem(SB_LOST_KEY,JSON.stringify(rest));else localStorage.removeItem(SB_LOST_KEY);}catch(e){}
  if(_sbHoldLocal&&_sbHoldLocal===id){_sbHoldLocal=null;saveLocal();sbSyncMark(sbHasPending());}
}
// Alle Kopien des Kontos nacheinander anbieten. Rückgabe: true = keine offene Kopie mehr, die nur im Arbeitsspeicher liegt.
async function sbOfferLostCopy(){
  if(_sbLostOpen)return!_sbHoldLocal;_sbLostOpen=true;
  try{
    for(const rec of sbLostCopies()){
      const only=rec.saved===false;
      const r=await uiDialog({msg:'⚠ Auf diesem Gerät gab es Änderungen, die noch nicht gespeichert waren (Stand '+new Date(rec.at).toLocaleString('de-CH')+'). Inzwischen hat jemand anderes gespeichert, darum gilt jetzt der Server-Stand.\n\nDeine lokale Kopie kannst du als Datei sichern und Einzelnes daraus nachtragen.'
        +(only?'\n\nAchtung: Der Browser-Speicher ist voll – die Kopie liegt nur im Arbeitsspeicher. Bitte jetzt herunterladen.':''),ok:'Lokale Kopie herunterladen',cancel:'Verwerfen'});
      if(r){dlJSON({...rec.vals,savedAt:rec.at,type:'team',v:2},'anliker_lokal_ungesichert_'+String(rec.at).slice(0,10)+'.json');sbDropLostCopy(rec.id);}
      else if(await askConfirm('Lokale Kopie wirklich verwerfen? Die nicht gespeicherten Änderungen sind dann weg.',{ok:'Verwerfen',danger:true}))sbDropLostCopy(rec.id);
    }
  }finally{_sbLostOpen=false;}
  return!_sbHoldLocal;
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
  if(_sbHoldLocal||(sbConnected&&(sbSync.state==='saving'||sbSync.state==='error'||saveT||sbHasPending()))){e.preventDefault();e.returnValue='';}
});
// Review v3.65 M3: verzögerte lokale Sicherung sofort nachholen, wenn die App in den Hintergrund geht oder geschlossen wird
function sbFlushLocal(){if(saveT){clearTimeout(saveT);saveT=null;saveLocal();sbMarkDirty();try{sbPush();}catch(e){}}}
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')sbFlushLocal();});
window.addEventListener('pagehide',sbFlushLocal);

