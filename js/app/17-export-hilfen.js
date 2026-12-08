// ═══ SWISSTOPO GEOCODING (offiziell, kostenlos, CH-Adressen perfekt) ═══
// LV95 → WGS84 Umrechnung
function lv95toWGS84(E,N){
  const e=(E-2600000)/1000000;
  const n=(N-1200000)/1000000;
  const lngGon=2.6779094+4.728982*e+0.791484*e*n+0.1306*e*n*n-0.0436*e*e*e;
  const latGon=16.9023892+3.238272*n-0.270978*e*e-0.002528*n*n-0.0447*e*e*n-0.014*n*n*n;
  return{lat:latGon*100/36,lng:lngGon*100/36};
}
async function nominatimGeocode(addr){
  if(!addr||addr.length<4)return null;
  const clean=addr.replace(/,/g,' ').replace(/\s+/g,' ').trim();
  // Extract PLZ for sanity-checking results against expected area
  const plzMatch=clean.match(/\b(\d{4})\b/);
  const plzNum=plzMatch?+plzMatch[1]:null;
  const plzGeo=plzNum?PLZ[plzNum]:null;
  // Try with full address, then without housenumber
  const queries=[clean];
  const noNr=clean.replace(/\b\d{1,3}\b/,'').replace(/\s+/g,' ').trim();
  if(noNr!==clean)queries.push(noNr);
  for(const q of queries){
    try{
      const url=`https://api3.geo.admin.ch/rest/services/api/SearchServer?type=locations&searchText=${encodeURIComponent(q)}&limit=3&sr=4326`;
      const resp=await fetch(url,{mode:'cors'});
      if(resp.ok){
        const j=await resp.json();
        if(j.results&&j.results.length>0){
          // Try each result, pick first that's plausible (close to PLZ center)
          for(const res of j.results){
            const r=res.attrs;
            let cand=null;
            if(r.lat&&r.lon&&+r.lat>45&&+r.lat<48)cand={lat:+r.lat,lng:+r.lon};
            else if(r.y&&r.x)cand=lv95toWGS84(r.y,r.x);
            if(!cand)continue;
            // Sanity check: must be within ~12km of expected PLZ area
            if(plzGeo){
              const dist=Math.sqrt((cand.lat-plzGeo.lat)**2+(cand.lng-plzGeo.lng)**2);
              if(dist>0.12){
                console.warn('Swisstopo-Ergebnis zu weit von PLZ entfernt, verworfen:',addr,'→',cand,'dist:',dist.toFixed(3));
                continue; // try next result
              }
            }
            return cand;
          }
        }
      }
    }catch(ex){}
    await new Promise(r=>setTimeout(r,100));
  }
  // Fallback: PLZ
  if(plzGeo)return{lat:plzGeo.lat+(Math.random()-.5)*.002,lng:plzGeo.lng+(Math.random()-.5)*.002};
  return null;
}

// ═══ EXCEL IMPORT ═══



function doExport(){
  if(!data.length){showToast('Keine Daten');return;}
  const yr=new Date().getFullYear();
  const maxKW=52;
  // Build header row: fixed cols + KW1..KW52
  const kwCols=Array.from({length:maxKW},(_,i)=>`KW${i+1}`);
  const header=['PSP','Name','Abteilung','PrV','BC','Adresse','Typ','Rhythmus','Letztes Audit','Status',...kwCols];
  const rows=[header];
  // Sort by dept then name
  const sorted=[...data].sort((a,b)=>{
    if((a.dept||'')!==(b.dept||''))return(a.dept||'').localeCompare(b.dept||'');
    return a.name.localeCompare(b.name);
  });
  sorted.forEach(e=>{
    const row=[e.psp||'',e.name,e.dept||'',e.prv||'',e.bc||'',e.addr||'',e.type||'baustelle',e.rhythm||28,e.lastAudit||'',status(e)];
    // Fill KW columns
    for(let kw=1;kw<=maxKW;kw++){
      const kwDate=kwToDate(kw,yr);
      const kwDateEnd=kwToDate(kw+1,yr);
      // Check audit history
      const audit=(e.auditHistory||[]).find(h=>h.kw===kw||(h.date&&h.date>=kwDate&&h.date<kwDateEnd));
      // Check plans
      const plan=plans.find(p=>p.bsId===e.id&&p.date>=kwDate&&p.date<kwDateEnd);
      if(audit){
        const code=audCode(audit.auditor||'XX');
        row.push(code);
      } else if(plan){
        const code=audCode(plan.auditor||'?')+'*';
        row.push(code);
      } else {
        row.push('');
      }
    }
    rows.push(row);
  });
  // Create workbook
  const ws=XLSX.utils.aoa_to_sheet(rows);
  // Style: freeze first 4 cols and header row
  ws['!freeze']={xSplit:4,ySplit:1};
  // Column widths
  ws['!cols']=[
    {wch:10},{wch:30},{wch:22},{wch:16},{wch:16},{wch:28},{wch:10},{wch:8},{wch:12},{wch:10},
    ...Array(maxKW).fill({wch:5})
  ];
  const wb2=XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb2,ws,`Jahresübersicht ${yr}`);
  // Second sheet: simple baustellen list
  const listHeader=['PSP','Name','Abteilung','PrV','BC','Adresse','Typ','Rhythmus','Letztes Audit','Auditor','Status','Aktiv','Pausiert'];
  const listRows=[listHeader];
  sorted.forEach(e=>listRows.push([e.psp||'',e.name,e.dept||'',e.prv||'',e.bc||'',e.addr||'',e.type||'baustelle',e.rhythm||28,e.lastAudit||'',e.auditor||'',status(e),e.active?'Ja':'Nein',e.paused?'Ja':'Nein']));
  const ws2=XLSX.utils.aoa_to_sheet(listRows);
  ws2['!cols']=[{wch:10},{wch:30},{wch:22},{wch:16},{wch:16},{wch:28},{wch:10},{wch:8},{wch:12},{wch:16},{wch:10},{wch:6},{wch:8}];
  XLSX.utils.book_append_sheet(wb2,ws2,'Baustellen');
  XLSX.writeFile(wb2,`audit_jahresuebersicht_${yr}_${today()}.xlsx`);
  showToast('✓ Excel exportiert',2000);
}
// ═══ MERGE ═══








// ═══ EXCEL OVERVIEW ═══
let AUD_CODES=JSON.parse(localStorage.getItem('aud_codes')||'{"Alain Groelly":"AG","René Rottenberger":"RR","Niklaus Meier":"NM","Matthias Knotz":"MK"}');
function saveAudCodes(){localStorage.setItem('aud_codes',JSON.stringify(AUD_CODES));if(sbConnected)sbPush();}
function audCode(a){return AUD_CODES[a]||(a?a.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2):'XX');}

function buildXLFilter(){
  const el=document.getElementById('xl-dept-filter');if(!el)return;
  const cur=el.value;
  const depts=getAllDepts();
  el.innerHTML='<option value="">Alle Abteilungen</option>'+depts.map(d=>`<option value="${d}">${d}</option>`).join('');
  if(depts.includes(cur))el.value=cur;
}

function renderXL(){
  try{
  // Gewähltes Jahr (ISO-Wochenjahr). Wochen 1…52/53 dieses Jahres. Massgebend ist das Datum eines Audits/einer Planung;
  // alte Audit-Einträge nur mit KW-Nummer und ohne Datum haben kein bestimmbares Jahr: sie bleiben gespeichert, erscheinen
  // aber in keinem Jahr (Hinweis in der Kopfzeile).
  const yr=getSelectedYear('xl-year')||curIsoYear();
  {const t=document.getElementById('xl-yr-lbl');if(t)t.textContent=yr;}
  const dept=document.getElementById('xl-dept-filter')?.value||'';
  const nW=dateToKW(yr+'-12-28');
  const kws=Array.from({length:nW},(_,i)=>i+1);
  const todKW=isoYear(today())===yr?dateToKW(today()):-1;
  let entries=data.filter(e=>e.active||e.paused);
  if(dept)entries=entries.filter(e=>e.dept===dept);
  entries.sort((a,b)=>{if(a.dept!==b.dept)return(a.dept||'').localeCompare(b.dept||'');return a.name.localeCompare(b.name);});
  const dbg=document.getElementById('xl-debug');
  const noDate=entries.reduce((a,e)=>a+(e.auditHistory||[]).filter(h=>!h.date).length,0);
  if(dbg)dbg.textContent=data.length+' Baustellen · '+entries.length+' angezeigt'+(noDate?' · '+noDate+' alte Audit-Einträge ohne Datum (Jahr unbekannt) nicht angezeigt':'');
  if(!entries.length){
    document.getElementById('xl-head').innerHTML='';
    document.getElementById('xl-body').innerHTML=`<tr><td colspan="60" style="padding:20px;text-align:center;color:#6B7280">
      ${data.length===0?'Keine Daten – Baustelle erfassen oder Backup laden.':'Keine Baustellen für diese Abteilung.'}
    </td></tr>`;
    return;
  }
  const thS='padding:3px 2px;border:1px solid #d1d5db;text-align:center;font-weight:700;font-size:10px;background:#F3F4F6;color:#374151;position:sticky;top:0;z-index:2';
  const kwH=kws.map(kw=>{
    const isCur=kw===todKW;
    return`<th style="${thS}${isCur?';background:#DBEAFE;color:#1D4ED8':''};width:26px;min-width:26px">${kw}</th>`;
  }).join('');
  document.getElementById('xl-head').innerHTML=`<tr>
    <th class="xl-s1" style="${thS};text-align:left;min-width:170px;position:sticky;left:0;z-index:4;background:#F3F4F6">Baustelle</th>
    <th class="xl-s2" style="${thS};min-width:90px;position:sticky;left:170px;z-index:4;background:#F3F4F6">Abteilung</th>
    <th class="xl-s2" style="${thS};min-width:55px;position:sticky;left:260px;z-index:4;background:#F3F4F6">PrV</th>
    <th class="xl-s2" style="${thS};min-width:70px;position:sticky;left:315px;z-index:4;background:#F3F4F6">BC</th>
    ${kwH}</tr>`;
  // Use reduce to track lastDept and rowIndex across rows
  let rowIdx=0;
  const rows=entries.reduce((acc,e)=>{
    // Dept separator
    if(e.dept!==acc.lastDept){
      acc.lastDept=e.dept;
      acc.html+=`<tr><td colspan="${kws.length+4}" style="padding:3px 8px;background:#E5E7EB;font-size:11px;font-weight:700;color:#374151;border:1px solid #d1d5db"><span style="position:sticky;left:8px;display:inline-block">${escH(e.dept||'—')}</span></td></tr>`;   // Text bleibt beim seitlichen Wischen sichtbar (Review v3.65 N1)
      rowIdx=0;
    }
    const isEven=rowIdx%2===0;
    const zebraColor=isEven?'#fff':'#F8F9FC';
    rowIdx++;
    // KW cells
    const cells=kws.map(kw=>{
      const kwS=kwToDate(kw,yr),kwE=kwToDate(kw+1,yr);
      const isCur=kw===todKW;
      const ah=(e.auditHistory||[]).find(h=>h.date&&h.date>=kwS&&h.date<kwE);
      const pl=plans.find(p=>p.bsId===e.id&&p.date>=kwS&&p.date<kwE);
      let cell='',bg=isCur?'#EFF6FF':zebraColor,col='#111',fw='400';
      if(ah){cell=audCode(ah.auditor);bg='#1A1D2E';col='#fff';fw='700';}
      else if(pl){cell=audCode(pl.auditor)+(pl.auditor&&pl.auditor!=='Unbekannt'?'*':'?');bg='#EDE9FE';col='#5B21B6';fw='600';}
      return`<td style="padding:1px;border:1px solid ${isCur?'#93C5FD':'#e5e7eb'};text-align:center;font-size:9px;font-weight:${fw};background:${bg};color:${col};width:26px;min-width:26px" title="${escH(ah?fd(ah.date)+' '+(ah.auditor||'XX'):pl?'Geplant '+fd(pl.date)+' '+pl.auditor:'')}">${escH(cell)}</td>`;
    }).join('');
    const rb=e.paused?'opacity:.55':'';
    const sB=`padding:3px 6px;border:1px solid #e5e7eb;font-size:11px;background:${zebraColor};position:sticky;z-index:1`;
    acc.html+=`<tr style="${rb}">
      <td class="xl-s1" style="${sB};left:0;font-weight:500;overflow:hidden;text-overflow:ellipsis;max-width:170px" title="${escH(e.name)}">${e.type==='werkhof'?'🏠 ':e.type==='gu'?'◆ ':''}${escH(e.name)}${e.paused?' ⏸':''}</td>
      <td class="xl-s2" style="${sB};left:170px;color:#6B7280;font-size:10px;max-width:90px;overflow:hidden;text-overflow:ellipsis">${escH((e.dept||'').split(' + ')[0].replace('Niederlassung ','NL ').replace('Erneuerungsbau ','EB ').replace('Hochbau ','HB '))}</td>
      <td class="xl-s2" style="${sB};left:260px;color:#6B7280;font-size:10px">${escH(e.prv||'')}</td>
      <td class="xl-s2" style="${sB};left:315px;color:#6B7280;font-size:10px">${escH(e.bc||'')}</td>
      ${cells}</tr>`;
    return acc;
  },{html:'',lastDept:''});
  document.getElementById('xl-body').innerHTML=rows.html;
  }catch(err){
    console.error('renderXL error:',err);
    const b=document.getElementById('xl-body');
    if(b)b.innerHTML='<tr><td style="padding:20px;color:red;font-size:13px" colspan="60">Fehler: '+err.message+'</td></tr>';
  }
}

// ═══ FORM HELPERS ═══
function onTypeChange(){
  const t=document.getElementById('f-type').value;
  const rh=document.getElementById('f-rh');
  setDefaultRhythm(t);
  // Auto-set dept if type changed
  if(t==='werkhof'){
    const deptEl=document.getElementById('f-dept');
    if(deptEl&&!deptEl.value){
      const whOpt=[...deptEl.options].find(o=>o.text.toLowerCase().includes('werkhof'));
      if(whOpt)deptEl.value=whOpt.value;
    }
  }
}
function onDeptChange(){
  const dept=document.getElementById('f-dept').value;
  if(dept.toLowerCase().includes('werkhof')){
    document.getElementById('f-type').value='werkhof';
    document.getElementById('f-rh').value='182';
  } else if(dept.toLowerCase().includes('generalunternehm')){
    document.getElementById('f-type').value='gu';
    document.getElementById('f-rh').value='42';
  }
}
let _addrTimer=null;
async function addrAutocomplete(q,prefix){
  prefix=prefix||'f';
  const hint=document.getElementById(prefix+'-addr-hint');
  const sug=document.getElementById(prefix==='f'?'addr-suggestions':prefix+'-addr-suggestions');
  if(!q||q.length<4){if(sug)sug.style.display='none';if(hint)hint.textContent='';return;}
  if(_addrTimer)clearTimeout(_addrTimer);
  _addrTimer=setTimeout(async()=>{
    try{
      const url=`https://api3.geo.admin.ch/rest/services/api/SearchServer?type=locations&searchText=${encodeURIComponent(q)}&limit=6&sr=4326`;
      const resp=await fetch(url,{mode:'cors'});
      if(!resp.ok)return;
      const j=await resp.json();
      if(!j.results||!j.results.length){if(sug)sug.style.display='none';return;}
      sug.innerHTML=j.results.map(r=>{
        const label=mgSafe(r.attrs.label?.replace(/<[^>]+>/g,'')||r.attrs.detail||q);
        return`<div onclick="selectAddr('${label}',${+r.attrs.lat||0},${+r.attrs.lon||0},'${prefix}')" style="padding:8px 12px;cursor:pointer;font-size:12px;border-bottom:1px solid var(--bd);hover:background:var(--sf2)"
          onmouseover="this.style.background='var(--sf2)'" onmouseout="this.style.background=''">${label}</div>`;
      }).join('');
      sug.style.display='block';
      if(hint)hint.textContent='↓ Vorschläge von Swisstopo';
    }catch(ex){if(sug)sug.style.display='none';}
  },350);
}
function selectAddr(label,lat,lng,prefix){
  prefix=prefix||'f';
  document.getElementById(prefix+'-addr').value=label;
  const sug=document.getElementById(prefix==='f'?'addr-suggestions':prefix+'-addr-suggestions');
  if(sug)sug.style.display='none';
  const hint=document.getElementById(prefix+'-addr-hint');
  if(hint)hint.textContent=lat?`✓ ${lat.toFixed(4)}, ${lng.toFixed(4)}`:'';
  if(prefix==='f'){window._pendingLat=lat||null;window._pendingLng=lng||null;}
  else if(prefix==='pop'){window._popPendingLat=lat||null;window._popPendingLng=lng||null;}
  else if(prefix==='rp'){window._rpPendingLat=lat||null;window._rpPendingLng=lng||null;}
  else if(prefix==='rpe'){window._rpePendingLat=lat||null;window._rpePendingLng=lng||null;}
  else{window._paPendingLat=lat||null;window._paPendingLng=lng||null;}
}

// ═══ OUTLOOK / ICS EXPORT ═══
// Outlook-Export: pro Auditor und Tag ein Termin «Audit Di 20.10., 3 Baustellen» mit der Liste des ganzen Tages (keine Route)
function makeICS(events){
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//Anliker Audit Planer//DE','CALSCALE:GREGORIAN','METHOD:PUBLISH'];
  const fmtDT=dt=>{const d=parseDate(dt);const pad=n=>String(n).padStart(2,'0');return d.getFullYear()+pad(d.getMonth()+1)+pad(d.getDate());};
  const h=t=>String(t||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
  events.forEach((ev,i)=>{
    const desc=ev.items.map((it,k)=>`${k+1}. ${it.name}${it.addr?' – '+it.addr:''}${it.dept?' ('+it.dept+')':''}`).join('\n');
    // Outlook zeigt Zeilenumbrüche im Text oft nicht an -> zusätzlich HTML-Version (X-ALT-DESC) mit echter Aufzählung
    const html='<html><body><ol style="margin:0;padding-left:20px">'+ev.items.map(it=>`<li>${h(it.name)}${it.addr?'<br><span style="color:#666">'+h(it.addr)+(it.dept?' · '+h(it.dept):'')+'</span>':(it.dept?'<br><span style="color:#666">'+h(it.dept)+'</span>':'')}</li>`).join('')+'</ol></body></html>';
    lines.push('BEGIN:VEVENT');
    lines.push(`DTSTART:${fmtDT(ev.date)}T050000Z`);
    lines.push(`DTEND:${fmtDT(ev.date)}T150000Z`);
    lines.push(`SUMMARY:${icsEsc(ev.title)}`);
    lines.push(`DESCRIPTION:${icsEsc(desc)}`);
    lines.push(`X-ALT-DESC;FMTTYPE=text/html:${html.replace(/\r?\n/g,'')}`);
    lines.push(`UID:anliker-audit-${ev.date}-${i}-${Date.now()}@anliker.ch`);
    lines.push('END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.map(icsFold).join('\r\n');
}
// Zeilen über 75 Byte falten (RFC 5545): Fortsetzung mit Leerzeichen; nicht mitten in einem UTF-8-Zeichen trennen
function icsFold(line){
  const enc=new TextEncoder(),dec=new TextDecoder();
  if(enc.encode(line).length<=75)return line;
  const out=[];let cur='',len=0,max=75;
  for(const ch of line){const l=enc.encode(ch).length;if(len+l>max){out.push(cur);cur='';len=0;max=74;}cur+=ch;len+=l;}
  out.push(cur);
  return out.join('\r\n ');
}

function dlICS(content,filename){
  const blob=new Blob([content],{type:'text/calendar;charset=utf-8'});
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=filename;a.click();
}

function openICSDialog(){
  const audSel=document.getElementById('ics-aud');
  audSel.innerHTML='<option value="">Alle Auditoren</option>'+auditors.map(a=>`<option value="${a}"${a===currentUser?' selected':''}>${a}</option>`).join('');
  const curKW=dateToKW(today());
  const kwSel=document.getElementById('ics-kw');
  kwSel.innerHTML='';
  for(let i=-1;i<=8;i++){
    const kw=curKW+i;
    const d=parseDate(kwToDate(kw));
    const opt=document.createElement('option');
    opt.value=kw;
    opt.textContent=`${kwLabel(kw)} (${d.getDate()}.${d.getMonth()+1}.)${i===0?' ← aktuell':''}`;
    if(i===0)opt.selected=true;
    kwSel.appendChild(opt);
  }
  document.getElementById('ics-bg').style.display='flex';
  icsUpdateDayPicker();
}

// Baut die Mo-Fr Tages-Buttons für die gerade gewählte Kalenderwoche (nicht mehr fest "heute") -
// Planer heisst Planer, weil man ja meist im Voraus für kommende Tage exportiert, nicht nur für heute.
function icsUpdateDayPicker(){
  const mode=document.querySelector('[name=ics-mode]:checked').value;
  const row=document.getElementById('ics-day-row');
  row.style.display=mode==='day'?'block':'none';
  if(mode!=='day')return;
  const kw=+document.getElementById('ics-kw').value;
  const monday=parseDate(kwToDate(kw));
  const names=['Mo','Di','Mi','Do','Fr'];
  const todayStr=today();
  const picker=document.getElementById('ics-day-picker');
  const dates=names.map((_,i)=>{const d=new Date(monday.getTime()+i*86400000);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');});
  const already=picker.dataset.selected;
  const sel=(already&&dates.includes(already))?already:(dates.includes(todayStr)?todayStr:dates[0]);
  picker.dataset.selected=sel;
  picker.innerHTML=names.map((n,i)=>{
    const dt=dates[i];const d=parseDate(dt);const isToday=dt===todayStr;
    return`<button type="button" onclick="icsPickDay('${dt}')" style="flex:1;padding:8px 4px;border-radius:6px;border:1px solid ${dt===sel?'var(--blue)':'var(--bd)'};background:${dt===sel?'var(--blue)':'var(--sf2)'};color:${dt===sel?'#fff':'var(--tx)'};font-size:11px;font-weight:600;cursor:pointer">${n}${isToday?' •':''}<br><span style="font-weight:400;font-size:10px">${d.getDate()}.${d.getMonth()+1}.</span></button>`;
  }).join('');
}
function icsPickDay(dt){
  document.getElementById('ics-day-picker').dataset.selected=dt;
  icsUpdateDayPicker();
}

function doICSExport(){
  const aud=document.getElementById('ics-aud').value;
  const mode=document.querySelector('[name=ics-mode]:checked').value;
  const kw=+document.getElementById('ics-kw').value;
  document.getElementById('ics-bg').style.display='none';
  if(mode==='day'){
    const picked=document.getElementById('ics-day-picker').dataset.selected||today();
    exportICSDay(aud,kw,picked);
  } else {
    exportICSWeek(aud,kw);
  }
}

// Ganzer Tag pro Auditor: Baustellen-Audits, Beratungen, Personen-Audits, Rapporte (keine Route).
// Titel: «Audit Di 20.10., 3 Baustellen» (Anzahl Baustellen-Audits; ohne Baustelle «N Termine»);
// bei «Alle Auditoren» zusätzlich « – Nachname», sonst wären Termine am selben Tag gleich benannt.
function icsSiteEvents(ds,audFilter){
  const d=parseDate(ds),day=['So','Mo','Di','Mi','Do','Fr','Sa'][d.getDay()];
  const dt=d.toLocaleDateString('de-CH',{day:'2-digit',month:'2-digit'});
  const byAud={};
  const add=(aud,it)=>{const a=aud||'Unbekannt';(byAud[a]=byAud[a]||{items:[],n:0}).items.push(it);return byAud[a];};
  rapporte.filter(r=>r.planned&&r.date===ds).forEach(r=>(r.auditors||[]).filter(a=>!audFilter||a===audFilter).forEach(a=>add(a,{name:'📋 '+r.type+(r.time?' '+r.time+' Uhr':'')+(r.dept?' – '+r.dept:''),addr:r.addr||r.ort||'',dept:r.dept||''})));
  plans.filter(p=>p.date===ds&&(!audFilter||p.auditor===audFilter)).forEach(p=>{
    const e=data.find(x=>x.id===p.bsId);if(!e)return;
    add(p.auditor,{name:(p.time?p.time+' ':'')+e.name,addr:e.addr||'',dept:e.dept||''}).n++;
  });
  beratPlan.filter(p=>p.date===ds&&(!audFilter||p.auditor===audFilter)).forEach(p=>{
    const e=data.find(x=>x.id===p.bsId);if(!e)return;
    add(p.auditor,{name:'💬 '+(p.time?p.time+' ':'')+e.name+(p.note?' ('+p.note+')':''),addr:e.addr||'',dept:e.dept||''});
  });
  personAudits.filter(p=>p.planned&&p.date===ds&&(!audFilter||p.auditor===audFilter)).forEach(p=>add(p.auditor,{name:'👤 '+p.person+(p.bs?' – '+p.bs:'')+(p.note?' ('+p.note+')':''),addr:p.addr||'',dept:p.kat||''}));
  return Object.entries(byAud).filter(([,g])=>g.items.length).map(([aud,g])=>({date:ds,items:g.items,
    title:`Audit ${day} ${dt}, ${g.n?g.n+' '+(g.n===1?'Baustelle':'Baustellen'):g.items.length+' '+(g.items.length===1?'Termin':'Termine')}${audFilter?'':' – '+aud.split(' ').pop()}`}));
}
function exportICSDay(audFilter,kw,pickedDate){
  const targetDate=pickedDate||today();
  const events=icsSiteEvents(targetDate,audFilter);
  if(!events.length){showToast('Keine Planungen für diesen Tag');return;}
  dlICS(makeICS(events),`audit_${targetDate}.ics`);
  showToast('📅 Audit-Tag → Outlook',2500);
}

function exportICSWeek(audFilter,kw){
  const curKW=kw||dateToKW(today())+weekOff;
  const ks=kwToDate(curKW);
  const events=[];
  for(let di=0;di<5;di++){
    const d=parseDate(ks);d.setDate(d.getDate()+di);
    events.push(...icsSiteEvents(ferISO(d),audFilter));
  }
  if(!events.length){showToast('Keine Planungen in dieser Woche');return;}
  const audLabel=audFilter?`_${audFilter.split(' ').pop()}`:'';
  dlICS(makeICS(events),`audit_kw${curKW}${audLabel}.ics`);
  showToast(`📅 KW ${curKW} (${events.length} Termine) → Outlook`,2500);
}

// exportICSWeek with audFilter defined above

