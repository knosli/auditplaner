// ═══ PERSONAL MANUELL ERFASSEN ═══
// Für Einheiten ohne (brauchbare) Einsatzliste. Wirkt wie ein Import-Wert: Detail-Panel, Verlauf, Trend,
// Tourguide (Dauer, Priorität, «Personal vor Ort»). Ein Wert für dieselbe KW wird ersetzt.
// Ändert nichts am Status der Baustelle (kein Pausieren/Reaktivieren).
// Personalwert für eine bestimmte KW: aus dem Verlauf, sonst aus dem «letzten Wert», falls dieser zu genau dieser KW gehört
// (ältere Importe vor Einführung des Verlaufs haben nur letzten Wert + KW).
function persForKW(e,kw,yr){
  const h=(e.personalHistory||[]).find(x=>x.kw===kw&&x.year===yr);
  if(h)return{count:h.count,manual:!!h.manual};
  if(e.lastPersonalKW===kw&&e.lastPersonalCount!==undefined&&e.lastPersonalCount!==null&&persYear(e)===yr)return{count:e.lastPersonalCount,manual:false};
  return null;
}
// Einmalige Ergänzung: Verlauf um den «letzten Wert» ergänzen, falls dort noch nicht enthalten
function ensurePersonalHistory(){
  let n=0;
  data.forEach(e=>{
    if(e.lastPersonalKW===undefined||e.lastPersonalCount===undefined||e.lastPersonalCount===null)return;
    const yr=persYear(e);
    if((e.personalHistory||[]).some(h=>h.kw===e.lastPersonalKW&&h.year===yr))return;
    e.personalHistory=(e.personalHistory||[]);
    e.personalHistory.push({kw:e.lastPersonalKW,year:yr,count:e.lastPersonalCount});
    e.personalHistory.sort((a,b)=>a.year-b.year||a.kw-b.kw);n++;
  });
  if(n)setTimeout(()=>{try{saveNow();}catch(x){}},900);
}
function pmYearFor(kw){
  const cur=dateToKW(today()),y=new Date().getFullYear();
  if(kw-cur>40)return y-1;if(cur-kw>40)return y+1;return y;
}
function recordPersonalManual(e,kw,yr,count,manual=true){
  e.personalHistory=(e.personalHistory||[]).filter(h=>!(h.kw===kw&&h.year===yr));
  e.personalHistory.push(manual?{kw,year:yr,count,manual:true}:{kw,year:yr,count});
  e.personalHistory.sort((a,b)=>a.year-b.year||a.kw-b.kw);
  const maxW=S('pi_history_weeks');
  if(e.personalHistory.length>maxW)e.personalHistory=e.personalHistory.slice(-maxW);
  const last=e.personalHistory[e.personalHistory.length-1];   // neuester Eintrag bestimmt den «letzten Wert»
  e.lastPersonalKW=last.kw;e.lastPersonalCount=last.count;
}
function pmKwOptions(sel){
  const cur=dateToKW(today());
  return[-4,-3,-2,-1,0,1,2,3,4].map(i=>{const k=cur+i;return`<option value="${k}"${k===(sel??cur)?' selected':''}>${kwLabel(k)}${i===0?' (aktuell)':i===1?' (nächste)':''}</option>`;}).join('');
}
// --- einzelne Baustelle (Detail-Panel) ---
let _pmId=null;
function openPersonalManual(id){
  const e=data.find(x=>x.id===id);if(!e)return;_pmId=id;
  document.getElementById('pm-name').innerHTML=bsLabel(e);
  document.getElementById('pm-kw').innerHTML=pmKwOptions();
  pmFill();
  document.getElementById('pm-bg').style.display='flex';
  setTimeout(()=>{const i=document.getElementById('pm-cnt');i.focus();i.select();},50);
}
function pmFill(){
  const e=data.find(x=>x.id===_pmId);if(!e)return;
  const kwc=+document.getElementById('pm-kw').value,kw=kwNum(kwc),yr=kwYear(kwc);
  const h=persForKW(e,kw,yr);
  document.getElementById('pm-cnt').value=h?h.count:'';
  document.getElementById('pm-hint').textContent=h?`Vorhandener Wert (${h.manual?'manuell':'Import'}): ${h.count} – wird ersetzt.`:'Für diese KW ist noch kein Wert vorhanden.';
}
function savePersonalManual(){
  const e=data.find(x=>x.id===_pmId);if(!e)return;
  const v=document.getElementById('pm-cnt').value.trim();
  if(v===''||isNaN(+v)||+v<0){showToast('Bitte eine Personenzahl (0 oder mehr) eingeben');return;}
  const kwc=+document.getElementById('pm-kw').value,kw=kwNum(kwc),n=Math.round(+v);
  recordPersonalManual(e,kw,kwYear(kwc),n);
  saveNow();renderAll();if(document.getElementById('dp')&&e.id===selId)selEntry(e.id);
  document.getElementById('pm-bg').style.display='none';
  showToast(n===0?`✓ KW ${kw}: 0 Personen gespeichert – Tourguide schlägt die Baustelle nicht mehr vor`:`✓ KW ${kw}: ${n} Personen gespeichert`,3200);
}
// --- mehrere Baustellen einer Abteilung (Admin-Menü) ---
function openPersonalBulk(){
  const sel=document.getElementById('pmb-dept');
  const cur=sel.value;
  sel.innerHTML=getAllDepts().map(d=>`<option value="${escH(d)}">${escH(d)}</option>`).join('');
  if(cur)sel.value=cur;
  document.getElementById('pmb-kw').innerHTML=pmKwOptions();
  document.getElementById('pmb-new').innerHTML='';pmbNewRow(false);
  renderPersonalBulk();
  document.getElementById('pmb-bg').style.display='flex';
}
function renderPersonalBulk(){
  const dept=document.getElementById('pmb-dept').value,kwc=+document.getElementById('pmb-kw').value,kw=kwNum(kwc),yr=kwYear(kwc);
  const inact=!!(document.getElementById('pmb-inact')||{}).checked,srt=(a,b)=>(a.psp||'~').localeCompare(b.psp||'~')||a.name.localeCompare(b.name);
  const inDept=e=>e.type!=='werkhof'&&deptParts(e.dept).includes(dept);
  const act=data.filter(e=>e.active!==false&&inDept(e)).sort(srt),ina=inact?data.filter(e=>e.active===false&&inDept(e)).sort(srt):[];
  const list=[...act,...ina];
  document.getElementById('pmb-list').innerHTML=list.length?list.map((e,i)=>{
    const sep=i===act.length&&ina.length?`<div style="padding:6px 10px;font-size:11px;font-weight:700;color:var(--tx3);background:var(--sf2);border-bottom:1px solid var(--bd)">Inaktive Baustellen (${ina.length}) – Personal eintragen ändert den Status nicht, aktivieren im Detail-Panel</div>`:'';
    return sep+pmbRow(e,kw,yr);}).join(''):`<div style="padding:14px;font-size:12px;color:var(--tx3)">Keine ${inact?'':'aktiven '}Baustellen in dieser Abteilung.</div>`;
}
function pmbRow(e,kw,yr){
    const h=persForKW(e,kw,yr);
    const lastTxt=e.lastPersonalKW!==undefined?`zuletzt KW ${e.lastPersonalKW}: ${e.lastPersonalCount}`:'noch keine Angabe';
    return`<div style="display:flex;align-items:center;gap:10px;padding:6px 10px;border-bottom:1px solid var(--bd)">
      <span style="flex:1;min-width:0;font-size:12px">${bsLabel(e)}${e.paused?'':''}<div style="font-size:10px;color:var(--tx3)">${lastTxt}${h?` · KW ${kw}: <b>${h.count}</b>${h.manual?' (manuell)':''}`:''}</div></span>
      <input type="number" min="0" step="1" data-id="${e.id}" data-old="${h?h.count:''}" value="${h?h.count:''}" placeholder="–" style="width:80px;padding:6px 8px;border:1px solid var(--bd);border-radius:6px;background:var(--sf2);color:var(--tx);font-size:13px;text-align:right">
    </div>`;
}
// Neue (noch nicht erfasste) Baustellen: Zeile mit Name, PSP (optional), Personen → beim Speichern in die Sammelbox
function pmbNewRow(focus){
  const box=document.getElementById('pmb-new');if(!box)return;
  const inp='padding:6px 8px;border:1px solid var(--bd);border-radius:6px;background:var(--sf);color:var(--tx);font-size:12px;box-sizing:border-box';
  const row=document.createElement('div');row.className='pmb-nrow';
  row.style.cssText='display:flex;gap:6px;align-items:center;margin-bottom:6px;flex-wrap:wrap';
  row.innerHTML=`<input class="pmb-nname" type="text" placeholder="Name / Ort der Baustelle" style="${inp};flex:1;min-width:150px">
    <input class="pmb-npsp" type="text" placeholder="PSP (optional)" style="${inp};width:120px">
    <input class="pmb-ncnt" type="number" min="0" step="1" placeholder="Pers." onkeydown="if(event.key==='Enter'){event.preventDefault();pmbNewRow(true);}" style="${inp};width:80px;text-align:right">
    <button onclick="this.parentNode.remove()" title="Zeile entfernen" style="border:none;background:transparent;color:var(--tx3);cursor:pointer;font-size:14px;padding:2px 6px">✕</button>`;
  box.appendChild(row);
  if(focus){const n=row.querySelector('.pmb-nname');n.focus();n.scrollIntoView({block:'nearest'});}
}
// Liest die neuen Zeilen; null = Fehler (Name ohne Anzahl o.ä.), sonst Liste
function pmbNewItems(dept,kw,yr){
  const out=[];let bad=null;
  document.querySelectorAll('#pmb-new .pmb-nrow').forEach(r=>{
    const name=mgSafe(r.querySelector('.pmb-nname').value.trim()),psp=mgSafe(r.querySelector('.pmb-npsp').value.trim()),v=r.querySelector('.pmb-ncnt').value.trim();
    if(!name&&!psp&&v==='')return;
    if(!name&&!psp){bad=bad||'Bitte einen Namen (oder eine PSP) zur Personenzahl eintragen';return;}
    if(v===''||isNaN(+v)||+v<0){bad=bad||`Bitte die Personenzahl für «${name||psp}» eintragen`;return;}
    out.push({psp,name:name||psp,count:Math.round(+v),quelle:dept,dept,manual:true,kw,year:yr});
  });
  if(bad){showToast('⚠ '+bad,3500);return null;}
  return out;
}
function pmbToSammelbox(items){
  window._piCollectBox=window._piCollectBox||[];
  items.forEach(it=>{
    const dup=window._piCollectBox.find(x=>piPspKey(x.psp)===piPspKey(it.psp)&&piNormName(x.name)===piNormName(it.name));
    if(dup)Object.assign(dup,it);else window._piCollectBox.push(it);
  });
  sammelboxClean();
}
function savePersonalBulk(){
  const kwc=+document.getElementById('pmb-kw').value,kw=kwNum(kwc),yr=kwYear(kwc);let n=0,zeros=0,inaN=0;
  const nItems=pmbNewItems(document.getElementById('pmb-dept').value,kw,yr);if(!nItems)return;
  document.querySelectorAll('#pmb-list input[data-id]').forEach(inp=>{
    const v=inp.value.trim();if(v===''||isNaN(+v)||+v<0)return;
    if(v===inp.dataset.old)return;                       // unverändert
    const e=data.find(x=>x.id===+inp.dataset.id);if(!e)return;
    recordPersonalManual(e,kw,yr,Math.round(+v));n++;if(+v===0)zeros++;if(e.active===false&&+v>0)inaN++;
  });
  if(!n&&!nItems.length){showToast('Keine Änderungen eingegeben');return;}
  if(nItems.length)pmbToSammelbox(nItems);
  saveNow();renderAll();
  document.getElementById('pmb-bg').style.display='none';
  const parts=[];
  if(n)parts.push(`KW ${kw}: ${n} Baustelle(n)${zeros?` (${zeros}× 0 Personen – nicht für Tourguide)`:''}`);
  if(nItems.length)parts.push(`${nItems.length} neu → Sammelbox`);
  if(inaN)parts.push(`${inaN} inaktiv – ggf. aktivieren`);
  showToast('✓ '+parts.join(' · '),4000);
}
// ═══ PERSONALVERLAUF (aus den wöchentlichen Personal-Importen) ═══
function personalTrend(e){
  const h=e.personalHistory||[];if(h.length<2)return null;
  const last=h[h.length-1].count,prev=h[h.length-2].count;
  if(last>prev)return{sym:'↗',col:'#10B981',txt:`hochfahrend (${prev} → ${last})`};
  if(last<prev)return{sym:'↘',col:'#F59E0B',txt:`abnehmend (${prev} → ${last})`};
  return{sym:'→',col:'#94A3B8',txt:`gleichbleibend (${last})`};
}
let _phistOpen=false;
function renderPersonalHistory(e){
  const el=document.getElementById('dp-phist');if(!el)return;
  const h=(e.personalHistory||[]).slice(-26);
  if(!h.length){el.style.display='none';return;}
  el.style.display='';
  const max=Math.max(1,...h.map(x=>x.count));
  const tr=personalTrend(e);
  const bars=h.map(x=>`<div title="KW ${x.kw}/${x.year}: ${x.count} Pers." style="flex:1;min-width:4px;display:flex;flex-direction:column;justify-content:flex-end;height:100%">
      <div style="height:${Math.max(2,x.count/max*100)}%;background:${x.count?'#3B82F6':'rgba(148,163,184,.5)'};border-radius:2px 2px 0 0"></div></div>`).join('');
  el.innerHTML=`<div onclick="_phistOpen=!_phistOpen;renderPersonalHistory(data.find(x=>x.id===${e.id}))" style="display:flex;align-items:center;justify-content:space-between;padding:8px 0;cursor:pointer;font-size:11px;color:rgba(255,255,255,.75)">
      <span>📈 Personalverlauf <span style="color:rgba(255,255,255,.45)">(${h.length} Wochen)</span>${tr?` <span style="color:${tr.col};font-weight:700" title="${tr.txt}">${tr.sym}</span>`:''}</span>
      <span>${_phistOpen?'▾':'▸'}</span></div>
    ${_phistOpen?`<div style="display:flex;align-items:flex-end;gap:2px;height:70px;padding:4px 0">${bars}</div>
      <div style="display:flex;justify-content:space-between;font-size:9px;color:rgba(255,255,255,.45);padding-bottom:6px"><span>KW ${h[0].kw}</span><span>max ${max} Pers.</span><span>KW ${h[h.length-1].kw}</span></div>`:''}`;
}
// ═══ EINHEITLICHE BAUSTELLEN-BESCHRIFTUNG: PSP · Name · Abteilung ═══
function escH(s){return String(s??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
function bsLabelText(e){return[e.psp,e.name,e.dept].filter(Boolean).join(' · ');}
function bsLabel(e){
  if(!e)return'';
  return`${e.psp?`<b style="font-variant-numeric:tabular-nums">${escH(e.psp)}</b> · `:''}${escH(e.name)}${e.dept?` <span style="color:var(--tx3);font-size:11px">· ${escH(e.dept)}</span>`:''}${e.active===false?' <span style="font-size:10px;color:#94A3B8">(inaktiv)</span>':e.paused?' <span style="font-size:10px;color:#94A3B8">(pausiert)</span>':''}`;
}
// Listen-Eintrag (aus der Einsatzliste) – PSP · Name · Einheit
// Listen-Herkunft eines Import-Eintrags: bei mehreren Einsatzlisten jede Quelle mit Personenzahl,
// sonst die Listenzeile nur dann, wenn nicht eindeutig über die PSP erkannt.
function piSourcesHTML(it){
  if(!it||!it.match)return'';
  const oth=it.otherSrc&&Object.keys(it.otherSrc).length?`<div style="font-size:10px;color:#0369A1;margin-top:2px">🔗 + ${Object.entries(it.otherSrc).map(([q,n])=>`${n} Pers. von ${escH(q)}`).join(', ')} (früher importiert, zusammengezählt)</div>`:'';
  const wt=it.waitOther&&it.waitOther.length?`<div style="font-size:10px;color:#B45309;margin-top:2px">⏳ steht sonst auch auf ${it.waitOther.map(escH).join(', ')} – wird nicht pausiert, bis diese Liste importiert ist</div>`:'';
  return oth+wt+piSourcesBase(it);
}
function piSourcesBase(it){
  const src=it.sources||[it];
  if(src.length>1)return`<div style="font-size:10px;color:#0369A1;margin-top:2px">🔗 ${src.length} Listen zusammengezählt:</div>`+src.map(s=>`<div style="font-size:10px;color:var(--tx3);margin-left:10px">📄 ${listLabel(s)} · <b>${s.count} Pers.</b></div>`).join('');
  if(it.match.how!=='psp')return`<div style="font-size:10px;color:var(--tx3);margin-top:1px">📄 Liste: ${listLabel(it)}</div>`;
  return'';
}
// Rhythmus-Beschriftung für JEDEN Wert: 7 → «1W», 14 → «2W», 28 → «4W» … 182 → «6M»; lang: «1 Woche», «4 Wochen», «6 Monate».
// Werte, die weder ganze Wochen noch ganze Monate sind (z.B. 10), erscheinen als «10T» / «10 Tage».
function rhLabel(d,long){
  d=+d||0;if(!d)return'–';
  if(d%7===0&&d<=105){const w=d/7;return long?`${w} ${w===1?'Woche':'Wochen'}`:`${w}W`;}
  if(d>=170&&d<=190){return long?'6 Monate':'6M';}
  if(d>=28&&d%30===0){const m=d/30;return long?`${m} Monate`:`${m}M`;}
  return long?`${d} Tage`:`${d}T`;
}
// PSP-Präfix für Karten (fett, gleichbreite Ziffern) und Personal-Anzeige fürs Handy
function pspPre(psp){return psp?`<span style="font-weight:700;font-variant-numeric:tabular-nums">${escH(psp)}</span> · `:'';}
function mobPersHTML(e){
  if(!e||e.lastPersonalKW===undefined)return'';
  const t=personalTrend(e);
  return`<span style="display:inline-flex;align-items:center;gap:3px;font-size:11px;font-weight:600;color:${e.lastPersonalCount?'var(--tx2)':'#B45309'};background:var(--sf2);border:1px solid var(--bd);border-radius:10px;padding:1px 7px">👷 ${e.lastPersonalCount} Pers.<span style="font-weight:400;color:var(--tx3)"> KW ${e.lastPersonalKW}</span>${t?`<span style="color:${t.col};font-weight:700" title="${t.txt}">${t.sym}</span>`:''}</span>`;
}
function listLabel(it){return`${it.psp?`<b style="font-variant-numeric:tabular-nums">${escH(it.psp)}</b> · `:''}${escH(it.name)}${it.quelle?` <span style="color:var(--tx3);font-size:11px">· ${escH(it.quelle)}</span>`:''}`;}
// Auswahlliste aller Baustellen, nach Abteilung gruppiert, Option = «PSP · Name · Abteilung»
function bsOptionsHTML(){
  const act=data.filter(e=>e.active!==false),ina=data.filter(e=>e.active===false);
  const byDept={};act.forEach(e=>{const d=e.dept||'Ohne Abteilung';(byDept[d]=byDept[d]||[]).push(e);});
  const sortE=(a,b)=>(a.psp||'~').localeCompare(b.psp||'~')||a.name.localeCompare(b.name);
  return Object.keys(byDept).sort().map(d=>`<optgroup label="${escH(d)}">${byDept[d].sort(sortE).map(e=>`<option value="${e.id}">${escH(bsLabelText(e))}${e.paused?' (pausiert)':''}</option>`).join('')}</optgroup>`).join('')+
    (ina.length?`<optgroup label="— inaktive Baustellen —">${ina.sort(sortE).map(e=>`<option value="${e.id}">${escH(bsLabelText(e))} (inaktiv)</option>`).join('')}</optgroup>`:'');
}
// Suchfeld + Auswahl: Tippen filtert (PSP, Name oder Abteilung, mehrere Wörter); bei genau 1 Treffer wird er gewählt
function bsPickerHTML(selId,extraStyle){
  return`<span style="display:inline-flex;flex-direction:column;gap:3px;${extraStyle||''}">
    <input type="text" placeholder="🔍 PSP, Name oder Abteilung…" oninput="bsFilterSel(this.value,'${selId}')" style="font-size:11px;padding:5px 7px;border:1px solid var(--bd);border-radius:6px;background:var(--sf);color:var(--tx);width:100%;box-sizing:border-box">
    <select id="${selId}" style="font-size:12px;padding:6px;border-radius:6px;border:1px solid var(--bd);background:var(--sf);color:var(--tx);width:100%"><option value="">— Baustelle wählen —</option>${bsOptionsHTML()}</select>
  </span>`;
}
function bsFilterSel(q,selId){
  const sel=document.getElementById(selId);if(!sel)return;
  const toks=q.toLowerCase().split(/\s+/).filter(Boolean);
  let hits=[];
  sel.querySelectorAll('option').forEach(o=>{if(!o.value)return;const ok=toks.every(t=>o.textContent.toLowerCase().includes(t)||(o.parentElement.label||'').toLowerCase().includes(t));o.hidden=!ok;if(ok)hits.push(o);});
  sel.querySelectorAll('optgroup').forEach(g=>{g.hidden=![...g.children].some(o=>!o.hidden);});
  if(hits.length===1)sel.value=hits[0].value;else if(toks.length&&!hits.some(o=>o.value===sel.value))sel.value='';
}
// ═══ PERSONAL-IMPORT: Baustellen, die NICHT auf der Einsatzliste stehen ═══
// Jede Einsatzliste (quelle) ist einer Planer-Abteilung zugeordnet (automatisch per Name, änderbar).
// Eine Abteilung wird nur geprüft, wenn ALLE ihr zugeordneten Einsatzlisten im aktuellen Import sind
// (z.B. Niederlassung Basel = Basel TB + Basel EB) - so funktioniert 1 Liste genauso wie mehrere.
function autoMapQuelle(q){
  const ql=q.toLowerCase();const depts=getAllDepts();
  const ex=depts.find(d=>d.toLowerCase()===ql);if(ex)return ex;
  const cont=depts.filter(d=>ql.includes(d.toLowerCase())).sort((a,b)=>b.length-a.length)[0];
  if(cont)return cont;
  // Schreibweise tolerant: nur Buchstaben/Ziffern, doppelte Buchstaben wie einfache – der Konverter schreibt «Läderach Weibel AG»,
  // die Abteilung heisst (historisch, Name bleibt wegen gespeicherter Daten) «Läderrach Weibel AG»
  const nz=s=>s.toLowerCase().replace(/[^a-z0-9äöüàâéèêëïîôç]/g,'').replace(/(.)\1+/g,'$1');
  const nq=nz(q);return nq&&depts.find(d=>nz(d)===nq)||'';
}
// ═══ Dieselbe Baustelle auf mehreren Einsatzlisten (z.B. Olten TB + EB), in getrennten Importen ═══
// personalHistory-Einträge merken die Personen pro Liste (src:{quelle:anzahl}); ein Import ersetzt nur
// seine eigenen Listen, die anderen bleiben -> count = Summe, unabhängig von der Reihenfolge.
function piSrcOf(it){const o={};(it.sources||[it]).forEach(x=>{const q=x.quelle||'?';o[q]=(o[q]||0)+(+x.count||0);});return o;}
function piImportQuellen(){return new Set(((_piPending&&_piPending.rawEntries)||[]).map(r=>r.quelle||'?'));}
// Personen dieser KW von anderen (nicht in diesem Import enthaltenen) Listen
function piOtherSrc(e,kw,yr,qs){const h=(e.personalHistory||[]).find(x=>x.kw===kw&&x.year===yr);const o={};if(h&&h.src)Object.entries(h.src).forEach(([q,n])=>{if(!qs.has(q)&&n>0)o[q]=n;});return o;}
// Andere Liste erwartet: in der Import-KW oder der Woche davor stand die Baustelle mit Personal auf einer Liste,
// die in diesem Import fehlt -> nicht pausieren, auf die andere Liste warten
function piWaitOther(e,kw,yr,qs){
  const pv=piPrevKW(kw,yr);const out=new Set();
  (e.personalHistory||[]).filter(h=>h.src&&((h.kw===kw&&h.year===yr)||(h.kw===pv.kw&&h.year===pv.year))).forEach(h=>Object.entries(h.src).forEach(([q,n])=>{if(!qs.has(q)&&n>0)out.add(q);}));
  return[...out];
}
function piComputeMissing(){
  if(!_piPending)return;
  const b=_piPending.buckets;
  const quellen=[...new Set((_piPending.rawEntries||[]).map(r=>r.quelle).filter(Boolean))];
  deptMeta._quelleMap=deptMeta._quelleMap||{};
  const qm=deptMeta._quelleMap;let changed=false;
  quellen.forEach(q=>{if(!(q in qm)){qm[q]=autoMapQuelle(q);changed=true;}});
  if(changed)saveDepts();
  const depts=[...new Set(quellen.map(q=>qm[q]).filter(Boolean))];
  const covered=[],partial=[];
  depts.forEach(d=>{const all=Object.keys(qm).filter(q=>qm[q]===d);const miss=all.filter(q=>!quellen.includes(q));(miss.length?partial:covered).push({dept:d,miss});});
  const matched=new Set();
  ['pause','review','reactivate','noop','reactivateInactive','inactiveInfo','excluded'].forEach(k=>(b[k]||[]).forEach(it=>{if(it.match&&it.match.entry)matched.add(it.match.entry.id);}));
  const cov=new Set(covered.map(x=>x.dept));
  const qs=piImportQuellen(),tkw=_piPending.targetKW,tyr=_piPending.targetYear||new Date().getFullYear();
  b.missing=data.filter(e=>e.active&&!e.paused&&!e.noAudit&&e.type!=='werkhof'&&!e.excludeFromPersonalReview&&!matched.has(e.id)&&deptParts(e.dept).some(d=>cov.has(d))&&!piWaitOther(e,tkw,tyr,qs).length)
    .sort((x,y)=>(x.dept||'').localeCompare(y.dept||'')||x.name.localeCompare(y.name))
    .map(e=>({name:e.name,psp:e.psp,count:null,match:{entry:e},isNew:!e.lastAudit&&!e.resumeFrom}));
  _piPending.coverage={quellen,covered,partial,unmapped:quellen.filter(q=>!qm[q])};
}
function setQuelleMap(q,d){
  deptMeta._quelleMap=deptMeta._quelleMap||{};deptMeta._quelleMap[q]=d;saveDepts();
  piComputeMissing();piRenderPreview();
}
function piMissingHTML(){
  if(!_piPending||!_piPending.coverage)return'';
  const{quellen,covered,partial}=_piPending.coverage;const b=_piPending.buckets;
  const qm=deptMeta._quelleMap||{};const depts=getAllDepts();
  const sel=q=>`<select data-q="${q.replace(/"/g,'&quot;')}" onchange="setQuelleMap(this.dataset.q,this.value)" style="font-size:11px;padding:3px 5px;border:1px solid ${qm[q]?'var(--bd)':'#F59E0B'};border-radius:5px;background:var(--sf);color:var(--tx);max-width:220px"><option value="">— keine Abteilung (nicht prüfen) —</option>${depts.map(d=>`<option value="${d.replace(/"/g,'&quot;')}"${qm[q]===d?' selected':''}>${d}</option>`).join('')}</select>`;
  let h=`<details style="margin-bottom:12px;padding:8px 10px;background:var(--sf2);border-radius:8px;font-size:11px;color:var(--tx2)" ${(_piPending.coverage.unmapped.length||partial.length)?'open':''}>
    <summary style="cursor:pointer;font-weight:600;color:var(--tx)">🗂️ Einsatzlisten → Abteilungen (${covered.length} Abteilung(en) werden auf fehlende Baustellen geprüft)</summary>
    <div style="margin-top:6px">${quellen.map(q=>`<div style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:3px 0"><span>${q}</span>${sel(q)}</div>`).join('')}</div>
    ${partial.length?`<div style="margin-top:6px;color:#92400E">⚠ Nicht geprüft, weil nicht alle Listen der Abteilung importiert wurden: ${partial.map(p=>`<b>${p.dept}</b> (fehlt: ${p.miss.join(', ')})`).join(' · ')}</div>`:''}
  </details>`;
  if(b.missing&&b.missing.length){
    h+=`<div style="margin-bottom:14px">
      <div style="font-size:12px;font-weight:700;color:#DC2626;margin-bottom:4px">🔍 Nicht auf der Einsatzliste – pausieren? (${b.missing.length})</div>
      <div style="font-size:11px;color:var(--tx3);margin-bottom:6px">Aktive Baustellen der geprüften Abteilungen, die auf keiner importierten Liste stehen. Angehakt = wird pausiert (taucht die Baustelle später wieder mit Personal auf einer Liste auf, schlägt der Import die Reaktivierung vor). Neu erfasste, noch nie auditierte Baustellen sind nicht vorausgewählt.</div>
      ${b.missing.map((it,i)=>{const e=it.match.entry;return`<label style="display:flex;align-items:center;gap:8px;padding:6px 10px;background:var(--sf2);border-radius:8px;margin-bottom:4px;font-size:12px;color:var(--tx)">
        <input type="checkbox" data-key="missing" data-idx="${i}" ${(()=>{const t=(_piPending.ticks||{})['missing:'+e.id];return t!==undefined?t:!it.isNew;})()?'checked':''}>
        <span style="flex:1;min-width:0">${bsLabel(e)}${it.isNew?' <span style="font-size:10px;color:#0284C7">(neu, noch nie auditiert)</span>':''}</span>
      </label>`;}).join('')}
    </div>`;
  }
  return h;
}
function setAbtMap(abt,dept){
  deptMeta._abtMap=deptMeta._abtMap||{};
  if(dept)deptMeta._abtMap[abt]=dept;else delete deptMeta._abtMap[abt];
  saveDepts();renderDeptTable();
}
function deptMA(dept,yr){return((deptMeta[dept]||{}).ma||{})[String(yr)]||0;}
function renderAbtMap(){
  const box=document.getElementById('dept-abtmap');if(!box)return;
  const vals=unmappedPersonAbts();
  if(!vals.length){box.innerHTML='';return;}
  const opts=getAllDepts();
  box.innerHTML=`<div style="font-size:12px;font-weight:700;color:var(--tx);margin:4px 0 4px">👤 Personen-Register → Abteilung</div>
    <div style="font-size:11px;color:var(--tx3);margin-bottom:6px">Diese Abteilungs-Bezeichnungen aus dem Personen-Register passen nicht automatisch. Einmal zuordnen – danach zählen die Personen-Audits bei der richtigen Abteilung.</div>
    <div style="max-height:220px;overflow-y:auto;border:1px solid var(--bd);border-radius:var(--rs);margin-bottom:12px">${vals.map(v=>{const cur=(deptMeta._abtMap||{})[v]||'';const n=persons.filter(p=>(p.abt||'').trim()===v).length;return`<div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;align-items:center;padding:6px 10px;border-bottom:1px solid var(--bd)">
      <span style="font-size:12px">${v} <span style="color:var(--tx3);font-size:10px">(${n} Pers.)</span></span>
      <select data-v="${v.replace(/"/g,'&quot;')}" onchange="setAbtMap(this.dataset.v,this.value)" style="padding:5px;border:1px solid ${cur?'var(--bd)':'#F59E0B'};border-radius:5px;background:var(--sf);color:var(--tx);font-size:12px"><option value="">— nicht zugeordnet —</option>${opts.map(d=>`<option value="${d.replace(/"/g,'&quot;')}"${d===cur?' selected':''}>${d}</option>`).join('')}</select>
    </div>`;}).join('')}</div>`;
}
// ═══ BAUFERIEN pro Abteilung ═══ deptMeta[abteilung].bauferien=[{id,von,bis,label}] (synchronisiert)
function bauferienOf(dept){return((deptMeta[dept]||{}).bauferien)||[];}
// Bauferien einer Baustelle an einem Datum (bei mehreren Abteilungen: irgendeine) → {dept,von,bis,label} oder null
function bauferienAt(e,ds){if(!e||!ds)return null;for(const d of deptParts(e.dept)){const f=bauferienOf(d).find(x=>ds>=x.von&&ds<=x.bis);if(f)return{dept:d,...f};}return null;}
function openBauferien(dept){
  const body=admModal('🏖 Bauferien – '+dept,'<div id="bf-body"></div>');
  renderBauferien(dept);
}
function renderBauferien(dept){
  const el=document.getElementById('bf-body');if(!el)return;
  const list=bauferienOf(dept).slice().sort((a,b)=>a.von.localeCompare(b.von));
  const today_=today();
  el.innerHTML=`<p>In diesen Zeiträumen ist auf den Baustellen dieser Einheit niemand. Der Tourguide plant dort keine Audits, die KW-Planung warnt.</p>
    <div class="adm-fields"><input type="date" id="bf-von" title="Von"><input type="date" id="bf-bis" title="Bis"><input id="bf-lbl" placeholder="Bezeichnung, z.B. Sommer-Bauferien"></div>
    <p><button type="button" class="ui-btn ui-btn-pri" onclick="addBauferien(this.dataset.d)" data-d="${escH(dept)}">+ Bauferien erfassen</button></p>
    ${list.length?`<table class="adm-tbl"><tr><th>Von</th><th>Bis</th><th>Bezeichnung</th><th></th></tr>${list.map(f=>`<tr style="${f.bis<today_?'opacity:.5':''}"><td>${fd(f.von)}</td><td>${fd(f.bis)}</td><td>${escH(f.label||'')}</td><td style="text-align:right"><button type="button" class="ui-btn" data-d="${escH(dept)}" onclick="rmBauferien(this.dataset.d,${f.id})">Löschen</button></td></tr>`).join('')}</table>`:'<p>Noch keine Bauferien erfasst.</p>'}`;
}
function addBauferien(dept){
  const von=document.getElementById('bf-von').value,bis=document.getElementById('bf-bis').value,label=(document.getElementById('bf-lbl').value||'').trim()||'Bauferien';
  if(!von||!bis){showToast('Von und Bis sind nötig');return;}
  if(bis<von){showToast('Bis muss nach Von sein');return;}
  deptMeta[dept]=deptMeta[dept]||{};deptMeta[dept].bauferien=[...bauferienOf(dept),{id:Date.now(),von,bis,label}];
  saveDepts();renderBauferien(dept);renderDeptList();showToast('🏖 Bauferien erfasst: '+dept);
}
function rmBauferien(dept,id){
  undoPoint('Bauferien gelöscht ('+dept+')',()=>{renderBauferien(dept);renderDeptList();});
  deptMeta[dept].bauferien=bauferienOf(dept).filter(x=>x.id!==id);
  saveDepts();renderBauferien(dept);renderDeptList();
}
function renderDeptList(){
  renderAbtMap();
  const el=document.getElementById('dept-list');if(!el)return;
  const ysel=document.getElementById('dept-ma-year');
  if(ysel&&!ysel.options.length){const y=new Date().getFullYear();ysel.innerHTML=[y-1,y,y+1].map(v=>`<option${v===y?' selected':''}>${v}</option>`).join('');}
  const yr=ysel?ysel.value:new Date().getFullYear();
  const all=getAllDepts();
  if(!all.length){el.innerHTML='<div style="padding:12px;font-size:12px;color:var(--tx3)">Keine Abteilungen erfasst.</div>';return;}
  el.innerHTML=`<div style="display:grid;grid-template-columns:1fr 70px 110px 70px 32px;gap:6px;padding:6px 10px;font-size:10px;font-weight:600;color:var(--tx2);border-bottom:1px solid var(--bd);background:var(--sf2)"><span>Abteilung</span><span style="text-align:center">Baustellen</span><span style="text-align:center">Mitarbeitende ${yr}</span><span style="text-align:center">Bauferien</span><span></span></div>`+
  all.map(d=>{
    const used=data.filter(e=>deptParts(e.dept).includes(d)).length;
    const q=d.replace(/"/g,'&quot;');
    return`<div style="display:grid;grid-template-columns:1fr 70px 110px 70px 32px;gap:6px;align-items:center;padding:6px 10px;border-bottom:1px solid var(--bd)">
      <input value="${q}" data-old="${q}" onchange="renameDept(this.dataset.old,this.value)" style="padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:12px">
      <span style="text-align:center;font-size:12px;color:var(--tx2)">${used}</span>
      <input type="number" min="0" value="${deptMA(d,yr)||''}" placeholder="—" data-d="${q}" onchange="setDeptMA(this.dataset.d,this.value)" style="padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:12px;text-align:center">
      <button onclick="openBauferien(this.dataset.d)" data-d="${q}" title="Bauferien dieser Einheit" style="padding:4px 6px;border:1px solid var(--bd);border-radius:5px;background:var(--sf2);cursor:pointer;font-size:11px;color:var(--tx)">🏖 ${bauferienOf(d).filter(f=>f.bis>=today()).length||''}</button>
      <button onclick="removeDept(this.dataset.d)" data-d="${q}" title="${used?'In Verwendung – nicht löschbar':'Löschen'}" style="background:none;border:none;cursor:pointer;color:${used?'var(--tx3)':'#EF4444'};font-size:13px">🗑</button>
    </div>`;
  }).join('');
}

