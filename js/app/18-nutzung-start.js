// ═══ NUTZUNG & ARBEITSABLAUF (anonym) ═══
// Zählt Klicks auf Knöpfe/Auswahlen (Schlüssel = aufgerufene Funktion, z.B. «setView:cal») und Arbeitsschritte
// («wf:…», z.B. Planung erstellt, Audit bestätigt) mit Wochentag und Stunde, bei Planungen die Vorlaufzeit.
// Ohne Namen und (seit v3.64, Nutzer-Entscheid) ohne Gerätekennung: nur gemeinsame Gesamtzahlen in deptMeta._usage.all[schluessel]=
// {n,wd[7],l,ld[3]}, alle 5 Minuten (und beim Verlassen) gespeichert. Ältere Werte pro Gerät (deptMeta._usage.dev) bleiben erhalten
// und werden mitgezählt, aber nicht mehr ergänzt. Auswertung: Admin → «Nutzung & Arbeitsablauf».
let _usagePending={};
const USAGE_SKIP=/^(toggleMore|event|close|hide|stopPropagation|preventDefault|if|return)/;
try{localStorage.removeItem('ap_usage_dev');}catch(e){}   // Gerätekennung wird nicht mehr verwendet
// Nur bei diesen Funktionen ist das erste Text-Argument ein fester Code der Oberfläche (z.B. setView('cal')); sonst nur der Funktionsname
const USAGE_ARG_FN=new Set(['statFlt','setView','setAudTab','setPATab','rpeAction','popAct','pfSelChange','showF','setSettingsTab','setPlanMode','setMPMode','setMobTab','setCalView','mobAuditMode']);
function usageAdd(key,label,ld){
  try{
    const now=new Date(),wd=(now.getDay()+6)%7,h=now.getHours();
    const u=_usagePending[key]||(_usagePending[key]={n:0,wd:[0,0,0,0,0,0,0],l:''});
    u.n++;u.wd[wd]++;   // Tageszeit (h) wird seit v3.57 nicht mehr erfasst (nicht nötig); alte Werte bleiben im Format
    if(label&&!u.l)u.l=String(label).replace(/\s+/g,' ').trim().slice(0,50);
    if(ld!=null){u.ld=u.ld||[0,0,0];u.ld[Math.max(0,Math.min(2,ld))]++;}
  }catch(e){}
}
// Arbeitsschritt; bei Planungen: Vorlauf 0 = diese Woche, 1 = nächste Woche, 2 = später
function usageWF(key,label,planDate){
  let ld=null;if(planDate){try{ld=dateToKW(planDate)-dateToKW(today())+(isoYear(planDate)-isoYear(today()))*52;ld=ld<=0?0:ld===1?1:2;}catch(e){}}
  usageAdd('wf:'+key,label,ld);
}
function usageKeyOf(el,attr){
  const code=(el.getAttribute(attr)||'');
  const re=/(?<![\w$.])([A-Za-z_$][\w$]*)\(\s*(?:'([^'\\]{1,24})')?/g;let m;
  // Feste Ereignisnamen: Funktionsname, dazu das erste Text-Argument NUR, wenn es ein kurzer Code ist (z.B. 'cal', 'plan'),
  // nie Namen/Adressen/Arbeitsdaten (Grossbuchstabe am Anfang, Leerzeichen usw.)
  while((m=re.exec(code))){if(USAGE_SKIP.test(m[1]))continue;return m[1]+(m[2]&&USAGE_ARG_FN.has(m[1])&&/^[a-z][a-zA-Z0-9_]{0,15}$/.test(m[2])?':'+m[2]:'');}
  return null;
}
// Keine Beschriftung aus dem Bildschirm übernehmen (kann Baustellen-, Personen- oder Ortsnamen enthalten): nur die feste Element-ID
function usageLabelOf(el){return el.id||'';}
document.addEventListener('click',ev=>{try{const el=ev.target.closest&&ev.target.closest('[onclick]');if(!el)return;const k=usageKeyOf(el,'onclick');if(k)usageAdd(k,usageLabelOf(el));}catch(e){}},true);
document.addEventListener('change',ev=>{try{const el=ev.target;if(!el||!el.getAttribute||!el.getAttribute('onchange'))return;const k=usageKeyOf(el,'onchange');if(k)usageAdd(k,el.id||'');}catch(e){}},true);
function usageFlush(){
  try{
    if(!Object.keys(_usagePending).length||!currentUser||typeof deptMeta==='undefined'||!deptMeta)return;
    const U=deptMeta._usage=deptMeta._usage||{since:today()};
    const D=U.all=U.all||{};
    Object.entries(_usagePending).forEach(([k,p])=>{
      const t=D[k]||(D[k]={n:0,wd:[0,0,0,0,0,0,0],l:''});
      t.n+=p.n;p.wd.forEach((v,i)=>t.wd[i]=(t.wd[i]||0)+v);if(p.l&&!t.l)t.l=p.l;
      if(p.ld){t.ld=t.ld||[0,0,0];p.ld.forEach((v,i)=>t.ld[i]+=v);}
    });
    _usagePending={};saveDepts();
  }catch(e){console.warn('usage',e);}
}
setInterval(usageFlush,5*60*1000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='hidden')usageFlush();});
const USAGE_WF_LABEL={'wf:plan:panel':'Audit geplant (Detail-Panel)','wf:plan:multi':'Audits geplant (Mehrfach-Planung)','wf:plan:mob':'Audit geplant (Handy)','wf:plan:tg':'Audit geplant (Tourguide übernommen)','wf:plan:move':'Planung verschoben (KW-Planung)','wf:berat':'Beratung geplant','wf:audit:mob':'Audit bestätigt (Handy)','wf:audit:kw':'Audit bestätigt (KW-Planung)','wf:audit:multi':'Audits bestätigt (Mehrfach)','wf:audit:panel':'Audit bestätigt (Detail-Panel)','wf:import':'Personal-Import übernommen'};
function usageAgg(){
  const U=(deptMeta&&deptMeta._usage)||{dev:{}};const out={};
  // eigene, noch nicht gespeicherte Klicks mitzählen
  const devs=Object.values(U.dev||{}).concat([U.all||{},_usagePending]);
  devs.forEach(D=>Object.entries(D||{}).forEach(([k,t])=>{
    const o=out[k]||(out[k]={n:0,wd:[0,0,0,0,0,0,0],h:Array(24).fill(0),l:'',ld:[0,0,0]});
    o.n+=t.n||0;(t.wd||[]).forEach((v,i)=>o.wd[i]+=v||0);(t.h||[]).forEach((v,i)=>o.h[i]+=v||0);if(t.l&&!o.l)o.l=t.l;(t.ld||[]).forEach((v,i)=>o.ld[i]+=v||0);
  }));
  return{since:U.since,devN:Object.keys(U.dev||{}).length,rows:out};
}
function openUsage(){admModal('📊 Nutzung & Arbeitsablauf','<div id="usage-body"></div>',true);usageFlush();renderUsage();}
let _usageShowAll=false;
function renderUsage(){
  const el=document.getElementById('usage-body');if(!el)return;
  const A=usageAgg(),WD=['Mo','Di','Mi','Do','Fr','Sa','So'];
  const bars=a=>{const mx=Math.max(1,...a);return`<span style="display:inline-flex;gap:2px;align-items:flex-end;height:22px">${a.map((v,i)=>`<span title="${WD[i]}: ${v}" style="display:inline-flex;flex-direction:column;align-items:center;font-size:8px;color:var(--tx3)"><span style="width:12px;height:${Math.round(v/mx*14)+1}px;background:${v?'var(--blue)':'var(--bd)'};border-radius:2px"></span>${WD[i][0]}</span>`).join('')}</span>`;};
  const peak=h=>{const s=h.reduce((a,v)=>a+v,0);if(!s)return'–';let best=0,bi=0;for(let i=0;i<24;i++){const w=h[i]+(h[i+1]||0);if(w>best){best=w;bi=i;}}return`${bi}–${bi+2} Uhr`;};
  const rows=Object.entries(A.rows);
  const wf=rows.filter(([k])=>k.startsWith('wf:')).sort((a,b)=>b[1].n-a[1].n);
  const btn=rows.filter(([k])=>!k.startsWith('wf:')).sort((a,b)=>b[1].n-a[1].n);
  // nie benutzt: Knöpfe/Auswahlen, die gerade im HTML vorhanden sind, aber nie gezählt wurden
  const seen=new Set(rows.map(([k])=>k)),never=new Map();
  document.querySelectorAll('[onclick],[onchange]').forEach(x=>{if(x.closest('#usage-body'))return;['onclick','onchange'].forEach(a=>{if(!x.getAttribute(a))return;const k=usageKeyOf(x,a);if(k&&!seen.has(k)&&!never.has(k))never.set(k,usageLabelOf(x)||k);});});
  const tbl=(list,lead)=>`<div style="overflow-x:auto"><table style="width:100%;border-collapse:collapse;font-size:11px;color:var(--tx)"><thead><tr style="color:var(--tx3);text-align:left"><th style="padding:4px">Funktion</th><th style="padding:4px;text-align:right">Anzahl</th><th style="padding:4px">Wochentage</th><th style="padding:4px">meist</th>${lead?'<th style="padding:4px">Vorlauf (diese / nächste / spätere Woche)</th>':''}</tr></thead><tbody>${list.map(([k,o])=>`<tr style="border-top:1px solid var(--bd)"><td style="padding:4px">${escH(USAGE_WF_LABEL[k]||o.l||k)}<div style="font-size:9px;color:var(--tx3)">${escH(k)}</div></td><td style="padding:4px;text-align:right;font-weight:700">${o.n}</td><td style="padding:4px">${bars(o.wd)}</td><td style="padding:4px;white-space:nowrap">${peak(o.h)}</td>${lead?`<td style="padding:4px">${o.ld.some(Boolean)?o.ld.join(' / '):'–'}</td>`:''}</tr>`).join('')||'<tr><td colspan="5" style="padding:6px;color:var(--tx3)">Noch keine Daten.</td></tr>'}</tbody></table></div>`;
  const shownBtn=_usageShowAll?btn:btn.slice(0,25);
  el.innerHTML=`<p style="font-size:12px;color:var(--tx2)">Gezählt seit <b>${A.since?fd(A.since):'heute'}</b> · gemeinsame Gesamtzahlen, ohne Namen und ohne Gerätekennung. Wird alle 5 Minuten gespeichert. Nach 3–4 Wochen zeigt die Liste, welche Funktionen nie oder selten gebraucht werden und wann im Team was gemacht wird.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;margin:8px 0">
      <button type="button" class="ui-btn ui-btn-pri" onclick="usageCopy()">📋 Auswertung kopieren</button>
      <button type="button" class="ui-btn" onclick="usageReset()">↺ Zähler zurücksetzen</button>
    </div>
    <h3 style="font-size:13px;margin:14px 0 4px">🔁 Arbeitsablauf</h3>${tbl(wf,true)}
    <h3 style="font-size:13px;margin:16px 0 4px">🖱 Knöpfe & Funktionen (${btn.length})</h3>${tbl(shownBtn,false)}
    ${btn.length>25?`<label style="font-size:11px;color:var(--tx2);display:flex;gap:4px;align-items:center;margin-top:4px"><input type="checkbox" ${_usageShowAll?'checked':''} onchange="_usageShowAll=this.checked;renderUsage()"> alle ${btn.length} zeigen</label>`:''}
    <details style="margin-top:14px"><summary style="cursor:pointer;font-size:13px;font-weight:700">💤 Nie benutzt (${never.size})</summary>
      <div style="font-size:11px;color:var(--tx3);margin:4px 0">Knöpfe, die im Moment auf der Seite vorhanden sind (inkl. Menüs und geöffneter Fenster), aber seit Beginn der Zählung nie angeklickt wurden.</div>
      ${[...never].sort((a,b)=>a[1].localeCompare(b[1])).map(([k,l])=>`<div style="font-size:11px;padding:2px 0">${escH(l)} <span style="color:var(--tx3);font-size:9px">${escH(k)}</span></div>`).join('')}
    </details>`;
}
function usageCopy(){
  const A=usageAgg();const lines=['Nutzung seit '+(A.since||'?')];
  Object.entries(A.rows).sort((a,b)=>b[1].n-a[1].n).forEach(([k,o])=>lines.push([k,USAGE_WF_LABEL[k]||o.l,o.n,'wd='+o.wd.join(','),'h='+o.h.map((v,i)=>v?i+':'+v:'').filter(Boolean).join(' '),o.ld.some(Boolean)?'vorlauf='+o.ld.join('/'):''].join(' | ')));
  const t=lines.join('\n');
  (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>showToast('📋 Auswertung kopiert',2000)).catch(()=>uiDialog({msg:t}));
}
async function usageReset(){
  if(!await askConfirm('Alle Nutzungszähler zurücksetzen? Die Zählung beginnt dann neu.',{ok:'Zurücksetzen'}))return;
  deptMeta._usage={since:today(),all:{}};_usagePending={};saveDepts();renderUsage();
}
// ═══ RENDER ALL ═══
function renderAll(){renderMarkers();renderList();updateStats();renderTL();updatePAPanelBadge();if(curView==='cal'){renderCalSB();renderKW();}if(curView==='aud'){renderAuditors();renderFerList();renderWunschFerien();renderPA();}}
// Personen-Audits erscheinen nur noch in «Meine Tagesplanung» (eigener Knopf auf der Karte entfernt)
function updatePAPanelBadge(){
  const ds=document.getElementById('dayplan-date')?.value||today(),who=dayPlanWho();
  renderPAPins(window._dayPlanMode?personAudits.filter(p=>p.planned&&p.date===ds&&(who==='__all'||p.auditor===who)):[]);
}
// ═══ INIT ═══
document.addEventListener('DOMContentLoaded',()=>{
  if(localStorage.getItem('audit_dark')==='1')document.body.classList.add('dark');
  // Show login immediately
  document.getElementById('login-bg').style.display='flex';
  buildSelects();
  const loaded=load();
  if(loaded)sbSanitizeState();
  setInterval(()=>{if(sbBase)autoResumeExpired();},3600000);
  if(loaded&&data.length>0)buildDF();
  renderAudTags();renderAll();buildCalBS();
  document.getElementById('srch').oninput=()=>{renderMarkers();renderList();};
  document.getElementById('dsel').onchange=()=>{renderMarkers();renderList();};
  document.getElementById('stsel').onchange=()=>{renderMarkers();renderList();};
  document.addEventListener('click',e=>{
    const mm=document.getElementById('more-m');const mw=document.getElementById('more-w');
    if(mm&&mm.style.display!=='none'&&!mw.contains(e.target)&&!mm.contains(e.target))mm.style.display='none';
    const qa=document.getElementById('qa');if(qa&&qa.style.display!=='none'&&!qa.contains(e.target))closeQA();
  });
  if(loaded&&data.length>0)showToast(`✓ ${data.length} Baustellen geladen`,2500);
  updateAdminUI();
  updateUserUI();
  renderFerList();
  setTimeout(()=>initAuth(),400);
  let apFull=false;try{apFull=sessionStorage.getItem('ap_full')==='1';}catch(e){}
  if(apFull)document.body.classList.add('full-view');
  if(!apFull&&(window.innerWidth<768||('ontouchstart' in window&&window.innerWidth<1024))){
    setTimeout(()=>toggleMobileView(),800);
  }
});
