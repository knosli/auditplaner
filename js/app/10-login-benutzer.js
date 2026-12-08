// ═══ AUTH ═══
const ADMIN_EMAILS=['matthias.knotz@anliker.ch']; // weitere Admins hinzufügen
const ADMIN_EMAIL=ADMIN_EMAILS[0]; // Rückwärtskompatibilität
let sbAuth=null;
let _authUser=null;

async function initAuth(){
  // Init Supabase client with auth
  const {url,key}=sbCfg();
  try{
    sbAuth=window.supabase.createClient(url,key);
    // Check existing session
    const {data:{session}}=await sbAuth.auth.getSession();
    if(session){
      await onAuthSuccess(session.user);
    } else {
      showLoginModal();
    }
    // Listen for auth changes
    sbAuth.auth.onAuthStateChange(async(event,session)=>{
      if(event==='SIGNED_IN'&&session){
        await onAuthSuccess(session.user);
      } else if(event==='SIGNED_OUT'){
        showLoginModal();
      }
    });
  }catch(e){
    console.warn('Auth init failed:',e);
    showLoginModal();
  }
}

function showLoginModal(){
  document.getElementById('login-bg').style.display='flex';
  document.getElementById('app').style.display='none';
  document.getElementById('hdr').style.display='none';
  setTimeout(()=>document.getElementById('login-email').focus(),300);
}

let _mapInited=false;
function hideLoginModal(){
  document.getElementById('login-bg').style.display='none';
  document.getElementById('app').style.display='flex';
  document.getElementById('hdr').style.display='flex';
  if(!_mapInited){
    _mapInited=true;
    initMap();
  }
  setTimeout(()=>{
    if(typeof map!=='undefined'&&map)map.invalidateSize(true);
  },200);
  // Anleitung öffnet sich nicht mehr automatisch - nur noch über den ❓-Button in der Kopfzeile
}

async function onAuthSuccess(user){
  _authUser=user;
  const meta=user.user_metadata||{};
  const displayName=mgSafe(meta.display_name||meta.full_name||user.email.split('@')[0]);
  // Check if must change password
  if(meta.must_change_password){
    document.getElementById('login-bg').style.display='flex';
    document.getElementById('app').style.display='none';
    document.getElementById('hdr').style.display='none';
    document.getElementById('login-form').style.display='none';
    document.getElementById('changepw-form').style.display='block';
    return;
  }
  // Set currentUser from display name - match to auditors list
  const matched=matchAuditorName(displayName)||displayName;
  currentUser=matched;
  localStorage.setItem(USER_KEY,matched);
  // Set admin if email matches
  let isAdmin=ADMIN_EMAILS.includes(user.email.toLowerCase());
  if(isAdmin){
    document.body.classList.add('admin-mode');
    localStorage.setItem('anliker_admin','1');
  } else {
    document.body.classList.remove('admin-mode');
    localStorage.removeItem('anliker_admin');
  }
  // Load auditorMeta from Supabase before checking role
  try{
    const d=await sbFetch('audit_state?select=auditorMeta&limit=1');
    if(Array.isArray(d)&&d[0]?.auditorMeta){try{auditorMeta=JSON.parse(d[0].auditorMeta);localStorage.setItem('anliker_aud_meta',JSON.stringify(auditorMeta));}catch(e){}}
  }catch(e){}
  // Admins können zusätzlich in Supabase (Tabelle app_admins) hinterlegt werden
  if(!isAdmin){
    const r=await sbFetch('rpc/is_app_admin',{method:'POST',body:'{}'});
    if(r===true){isAdmin=true;document.body.classList.add('admin-mode');localStorage.setItem('anliker_admin','1');}
  }
  // Check secondary/full admin from auditorMeta
  const meta2=auditorMeta[matched]||{};
  // Voll-Admin nur über ADMIN_EMAILS oder die Datenbank-Liste app_admins (siehe oben);
  // ein alter Eintrag «fullAdmin» in den Auditor-Angaben wird ignoriert (dort änderbar für alle).
  const isSecondaryAdmin=!isAdmin&&meta2.secondaryAdmin===true;
  if(isAdmin){
    document.body.classList.remove('secondary-admin');
    localStorage.removeItem('anliker_sec_admin');
  } else if(isSecondaryAdmin){
    document.body.classList.add('secondary-admin');
    document.body.classList.remove('admin-mode');
    localStorage.setItem('anliker_sec_admin','1');
    localStorage.removeItem('anliker_admin');
  } else if(!isAdmin){
    document.body.classList.remove('secondary-admin','admin-mode');
    localStorage.removeItem('anliker_sec_admin');
    localStorage.removeItem('anliker_admin');
  }
  hideLoginModal();
  updateUserUI();updateAdminUI();prefillAuditor();
  // Wait for map to be ready, then load Supabase data
  setTimeout(async()=>{
    await sbInit();
    renderAll();
    renderMarkers();
    ekRemind();
  },500);
  showToast('👤 Angemeldet als '+matched,2500);
}

async function doLogin(){
  const email=document.getElementById('login-email').value.trim();
  const pw=document.getElementById('login-pw').value;
  const errEl=document.getElementById('login-err');
  const btn=document.getElementById('login-btn');
  if(!email||!pw){errEl.textContent='E-Mail und Passwort erforderlich';errEl.style.display='block';return;}
  btn.textContent='…';btn.disabled=true;errEl.style.display='none';
  try{
    // Wait for supabase to be ready
    let tries=0;
    while(!window.supabase&&tries<20){await new Promise(r=>setTimeout(r,200));tries++;}
    if(!window.supabase){throw new Error('Verbindung nicht möglich – bitte Seite neu laden');}
    if(!sbAuth){
      const {url,key}=sbCfg();
      sbAuth=window.supabase.createClient(url,key);
    }
    const {error}=await sbAuth.auth.signInWithPassword({email,password:pw});
    if(error)throw error;
  }catch(e){
    btn.textContent='Anmelden';btn.disabled=false;
    errEl.textContent=e.message==='Invalid login credentials'?'E-Mail oder Passwort falsch':e.message;
    errEl.style.display='block';
  }
}

async function doChangePw(){
  const pw1=document.getElementById('new-pw1').value;
  const pw2=document.getElementById('new-pw2').value;
  const errEl=document.getElementById('changepw-err');
  if(pw1.length<8){errEl.textContent='Passwort muss mindestens 8 Zeichen haben';errEl.style.display='block';return;}
  if(pw1!==pw2){errEl.textContent='Passwörter stimmen nicht überein';errEl.style.display='block';return;}
  errEl.style.display='none';
  try{
    const {error}=await sbAuth.auth.updateUser({password:pw1,data:{must_change_password:false}});
    if(error)throw error;
    document.getElementById('changepw-form').style.display='none';
    document.getElementById('login-form').style.display='block';
    const {data:{session}}=await sbAuth.auth.getSession();
    if(session)await onAuthSuccess(session.user);
  }catch(e){
    errEl.textContent=e.message;errEl.style.display='block';
  }
}

async function doLogout(){
  if(!await askConfirm('Wirklich abmelden?',{ok:'Abmelden'}))return;
  // Auch OHNE Verbindung prüfen: lokale, noch nicht bestätigte Änderungen (Merker anliker_sb_sync bzw. Speichern läuft)
  const offlinePending=!sbConnected&&(!!saveT||sbPendingMem||!!sbLocalErr||!!(sbSyncInfo()||{}).pending);
  if(offlinePending||(sbConnected&&(saveT||sbHasPending()||sbSync.state==='error'))){
    if(sbConnected){saveNow();await new Promise(r=>setTimeout(r,1500));}else if(saveT){clearTimeout(saveT);saveT=null;saveLocal();}
    if(offlinePending||sbHasPending()||(sbLocalErr&&sbPendingMem)){
      // Rettung: Sicherungsdatei anbieten, bevor die lokale Kopie beim Abmelden gelöscht wird
      const r=await uiDialog({msg:'Einige Änderungen sind noch nicht im Team gespeichert (keine Verbindung?). Beim Abmelden werden sie von diesem Gerät gelöscht.'+String.fromCharCode(10,10)+'Tipp: Erst eine Sicherungsdatei herunterladen und dem Admin geben, oder angemeldet bleiben, bis die Verbindung wieder da ist.',ok:'Trotzdem abmelden',cancel:'Angemeldet bleiben',extra:'💾 Sicherungsdatei',danger:true});
      if(r==='extra'){sbRescueDownload();return;}
      if(!r)return;
    }
  }
  // Review v3.65 H3: offene Rettungskopien dieses Kontos vor dem Abmelden anbieten; eine, die nur im Arbeitsspeicher liegt
  // (Speicher voll), muss heruntergeladen oder ausdrücklich verworfen werden – sonst nicht abmelden
  if(sbLostCopies().length&&!await sbOfferLostCopy()){showToast('⚠ Abmelden abgebrochen: Die lokale Kopie ist noch nicht gesichert',5000);return;}
  const onlyLocal=sbMissingText();
  if(onlyLocal&&!await askConfirm(`Achtung: In der Datenbank fehlen Spalten. Diese Daten liegen nur auf diesem Gerät und werden beim Abmelden gelöscht:
${onlyLocal}

Zuerst Admin → Anleitung & SQL → Skript ausführen lassen. Trotzdem abmelden?`,{ok:'Trotzdem abmelden',danger:true}))return;
  document.getElementById('app').style.display='none';
  document.getElementById('hdr').style.display='none';
  if(sbAuth)await sbAuth.auth.signOut();
  // Daten nicht auf dem Gerät zurücklassen (nach dem nächsten Login kommen sie vom Server)
  try{LOCAL_DATA_KEYS.forEach(k=>localStorage.removeItem(k));}catch(e){}
  try{sessionStorage.removeItem('ap_tg_last');tgLastApply=null;}catch(e){}
  currentUser='';localStorage.removeItem(USER_KEY);
  localStorage.removeItem('anliker_admin');localStorage.removeItem('anliker_sec_admin');
  location.reload();
}

// ═══ PRESENCE (Online-Anzeige) ═══
let _presenceTimer=null;

async function presencePing(){
  if(!sbConnected||!currentUser)return;
  await sbFetch('presence',{method:'POST',
    body:JSON.stringify({id:currentUser,user:currentUser,seen_at:new Date().toISOString()}),
    headers:{'Prefer':'resolution=merge-duplicates'}});
}

async function presencePull(){
  if(!sbConnected)return;
  const rows=await sbFetch('presence?select=*');
  if(!rows)return;
  const now=Date.now();
  const online=rows.filter(r=>{
    const age=(now-new Date(r.seen_at).getTime())/1000;
    return age<120; // online if seen in last 2 minutes
  });
  renderPresence(online);
}

function renderPresence(online){
  const bar=document.getElementById('presence-bar');
  if(!bar)return;
  if(!online.length){bar.innerHTML='';return;}
  online=online.map(r=>({...r,user:mgSafe(String(r.user||''))}));
  bar.innerHTML=online.map(r=>{
    const isMe=r.user===currentUser;
    const col=aC(r.user);
    const ini=r.user.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
    return`<div title="${r.user}${isMe?' (Du)':' (Online)'}" style="width:22px;height:22px;border-radius:50%;background:${col};display:flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;color:#fff;border:2px solid ${isMe?'#fff':'rgba(255,255,255,.4)'}">
      ${ini}
    </div>`;
  }).join('');
}

function startPresence(){
  if(_presenceTimer)clearInterval(_presenceTimer);
  presencePing();
  presencePull();
  _presenceTimer=setInterval(()=>{presencePing();presencePull();},30000);
}

// ═══ USER MANAGEMENT ═══
const USER_KEY='anliker_current_user';
let currentUser=localStorage.getItem(USER_KEY)||'';
// Anmeldename → Auditor-Name. Tolerant: Gross/Klein, Akzente, Punkt/Unterstrich/Bindestrich statt Leerzeichen
// (z.B. «matthias.knotz» aus der E-Mail = «Matthias Knotz»), danach Login-Aliase. Kein Treffer → ''.
function audNameKey(s){return String(s||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/[._\-\s]+/g,' ').trim();}
function matchAuditorName(name){
  const k=audNameKey(name);if(!k)return'';
  return auditors.find(a=>audNameKey(a)===k)||auditors.find(a=>((auditorMeta[a]||{}).loginAliases||[]).some(x=>audNameKey(x)===k))||'';
}
// Nach dem Laden der Server-Daten: passt der Anmeldename noch nicht zu einem Auditor, erneut zuordnen
// (beim Anmelden ist die Auditor-Liste evtl. noch die lokale/alte).
function rematchCurrentUser(){
  if(!currentUser||auditors.includes(currentUser))return false;
  const m=matchAuditorName(currentUser);if(!m)return false;
  currentUser=m;try{localStorage.setItem(USER_KEY,m);}catch(e){}
  return true;
}

function updateUserUI(){
  const nameEl=document.getElementById('current-user-name');
  const avatarEl=document.getElementById('current-user-avatar');
  {const mu=document.getElementById('mob-user');if(mu)mu.textContent=currentUser||'';}
  if(!nameEl||!avatarEl)return;
  if(currentUser){
    nameEl.textContent=currentUser.split(' ').pop(); // Last name only in header
    const initials=currentUser.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
    avatarEl.textContent=initials;
    avatarEl.style.background=aC(currentUser);
  } else {
    nameEl.textContent='Benutzer wählen';
    avatarEl.textContent='?';
    avatarEl.style.background='#6B7280';
  }
}





function prefillAuditor(){
  if(!currentUser)return;
  ['aud-pick','cal-aud','mp-aud','fer-aud','pa-aud'].forEach(id=>{
    const el=document.getElementById(id);
    if(el&&el.querySelector(`option[value="${currentUser}"]`)){el.value=currentUser;}
    else if(el){[...el.options].forEach(o=>{if(o.text===currentUser)el.value=o.value;});}
  });
  // Also set mp-aud when it gets built
}

// ═══ DEPT MANAGEMENT ═══
function openDeptManager(){
  renderDeptList();
  document.getElementById('dept-bg').style.display='flex';
  setTimeout(()=>document.getElementById('dept-new').focus(),100);
}
function addDept(){
  const v=document.getElementById('dept-new').value.trim();
  if(!v)return;
  if(!customDepts.includes(v)){customDepts.push(v);customDepts.sort();saveDepts();}
  document.getElementById('dept-new').value='';
  renderDeptList();
  // Update all dept dropdowns
  const dsel=document.getElementById('f-dept');
  if(dsel)buildDF();
  showToast('✓ Abteilung hinzugefügt');
}
function removeDept(dept){
  const used=data.filter(e=>deptParts(e.dept).includes(dept)).length;
  if(used){showToast(`«${dept}» wird von ${used} Baustelle(n) verwendet – umbenennen oder dort ändern, dann löschen`,4500);return;}
  undoPoint(`Abteilung «${dept}» gelöscht`,()=>{renderDeptList();buildDF();renderAuditors();});
  customDepts=customDepts.filter(d=>d!==dept);delete deptMeta[dept];
  saveDepts();renderDeptList();buildDF();renderAuditors();
}
// Umbenennen zieht alle Baustellen mit; Umbenennen auf einen bestehenden Namen = zusammenführen
async function renameDept(oldD,newD){
  newD=(newD||'').trim();
  if(!newD||newD===oldD)return;
  const exists=getAllDepts().includes(newD);
  if(exists&&!await askConfirm(`«${newD}» existiert bereits. «${oldD}» damit zusammenführen?`,{ok:'Zusammenführen'})){renderDeptList();return;}
  let n=0;
  data.forEach(e=>{const p=deptParts(e.dept);if(p.includes(oldD)){e.dept=[...new Set(p.map(x=>x===oldD?newD:x))].join(' + ');n++;}});
  customDepts=[...new Set(customDepts.map(d=>d===oldD?newD:d))].sort();
  if(deptMeta[oldD]){deptMeta[newD]=Object.assign({},deptMeta[oldD],deptMeta[newD]||{});delete deptMeta[oldD];}
  if(deptMeta._abtMap)Object.keys(deptMeta._abtMap).forEach(k=>{if(deptMeta._abtMap[k]===oldD)deptMeta._abtMap[k]=newD;});
  saveDepts();buildDF();renderDeptList();renderAll();
  showToast(`✓ «${oldD}» → «${newD}» (${n} Baustellen angepasst)`,3000);
}
function setDeptMA(dept,val){
  const yr=document.getElementById('dept-ma-year')?.value||String(new Date().getFullYear());
  deptMeta[dept]=deptMeta[dept]||{};deptMeta[dept].ma=deptMeta[dept].ma||{};
  const v=parseInt(val);
  if(isNaN(v)||v<=0)delete deptMeta[dept].ma[yr];else deptMeta[dept].ma[yr]=v;
  saveDepts();
}
// Abteilung einer Person aus dem Personen-Register: exakter Name (ohne Gross/Klein) oder manuelle
// Zuordnung (deptMeta._abtMap), gepflegt in "Abteilungen verwalten".
function mapPersonAbt(abt){
  if(!abt)return null;
  const a=abt.trim().toLowerCase();
  const d=getAllDepts().find(x=>x.toLowerCase()===a);if(d)return d;
  const m=(deptMeta._abtMap||{})[abt.trim()];return m||null;
}
function unmappedPersonAbts(){
  const vals=[...new Set((typeof persons!=='undefined'?persons:[]).map(p=>(p.abt||'').trim()).filter(Boolean))];
  return vals.filter(v=>!getAllDepts().some(d=>d.toLowerCase()===v.toLowerCase())).sort();
}

// ═══ FIXIERTE FUSSZEILE IN FENSTERN ═══
// In langen Fenstern bleibt die Button-Leiste (Speichern/Schliessen/Übernehmen …) am unteren Rand
// sichtbar, auch beim Scrollen. Erkennt pro Fenster automatisch die letzte reine Button-Leiste.
function _isBtnBar(x){
  if(!x||!x.children.length)return false;
  return[...x.children].every(ch=>ch.tagName==='BUTTON'||((ch.tagName==='DIV'||ch.tagName==='SPAN')&&ch.children.length&&[...ch.children].every(g=>g.tagName==='BUTTON')));
}
function stickFooter(box){
  if(!box||box.dataset.stickyDone)return;
  let f=box.lastElementChild,guard=0;
  while(f&&!_isBtnBar(f)&&f.lastElementChild&&guard++<4)f=f.lastElementChild;
  if(!_isBtnBar(f))return;
  const cs=getComputedStyle(box);
  const pad=parseFloat(cs.paddingLeft)||20,padT=parseFloat(cs.paddingTop)||pad,padB=parseFloat(cs.paddingBottom)||pad;
  if(f.parentElement===box){
    // Aufteilen: Inhalt scrollt in eigenem Bereich, Button-Leiste steht fest darunter -> kann nie Inhalt verdecken
    const body=document.createElement('div');
    body.style.cssText=`flex:1;min-height:0;overflow-y:auto;padding:${padT}px ${pad}px 10px`;
    [...box.childNodes].forEach(n=>{if(n!==f)body.appendChild(n);});
    box.insertBefore(body,f);
    Object.assign(box.style,{display:'flex',flexDirection:'column',overflow:'hidden',padding:'0',maxHeight:box.style.maxHeight||'90vh'});
    Object.assign(f.style,{flexShrink:'0',margin:'0',padding:`12px ${pad}px 14px`,borderTop:'1px solid var(--bd)',background:'var(--sf)'});
  }else{
    // Button-Leiste liegt tiefer (z.B. in einer Vorschau): unten anheften
    if(cs.overflowY!=='auto'&&cs.overflowY!=='scroll'){box.style.maxHeight=box.style.maxHeight||'90vh';box.style.overflowY='auto';}
    Object.assign(f.style,{position:'sticky',bottom:'0',zIndex:'6',background:'var(--sf)',
      marginLeft:(-pad)+'px',marginRight:(-pad)+'px',marginBottom:(-padB)+'px',
      paddingLeft:pad+'px',paddingRight:pad+'px',paddingTop:'12px',paddingBottom:'14px',
      borderTop:'1px solid var(--bd)',boxShadow:'0 -8px 12px -10px rgba(0,0,0,.35)'});
  }
  box.dataset.stickyDone='1';
}
function initStickyFooters(){
  ['aud-admin-bg','pi-bg','pisb-bg','rpe-bg','tw-bg','dept-bg','rpt-bg','guide-bg'].forEach(id=>{
    const ov=document.getElementById(id);if(ov)stickFooter(ov.firstElementChild);
  });
  document.querySelectorAll('.mbg > .modal').forEach(stickFooter);
}
document.addEventListener('DOMContentLoaded',()=>setTimeout(initStickyFooters,300));
