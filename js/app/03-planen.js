// ═══ ROUTE / PLAN ═══
let multiPlanMode=false;

let multiAuditMode=false;

function toggleMultiAudit(){
  if(multiAuditMode){
    multiAuditMode=false;planned.clear();
    const btn=document.getElementById('mabtn');
    if(btn){btn.innerHTML='<i class="ti ti-checks"></i> Mehrfach auditieren';btn.style.background='var(--sf2)';btn.style.color='var(--tx)';}
    document.getElementById('ma-bar').style.display='none';
    renderKW();return;
  }
  multiAuditMode=true;planned.clear();
  const btn=document.getElementById('mabtn');
  if(btn){btn.innerHTML='✕ Beenden';btn.style.background='#EF4444';btn.style.color='#fff';}
  // Show audit bar
  const bar=document.getElementById('ma-bar');
  if(bar) bar.style.display='flex';
  // Populate auditor after render
  setTimeout(()=>{
    const sel=document.getElementById('ma-aud');
    if(sel){
      sel.innerHTML='<option value="">— Auditor —</option>'+auditors.map(a=>`<option value="${a}"${a===currentUser?' selected':''}>${a}</option>`).join('');
      if(currentUser)sel.value=currentUser;
    }
  },50);
  renderKW();
  // Populate auditor AFTER renderKW (which might reset the bar)
  setTimeout(()=>{
    const sel=document.getElementById('ma-aud');
    if(sel){
      sel.innerHTML='<option value="">— Auditor —</option>'+auditors.map(a=>`<option value="${a}"${a===currentUser?' selected':''}>${a}</option>`).join('');
      if(currentUser)sel.value=currentUser;
    }
  },100);
  showToast('✅ Geplante Baustellen anklicken → «Alle auditiert»',3000);
}

function toggleKWAuditSel(bsId){
  if(planned.has(bsId))planned.delete(bsId);
  else planned.add(bsId);
  const cnt=document.getElementById('ma-count');
  if(cnt)cnt.textContent=planned.size+' ausgewählt';
  renderKW();
}

function applyMultiAudit(){
  if(!planned.size){showToast('Keine Baustellen ausgewählt');return;}
  const aud=document.getElementById('ma-aud').value;
  if(!aud){showToast('Bitte Auditor wählen');return;}
  let count=0;
  planned.forEach(id=>{
    const e=data.find(x=>x.id===+id);if(!e)return;
    // Use the plan date for this baustelle
    const plan=plans.find(p=>p.bsId===+id);
    const dt=plan?plan.date:today();
    e.lastAudit=dt;e.lastKW=dateToKW(dt);e.auditor=aud;
    if(!e.auditHistory)e.auditHistory=[];
    if(!e.auditHistory.some(h=>h.date===dt&&h.auditor===aud))
      e.auditHistory.push({date:dt,kw:dateToKW(dt),auditor:aud});usageWF('audit:multi');
    plans=plans.filter(p=>!(p.bsId===+id&&p.date<=dt));
    log('Auditiert ✓',e.name,'#10B981',aud);
    count++;
  });
  saveNow();
  multiAuditMode=false;planned.clear();
  const btn=document.getElementById('mabtn');
  if(btn){btn.innerHTML='<i class="ti ti-checks"></i> Mehrfach auditieren';btn.style.background='var(--sf2)';btn.style.color='var(--tx)';}
  document.getElementById('ma-bar').style.display='none';
  renderAll();renderKW();
  showToast(`✅ ${count} Baustellen auditiert – ${aud}`,4000);
}

function toggleMultiPlan(){
  // Activate multi-plan mode
  if(multiPlanMode){clearPlanMode();return;}
  // Deactivate route mode if active
  if(planMode){planMode=false;document.getElementById('rbtn').textContent='Route';document.getElementById('rbtn').className='hb';}
  multiPlanMode=true;planned.clear();
  const btn=document.getElementById('mpbtn');
  btn.textContent='✕ Planen beenden';btn.className='hb act';
  // Show planbar with mp-controls
  document.getElementById('planbar').style.display='flex';
  document.getElementById('mp-controls').style.display='flex';
  document.querySelectorAll('.route-only').forEach(el=>el.style.display='none');
  // Set default date to tomorrow
  const tom=new Date();tom.setDate(tom.getDate()+1);
  const ds=tom.getFullYear()+'-'+String(tom.getMonth()+1).padStart(2,'0')+'-'+String(tom.getDate()).padStart(2,'0');
  document.getElementById('mp-date').value=ds;
  document.getElementById('mp-kw').value=dateToKW(today());
  document.getElementById('mp-kw').style.display='none';
  document.getElementById('mp-date').style.display='block';
  // Reset radio to date mode
  const dateRadio=document.querySelector('[name=mp-mode][value=date]');
  if(dateRadio){dateRadio.checked=true;}
  // Populate auditor dropdown
  const sel=document.getElementById('mp-aud');
  sel.innerHTML='<option value="">— Auditor —</option>'+auditors.map(a=>`<option>${a}</option>`).join('');
  if(currentUser)[...sel.options].forEach(o=>{if(o.text===currentUser)sel.value=o.text;});
  updPB();renderMarkers();renderList();
  showToast('📅 Baustellen auswählen dann Datum & Auditor setzen',3000);
}

function clearPlanMode(){
  planMode=false;multiPlanMode=false;multiAuditMode=false;planned.clear();
  document.getElementById('planbar').style.display='none';
  document.getElementById('mp-controls').style.display='none';
  const mac=document.getElementById('ma-controls');if(mac)mac.style.display='none';
  document.querySelectorAll('.route-only').forEach(el=>el.style.display='');
  const rb=document.getElementById('rbtn');if(rb){rb.innerHTML='<i class="ti ti-route"></i> Route';rb.className='hb';}
  const mb=document.getElementById('mpbtn');if(mb){mb.innerHTML='<i class="ti ti-calendar-plus"></i> Planen';mb.className='hb';}
  const mab=document.getElementById('mabtn');if(mab){mab.innerHTML='<i class="ti ti-check"></i> Auditieren';mab.className='hb';}
  renderMarkers();renderList();
}

function setMPMode(mode){
  document.getElementById('mp-date').style.display=mode==='date'?'block':'none';
  const kwEl=document.getElementById('mp-kw');
  kwEl.style.display=mode==='kw'?'block':'none';
  // Set current KW as default when switching to KW mode
  if(mode==='kw'&&!kwEl.value){
    kwEl.value=dateToKW(today());
  }
}

function applyMultiPlan(){
  if(!planned.size){showToast('Keine Baustellen ausgewählt');return;}
  const aud=document.getElementById('mp-aud').value;
  if(!aud){showToast('Bitte Auditor wählen');return;}
  // Read which mode is active by checking which input is visible
  const kwEl2=document.getElementById('mp-kw');
  const mode=kwEl2&&kwEl2.style.display!=='none'?'kw':'date';

  let date='';
  if(mode==='kw'){
    const kw=kwFromInput(document.getElementById('mp-kw').value);
    if(!kw){showToast('Bitte KW eingeben');return;}
    date=kwToDate(kw);
  } else {
    date=document.getElementById('mp-date').value;
    if(!date){showToast('Bitte Datum wählen');return;}
  }
  let count=0;
  planned.forEach(id=>{
    plans=plans.filter(p=>!(p.bsId===id&&p.date===date));
    plans.push({bsId:+id,auditor:aud,date,id:Date.now()+Math.random()});usageWF('plan:multi','',date);
    const e=data.find(x=>x.id===+id);
    if(e)log('Geplant 📅',e.name,'#6366F1',aud);
    count++;
  });
  saveNow();
  const label=mode==='kw'?`KW ${document.getElementById('mp-kw').value}`:new Date(date+'T12:00:00').toLocaleDateString('de-CH');
  const bfIds=[...planned];
  const prevSelId=selId;
  clearPlanMode();
  renderAll();buildCalBS();
  if(prevSelId)setTimeout(()=>selEntry(prevSelId),150);
  showToast(`✅ ${count} Baustellen geplant – ${aud}, ${label}`,4000);
  {const nbf=bfIds.filter(id=>bauferienAt(data.find(x=>x.id===+id),date)).length;if(nbf)setTimeout(()=>showToast(`🏖 Achtung: ${nbf} davon in Bauferien ihrer Einheit – niemand auf der Baustelle!`,5000),4100);}
}


function togPI(ev,id){ev.stopPropagation();planned.has(id)?planned.delete(id):planned.add(id);updPB();renderMarkers();renderList();}
function updPB(){
  const b=document.getElementById('planbar');
  if(planned.size>0||planMode||multiPlanMode){
    b.style.display='flex';
    document.getElementById('plan-cnt').textContent=`${planned.size} ausgewählt`;
  } else {
    b.style.display='none';
  }
}

function nnSort(sel){const wG=sel.filter(e=>e.lat&&e.lng),wO=sel.filter(e=>!e.lat||!e.lng);if(wG.length<2)return sel;let rem=[...wG];rem.sort((a,b)=>b.lat-a.lat||(a.lng-b.lng));let cur=rem.shift();const s=[cur];while(rem.length){let bi=0,bd=999;rem.forEach((e,i)=>{const d=Math.sqrt((e.lat-cur.lat)**2+(e.lng-cur.lng)**2);if(d<bd){bd=d;bi=i;}});cur=rem.splice(bi,1)[0];s.push(cur);}return[...s,...wO];}
function openMaps(entries){
  let sel=entries||data.filter(e=>planned.has(e.id)&&e.addr);
  if(!sel.length){showToast('Keine Adressen');return;}
  sel=nnSort(sel);
  const start=startAddr()||'';
  const pts=sel.map(e=>encodeURIComponent(e.addr));
  if(pts.length>10){showToast(`Google Maps erlaubt max. 10 Stopps – die ersten 10 von ${pts.length} werden geöffnet`,4000);pts.splice(10);}
  const url=start?`https://www.google.com/maps/dir/${encodeURIComponent(start)}/${pts.join('/')}`:`https://www.google.com/maps/dir/${pts.join('/')}`;
  window.open(url,'_blank');
}
// Startadresse gehört der Person, die sie erfasst hat (gemeinsam benutzte Geräte): für andere Benutzer gibt es keine.
// Ältere Einträge ohne Besitzer übernimmt der nächste angemeldete Benutzer.
function startAddr(){try{const a=localStorage.getItem('audit_start')||'';if(!a)return'';const o=localStorage.getItem('audit_start_owner');
  // Alte Adresse ohne Eigentümer (vor v3.56): niemandem zuordnen – auf gemeinsam genutzten Geräten wäre sonst unklar, wem sie gehört.
  // Wer sie braucht, gibt sie einmal neu ein (setStart). Review v3.61 M4.
  if(o===null||!currentUser)return'';return o===currentUser?a:'';}catch(e){return'';}}
async function setStart(){const c=startAddr()||'';const v=await askText('Startadresse für Routenplanung:',c);if(v!==null){localStorage.setItem('audit_start',v.trim());localStorage.setItem('audit_start_owner',currentUser||'');['audit_start_geo_for','audit_start_lat','audit_start_lng'].forEach(k=>localStorage.removeItem(k));showToast(v.trim()?`📍 ${v}`:'Startadresse gelöscht',3000);}}


// ═══ SELECTS ═══
function fillFDept(cur){
  const el=document.getElementById('f-dept');if(!el)return;
  const opts=getAllDepts();
  if(cur&&!opts.includes(cur))opts.push(cur); // kombinierte/alte Werte nie verlieren
  el.innerHTML='<option value="">— Bitte wählen —</option>'+opts.map(d=>`<option value="${d.replace(/"/g,'&quot;')}">${d}</option>`).join('');
  el.value=cur||'';
}
function buildSelects(){fillFDept('');buildDF();buildAudSels();}
function buildDF(){
  const el=document.getElementById('dsel');if(!el)return;
  const cur=el.value;
  const depts=data.length>0?[...new Set(data.map(e=>e.dept).filter(Boolean))].sort():ALL_DEPTS;
  el.innerHTML='<option value="">Alle Abteilungen</option>'+depts.map(d=>`<option value="${d}">${d}</option>`).join('');
  if(depts.includes(cur))el.value=cur;
  el.onchange=()=>{
renderMarkers();renderList();
  };
  const sf=document.getElementById('stsel');if(sf)sf.onchange=()=>{renderMarkers();renderList();};
  const srch=document.getElementById('srch');if(srch)srch.oninput=()=>{renderMarkers();renderList();};
}
function getAvailableYears(){
  const years=new Set();
  const curYr=new Date().getFullYear();
  years.add(curYr);years.add(isoYear(today()));   // 1.1.2027 gehört noch zu KW 53/2026
  data.forEach(e=>(e.auditHistory||[]).forEach(h=>{if(h.date)years.add(parseInt(h.date.slice(0,4)));} ));
  // Jahresübersicht rechnet in ISO-Wochenjahren: auch Jahre von Planungen und das ISO-Jahr von Audits am Jahreswechsel anbieten
  data.forEach(e=>(e.auditHistory||[]).forEach(h=>{if(h.date)years.add(isoYear(h.date));}));
  plans.forEach(p=>{if(p.date)years.add(isoYear(p.date));});
  return [...years].sort((a,b)=>b-a);
}

function buildYearSelects(){
  const years=getAvailableYears();
  const curYr=new Date().getFullYear();
  ['aud-year','xl-year'].forEach(id=>{
    const el=document.getElementById(id);
    if(!el)return;
    // Jahresübersicht rechnet in ISO-Wochenjahren: erste Anzeige = Wochenjahr von heute; bewusste Wahl bleibt
    const cur=+el.value||(id==='xl-year'?isoYear(today()):curYr);
    el.innerHTML=years.map(y=>`<option value="${y}"${y===cur?' selected':''}>${y}</option>`).join('');
  });
}

function getSelectedYear(selId){
  const el=document.getElementById(selId);
  return el?+el.value:new Date().getFullYear();
}

function buildAudSels(){
  const o='<option value="">—</option>'+auditors.map(a=>`<option>${a}</option>`).join('');
  ['aud-pick','plan-aud','cal-aud','fer-aud','pa-aud'].forEach(id=>{const el=document.getElementById(id);if(el)el.innerHTML=o;});
  // Populate KW auditor filter
  const kwF=document.getElementById('kw-aud-filter');
  if(kwF){
    const cur=kwF.value;
    kwF.innerHTML='<option value="">Alle Auditoren</option>'+auditors.map(a=>`<option value="${a}">${a}</option>`).join('');
    kwF.value=cur||'';
  }
  setTimeout(prefillAuditor,50);
}
function buildAudPASel(){const o='<option value="">—</option>'+auditors.map(a=>`<option>${a}</option>`).join('');const el=document.getElementById('pa-aud');if(el)el.innerHTML=o;}
function buildCalBS(){const s=document.getElementById('cal-bs');if(!s)return;const c=s.value;s.innerHTML='<option value="">Baustelle…</option>'+data.filter(e=>e.active&&!e.paused).sort((a,b)=>(a.dept||'').localeCompare(b.dept||'')||(a.psp||'~').localeCompare(b.psp||'~')||a.name.localeCompare(b.name)).map(e=>`<option value="${e.id}">${e.type==='werkhof'?'🏠 ':''}${escH(bsLabelText(e))}</option>`).join('');if(c)s.value=c;}
