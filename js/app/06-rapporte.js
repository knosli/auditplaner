// ═══ RAPPORTE: ein Eintrag pro teilnehmender Person ═══
// Jede Person hat ihren eigenen Eintrag (separat bestätigen/absagen/verschieben). groupId verbindet
// die Einträge desselben Termins, team = alle ursprünglich Teilnehmenden. Alte gemeinsame Einträge
// (auditors mit mehreren Namen) werden hier einmalig aufgeteilt.
function normalizeRapporte(){
  let changed=false;const out=[];
  rapporte.forEach(r=>{
    const auds=(r.auditors&&r.auditors.length)?r.auditors:(r.auditor?[r.auditor]:[]);
    if(r.auditor&&r.groupId&&auds.length===1){out.push(r);return;}
    changed=true;
    const gid=r.groupId||('g'+r.id);
    auds.forEach((a,i)=>out.push({...r,id:i===0?r.id:r.id*100+i,auditor:a,auditors:[a],team:r.team||auds,groupId:gid}));
  });
  if(changed){rapporte=out;setTimeout(()=>{try{saveNow();}catch(e){}},500);}
}
function rpGroup(r){return rapporte.filter(x=>x.groupId===r.groupId);}
function rpTermine(arr){return new Set(arr.map(r=>r.groupId||r.id)).size;}
// ═══ RAPPORT-ARTEN (verwaltbar, im Admin-Menü) ═══
// Liste liegt in deptMeta._rapportTypes (wird wie die Abteilungen über Supabase synchronisiert).
const RAPPORT_TYPES_DEFAULT=['SiBe-Rapport','QM/UM Rapport','Bauführerrapport','Polierrapport','Andere Sitzung'];
function rapportTypes(){
  const t=deptMeta._rapportTypes;
  return(Array.isArray(t)&&t.length)?t.slice():RAPPORT_TYPES_DEFAULT.slice();
}
function fillRapportTypeSelects(){
  ['rp-type','rpe-type'].forEach(id=>{
    const el=document.getElementById(id);if(!el)return;
    const cur=el.value;const list=rapportTypes();
    if(cur&&!list.includes(cur))list.push(cur); // Art eines bestehenden Termins nie verlieren
    el.innerHTML=list.map(t=>`<option value="${escH(t)}">${escH(t)}</option>`).join('');
    if(cur)el.value=cur;
  });
}
function openRapportTypes(){
  renderRapportTypes();
  document.getElementById('rpt-bg').style.display='flex';
  initStickyFooters();
}
function renderRapportTypes(){
  const list=rapportTypes();
  const used=t=>rapporte.filter(r=>r.type===t).length;
  document.getElementById('rpt-list').innerHTML=list.map((t,i)=>`<div style="display:grid;grid-template-columns:1fr 60px 28px 28px;gap:6px;align-items:center;padding:6px 10px;border-bottom:1px solid var(--bd)">
      <input value="${escH(t)}" data-old="${escH(t)}" onchange="renameRapportType(this.dataset.old,this.value)" style="padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:12px">
      <span style="text-align:center;font-size:11px;color:var(--tx3)">${used(t)} Termine</span>
      <button onclick="moveRapportType(${i},-1)" ${i===0?'disabled':''} title="Nach oben" style="background:none;border:none;cursor:pointer;color:var(--tx2);font-size:13px;opacity:${i===0?.3:1}">↑</button>
      <button onclick="removeRapportType('${escH(t).replace(/'/g,"\\'")}')" title="${used(t)?'In Verwendung – nicht löschbar':'Löschen'}" style="background:none;border:none;cursor:pointer;color:${used(t)?'var(--tx3)':'#EF4444'};font-size:13px">🗑</button>
    </div>`).join('');
}
function saveRapportTypes(list){
  deptMeta._rapportTypes=list;saveDepts();fillRapportTypeSelects();renderRapportTypes();
  if(document.getElementById('rp-list'))renderRapporte();
}
function addRapportType(){
  const inp=document.getElementById('rpt-new');const v=(inp.value||'').trim();
  if(!v)return;
  const list=rapportTypes();
  if(list.some(t=>t.toLowerCase()===v.toLowerCase())){showToast('Art existiert bereits',2500);return;}
  list.push(v);inp.value='';saveRapportTypes(list);showToast('✓ «'+v+'» hinzugefügt',2000);
}
function renameRapportType(oldT,newT){
  newT=(newT||'').trim();
  if(!newT||newT===oldT){renderRapportTypes();return;}
  const list=rapportTypes();
  if(list.some(t=>t!==oldT&&t.toLowerCase()===newT.toLowerCase())){showToast('Art existiert bereits',2500);renderRapportTypes();return;}
  let n=0;rapporte.forEach(r=>{if(r.type===oldT){r.type=newT;n++;}});
  saveRapportTypes(list.map(t=>t===oldT?newT:t));
  if(n)saveNow();
  showToast(`✓ «${oldT}» → «${newT}»${n?' ('+n+' Termine angepasst)':''}`,3000);
}
function removeRapportType(t){
  const n=rapporte.filter(r=>r.type===t).length;
  if(n){showToast(`«${t}» wird von ${n} Termin(en) verwendet – erst umbenennen oder die Termine ändern`,4500);return;}
  if(rapportTypes().length<=1){showToast('Mindestens eine Art muss bleiben',2500);return;}
  undoPoint(`Rapport-Art «${t}» gelöscht`,()=>{fillRapportTypeSelects();renderRapportTypes();});
  saveRapportTypes(rapportTypes().filter(x=>x!==t));
}
function moveRapportType(i,d){
  const list=rapportTypes();const j=i+d;if(j<0||j>=list.length)return;
  [list[i],list[j]]=[list[j],list[i]];saveRapportTypes(list);
}
// ═══ RAPPORTE ═══
let _rpShowAllSeries=false;
function renderRapporte(){
  fillRapportTypeSelects();
  const ysel=document.getElementById('rp-year');
  if(ysel&&!ysel.options.length){const y=new Date().getFullYear();ysel.innerHTML=[y-2,y-1,y,y+1].map(v=>`<option${v===y?' selected':''}>${v}</option>`).join('');}
  const dEl=document.getElementById('rp-date');if(dEl&&!dEl.value)dEl.value=today();
  const dSel=document.getElementById('rp-dept');
  if(dSel){const cur=dSel.value;dSel.innerHTML='<option value="">— keine / übergreifend —</option>'+getAllDepts().map(d=>`<option value="${d.replace(/"/g,'&quot;')}">${d}</option>`).join('');dSel.value=cur;}
  const box=document.getElementById('rp-auds');
  if(box&&!box.dataset.init){
    box.innerHTML=auditors.map(a=>`<label style="display:inline-flex;align-items:center;gap:5px;padding:5px 10px;border:1px solid var(--bd);border-radius:16px;font-size:12px;cursor:pointer;background:var(--sf2)"><input type="checkbox" value="${a.replace(/"/g,'&quot;')}" ${a===currentUser?'checked':''}> ${a}</label>`).join('');
    box.dataset.init='1';
  }
  const yr=ysel?ysel.value:String(new Date().getFullYear());
  const list=rapporte.filter(r=>!r.planned&&(r.date||'').startsWith(yr)).sort((a,b)=>b.date.localeCompare(a.date));
  const _seenG=new Set();const listG=list.filter(r=>{const g=r.groupId||r.id;if(_seenG.has(g))return false;_seenG.add(g);return true;});
  const _pg=new Set();
  const planned=rapporte.filter(r=>r.planned).sort((a,b)=>(a.date+(a.time||'')).localeCompare(b.date+(b.time||''))).filter(r=>{const g=r.groupId||r.id;if(_pg.has(g))return false;_pg.add(g);return true;});
  const seriesCount={},seriesLast={},seenSeries=new Set();
  planned.forEach(r=>{if(r.seriesId){seriesCount[r.seriesId]=(seriesCount[r.seriesId]||0)+1;seriesLast[r.seriesId]=r.date;}});
  const plannedShown=_rpShowAllSeries?planned:planned.filter(r=>{if(!r.seriesId)return true;if(seenSeries.has(r.seriesId))return false;seenSeries.add(r.seriesId);return true;});
  // Zusammenfassung: nach Art, nach Abteilung, nach Auditor
  const cnt=(arr,fn)=>{const m={};arr.forEach(x=>(fn(x)||[]).forEach(k=>{m[k]=(m[k]||0)+1;}));return Object.entries(m).sort((a,b)=>b[1]-a[1]);};
  const chips=(title,entries)=>entries.length?`<div style="margin-bottom:8px"><div style="font-size:10px;font-weight:600;color:var(--tx2);margin-bottom:4px">${title}</div><div style="display:flex;flex-wrap:wrap;gap:6px">${entries.map(([k,v])=>`<span style="padding:4px 10px;background:var(--sf2);border:1px solid var(--bd);border-radius:14px;font-size:11px">${k}: <b>${v}</b></span>`).join('')}</div></div>`:'';
  document.getElementById('rp-summary').innerHTML=`
    <div style="display:flex;align-items:baseline;gap:8px;margin-bottom:10px"><span style="font-size:26px;font-weight:800;color:var(--tx)">${rpTermine(list)}</span><span style="font-size:12px;color:var(--tx2)">Rapport-Termine ${yr}</span><span style="font-size:12px;color:var(--tx3)">· ${list.length} Teilnahmen</span></div>
    ${chips('Termine nach Art',cnt(listG,r=>[r.type]))}
    ${chips('Termine nach Abteilung',cnt(listG,r=>[r.dept||'Übergreifend']))}
    ${chips('Teilnahmen nach Auditor',cnt(list,r=>[r.auditor]))}`;
  const isAdmin=document.body.classList.contains('admin-mode');
  const row=(r,isPlan)=>`
    <div style="display:flex;align-items:center;gap:10px;padding:8px 10px;border-bottom:1px solid var(--bd);font-size:12px;${isPlan?'background:#F0F9FF':''}">
      <span style="width:92px;flex-shrink:0;color:var(--tx2)">${fd(r.date)}${r.time?'<br><span style="font-size:10px">'+r.time+' Uhr</span>':''}</span>
      <span style="flex:1;min-width:0"><b>${r.type}</b>${r.seriesId?' <span title="Teil einer Serie" style="font-size:10px;color:#0284C7">🔁</span>':''}${r.dept?' · '+r.dept:''}${r.ort?` <span style="color:var(--tx2)">· ${r.ort}</span>`:''}${r.addr?`<div style="font-size:11px;color:var(--tx2)">📍 ${r.addr}</div>`:''}${r.note?`<div style="font-size:11px;color:var(--tx3)">${r.note}</div>`:''}</span>
      <span style="display:flex;gap:3px;flex-shrink:0">${rpGroup(r).map(m=>{const cd=(AUD_CODES[m.auditor]||m.auditor.split(' ').map(w=>w[0]).join('')).slice(0,4);return m.planned?`<span title="${m.auditor}: geplant" style="width:22px;height:22px;border-radius:50%;border:2px solid ${aC(m.auditor)};color:${aC(m.auditor)};font-size:8px;font-weight:700;display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box">${cd}</span>`:`<span title="${m.auditor}: teilgenommen" style="width:22px;height:22px;border-radius:50%;background:${aC(m.auditor)};color:#fff;font-size:8px;font-weight:700;display:inline-flex;align-items:center;justify-content:center">✓</span>`;}).join('')}</span>
      ${(()=>{const mine=rpGroup(r).find(m=>m.auditor===currentUser);const target=mine||(isAdmin?r:null);if(!target)return'';return`${mine&&mine.planned&&isPlan?`<button onclick="confirmRapport(${mine.id})" style="padding:4px 9px;border:none;border-radius:6px;background:#10B981;color:#fff;font-size:11px;cursor:pointer;white-space:nowrap">✓ Teilgenommen</button>`:''}<button onclick="openRapportEdit(${target.id})" title="Bearbeiten / Absagen" style="padding:4px 8px;border:1px solid var(--bd);border-radius:6px;background:var(--sf2);font-size:11px;cursor:pointer">✏️</button>`;})()}
    </div>`;
  document.getElementById('rp-list').innerHTML=
    `<div style="display:flex;align-items:center;justify-content:space-between;margin:4px 0 6px"><span style="font-size:11px;font-weight:700;color:#0284C7">📅 Geplant (${planned.length})</span>${planned.length?``:''}</div>`+
    (plannedShown.length?plannedShown.map(r=>row(r,true)+(r.seriesId&&seriesCount[r.seriesId]>1?`<div style="font-size:10px;color:#0284C7;padding:0 10px 6px 112px;background:#F0F9FF;border-bottom:1px solid var(--bd)">🔁 nächster Termin der Serie · danach noch ${seriesCount[r.seriesId]-1} weitere bis ${fd(seriesLast[r.seriesId])} <a href="#" onclick="event.preventDefault();_rpShowAllSeries=!_rpShowAllSeries;renderRapporte()" style="color:#0284C7">${_rpShowAllSeries?'Serien zusammenfassen':'alle anzeigen'}</a></div>`:'')).join(''):'<div style="font-size:11px;color:var(--tx3);padding:6px">Keine geplanten Rapporte.</div>')+
    `<div style="font-size:11px;font-weight:700;color:var(--tx2);margin:16px 0 6px">✅ Teilgenommen ${yr} (${list.length})</div>`+
    (list.length?list.map(r=>row(r,false)).join(''):'<div style="font-size:11px;color:var(--tx3);padding:6px">Keine Rapporte in diesem Jahr.</div>');
}
// Letzte Adresse/Zeit/Dauer/Abteilung des gleichen Rapport-Typs vorbelegen (z.B. SiBe-Rapport immer gleicher Ort)
function rpPrefillFromType(){
  const type=document.getElementById('rp-type').value;
  const last=rapporte.filter(r=>r.type===type).sort((a,b)=>b.date.localeCompare(a.date))[0];
  if(!last)return;
  const set=(id,v)=>{const el=document.getElementById(id);if(el&&!el.value&&v)el.value=v;};
  set('rp-addr',last.addr);set('rp-time',last.time);
  if(last.dur)document.getElementById('rp-dur').value=String(last.dur);
  if(last.dept&&!document.getElementById('rp-dept').value)document.getElementById('rp-dept').value=last.dept;
  if(last.addr&&!document.getElementById('rp-addr').dataset.touched){window._rpPendingLat=last.lat||null;window._rpPendingLng=last.lng||null;}
}
function rpAddDays(ds,n){const d=parseDate(ds);d.setDate(d.getDate()+n);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function rpAddMonth(ds,k){const[y,m,d]=ds.split('-').map(Number);const t=new Date(y,m-1+k,1);const last=new Date(t.getFullYear(),t.getMonth()+1,0).getDate();t.setDate(Math.min(d,last));return t.getFullYear()+'-'+String(t.getMonth()+1).padStart(2,'0')+'-'+String(t.getDate()).padStart(2,'0');}
function addRapport(){
  const date=document.getElementById('rp-date').value;
  const type=document.getElementById('rp-type').value;
  const dept=document.getElementById('rp-dept').value;
  const ort=document.getElementById('rp-ort').value.trim();
  const note=document.getElementById('rp-note').value.trim();
  const time=document.getElementById('rp-time').value;
  const dur=+document.getElementById('rp-dur').value||60;
  const addr=document.getElementById('rp-addr').value.trim();
  const done=document.getElementById('rp-done').checked;
  const rpt=document.getElementById('rp-rep').value;
  const until=document.getElementById('rp-until').value;
  const auds=[...document.querySelectorAll('#rp-auds input:checked')].map(x=>x.value);
  if(!date){showToast('Datum erforderlich');return;}
  if(!auds.length){showToast('Mindestens einen Auditor wählen');return;}
  const base={time,dur,type,dept,ort,note,addr,lat:addr?window._rpPendingLat||null:null,lng:addr?window._rpPendingLng||null:null,auditors:auds};
  // Termine berechnen (Serie oder einmalig)
  let dates=[date];
  if(rpt&&!done){
    if(!until){showToast('Für eine Serie bitte ein Enddatum («bis») wählen');return;}
    if(until<date){showToast('Enddatum liegt vor dem Startdatum');return;}
    dates=[];let cur=date,k=0;
    while(cur<=until&&dates.length<200){dates.push(cur);k++;cur=rpt==='M'?rpAddMonth(date,k):rpAddDays(date,(+rpt)*k);}
  }
  const seriesId=dates.length>1?Date.now():null;
  const t0=Date.now();let k2=0;
  dates.forEach((d,di)=>{
    const gid='g'+t0+'_'+di;
    auds.forEach(a=>rapporte.push({...base,id:t0*100+(k2++),date:d,planned:!done,auditor:a,auditors:[a],team:auds,groupId:gid,...(seriesId?{seriesId,rep:rpt}:{})}));
  });
  ['rp-ort','rp-note','rp-time','rp-addr','rp-until'].forEach(id=>document.getElementById(id).value='');
  document.getElementById('rp-rep').value='';document.getElementById('rp-until-wrap').style.display='none';
  document.getElementById('rp-done').checked=false;
  const h=document.getElementById('rp-addr-hint');if(h)h.textContent='';
  window._rpPendingLat=null;window._rpPendingLng=null;document.getElementById('rp-addr').dataset.touched='';
  saveNow();renderRapporte();renderOverview();renderDeptTable();if(typeof renderKW==='function'&&curView==='cal')renderKW();
  showToast(done?'✓ '+type+' als teilgenommen erfasst':seriesId?`🔁 Serie mit ${dates.length} Terminen geplant`:'📅 '+type+' geplant',3000);
}
// ═══ RAPPORTE → OUTLOOK (.ics) ═══
// Echte Termine mit Uhrzeit/Dauer/Ort (Zeitzone Europe/Zurich). Eine Serie wird als EIN Serientermin
// (RRULE) exportiert, sofern alle noch geplanten Termine der Regel entsprechen; wurde einer verschoben,
// werden die Termine einzeln exportiert. Stabile UIDs -> erneuter Import aktualisiert statt dupliziert.
function icsEsc(s){return String(s||'').replace(/\\/g,'\\\\').replace(/;/g,'\\;').replace(/,/g,'\\,').replace(/\n/g,'\\n');}
function icsDT(ds,time,addMin){
  const[y,m,d]=ds.split('-').map(Number);const[hh,mm]=(time||'00:00').split(':').map(Number);
  const t=new Date(y,m-1,d,hh,mm+(addMin||0));const p=n=>String(n).padStart(2,'0');
  return t.getFullYear()+p(t.getMonth()+1)+p(t.getDate())+'T'+p(t.getHours())+p(t.getMinutes())+'00';
}
const ICS_TZ=['BEGIN:VTIMEZONE','TZID:Europe/Zurich','BEGIN:DAYLIGHT','TZOFFSETFROM:+0100','TZOFFSETTO:+0200','TZNAME:CEST','DTSTART:19700329T020000','RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU','END:DAYLIGHT','BEGIN:STANDARD','TZOFFSETFROM:+0200','TZOFFSETTO:+0100','TZNAME:CET','DTSTART:19701025T030000','RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU','END:STANDARD','END:VTIMEZONE'];
function rappVEvent(r,uid,rrule){
  const L=['BEGIN:VEVENT','UID:'+uid,'DTSTAMP:'+new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'];
  if(r.time){L.push('DTSTART;TZID=Europe/Zurich:'+icsDT(r.date,r.time,0));L.push('DTEND;TZID=Europe/Zurich:'+icsDT(r.date,r.time,r.dur||60));}
  else{L.push('DTSTART;VALUE=DATE:'+r.date.replace(/-/g,''));L.push('DTEND;VALUE=DATE:'+rpAddDays(r.date,1).replace(/-/g,''));}
  if(rrule)L.push('RRULE:'+rrule);
  L.push('SUMMARY:'+icsEsc(r.type+(r.dept?' – '+r.dept:'')));
  if(r.addr)L.push('LOCATION:'+icsEsc(r.addr));
  const desc=[r.ort?'Thema/Raum: '+r.ort:'',r.note||'','Teilnehmende: '+(r.team||r.auditors||[]).join(', '),r.addr?'Route: https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(r.addr):''].filter(Boolean).join('\n');
  L.push('DESCRIPTION:'+icsEsc(desc));
  L.push('END:VEVENT');
  return L;
}
function rappSeriesRule(occ){
  // prüft, ob die geplanten Termine exakt einer Regel folgen -> RRULE, sonst null
  if(occ.length<2)return null;
  const rep=occ[0].rep,first=occ[0].date,last=occ[occ.length-1].date;
  if(occ.some(o=>(o.time||'')!==(occ[0].time||'')))return null;
  const exp=[];let k=0,cur=first;
  while(cur<=last&&exp.length<400){exp.push(cur);k++;cur=rep==='M'?rpAddMonth(first,k):rpAddDays(first,(+rep||7)*k);}
  if(exp.length!==occ.length||exp.some((d,i)=>d!==occ[i].date))return null;
  const until=last.replace(/-/g,'')+'T235959';
  return rep==='M'?`FREQ=MONTHLY;INTERVAL=1;UNTIL=${until}`:`FREQ=WEEKLY;INTERVAL=${(+rep||7)/7};UNTIL=${until}`;
}
function buildRappICS(list){
  const L=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Anliker Audit Planer//DE','CALSCALE:GREGORIAN','METHOD:PUBLISH',...ICS_TZ];
  const done=new Set();
  list.forEach(r=>{
    if(done.has(r.id))return;
    if(r.seriesId){
      const occ=rapporte.filter(x=>x.seriesId===r.seriesId&&x.planned&&x.auditor===r.auditor).sort((a,b)=>a.date.localeCompare(b.date));
      const rule=rappSeriesRule(occ);
      occ.forEach(o=>done.add(o.id));
      if(rule){L.push(...rappVEvent(occ[0],'rapport-serie-'+r.seriesId+'@anliker.ch',rule));return;}
      occ.forEach(o=>L.push(...rappVEvent(o,'rapport-'+o.id+'@anliker.ch',null)));
      return;
    }
    done.add(r.id);
    L.push(...rappVEvent(r,'rapport-'+r.id+'@anliker.ch',null));
  });
  L.push('END:VCALENDAR');
  return L.join('\r\n');
}
let _rpeId=null;
// Bearbeiten gilt immer für den ganzen Termin (Gruppe); Status (geplant / teilgenommen / abgesagt)
// wird pro Person gesetzt.
function openRapportEdit(id){
  const r=rapporte.find(x=>x.id===id);if(!r)return;
  _rpeId=id;
  {const sel=document.getElementById('rpe-type');fillRapportTypeSelects();
   if(![...sel.options].some(o=>o.value===r.type))sel.insertAdjacentHTML('beforeend',`<option value="${escH(r.type)}">${escH(r.type)}</option>`);
   sel.value=r.type;}
  const set=(k,v)=>{const el=document.getElementById('rpe-'+k);if(el)el.value=v??'';};
  set('type',r.type);set('date',r.date);set('time',r.time||'');set('dur',String(r.dur||60));set('addr',r.addr||'');set('ort',r.ort||'');set('note',r.note||'');
  const dSel=document.getElementById('rpe-dept');
  const opts=getAllDepts();if(r.dept&&!opts.includes(r.dept))opts.push(r.dept);
  dSel.innerHTML='<option value="">— keine / übergreifend —</option>'+opts.map(d=>`<option value="${d.replace(/"/g,'&quot;')}">${d}</option>`).join('');dSel.value=r.dept||'';
  const grp=rpGroup(r);
  const seg=(m,val,lbl,col)=>`<label style="display:inline-flex;align-items:center;gap:3px;padding:3px 8px;border-radius:12px;font-size:11px;cursor:pointer;border:1px solid var(--bd)"><input type="radio" name="rpe-st-${m.id}" value="${val}" ${((val==='planned'&&m.planned)||(val==='done'&&!m.planned))?'checked':''} style="accent-color:${col}"> ${lbl}</label>`;
  document.getElementById('rpe-members').innerHTML=grp.map(m=>`<div data-mid="${m.id}" style="display:flex;align-items:center;gap:8px;padding:6px 10px;border-bottom:1px solid var(--bd);flex-wrap:wrap">
      <span style="width:22px;height:22px;border-radius:50%;background:${aC(m.auditor)};color:#fff;font-size:8px;font-weight:700;display:inline-flex;align-items:center;justify-content:center">${(AUD_CODES[m.auditor]||m.auditor.split(' ').map(w=>w[0]).join('')).slice(0,4)}</span>
      <span style="flex:1;min-width:110px;font-size:12px;font-weight:600">${m.auditor}</span>
      ${seg(m,'planned','Geplant','#0EA5E9')}${seg(m,'done','✓ Teilgenommen','#10B981')}${seg(m,'remove','✕ Abgesagt','#EF4444')}
    </div>`).join('');
  const free=auditors.filter(a=>!grp.some(m=>m.auditor===a));
  document.getElementById('rpe-add').innerHTML=free.length?`<span style="font-size:11px;color:var(--tx2);align-self:center">Hinzufügen:</span>`+free.map(a=>`<label style="display:inline-flex;align-items:center;gap:5px;padding:4px 10px;border:1px dashed var(--bd);border-radius:16px;font-size:12px;cursor:pointer"><input type="checkbox" value="${a.replace(/"/g,'&quot;')}"> ${a}</label>`).join(''):'';
  window._rpePendingLat=r.lat||null;window._rpePendingLng=r.lng||null;
  const h=document.getElementById('rpe-addr-hint');if(h)h.textContent='';
  const hasFollow=r.seriesId&&rapporte.some(x=>x.seriesId===r.seriesId&&x.date>r.date);
  document.getElementById('rpe-series-wrap').style.display=hasFollow?'flex':'none';document.getElementById('rpe-series').checked=false;
  const mine=grp.find(m=>m.auditor===currentUser);
  document.getElementById('rpe-btn-done').style.display=mine&&mine.planned?'':'none';
  document.getElementById('rpe-title').textContent=r.type+(r.seriesId?' 🔁':'')+' – '+fd(r.date);
  document.getElementById('rpe-bg').style.display='flex';
}
function rpeMyId(){const r=rapporte.find(x=>x.id===_rpeId);if(!r)return _rpeId;const m=rpGroup(r).find(x=>x.auditor===currentUser);return m?m.id:_rpeId;}
function rpeRefresh(){
  saveNow();renderRapporte();renderOverview();renderDeptTable();
  if(typeof renderKW==='function'&&curView==='cal')renderKW();
  if(document.getElementById('mob-plan-list'))renderMobPlan();
}
async function rpeAction(action){
  const r=rapporte.find(x=>x.id===_rpeId);if(!r)return;
  const close=()=>{document.getElementById('rpe-bg').style.display='none';};
  if(action==='cancelAll'){close();cancelRapportTermin(r.id);return;}
  if(action==='done'){const m=rpGroup(r).find(x=>x.auditor===currentUser);if(m)m.planned=false;close();rpeRefresh();showToast('✓ Teilnahme bestätigt');return;}
  // Speichern: gemeinsame Angaben für alle Teilnehmenden, Status pro Person
  const g=k=>document.getElementById('rpe-'+k).value;
  if(!g('date')){showToast('Datum erforderlich');return;}
  const addr=g('addr').trim();
  const shared={type:g('type'),time:g('time'),dur:+g('dur')||60,dept:g('dept'),addr,lat:addr?window._rpePendingLat||null:null,lng:addr?window._rpePendingLng||null:null,ort:g('ort').trim(),note:g('note').trim()};
  const oldDate=r.date,gid=r.groupId;
  const grp=rpGroup(r);
  const status={};grp.forEach(m=>{const s=document.querySelector(`input[name="rpe-st-${m.id}"]:checked`);status[m.id]=s?s.value:(m.planned?'planned':'done');});
  const addNew=[...document.querySelectorAll('#rpe-add input:checked')].map(x=>x.value);
  const remaining=grp.filter(m=>status[m.id]!=='remove').length+addNew.length;
  if(!remaining){if(!await askConfirm('Alle Teilnehmenden abgesagt – ganzen Termin löschen?',{ok:'Termin löschen',danger:true}))return;}
  grp.forEach(m=>{Object.assign(m,shared,{date:g('date')});if(status[m.id]!=='remove')m.planned=status[m.id]==='planned';});
  const removed=grp.filter(m=>status[m.id]==='remove').map(m=>m.auditor);
  rapporte=rapporte.filter(x=>!(x.groupId===gid&&status[x.id]==='remove'));
  const tpl=rapporte.find(x=>x.groupId===gid)||{...r,...shared,date:g('date')};
  addNew.forEach((a,i)=>rapporte.push({...tpl,id:Date.now()*100+i,auditor:a,auditors:[a],planned:true,groupId:gid}));
  const team=rapporte.filter(x=>x.groupId===gid).map(x=>x.auditor);rapporte.filter(x=>x.groupId===gid).forEach(x=>x.team=team);
  // Serie: folgende Termine übernehmen (Angaben + gleiche Teilnehmendenliste)
  let n=0;
  if(r.seriesId&&document.getElementById('rpe-series').checked){
    const later=[...new Set(rapporte.filter(x=>x.seriesId===r.seriesId&&x.date>oldDate&&x.groupId!==gid).map(x=>x.groupId))];
    later.forEach(lg=>{
      const mem=rapporte.filter(x=>x.groupId===lg);const t=mem[0];const d=t.date;
      mem.forEach(x=>{const{note,...s2}=shared;Object.assign(x,s2);});
      rapporte=rapporte.filter(x=>!(x.groupId===lg&&x.planned&&removed.includes(x.auditor)));
      addNew.forEach((a,i)=>{if(!rapporte.some(x=>x.groupId===lg&&x.auditor===a))rapporte.push({...t,...shared,note:t.note,date:d,id:Date.now()*100+500+n*10+i,auditor:a,auditors:[a],planned:true});});
      const tm=rapporte.filter(x=>x.groupId===lg).map(x=>x.auditor);rapporte.filter(x=>x.groupId===lg).forEach(x=>x.team=tm);
      n++;
    });
  }
  close();rpeRefresh();
  const parts=[n?`${n} folgende Serientermine`:'',addNew.length?`${addNew.length} hinzugefügt`:'',removed.length?`${removed.join(', ')} abgesagt`:''].filter(Boolean).join(' · ');
  showToast('✓ Gespeichert'+(parts?' ('+parts+')':''),3000);
}
// Ganzen Termin für alle absagen (bei Serien: nur dieser oder alle folgenden geplanten)
async function cancelRapportTermin(id){
  const r=rapporte.find(x=>x.id===id);if(!r)return;
  const later=r.seriesId?[...new Set(rapporte.filter(x=>x.seriesId===r.seriesId&&x.planned&&x.date>=r.date).map(x=>x.groupId))]:[];
  if(later.length>1){
    const c=await uiDialog({msg:`Serientermin für ALLE Teilnehmenden absagen.\n\nNur diesen Termin oder auch alle folgenden geplanten Termine der Serie (${later.length})?`,ok:`Alle folgenden (${later.length})`,extra:'Nur diesen Termin'});
    if(c!==true&&c!=='extra')return;
    if(c===true){
      undoPoint('Serie ab '+fd(r.date)+' abgesagt',rpeRefresh);
      rapporte=rapporte.filter(x=>!(x.seriesId===r.seriesId&&x.planned&&x.date>=r.date));rpeRefresh();showToast('✕ Serie ab '+fd(r.date)+' abgesagt');return;
    }
  }
  undoPoint(`Termin ${r.type} vom ${fd(r.date)} abgesagt`,rpeRefresh);
  rapporte=rapporte.filter(x=>x.groupId!==r.groupId);rpeRefresh();showToast('✕ Termin abgesagt');
}
function moveRapportTo(id,ds){
  const r=rapporte.find(x=>x.id===id);if(!r||r.date===ds)return;
  rpGroup(r).forEach(x=>{x.date=ds;});rpeRefresh();showToast('📅 Termin verschoben auf '+fd(ds));
}
function confirmRapport(id){
  const r=rapporte.find(x=>x.id===id);if(!r)return;
  r.planned=false;
  saveNow();renderRapporte();renderOverview();renderDeptTable();
  if(typeof renderKW==='function'&&curView==='cal')renderKW();
  if(typeof renderMobPlan==='function'&&document.getElementById('mob-plan-list'))renderMobPlan();
  showToast('✓ Teilnahme bestätigt: '+r.type);
}

async function rmRapport(id){
  const r=rapporte.find(x=>x.id===id);if(!r)return;
  const sib=r.seriesId?rapporte.filter(x=>x.seriesId===r.seriesId&&x.planned&&x.auditor===r.auditor):[];
  if(r.planned&&sib.length>1){
    const c=await uiDialog({msg:`Absage für ${r.auditor}.\nDieser Termin gehört zu einer Serie (${sib.length} geplante Termine).\n\n(Andere Teilnehmende sind nicht betroffen.)`,ok:`Alle Serientermine (${sib.length})`,extra:'Nur diesen Termin'});
    if(c!==true&&c!=='extra')return;
    undoPoint(`Rapport für ${r.auditor} abgesagt`,rpeRefresh);
    if(c===true)rapporte=rapporte.filter(x=>!(x.seriesId===r.seriesId&&x.planned&&x.auditor===r.auditor));
    else rapporte=rapporte.filter(x=>x.id!==id);
  }else{
    const others=rpGroup(r).length-1;
    undoPoint(r.planned?`Rapport für ${r.auditor} abgesagt${others?` (${others} weitere bleiben eingetragen)`:''}`:`Teilnahme von ${r.auditor} gelöscht`,rpeRefresh);
    rapporte=rapporte.filter(x=>x.id!==id);
  }
  saveNow();renderRapporte();renderOverview();renderDeptTable();
  if(typeof renderKW==='function'&&curView==='cal')renderKW();
  if(typeof renderMobPlan==='function'&&document.getElementById('mob-plan-list'))renderMobPlan();
}
function renderDeptTable(){
  const tb=document.getElementById('dept-tb');if(!tb)return;
  const fEl=document.getElementById('dept-from'),tEl=document.getElementById('dept-to');
  const now=new Date();
  if(fEl&&!fEl.value)fEl.value=now.getFullYear()+'-01';
  if(tEl&&!tEl.value)tEl.value=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
  const from=fEl.value,to=tEl.value;
  const inR=ds=>{if(!ds)return false;const ym=ds.slice(0,7);return ym>=from&&ym<=to;};
  const maYear=to.slice(0,4);
  const todayYM=today().slice(0,7);
  const depts=getAllDepts();
  const personDept=p=>{
    const _fp=paPnrs(p)[0];
    const per=(typeof persons!=='undefined'?persons:[]).find(x=>_fp&&String(x.pnr)===_fp)||(typeof persons!=='undefined'?persons:[]).find(x=>((x.nachname||'')+' '+(x.vorname||'')).trim()===(p.person||'').trim());
    const m=per?mapPersonAbt(per.abt):null;
    if(m)return[m];
    const bs=p.bs?data.find(e=>e.name===p.bs):null;
    if(bs&&bs.dept)return deptParts(bs.dept);
    return[];
  };
  const tot={bs:0,a:0,p:0,b:0,ma:0,ov:0,on:0,iv:0,gs:0,gn:0};
  const rows=depts.map(d=>{
    const inD=e=>deptParts(e.dept).includes(d);
    const active=data.filter(e=>inD(e)&&e.active&&!e.paused&&e.type!=='werkhof');
    const a=data.filter(inD).reduce((s,e)=>s+(e.auditHistory||[]).filter(h=>inR(h.date)).length,0);
    const b=data.filter(inD).reduce((s,e)=>s+(e.beratungen||[]).filter(x=>inR(x.date)).length,0);
    const p=personAudits.filter(x=>!x.planned&&inR(x.date)&&personDept(x).includes(d)).length;
    // Termintreue: jeder Abstand zwischen zwei aufeinanderfolgenden Audits, dessen späteres Audit im
    // Zeitraum liegt, gilt als rechtzeitig, wenn <= Rhythmus x 1.25. Aktuell überfällige Baustellen
    // (offene Lücke) zählen zusätzlich als ein verspäteter Abstand, sofern der Zeitraum bis heute reicht.
    let onTime=0,intervals=0,gapSum=0,gapCount=0;
    data.filter(inD).forEach(e=>{
      const rh=(+e.rhythm||S('rh_baustelle'))*(1+S('tt_tol_pct')/100);
      const ds=(e.auditHistory||[]).map(h=>h.date).filter(Boolean).sort();
      for(let i=1;i<ds.length;i++){
        if(!inR(ds[i]))continue;
        const gap=Math.round((parseDate(ds[i])-parseDate(ds[i-1]))/86400000);
        if(gap<=0)continue;
        intervals++;gapSum+=gap;gapCount++;if(gap<=rh)onTime++;
      }
      if(e.active&&!e.paused&&status(e)==='overdue'&&to>=todayYM)intervals++;
    });
    const tt=intervals?Math.round(onTime/intervals*100):null;
    const avgGap=gapCount?Math.round(gapSum/gapCount):null;
    const ma=deptMA(d,maYear);
    const total=a+p+b;
    const per100=ma?(total/ma*100).toFixed(1):null;
    const ov=active.filter(e=>status(e)==='overdue').length;
    const rp=rpTermine(rapporte.filter(r=>!r.planned&&r.dept===d&&inR(r.date)));
    tot.bs+=active.length;tot.a+=a;tot.p+=p;tot.b+=b;tot.ma+=ma;tot.ov+=ov;tot.on+=onTime;tot.iv+=intervals;tot.gs+=gapSum;tot.gn+=gapCount;
    if(!active.length&&!total&&!rp)return'';
    const covCol=tt===null?'var(--tx3)':tt>=S('tt_green')?'#10B981':tt>=S('tt_orange')?'#F59E0B':'#EF4444';
    return`<tr><td><strong>${d}</strong></td><td>${active.length}</td><td>${a}</td><td>${p}</td><td>${b}</td>
      <td style="font-weight:700">${total}</td>
      <td style="font-weight:600;color:${covCol}">${tt===null?'—':tt+'%'}</td>
      <td style="color:var(--tx2)">${avgGap===null?'—':avgGap+' T'}</td>
      <td style="color:var(--tx2)">${ma||'—'}</td><td style="font-weight:600">${per100??'—'}</td>
      <td style="color:${ov?'#EF4444':'var(--tx3)'};font-weight:${ov?600:400}">${ov}</td>
      <td style="color:var(--tx2)">${rp||'—'}</td></tr>`;
  }).join('');
  const paUn=personAudits.filter(x=>!x.planned&&inR(x.date)&&!personDept(x).length).length;
  const unRow=paUn?`<tr style="background:#FFFBEB"><td><strong>Personen-Audits ohne Abteilung</strong><div style="font-size:10px;color:#92400E">Zuordnung ergänzen: Admin-Menü → Abteilungen verwalten</div></td><td>—</td><td>—</td><td style="font-weight:600;color:#B45309">${paUn}</td><td>—</td><td style="font-weight:700">${paUn}</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td><td>—</td></tr>`:'';
  tot.p+=paUn;
  const tAll=tot.a+tot.p+tot.b;
  const tCov=tot.iv?Math.round(tot.on/tot.iv*100)+'%':'—';
  const tGap=tot.gn?Math.round(tot.gs/tot.gn)+' T':'—';
  tb.innerHTML=(rows||'<tr><td colspan="12" style="padding:10px;color:var(--tx3);text-align:center">Keine Daten im Zeitraum.</td></tr>')+unRow+
    `<tr style="border-top:2px solid var(--bd);background:var(--sf2)"><td><strong>Total</strong></td><td>${tot.bs}</td><td>${tot.a}</td><td>${tot.p}</td><td>${tot.b}</td><td style="font-weight:800">${tAll}</td><td style="font-weight:700">${tCov}</td><td>${tGap}</td><td>${tot.ma||'—'}</td><td style="font-weight:700">${tot.ma?(tAll/tot.ma*100).toFixed(1):'—'}</td><td>${tot.ov}</td><td>${rpTermine(rapporte.filter(r=>!r.planned&&inR(r.date)))||'—'}</td></tr>`;
}
function renderAuditors(){
  initOverviewDefaults();
  renderOverview();
  renderAudTags();
  const depts=getAllDepts();
  renderDeptTable();
  document.getElementById('agrid').innerHTML=auditors.filter(a=>{
    const m=auditorMeta[a]||{};
    return !m.hidden;
  }).map(a=>{
    const c=aC(a),ini=a.split(' ').map(w=>w[0]).join('');
    const ghosts=(window._ghostAudits||[]).filter(h=>h.auditor===a);
    const audYr=String(getSelectedYear('aud-year')||new Date().getFullYear());
    const paCount=personAudits.filter(p=>p.auditor&&p.auditor.trim()===a.trim()&&p.date&&p.date.startsWith(audYr)).length;
    const beratCount=data.reduce((s,e)=>s+(e.beratungen||[]).filter(b=>b.auditor===a&&b.date&&b.date.startsWith(audYr)).length,0);
    const hc=data.reduce((s,e)=>s+(e.auditHistory||[]).filter(h=>h.auditor===a&&h.date&&h.date.startsWith(audYr)).length,0)
             +ghosts.length+paCount;
    const pln=plans.filter(p=>p.auditor===a);
    const _kwS=kwToDate(dateToKW(today()));const nextP=pln.filter(p=>p.date>=_kwS).sort((x,y)=>x.date.localeCompare(y.date))[0];
    const dCC={};
    data.forEach(e=>(e.auditHistory||[]).filter(h=>h.auditor===a).forEach(()=>{if(e.dept){const k=e.dept.split(' + ')[0];dCC[k]=(dCC[k]||0)+1;}}));
    // Ghost audits grouped by their sheet name (stored as dept)
    ghosts.forEach(h=>{if(h.dept){const k=h.dept.split(' + ')[0];dCC[k]=(dCC[k]||0)+1;}});
    // Personen-Audits grouped by Abteilung
    personAudits.filter(p=>p.auditor&&p.auditor.trim()===a.trim()&&p.date&&p.date.startsWith(audYr)).forEach(p=>{
      const k=p.kat||p.firma||'Personen-Audit';
      dCC[k]=(dCC[k]||0)+1;
    });
    const now=new Date();
    const mC=data.reduce((s,e)=>s+(e.auditHistory||[]).filter(h=>h.auditor===a&&h.date&&parseDate(h.date).getMonth()===now.getMonth()&&parseDate(h.date).getFullYear()===now.getFullYear()).length,0)
             +ghosts.filter(h=>h.date&&parseDate(h.date).getMonth()===now.getMonth()&&parseDate(h.date).getFullYear()===now.getFullYear()).length
             +personAudits.filter(p=>p.auditor===a&&p.date&&parseDate(p.date).getMonth()===now.getMonth()&&parseDate(p.date).getFullYear()===now.getFullYear()).length;
    const kwC=pln.filter(p=>{const d2=new Date(p.date);return d2>=now&&d2<=new Date(now.getTime()+7*86400000);}).length;
    const recAll=[];
    data.forEach(e=>(e.auditHistory||[]).filter(h=>h.auditor===a).forEach(h=>recAll.push({name:e.name,date:h.date})));
    // Add Personen-Audits to recent list
    personAudits.filter(p=>p.auditor&&p.auditor.trim()===a.trim()).forEach(p=>recAll.push({name:`${p.kat}${p.bs?' – '+p.bs:''}`,date:p.date}));
    recAll.sort((a2,b)=>b.date.localeCompare(a2.date));
    const ferA=ferien.filter(f=>f.auditor===a);
    const meta=auditorMeta[a]||{};
    const title=meta.title||'Auditor';
    const soll=meta.soll||0;
    const qms=meta.qms||0,ums=meta.ums||0,ams=meta.ams||0;
    const pct=qms+ums+ams;
    const isAdmin=document.body.classList.contains('admin-mode');
    const isSecAdmin=document.body.classList.contains('secondary-admin');
    // Pie chart SVG for QMS/UMS/AMS
    function pieSlice(pct1,pct2,col2){
      if(pct2<=0)return'';
      const r=28,cx=32,cy=32;
      // Handle 100% case - draw full circle
      if(pct2>=100)return`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${col2}"/>`;
      const a1=(pct1/100)*2*Math.PI-Math.PI/2;
      const a2=((pct1+pct2)/100)*2*Math.PI-Math.PI/2;
      const x1=cx+r*Math.cos(a1),y1=cy+r*Math.sin(a1);
      const x2=cx+r*Math.cos(a2),y2=cy+r*Math.sin(a2);
      const large=pct2>50?1:0;
      return`<path d="M${cx},${cy} L${x1},${y1} A${r},${r} 0 ${large},1 ${x2},${y2} Z" fill="${col2}"/>`;
    }
    const pieHTML=pct>0?`<svg width="64" height="64" viewBox="0 0 64 64" style="flex-shrink:0">
      <circle cx="32" cy="32" r="28" fill="#e5e7eb"/>
      ${pieSlice(0,qms,'#6366F1')}${pieSlice(qms,ums,'#10B981')}${pieSlice(qms+ums,ams,'#F59E0B')}
      <circle cx="32" cy="32" r="16" fill="var(--sf)"/>
    </svg>
    <div style="font-size:9px;line-height:1.6;color:var(--tx2)">
      ${qms?`<span style="color:#6366F1">■ QMS ${qms}%</span><br>`:''}${ums?`<span style="color:#10B981">■ UMS ${ums}%</span><br>`:''}${ams?`<span style="color:#F59E0B">■ AMS ${ams}%</span>`:''}
    </div>`:'';
    const canSeeSoll=document.body.classList.contains('admin-mode')||document.body.classList.contains('secondary-admin');
    const sollBar=soll>0&&canSeeSoll?`<div style="margin-bottom:7px">
      <div style="display:flex;justify-content:space-between;font-size:10px;color:var(--tx2);margin-bottom:3px"><span>Fortschritt</span><span>${hc}/${soll}</span></div>
      <div style="height:5px;background:var(--sf2);border-radius:3px"><div style="height:100%;width:${Math.min(100,Math.round(hc/soll*100))}%;background:${c};border-radius:3px"></div></div>
    </div>`:'';
    return`<div class="acard"><div class="ach"><div class="aav" style="background:${c}">${ini}</div><div><div class="an2">${a}</div><div class="at2">${title}</div></div></div>
      <div class="anums">
        <div class="anb"><div class="anv" style="color:${c}">${hc}</div><div class="anl">${audYr}</div></div>
        <div class="anb"><div class="anv" style="color:#6366F1">${pln.length}</div><div class="anl">Geplant</div></div>
        <div class="anb"><div class="anv" style="color:#8B5CF6">${beratCount}</div><div class="anl">Beratungen</div></div>
        <div class="anb"><div class="anv" style="color:#0EA5E9">${rapporte.filter(r=>!r.planned&&r.auditor===a&&(r.date||'').startsWith(String(audYr))).length}</div><div class="anl">Rapporte</div></div>
      </div>
      ${sollBar}
      ${nextP?`<div style="background:#EFF6FF;border-radius:5px;padding:6px 9px;font-size:10px;color:#1D4ED8;margin-bottom:7px"><i class="ti ti-calendar"></i> KW ${dateToKW(nextP.date)} · ${fd(nextP.date)}</div>`:'<div style="background:var(--sf2);border-radius:5px;padding:6px 9px;font-size:10px;color:var(--tx3);margin-bottom:7px">Kein Audit geplant</div>'}
      ${(isAdmin||isSecAdmin)&&pct>0?`<div style="display:flex;align-items:center;gap:8px;padding:8px;background:var(--sf2);border-radius:8px;margin-bottom:7px">${pieHTML}</div>`:''}
      ${Object.keys(dCC).length?`<div class="arec">Nach Abteilung</div>${Object.entries(dCC).sort((a2,b)=>b[1]-a2[1]).map(([d2,n])=>`<div class="aritem"><span class="arname">${d2}</span><span style="font-weight:600;color:${c}">${n}</span></div>`).join('')}`:''}
      ${recAll.length?`<div class="arec" style="margin-top:5px">Letzte Audits</div>${recAll.slice(0,5).map(r=>`<div class="aritem"><span class="arname">${r.name}</span><span style="color:var(--tx3)">${fd(r.date)}</span></div>`).join('')}`:'<div style="font-size:10px;color:var(--tx3);text-align:center;padding:5px">Keine Audits</div>'}
    </div>`;
  }).join('');
}
