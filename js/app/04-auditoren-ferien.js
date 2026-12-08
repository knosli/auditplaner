// ═══ AUDITOREN ═══
function renderAudCodes(){
  const el=document.getElementById('aud-codes-list');if(!el)return;
  el.innerHTML=auditors.map(a=>{
    const col=aC(a);
    const code=AUD_CODES[a]||(a?a.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2):'XX');
    return`<div style="display:flex;align-items:center;gap:6px;padding:6px 10px;background:var(--sf2);border-radius:8px;border:1px solid var(--bd)">
      <span style="width:28px;height:28px;border-radius:50%;background:${col};display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:700;color:#fff">${code}</span>
      <span style="font-size:12px;color:var(--tx)">${a}</span>
      <input value="${code}" maxlength="4" onchange="setAudCode('${a}',this.value)"
        style="width:40px;padding:3px 6px;border:1px solid var(--bd);border-radius:5px;font-size:12px;font-weight:700;text-align:center;background:var(--sf);color:var(--tx);text-transform:uppercase">
    </div>`;
  }).join('');
}
function setAudCode(name,code){
  AUD_CODES[name]=code.toUpperCase().slice(0,4);
  saveAudCodes();renderAudCodes();renderAll();
  showToast('✓ Kürzel gespeichert',1500);
}
function setAudTab(tab){
  ['overview','ferien','dept','rapp'].forEach(t=>{
    const panel=document.getElementById('aud-panel-'+t);
    if(panel)panel.style.display=t===tab?'':'none';
    const btn=document.getElementById('aud-tab-'+t);
    if(btn){
      btn.style.borderBottomColor=t===tab?'var(--blue)':'transparent';
      btn.style.color=t===tab?'var(--blue)':'var(--tx2)';
    }
  });
  if(tab==='ferien'){renderFerList();renderFerChart();renderWunschFerien();}
  if(tab==='rapp')renderRapporte();
}
function renderAudTotals(){
  const el=document.getElementById('aud-totals-content');if(!el)return;
  let totalQ=0,totalU=0,totalA=0,count=0;
  auditors.forEach(a=>{
    const m=auditorMeta[a]||{};
    const q=m.qms||0,u=m.ums||0,am2=m.ams||0;
    if(q+u+am2>0){totalQ+=q;totalU+=u;totalA+=am2;count++;}
  });
  if(!count){el.innerHTML='<div style="font-size:12px;color:var(--tx3)">Noch keine Anstellungsdaten erfasst.</div>';return;}
  const total=totalQ+totalU+totalA;
  el.innerHTML=`
    <div style="display:flex;gap:16px;flex-wrap:wrap;margin-bottom:14px">
      <div style="text-align:center;padding:12px 20px;background:#EEF2FF;border-radius:10px;min-width:80px">
        <div style="font-size:22px;font-weight:700;color:#6366F1">${totalQ}%</div>
        <div style="font-size:11px;color:#6366F1;font-weight:600;margin-top:2px">QMS</div>
      </div>
      <div style="text-align:center;padding:12px 20px;background:#F0FDF4;border-radius:10px;min-width:80px">
        <div style="font-size:22px;font-weight:700;color:#10B981">${totalU}%</div>
        <div style="font-size:11px;color:#10B981;font-weight:600;margin-top:2px">UMS</div>
      </div>
      <div style="text-align:center;padding:12px 20px;background:#FFFBEB;border-radius:10px;min-width:80px">
        <div style="font-size:22px;font-weight:700;color:#F59E0B">${totalA}%</div>
        <div style="font-size:11px;color:#F59E0B;font-weight:600;margin-top:2px">AMS</div>
      </div>
      <div style="text-align:center;padding:12px 20px;background:var(--sf2);border-radius:10px;min-width:80px">
        <div style="font-size:22px;font-weight:700;color:var(--tx)">${totalQ+totalU+totalA}%</div>
        <div style="font-size:11px;color:var(--tx2);font-weight:600;margin-top:2px">Total</div>
      </div>
    </div>
    <div style="font-size:11px;color:var(--tx3)">${count} Auditoren mit Anstellungsdaten</div>`;
}
function renderAudTags(){
  document.getElementById('aud-tags').innerHTML=auditors.map((a,i)=>`<span class="atag" style="background:${aC(a)};display:inline-flex;align-items:center;gap:4px">
    <input type="color" value="${aC(a)}" onchange="saveAudColor('${a}',this.value)" title="Farbe wählen" style="width:14px;height:14px;border:none;border-radius:50%;padding:0;cursor:pointer;background:none;opacity:.8">
    ${a}<button class="atag-x" onclick="rmAud(${i})">×</button>
  </span>`).join('');
}

function rmAud(i){undoPoint(`${auditors[i]} entfernt`,()=>{renderAudTags();renderAuditors();});auditors.splice(i,1);buildAudSels();renderAudTags();renderAuditors();saveNow();}
// ═══ FERIEN ═══
let _ferOpen=true;   // Liste «Erfasste Ferien» ist standardmässig offen (seit v3.60)
function toggleFerList(){
  _ferOpen=!_ferOpen;
  document.getElementById('fer-list-wrap').style.display=_ferOpen?'':'none';
  document.getElementById('fer-toggle-icon').textContent=_ferOpen?'▲ ausblenden':'▼ einblenden';
}

function ferIsAdmin(){return document.body.classList.contains('admin-mode');}
function addFerien(){if(!ferIsAdmin()){showToast('Fixe Ferien erfasst der Admin – trag unten einen Wunsch ein',3500);return;}const aud=document.getElementById('fer-aud').value,von=document.getElementById('fer-von').value,bis=document.getElementById('fer-bis').value,lbl=document.getElementById('fer-lbl').value.trim()||'Ferien';if(!aud||!von||!bis){showToast('Alle Felder erforderlich');return;}if(bis<von){showToast('Bis muss nach Von sein');return;}ferien.push({id:Date.now(),auditor:aud,von,bis,label:lbl});['fer-von','fer-bis','fer-lbl'].forEach(id=>document.getElementById(id).value='');renderFerList();renderFerChart();saveNow();showToast('✓ Ferien erfasst');}
function rmFerien(id){
  if(!ferIsAdmin()){showToast('Nur Admins können fixe Ferien löschen');return;}
  const f=ferien.find(x=>x.id===id);if(!f)return;
  undoPoint(`Ferien ${f.auditor} ${fd(f.von)}–${fd(f.bis)} gelöscht`,()=>{renderFerList();renderFerChart();});
  ferien=ferien.filter(x=>x.id!==id);renderFerList();renderFerChart();saveNow();
}
// Ferien bzw. Wunsch bearbeiten (gemeinsamer Dialog)
async function ferEditDialog(item,isWish){
  const admin=ferIsAdmin();
  const fields=[];
  if(admin)fields.push({k:'auditor',l:'Auditor',type:'select',v:item.auditor,opts:[...new Set([item.auditor,...auditors])]});
  fields.push({k:'von',l:'Von',type:'date',v:item.von},{k:'bis',l:'Bis',type:'date',v:item.bis},{k:'label',l:isWish?'Notiz':'Bezeichnung',v:item.label||''});
  const r=await uiForm({title:(isWish?'Wunschferien':'Ferien')+' bearbeiten – '+item.auditor,fields,extra:'Löschen',
    validate:o=>!o.von||!o.bis?'Von und Bis sind nötig':o.bis<o.von?'Bis muss nach Von sein':''});
  return r;
}
async function editFerien(id){
  if(!ferIsAdmin()){showToast('Nur Admins können fixe Ferien bearbeiten');return;}
  const f=ferien.find(x=>x.id===id);if(!f)return;
  const r=await ferEditDialog(f,false);if(!r)return;
  if(r==='extra'){rmFerien(id);return;}
  undoPoint('Ferien geändert',()=>{renderFerList();renderFerChart();});
  Object.assign(f,{auditor:r.auditor||f.auditor,von:r.von,bis:r.bis,label:r.label||'Ferien'});
  renderFerList();renderFerChart();saveNow();
}
// ═══ WUNSCHFERIEN ═══
// Jeder Auditor trägt eigene Wunschtermine ein (für sich selbst, kein Dropdown für Nicht-
// Admins), alle sehen alle Wünsche zur gegenseitigen Absprache, Admin bestätigt einzeln ->
// wird automatisch zum echten, fixen Ferien-Eintrag.
function renderWunschFerien(){
  const isAdmin=document.body.classList.contains('admin-mode');
  const wrap=document.getElementById('wf-aud-wrap');
  if(wrap){
    if(isAdmin){
      wrap.innerHTML=`<div><label>Auditor</label><select id="wf-aud"><option value="">—</option>${auditors.map(a=>`<option value="${a}">${a}</option>`).join('')}</select></div>`;
      const sel=document.getElementById('wf-aud');
      if(sel&&currentUser&&auditors.includes(currentUser))sel.value=currentUser;
    }else{
      wrap.innerHTML=`<div><label>Auditor</label><div style="padding:7px 9px;background:var(--sf2);border:1px solid var(--bd);border-radius:var(--rs);font-size:12px;color:var(--tx)">${currentUser||'—'}</div></div>`;
    }
  }
  renderWunschList();
  renderWunschChart();
}
function addWunschFerien(){
  const isAdmin=document.body.classList.contains('admin-mode');
  const aud=isAdmin?(document.getElementById('wf-aud')?.value||''):currentUser;
  const von=document.getElementById('wf-von').value,bis=document.getElementById('wf-bis').value,lbl=document.getElementById('wf-lbl').value.trim()||'Wunsch';
  if(!aud||!von||!bis){showToast('Alle Felder erforderlich');return;}
  if(bis<von){showToast('Bis muss nach Von sein');return;}
  ferienWunsch.push({id:Date.now(),auditor:aud,von,bis,label:lbl});
  ['wf-von','wf-bis','wf-lbl'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  renderWunschList();renderWunschChart();saveNow();showToast('✓ Wunsch erfasst');
}
function rmWunschFerien(id){
  const w=ferienWunsch.find(x=>x.id===id);
  const isAdmin=document.body.classList.contains('admin-mode');
  if(w&&!isAdmin&&w.auditor!==currentUser){showToast('Nur eigene Wünsche löschbar');return;}
  if(w)undoPoint(`Wunsch ${w.auditor} ${fd(w.von)}–${fd(w.bis)} gelöscht`,()=>{renderWunschList();renderWunschChart();});
  ferienWunsch=ferienWunsch.filter(x=>x.id!==id);
  renderWunschList();renderWunschChart();saveNow();
}
async function editWunsch(id){
  const w=ferienWunsch.find(x=>x.id===id);if(!w)return;
  if(!ferIsAdmin()&&w.auditor!==currentUser){showToast('Nur eigene Wünsche bearbeitbar');return;}
  const r=await ferEditDialog(w,true);if(!r)return;
  if(r==='extra'){rmWunschFerien(id);return;}
  undoPoint('Wunsch geändert',()=>{renderWunschList();renderWunschChart();});
  Object.assign(w,{auditor:ferIsAdmin()?(r.auditor||w.auditor):w.auditor,von:r.von,bis:r.bis,label:r.label||'Wunsch'});
  renderWunschList();renderWunschChart();saveNow();
}
// Balken in der Übersicht angeklickt
function ferBarClick(id,isWish){if(isWish)editWunsch(id);else if(ferIsAdmin())editFerien(id);}
// Admin bestätigt einen Wunsch -> wird zum echten Ferien-Eintrag, Wunsch verschwindet aus der Liste
// Wer fehlt im Zeitraum von..bis bereits (bewilligte Ferien) und wer hat dort Ferien beantragt (Wünsche)? Ohne Person «ohne».
function ferAbsencesIn(von,bis,ohne,ohneWunschId){
  const ov=x=>x.von<=bis&&x.bis>=von;
  return{fix:ferien.filter(f=>ov(f)&&f.auditor!==ohne),wish:ferienWunsch.filter(w=>ov(w)&&w.id!==ohneWunschId&&w.auditor!==ohne)};
}
// Review v3.65 H6/H7: zwei getrennte Schritte, damit nie Ferien UND Wunsch fehlen:
//  1. fixe Ferien anlegen und speichern – der Wunsch bleibt bestehen, bis der Server die Ferien bestätigt hat
//  2. erst dann den Wunsch entfernen, und nur wenn er noch genau so aussieht wie bewilligt (sonst neu bestätigen lassen)
// Fällt die Verbindung dazwischen aus, gibt es höchstens Ferien und Wunsch doppelt – der Wunsch lässt sich dann einzeln löschen.
function ferWishSig(w){return JSON.stringify([w.auditor,w.von,w.bis,w.label||''])}
async function confirmWunsch(id){
  const w=ferienWunsch.find(x=>x.id===id);if(!w)return;
  const snap={...w},sig=ferWishSig(w);
  const changed=()=>{const c=ferienWunsch.find(x=>x.id===id);return!c?'gelöscht':ferWishSig(c)!==sig?'geändert':'';};
  // Vor der Bewilligung zeigen, wer im Zeitraum schon fehlt bzw. Ferien beantragt hat – entscheiden tut der Bewilligende
  {const a=ferAbsencesIn(w.von,w.bis,w.auditor,w.id),NL=String.fromCharCode(10),line=x=>'• '+x.auditor+': '+fd(x.von<w.von?w.von:x.von)+' – '+fd(x.bis>w.bis?w.bis:x.bis)+(x.label?' ('+x.label+')':'');
   const msg='Wunsch von '+w.auditor+' bewilligen: '+fd(w.von)+' – '+fd(w.bis)+NL+NL
     +(a.fix.length?'Bereits bewilligt abwesend:'+NL+a.fix.map(line).join(NL):'Im Zeitraum fehlt sonst niemand (bewilligte Ferien).')
     +(a.wish.length?NL+NL+'Ebenfalls beantragt:'+NL+a.wish.map(line).join(NL):'')
     +NL+NL+'In Ferien übernehmen?';
   if(!await uiDialog({msg,ok:'✓ Bewilligen',cancel:'Abbrechen'}))return;}
  const stop=why=>{showToast('⚠ Der Wunsch wurde inzwischen '+why+' – bitte neu prüfen und bestätigen',6000);renderWunschList();renderWunschChart();};
  if(changed())return stop(changed());
  // Rolle frisch in der Datenbank prüfen (nicht nur die Anzeige): ohne Admin-Recht würde der Server die Ferien verwerfen
  if(sbConnected){const ok=await sbFetch('rpc/is_app_admin',{method:'POST',body:'{}'});
    if(ok!==true){showToast(ok===false?'⚠ Keine Admin-Berechtigung in der Datenbank – Wunsch bleibt bestehen':'⚠ Berechtigung konnte nicht geprüft werden (Verbindung?) – bitte nochmals versuchen',6000);return;}}
  if(changed())return stop(changed());
  const fid=Date.now(),fer={id:fid,auditor:snap.auditor,von:snap.von,bis:snap.bis,label:snap.label==='Wunsch'?'Ferien':snap.label};
  // Mit supabase/admin-funktionen.sql: alles in EINEM Datenbank-Vorgang (Rolle, Ferien anlegen, Wunsch entfernen – ganz oder gar nicht)
  if(sbConnected&&sbBase){
    if(!await sbLock()){showToast('⚠ Speichern läuft noch – bitte gleich nochmals versuchen',4000);return;}
    let r;try{r=await sbRpcRow('app_approve_wish',{wish:{id:snap.id,auditor:snap.auditor,von:snap.von,bis:snap.bis,label:snap.label||''},fer,who:currentUser||null});
      if(r.row)sbMergeRemote(r.row);}
    finally{sbUnlock();}
    if(r.row){log('Ferien bestätigt ✓ (Wunsch)',snap.auditor,'#10B981','');sbWriteLog(['Wunschferien bewilligt','  + '+mgItemName('ferien',fer),'  − '+mgItemName('ferienWunsch',snap)]);
      renderWunschList();renderWunschChart();renderFerList();renderFerChart();showToast('✓ Bestätigt und übernommen: '+snap.auditor);return;}
    if(!r.missing){
      if(r.err==='AP_WISH_GONE'||r.err==='AP_WISH_CHANGED')return stop(r.err==='AP_WISH_GONE'?'gelöscht':'geändert');
      showToast('⚠ Nicht bewilligt: '+sbRpcErrText(r.err)+' – Wunsch bleibt bestehen',6000);return;}
    // Skript noch nicht ausgeführt: bisheriger Weg in zwei Schritten
  }
  // Schritt 1: Ferien (aus dem bestätigten Inhalt, nicht aus einem inzwischen geänderten Wunsch)
  ferien.push(fer);
  log('Ferien bestätigt ✓ (Wunsch)',snap.auditor,'#10B981','');
  renderFerList();renderFerChart();saveNow();
  if(sbConnected||sbBase){
    showToast('⏳ Ferien werden gespeichert…',3000);
    const saved=await sbWaitSaved(()=>Array.isArray(sbBase&&sbBase.ferien)&&sbBase.ferien.some(f=>String(f.id)===String(fid)),20000);
    if(!saved){
      const gone=!ferien.some(f=>String(f.id)===String(fid));
      showToast(gone?'⚠ Die Ferien wurden vom Server nicht übernommen – der Wunsch bleibt bestehen':'⚠ Ferien noch nicht im Team gespeichert (Verbindung?) – der Wunsch bleibt vorerst bestehen und kann danach gelöscht werden',7000);
      renderWunschList();renderWunschChart();renderFerList();renderFerChart();return;
    }
  }
  // Schritt 2: Wunsch entfernen – nur wenn er noch dem bewilligten entspricht
  const ch=changed();
  if(ch==='geändert'){showToast('⚠ Ferien gespeichert, aber der Wunsch wurde inzwischen geändert – er bleibt bestehen, bitte prüfen',7000);}
  else if(!ch){ferienWunsch=ferienWunsch.filter(x=>x.id!==id);saveNow();showToast('✓ Bestätigt und übernommen: '+snap.auditor);}
  renderWunschList();renderWunschChart();renderFerList();renderFerChart();
}
function renderWunschList(){
  const el=document.getElementById('wf-list');if(!el)return;
  const isAdmin=document.body.classList.contains('admin-mode');
  if(!ferienWunsch.length){el.innerHTML='<div style="font-size:11px;color:var(--tx3);padding:6px">Noch keine Wunschferien erfasst.</div>';return;}
  el.innerHTML=ferienWunsch.slice().sort((a,b)=>a.von.localeCompare(b.von)).map(w=>{
    const c=aC(w.auditor),ini=escH(w.auditor.split(' ').map(x=>x[0]).join(''));
    const canDelete=isAdmin||w.auditor===currentUser;
    return`<div class="fi">
      <div class="fiav" style="background:${c}">${ini}</div>
      <div class="fiinfo">${escH(w.auditor)} – ${escH(w.label)}<div class="fid">${fd(w.von)} – ${fd(w.bis)}</div></div>
      ${isAdmin?`<button onclick="confirmWunsch(${w.id})" title="Bestätigen und in echte Ferien übernehmen" style="border:none;background:#10B981;color:#fff;border-radius:6px;padding:5px 9px;font-size:11px;cursor:pointer;margin-right:4px;white-space:nowrap">✓ Bestätigen</button>`:''}
      ${canDelete?`<button class="fidel" onclick="editWunsch(${w.id})" title="Bearbeiten" style="color:var(--blue)"><i class="ti ti-pencil"></i></button><button class="fidel" onclick="rmWunschFerien(${w.id})" title="Löschen"><i class="ti ti-trash"></i></button>`:''}
    </div>`;
  }).join('');
}
// Seit v3.60 gibt es nur noch die gemeinsame Zeitleiste (#fer-both-chart); #wf-chart/#fer-chart werden nur noch gefüllt, falls vorhanden
function renderWunschChart(){
  renderFerBoth();
  const el=document.getElementById('wf-chart');if(el)el.innerHTML=ferGanttHTML(ferienWunsch,true);
}
// ═══ GEMEINSAME FERIEN-GANTT-DARSTELLUNG ═══
// Eine Funktion für beide Übersichten (fixe Ferien + Wunschferien), damit Darstellung, Jahr und
// Zeitraum immer identisch sind. Zeitraum: ganzes Jahr oder Tertial (4 Monate) - im Tertial
// werden einzelne Tage, Wochenenden, KW und Beschriftungen in den Balken sichtbar.
let _ferPeriod='Y';
function setFerPeriod(p){
  _ferPeriod=p;
  document.querySelectorAll('#fer-period-btns button').forEach(b=>{
    const on=b.dataset.p===p;
    b.style.background=on?'var(--blue)':'var(--sf2)';b.style.color=on?'#fff':'var(--tx)';
  });
  renderFerChart();renderWunschChart();
}
function fillFerYearSelect(){
  const sel=document.getElementById('fer-year');if(!sel||sel.options.length)return;
  const y=new Date().getFullYear();
  sel.innerHTML=[y-1,y,y+1,y+2].map(v=>`<option value="${v}"${v===y?' selected':''}>${v}</option>`).join('');
}
function ferISO(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function ferLocalDate(s){const[y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d);}
function ferGanttHTML(entries,isWish){
  fillFerYearSelect();
  const yr=+(document.getElementById('fer-year')?.value||new Date().getFullYear());
  const ranges={Y:[0,11],T1:[0,3],T2:[4,7],T3:[8,11]};
  const [m0,m1]=ranges[_ferPeriod]||ranges.Y;
  const start=new Date(yr,m0,1),end=new Date(yr,m1+1,0);
  const DAY=86400000;
  const nDays=Math.round((end-start)/DAY)+1;
  const idx=d=>Math.round((d-start)/DAY);
  const pct=i=>(i/nDays*100).toFixed(3);
  const zoom=_ferPeriod!=='Y';
  const rowH=zoom?34:26;
  const mNames=zoom?['Januar','Februar','März','April','Mai','Juni','Juli','August','September','Oktober','November','Dezember']:['Jan','Feb','Mär','Apr','Mai','Jun','Jul','Aug','Sep','Okt','Nov','Dez'];
  // Monatsbeschriftung + Monatslinien
  let monthLbl='',grid='';
  for(let m=m0;m<=m1;m++){
    const a=idx(new Date(yr,m,1)),b=idx(new Date(yr,m+1,1));
    monthLbl+=`<div style="position:absolute;left:${pct(a)}%;width:${pct(b-a)}%;text-align:center;font-size:10px;font-weight:700;color:var(--tx2)">${mNames[m]}</div>`;
    grid+=`<div style="position:absolute;left:${pct(a)}%;top:0;bottom:0;border-left:1px solid var(--bd)"></div>`;
  }
  // Im Tertial: Wochenenden schattiert + KW-Beschriftung an jedem Montag
  let kwLbl='';
  if(zoom){
    for(let i=0;i<nDays;i++){
      const d=new Date(yr,m0,1+i);const wd=d.getDay();
      if(wd===0||wd===6)grid+=`<div style="position:absolute;left:${pct(i)}%;width:${pct(1)}%;top:0;bottom:0;background:rgba(148,163,184,.18)"></div>`;
      if(wd===1){
        kwLbl+=`<div style="position:absolute;left:${pct(i)}%;font-size:9px;color:var(--tx3);white-space:nowrap">KW${dateToKW(ferISO(d))}</div>`;
        grid+=`<div style="position:absolute;left:${pct(i)}%;top:0;bottom:0;border-left:1px dashed var(--bd);opacity:.6"></div>`;
      }
    }
  }
  // Abwesende Personen pro Tag (bewilligte Ferien + Wünsche, jede Person höchstens einmal pro Tag)
  const dayPeople=Array.from({length:nDays},()=>new Set());
  if(isWish)[...ferien,...ferienWunsch].forEach(f=>{if(!f||!f.von||!f.bis)return;
    const s=Math.max(0,idx(ferLocalDate(f.von))),e=Math.min(nDays-1,idx(ferLocalDate(f.bis)));for(let i=s;i<=e;i++)dayPeople[i].add(f.auditor);});
  const rows=auditors.map(a=>{
    const col=aC(a),ini=escH(a.split(' ').map(w=>w[0]).join(''));
    const bars=entries.filter(f=>f.auditor===a).map(f=>{
      const s=Math.max(0,idx(ferLocalDate(f.von))),e=Math.min(nDays-1,idx(ferLocalDate(f.bis)));
      if(s>e)return'';
      const len=e-s+1; // inklusive Enddatum -> einzelne Tage werden korrekt als 1 Tag dargestellt
      const w=isWish==='both'?!!f._wish:!!isWish;   // gemeinsame Zeitleiste: pro Balken
      const bg=w?`repeating-linear-gradient(45deg,${col}cc,${col}cc 4px,${col}55 4px,${col}55 8px)`:col;
      const border=w?`1.5px dashed ${col}`:'none';
      const txt=zoom?`<span style="padding:0 4px;font-size:10px;font-weight:600;color:#fff;text-shadow:0 1px 2px rgba(0,0,0,.5);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${escH(f.label||'')}</span>`:'';
      const canEdit=w?(ferIsAdmin()||a===currentUser):ferIsAdmin();
      return`<div ${canEdit?`onclick="ferBarClick(${f.id},${w})" `:''}title="${escH(a)} – ${escH(f.label||'')}: ${fd(f.von)} – ${fd(f.bis)} (${len} Tag${len>1?'e':''})${canEdit?' · antippen zum Bearbeiten':''}" style="${canEdit?'cursor:pointer;':''}position:absolute;left:${pct(s)}%;width:max(${pct(len)}%,4px);top:3px;bottom:3px;background:${bg};border:${border};border-radius:4px;z-index:2;display:flex;align-items:center;overflow:hidden;box-sizing:border-box">${txt}</div>`;
    }).join('');
    return`<div style="display:flex;align-items:center;gap:8px;margin-bottom:4px">
      <div style="width:120px;flex-shrink:0;display:flex;align-items:center;gap:6px;font-size:11px;font-weight:600;color:var(--tx)" title="${escH(a)}">
        <span style="width:22px;height:22px;border-radius:50%;background:${col};color:#fff;display:inline-flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;flex-shrink:0">${ini}</span>
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${escH(a.split(' ')[0])}</span>
      </div>
      <div style="flex:1;height:${rowH}px;background:var(--sf2);border-radius:4px;position:relative;overflow:hidden">${grid}${bars}</div>
    </div>`;
  }).join('');
  // Heute-Markierung (nur wenn im gewählten Zeitraum)
  const tI=idx(new Date(new Date().getFullYear(),new Date().getMonth(),new Date().getDate()));
  const todayMark=(tI>=0&&tI<nDays)?`<div style="position:absolute;left:calc(128px + (100% - 128px) * ${(tI+0.5)/nDays});top:0;bottom:0;width:2px;background:#EF4444;opacity:.7;pointer-events:none;z-index:3" title="Heute"></div>`:'';
  // Überlappungsstreifen (nur Wunschferien): rot, wo ab wf_overlap VERSCHIEDENE Personen gleichzeitig fehlen
  // (bewilligte Ferien zählen mit; mehrere Wünsche derselben Person zählen einmal). Nur Tage, an denen ein Wunsch beteiligt ist.
  let overlap='';
  if(isWish){
    let seg=-1,segs='';const wishDay=new Array(nDays).fill(false);
    ferienWunsch.forEach(f=>{if(!f||!f.von||!f.bis)return;const s=Math.max(0,idx(ferLocalDate(f.von))),e=Math.min(nDays-1,idx(ferLocalDate(f.bis)));for(let i=s;i<=e;i++)wishDay[i]=true;});
    const key=i=>[...dayPeople[i]].sort().join(', ');
    for(let i=0;i<=nDays;i++){
      const hit=i<nDays&&wishDay[i]&&dayPeople[i].size>=S('wf_overlap');
      if(seg>=0&&(!hit||key(i)!==key(seg))){segs+=`<div title="Überschneidung: ${fd(ferISO(new Date(yr,m0,1+seg)))} – ${fd(ferISO(new Date(yr,m0,i)))} · ${escH(key(seg))}" style="position:absolute;left:${pct(seg)}%;width:max(${pct(i-seg)}%,3px);top:0;bottom:0;background:#EF4444"></div>`;seg=-1;}
      if(hit&&seg<0)seg=i;
    }
    overlap=`<div style="display:flex;align-items:center;gap:8px;margin-top:6px">
      <div style="width:120px;flex-shrink:0;font-size:10px;font-weight:600;color:#EF4444">⚠ Überschneidung</div>
      <div style="flex:1;height:8px;background:var(--sf2);border-radius:4px;position:relative;overflow:hidden">${segs}</div>
    </div>`;
  }
  if(!entries.length)return`<div style="font-size:11px;color:var(--tx3)">${isWish?'Noch keine Wunschferien erfasst.':'Keine Ferien erfasst.'}</div>`;
  return`<div style="overflow-x:auto"><div style="min-width:${zoom?900:640}px">
    <div style="display:flex;gap:8px;margin-bottom:2px"><div style="width:120px;flex-shrink:0"></div><div style="flex:1;position:relative;height:16px">${monthLbl}</div></div>
    ${zoom?`<div style="display:flex;gap:8px;margin-bottom:4px"><div style="width:120px;flex-shrink:0"></div><div style="flex:1;position:relative;height:13px">${kwLbl}</div></div>`:''}
    <div style="position:relative">${rows}${todayMark}</div>
    ${overlap}
    <div style="font-size:10px;color:var(--tx3);margin-top:6px;text-align:right">${isWish?'Schraffiert = Wunsch (noch nicht bestätigt) · ':''}Roter Strich = Heute · Balken antippen/überfahren für Details</div>
  </div></div>`;
}
function renderFerChart(){
  renderFerBoth();
  const el=document.getElementById('fer-chart');if(el)el.innerHTML=ferGanttHTML(ferien,false);
}
// Gemeinsame Zeitleiste pro Person: volle Balken = bewilligte Ferien, schraffiert = Wünsche, roter Streifen = Überschneidung
function renderFerBoth(){
  const el=document.getElementById('fer-both-chart');if(!el)return;
  el.innerHTML=ferGanttHTML([...ferien,...ferienWunsch.map(w=>({...w,_wish:true}))],'both');
}
function renderFerList(){
  const admin=ferIsAdmin();
  const hint=document.getElementById('fer-fix-hint');if(hint)hint.style.display=admin?'none':'';
  document.getElementById('fer-list').innerHTML=ferien.length?ferien.slice().sort((a,b)=>a.von.localeCompare(b.von)).map(f=>{const c=aC(f.auditor),ini=escH(f.auditor.split(' ').map(w=>w[0]).join(''));
    return`<div class="fi"><div class="fiav" style="background:${c}">${ini}</div><div class="fiinfo">${escH(f.auditor)} – ${escH(f.label)}<div class="fid">${fd(f.von)} – ${fd(f.bis)}</div></div>${admin?`<button class="fidel" onclick="editFerien(${f.id})" title="Bearbeiten" style="color:var(--blue)"><i class="ti ti-pencil"></i></button><button class="fidel" onclick="rmFerien(${f.id})" title="Löschen"><i class="ti ti-trash"></i></button>`:''}</div>`;}).join(''):'<div style="font-size:11px;color:var(--tx3);padding:6px">Noch keine Ferien.</div>';
}
