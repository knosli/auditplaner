// ═══ KW CALENDAR ═══
function getKWs(){
  const cur=dateToKW(today());
  // kwOff moves 4 KWs at a time (one block); fortlaufend über den Jahreswechsel
  return[0,1,2,3].map(i=>cur+kwOff*4+i);
}
// Untere Zeile der KW-Karten: BC + Personal der KW, in der die Baustelle geplant ist
function kwPersBadge(e,kw){
  if(!e||e.type==='werkhof')return'';
  const yr=kwYear(kw);kw=kwNum(kw);
  const h=persForKW(e,kw,yr);
  if(h)return`<span title="Personal KW ${kw}: ${h.count} (${h.manual?'manuell':'Import'})" style="font-weight:700;color:${h.count?'var(--tx2)':'#DC2626'}">👷 ${h.count}${h.count?'':' ⚠ kein Personal – umplanen'}</span>`;
  if(e.lastPersonalKW!==undefined&&e.lastPersonalCount!==undefined)return`<span title="Kein Wert für KW ${kw} – zuletzt KW ${e.lastPersonalKW}: ${e.lastPersonalCount}" style="opacity:.65;font-style:italic">👷 ${e.lastPersonalCount} <span style="font-size:9px">(KW ${e.lastPersonalKW})</span></span>`;
  return`<span title="Keine Personalangabe" style="opacity:.55">👷 –</span>`;
}
function kwMetaLine(e,kw,pad,ds){
  if(!e)return'';
  const bf=bauferienAt(e,ds);
  const bc=e.bc?`BC: ${e.bc}`:'',pb=kwPersBadge(e,kw)+(bf?` <span style="font-weight:700;color:#DC2626" title="${escH(bf.label||'Bauferien')} ${fd(bf.von)}–${fd(bf.bis)}">🏖 Bauferien – umplanen</span>`:'');
  if(!bc&&!pb)return'';
  return`<div style="font-size:10px;color:var(--tx3);padding:${pad}">${bc}${bc&&pb?' · ':''}${pb}</div>`;
}
function renderKW(){
  if(calViewMode==='week'){
    const curKW=dateToKW(today());
    const displayKW=curKW+weekOff;
    document.getElementById('cal-ti').textContent=`${kwLabel(displayKW,true)} – Wochenansicht`;
    // Auditor row
    const ks=kwToDate(displayKW),ke=kwToDate(displayKW+1);
    const pP=plans.filter(p=>p.date>=ks&&p.date<ke);
    const aC2={};auditors.forEach(a=>aC2[a]=pP.filter(p=>p.auditor===a).length);
    document.getElementById('audrow').style.gridTemplateColumns=`repeat(${Math.min(auditors.length,4)},1fr)`;
    document.getElementById('audrow').innerHTML=auditors.map(a=>{const col=aC(a),ini=a.split(' ').map(w=>w[0]).join('');return`<div class="ac2"><div class="ac2av" style="background:${col}">${ini}</div><div><div class="ac2n">${a.split(' ')[0]}</div><div style="font-size:10px;color:var(--tx3)">Geplant</div></div><div class="ac2c" style="color:${col}">${aC2[a]||0}</div></div>`;}).join('');
    document.getElementById('kwgrid').style.width='100%';
    document.getElementById('kwgrid').innerHTML=renderWeekView(displayKW);
    return;
  }
  // KW 4-week view (default)
  // Table layout – no CSS grid needed
  document.getElementById('kwgrid').style.width='100%';
  const kws=getKWs(),curKW=dateToKW(today());
  const y0=kwYear(kws[0]),y3=kwYear(kws[3]);
  document.getElementById('cal-ti').textContent=y0===y3?`KW ${kwNum(kws[0])} – KW ${kwNum(kws[3])} · ${y0}`:`${kwLabel(kws[0],true)} – ${kwLabel(kws[3],true)}`;
  const ks=kwToDate(kws[0]),ke=kwToDate(kws[3]+1);
  const pP=plans.filter(p=>p.date>=ks&&p.date<ke);
  const aC2={};auditors.forEach(a=>aC2[a]=pP.filter(p=>p.auditor===a).length);
  document.getElementById('audrow').style.gridTemplateColumns=`repeat(${Math.min(auditors.length,4)},1fr)`;
  document.getElementById('audrow').innerHTML=auditors.map(a=>{const c=aC(a),ini=a.split(' ').map(w=>w[0]).join('');const hasFer=ferien.some(f=>f.auditor===a&&f.bis>=ks&&f.von<ke);return`<div class="ac2"><div class="ac2av" style="background:${c}">${ini}</div><div><div class="ac2n">${a.split(' ')[0]}</div><div style="font-size:10px;color:var(--tx3)">${hasFer?'🌴 Ferien':'Geplant'}</div></div><div class="ac2c" style="color:${c}">${aC2[a]||0}</div></div>`;}).join('');
  document.getElementById('kwgrid').innerHTML='<tr>'+kws.map(kw=>{
    const isCur=kw===curKW,ks2=kwToDate(kw),ke2=kwToDate(kw+1);
    const kwP=plans.map((p,i)=>({...p,_i:i})).filter(p=>p.date>=ks2&&p.date<ke2).sort((a,b)=>a.date.localeCompare(b.date));
    const fer=ferien.filter(f=>f.bis>=ks2&&f.von<ke2);
    return`<td class="kwcol">
      <div class="kwh ${isCur?'kwcur':'kwnorm'}">
        <span>${kwLabel(kw)}</span>
        ${kwP.length?`<div style="display:flex;gap:3px"><button onclick="kwRoute(${kw})"><i class="ti ti-map-2"></i></button><button onclick="kwPrint(${kw})"><i class="ti ti-printer"></i></button></div>`:''}
      </div>
      ${fer.map(f=>`<div class="kwfer">🌴 ${f.auditor.split(' ').pop()}: ${f.label}</div>`).join('')}
      ${kwP.length?kwP.map(p=>{const e=data.find(x=>x.id===p.bsId);const c=p.auditor&&p.auditor!=='Unbekannt'?aC(p.auditor):'#9CA3AF';const dn=['So','Mo','Di','Mi','Do','Fr','Sa'][parseDate(p.date).getDay()];return`<div class="kwe" onclick="openCalPop(${p._i})"><div class="kwen">${planTimeTag(p)}${e?((e.type==='werkhof'?'🏠 ':'')+e.name):'⚠ Baustelle gelöscht'}</div>${kwMetaLine(e,kw,'1px 0',p.date)}<span class="kwea" style="background:${c}">${p.auditor==='Unbekannt'?'? Zuteilen':p.auditor.split(' ').pop()}</span><div class="kwed">${dn} ${fd(p.date)}</div></div>`;}).join(''):`<div class="kwemp">Keine Planungen</div>`}
    </div>`;
  }).join('');
}
function kwRoute(kw){const ks=kwToDate(kw),ke=kwToDate(kw+1);const kwP=plans.filter(p=>p.date>=ks&&p.date<ke&&(!currentUser||p.auditor===currentUser));if(!kwP.length){showToast('Keine Planungen '+kwLabel(kw)+(currentUser?' für '+currentUser:''));return;}openMaps(kwP.map(p=>data.find(e=>e.id===p.bsId)).filter(e=>e&&e.addr));}
function kwPrint(kw){
  const ks=kwToDate(kw),ke=kwToDate(kw+1);
  const kwP=plans.filter(p=>p.date>=ks&&p.date<ke);
  if(!kwP.length){showToast('Keine Planungen KW '+kw);return;}
  let ents=kwP.map(p=>({p,e:data.find(x=>x.id===p.bsId)})).filter(x=>x.e).sort((a,b)=>a.p.date.localeCompare(b.p.date));
  document.getElementById('pv-ti').textContent=`${kwLabel(kw,true)} – Auditplan`;
  document.getElementById('pv-da').textContent=`${fd(ks)} – ${fd(ke)}`;
  document.getElementById('pv-hd').innerHTML='<tr><th>#</th><th>Baustelle</th><th>Adresse</th><th>Abteilung</th><th>Tag</th><th>Auditor</th><th>Notiz</th></tr>';
  document.getElementById('pv-bd').innerHTML=ents.map(({p,e},i)=>{const c=aC(p.auditor);const dn=['So','Mo','Di','Mi','Do','Fr','Sa'][parseDate(p.date).getDay()];return`<tr><td style="color:var(--tx3)">${i+1}</td><td style="font-weight:600">${e.type==='werkhof'?'🏠 ':''}${e.name}</td><td>${e.addr||'—'}</td><td>${e.dept||'—'}</td><td>${dn} ${fd(p.date)}</td><td><span style="background:${c};color:#fff;padding:2px 7px;border-radius:20px;font-size:11px">${p.auditor}</span></td><td style="color:var(--tx3);font-style:italic">${e.note||''}</td></tr>`;}).join('');
  document.getElementById('pv').style.display='block';
}
// ── CALENDAR VIEW MODE ──
let calViewMode='week';
let weekOff=0; // separate offset for week view (in weeks)

function calBack(){if(calViewMode==='week'){weekOff--;renderKW();}else{kwOff--;renderKW();}}
function calForward(){if(calViewMode==='week'){weekOff++;renderKW();}else{kwOff++;renderKW();}}
function calToday(){weekOff=0;kwOff=0;renderKW();}

function setCalView(mode){
  calViewMode=mode;
  renderKW();
}

function renderWeekView(kw){
  const ks=kwToDate(kw),ke=kwToDate(kw+1);
  const audFilter=document.getElementById('kw-aud-filter')?.value||'';
  const days=['Mo','Di','Mi','Do','Fr']; // Sa+So weggelassen
  const cols=days.map((_,di)=>{
    const d=parseDate(ks);d.setDate(d.getDate()+di);
    const ds=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    const dayP=plans.map((p,i)=>({...p,_i:i})).filter(p=>p.date===ds&&(!audFilter||p.auditor===audFilter)).sort((a,b)=>a.date.localeCompare(b.date));
    // Also show completed audits for this day
    const dayAudits=data.flatMap(e=>(e.auditHistory||[]).filter(h=>h.date===ds&&(!audFilter||h.auditor===audFilter)).map(h=>({...h,eName:e.name,ePsp:e.psp,eType:e.type,eDept:e.dept,eId:e.id})));
    const isT=ds===today();
    const fer=ferien.filter(f=>f.bis>=ds&&f.von<=ds);
    return`<td class="kwcol">
      <div class="kwh ${isT?'kwcur':'kwnorm'}">
        <span>${days[di]} ${d.getDate()}.${d.getMonth()+1}.</span>
        ${dayP.length?`<div style="display:flex;gap:3px"><button onclick="kwRoute_day('${ds}')"><i class="ti ti-map-2"></i></button><button onclick="kwPrint_day('${ds}')"><i class="ti ti-printer"></i></button></div>`:''}
      </div>
      ${fer.map(f=>`<div class="kwfer">🌴 ${f.auditor.split(' ').pop()}: ${f.label}</div>`).join('')}
      ${(()=>{const gids=[...new Set(rapporte.filter(r=>r.date===ds&&(!audFilter||r.auditor===audFilter)).map(r=>r.groupId))];const gs=gids.map(g=>rapporte.filter(x=>x.groupId===g&&x.date===ds)).filter(m=>m.length).sort((a,b)=>(a[0].time||'').localeCompare(b[0].time||''));return gs.map(mem=>{const r=mem[0];const anyPlan=mem.some(m=>m.planned);return`<div class="kwe" style="border-left:3px solid #0EA5E9;${anyPlan?'':'background:#F0F9FF'}"><div class="kwe-top" onclick="openRapportEdit(${r.id})" style="cursor:pointer"><div class="kwen" style="color:#0369A1">${anyPlan?'':'✓ '}📋 ${r.type}${r.seriesId?' 🔁':''}${r.time?' '+r.time:''}${(r.dept||r.ort)?`<div style="font-size:10px;font-weight:400;color:var(--tx3)">${[r.dept,r.ort].filter(Boolean).join(' · ')}</div>`:''}</div><span style="display:flex;gap:3px;flex-wrap:wrap;margin-top:2px">${mem.map(m=>m.planned?`<span class="kwea" title="${m.auditor}: geplant" style="background:transparent;border:1.5px solid ${aC(m.auditor)};color:${aC(m.auditor)}">${m.auditor.split(' ').pop()}</span>`:`<span class="kwea" title="${m.auditor}: teilgenommen" style="background:${aC(m.auditor)}">✓ ${m.auditor.split(' ').pop()}</span>`).join('')}</span></div>${anyPlan?`<div class="kwe-move" style="display:flex;flex-wrap:wrap;gap:3px;padding:2px 6px 3px;border-top:1px solid var(--bd)"><button onclick="moveRapportTo(${r.id},'${rpAddDays(kwToDate(kw),-3)}')" style="padding:3px 6px;min-width:24px;border-radius:4px;border:1px solid var(--bd);background:var(--sf2);color:var(--tx2);font-size:11px;cursor:pointer;line-height:1.4">←</button>${days.map((day,dj)=>`<button onclick="moveRapportTo(${r.id},'${rpAddDays(kwToDate(kw),dj)}')" style="padding:3px 6px;min-width:24px;border-radius:4px;border:1px solid var(--bd);background:${rpAddDays(kwToDate(kw),dj)===ds?'#0EA5E9':'var(--sf2)'};color:${rpAddDays(kwToDate(kw),dj)===ds?'#fff':'var(--tx2)'};font-size:11px;cursor:pointer;line-height:1.4" title="Auf ${day} verschieben">${day}</button>`).join('')}<button onclick="moveRapportTo(${r.id},'${kwToDate(kw+1)}')" style="padding:3px 6px;min-width:24px;border-radius:4px;border:1px solid var(--bd);background:var(--sf2);color:var(--tx2);font-size:11px;cursor:pointer;line-height:1.4">→</button></div>`:''}</div>`;}).join('');})()}
      ${(()=>{const bp=beratPlan.filter(p=>p.date===ds&&(!audFilter||p.auditor===audFilter));return bp.map(p=>{const e=data.find(x=>x.id===p.bsId);const audCol=aC(p.auditor||'');return`<div class="kwe" style="border-left:3px solid #8B5CF6"><div class="kwe-top" onclick="openBeratPlanPop(${p.id})" style="cursor:pointer"><div class="kwen">💬 ${planTimeTag(p)}${e?pspPre(e.psp)+e.name:'⚠ Baustelle gelöscht'}</div>${kwMetaLine(e,kw,'0 0 1px',p.date)}<span class="kwea" style="background:${audCol}">${(p.auditor||'?').split(' ').pop()}</span></div>${p.note?`<div style="font-size:10px;color:#7C3AED;padding:2px 6px 3px">${p.note}</div>`:''}<div class="kwe-move" style="display:flex;flex-wrap:wrap;gap:3px;padding:2px 6px 3px;border-top:1px solid var(--bd)"><button onclick="moveBeratPlan(${p.id},'${kwToDate(kw-1)}',4)" style="padding:3px 6px;min-width:24px;border-radius:4px;border:1px solid var(--bd);background:var(--sf2);color:var(--tx2);font-size:11px;cursor:pointer;line-height:1.4">←</button>${days.map((day,dj)=>`<button onclick="moveBeratPlan(${p.id},'${kwToDate(kw)}',${dj})" style="padding:3px 6px;min-width:24px;border-radius:4px;border:1px solid var(--bd);background:${dj===di?'var(--blue)':'var(--sf2)'};color:${dj===di?'#fff':'var(--tx2)'};font-size:11px;cursor:pointer;line-height:1.4" title="Auf ${day} verschieben">${day}</button>`).join('')}<button onclick="moveBeratPlan(${p.id},'${kwToDate(kw+1)}',0)" style="padding:3px 6px;min-width:24px;border-radius:4px;border:1px solid var(--bd);background:var(--sf2);color:var(--tx2);font-size:11px;cursor:pointer;line-height:1.4">→</button></div></div>`;}).join('');})()}
      ${(()=>{const done=data.flatMap(e=>(e.beratungen||[]).filter(b=>b.date===ds).map(b=>({...b,eName:e.name,ePsp:e.psp,eId:e.id})));return done.map(b=>{const bAudCol=aC(b.auditor||'');return`<div class="kwe" style="background:#F5F3FF;border-left:3px solid #8B5CF6;cursor:pointer" onclick="openBeratDoneUndo(${b.eId},${b.id})"><div class="kwe-top"><div class="kwen" style="color:#7C3AED">✓ 💬 ${pspPre(b.ePsp)}${b.eName}</div>${kwMetaLine(data.find(x=>x.id===b.eId),kw,'0 0 1px')}<span class="kwea" style="background:${bAudCol}">${(b.auditor||'?').split(' ').pop()}</span></div>${b.note?`<div style="font-size:10px;color:#7C3AED;padding:2px 6px 3px">${b.note}</div>`:''}</div>`;}).join('');})()}
      ${dayAudits.map(h=>{const e=data.find(x=>x.id===h.eId);return`<div class="kwe" style="background:#F0FDF4;border-left:3px solid #10B981;cursor:pointer" onclick="openAuditUndo(${h.eId},'${h.date}')"><div class="kwe-top"><div class="kwen" style="color:#065F46">✓ ${e&&e.type==='werkhof'?'🏠 ':''}${pspPre(h.ePsp)}${h.eName}</div>${kwMetaLine(e,kw,'0 0 1px')}<span class="kwea" style="background:${aC(h.auditor||'')}">${(h.auditor||'?').split(' ').pop()}</span></div></div>`;}).join('')}
      ${(()=>{const paP=personAudits.filter(p=>p.planned&&p.date===ds&&(!audFilter||p.auditor===audFilter));return paP.map(p=>{const col=p.auditor?aC(p.auditor):'#9CA3AF';return`<div class="kwe"><div class="kwe-top" onclick="openPersonAuditPop(${p.id})" style="cursor:pointer"><div class="kwen">👤 ${p.person}${p.bs?' · '+p.bs:''}</div><span class="kwea" style="background:${col}">${p.auditor?p.auditor.split(' ').pop():'? Zuteilen'}</span></div><div style="padding:0 6px 3px">${paInfoHTML(p,{compact:true})}</div><div class="kwe-move" style="display:flex;flex-wrap:wrap;gap:3px;padding:2px 6px 3px;border-top:1px solid var(--bd)"><button onclick="movePersonAudit(${p.id},'${kwToDate(kw-1)}',4)" style="padding:3px 6px;min-width:24px;border-radius:4px;border:1px solid var(--bd);background:var(--sf2);color:var(--tx2);font-size:11px;cursor:pointer;line-height:1.4">←</button>${days.map((day,dj)=>`<button onclick="movePersonAudit(${p.id},'${kwToDate(kw)}',${dj})" style="padding:3px 6px;min-width:24px;border-radius:4px;border:1px solid var(--bd);background:${dj===di?'var(--blue)':'var(--sf2)'};color:${dj===di?'#fff':'var(--tx2)'};font-size:11px;cursor:pointer;line-height:1.4" title="Auf ${day} verschieben">${day}</button>`).join('')}<button onclick="movePersonAudit(${p.id},'${kwToDate(kw+1)}',0)" style="padding:3px 6px;min-width:24px;border-radius:4px;border:1px solid var(--bd);background:var(--sf2);color:var(--tx2);font-size:11px;cursor:pointer;line-height:1.4">→</button></div></div>`;}).join('');})()}
      ${(()=>{const paDone=personAudits.filter(p=>!p.planned&&p.date===ds&&(!audFilter||p.auditor===audFilter));return paDone.map(p=>{const audCol=aC(p.auditor||'');return`<div class="kwe" style="background:#FFFBEB;border-left:3px solid #F59E0B;cursor:pointer" onclick="openPersonAuditDoneUndo(${p.id})"><div class="kwe-top"><div class="kwen" style="color:#B45309">✓ 👤 ${p.person}${p.bs?' · '+p.bs:''}</div><span class="kwea" style="background:${audCol}">${(p.auditor||'?').split(' ').pop()}</span></div><div style="padding:0 6px 3px">${paInfoHTML(p,{compact:true})}</div></div>`;}).join('');})()}
      ${dayP.length?dayP.map(p=>{const e=data.find(x=>x.id===p.bsId);const col=p.auditor&&p.auditor!=='Unbekannt'?aC(p.auditor):'#9CA3AF';const isSel=multiAuditMode&&planned.has(p.bsId);return`<div class="kwe" style="${isSel?'background:#EFF6FF;border-left:3px solid var(--blue)':''}"><div class="kwe-top" onclick="${multiAuditMode?`toggleKWAuditSel(${p.bsId})`:`openCalPop(${p._i})`}" style="cursor:pointer"><div class="kwen">${isSel?'☑ ':''}${planTimeTag(p)}${e?((e.type==='werkhof'?'🏠 ':'')+pspPre(e.psp)+e.name):'⚠ Baustelle gelöscht'}</div>${kwMetaLine(e,kw,'0 0 1px',p.date)}<span class="kwea" style="background:${col}">${p.auditor==='Unbekannt'||!p.auditor?'? Zuteilen':p.auditor.split(' ').pop()}</span></div>${!multiAuditMode?`<div class="kwe-move" style="display:flex;flex-wrap:wrap;gap:3px;padding:2px 6px 3px;border-top:1px solid var(--bd)"><button onclick="movePlan(${p._i},'${kwToDate(kw-1)}',4)" style="padding:3px 6px;min-width:24px;border-radius:4px;border:1px solid var(--bd);background:var(--sf2);color:var(--tx2);font-size:11px;cursor:pointer;line-height:1.4" title="Vorwoche Fr">←</button>${days.map((day,dj)=>`<button onclick="movePlan(${p._i},'${kwToDate(kw)}',${dj})" style="padding:3px 6px;min-width:24px;border-radius:4px;border:1px solid var(--bd);background:${dj===di?'var(--blue)':'var(--sf2)'};color:${dj===di?'#fff':'var(--tx2)'};font-size:11px;cursor:pointer;line-height:1.4" title="Auf ${day} verschieben">${day}</button>`).join('')}<button onclick="movePlan(${p._i},'${kwToDate(kw+1)}',0)" style="padding:3px 6px;min-width:24px;border-radius:4px;border:1px solid var(--bd);background:var(--sf2);color:var(--tx2);font-size:11px;cursor:pointer;line-height:1.4" title="Nächste Woche Mo">→</button></div>`:''}
</div>`;}).join(''):`<div class="kwemp">Frei</div>`}
    </td>`;
  });
  return '<tr>'+cols.join('')+'</tr>';
}

function movePersonAudit(id,ks,dayOffset){
  const p=personAudits.find(x=>x.id===id);
  if(!p)return;
  const d=parseDate(ks);d.setDate(d.getDate()+dayOffset);
  const newDate=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  p.date=newDate;p.kw=dateToKW(newDate);
  saveNow();renderKW();renderPA2();
  showToast('📅 Personen-Audit verschoben auf '+fd(newDate),2000);
}
function openPersonAuditDoneUndo(id){
  const p=personAudits.find(x=>x.id===id);
  if(!p)return;
  if(p.planned){
    undoPoint(`«${p.person}» als erledigt markiert`,()=>{renderKW();renderPA2();renderAuditors();});
    p.planned=false;
  }else{
    undoPoint(`«${p.person}» wieder als geplant markiert`,()=>{renderKW();renderPA2();renderAuditors();});
    p.planned=true;
  }
  saveNow();renderKW();renderPA2();renderAuditors();
}
function movePlan(planIdx,ks,dayOffset){
  if(planIdx<0||planIdx>=plans.length)return;
  const d=parseDate(ks);d.setDate(d.getDate()+dayOffset);
  const newDate=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  plans[planIdx].date=newDate;usageWF('plan:move','',newDate);
  saveNow();renderKW();renderCalSB();updateStats();
  showToast('📅 Verschoben auf '+fd(newDate),2000);
}
function kwRoute_day(ds){
  const aud=currentUser||'';
  const dP=plans.filter(p=>p.date===ds&&(!aud||p.auditor===aud));
  if(!dP.length){
    // Try all if no match for current user
    const all=plans.filter(p=>p.date===ds);
    if(!all.length){showToast('Keine Planungen für diesen Tag');return;}
    if(!aud){openMaps(all.map(p=>data.find(e=>e.id===p.bsId)).filter(e=>e&&e.addr));return;}
    showToast('Keine Planungen für '+aud+' an diesem Tag');return;
  }
  openMaps(dP.map(p=>data.find(e=>e.id===p.bsId)).filter(e=>e&&e.addr));
}
function kwPrint_day(ds){kwPrint(kwIdx(ds));}   // fortlaufende KW (auch über den Jahreswechsel)

function renderCalSB(){
  document.getElementById('cal-pl').innerHTML=plans.length?plans.slice().reverse().map((p,ri)=>{const i=plans.length-1-ri;const e=data.find(x=>x.id===p.bsId);const c=aC(p.auditor);return`<div class="cpi"><button class="cpid2" onclick="delPlanIdx(${i})"><i class="ti ti-trash"></i></button><div class="cpin">${e?((e.type==='werkhof'?'🏠 ':'')+e.name):'⚠ Baustelle gelöscht'}</div><div class="cpim">${e?e.dept||'':''}</div><div class="cpit"><span class="cpia" style="background:${c}">${p.auditor.split(' ').pop()}</span><span class="cpid">KW ${dateToKW(p.date)} · ${fd(p.date)}</span></div></div>`;}).join(''):`<div style="padding:12px;font-size:11px;color:var(--tx3);text-align:center">Keine Planungen.</div>`;
}

// ═══ Personen-Audits Panel (Kartenansicht) - reine Übersichtsliste, verändert die Karte nicht ═══
let _paPinsLayer=null;
// Eigene Pin-Ebene für geplante Personen-Audits - klassische Tropfen-Pin-Form, damit sie sich
// klar von den Baustellen-Icons unterscheiden. Verändert die bestehende Baustellen-Karte nicht.
function renderPAPins(list){
  if(!map)return;
  if(_paPinsLayer){map.removeLayer(_paPinsLayer);_paPinsLayer=null;}
  const withCoords=list.filter(p=>p.lat&&p.lng);
  if(!withCoords.length)return;
  _paPinsLayer=L.layerGroup();
  withCoords.forEach(p=>{
    const col=aC(p.auditor||'')||'#F59E0B';
    const icon=L.divIcon({
      className:'',
      html:`<div style="position:relative;width:26px;height:34px">
        <svg width="26" height="34" viewBox="0 0 26 34" style="position:absolute;top:0;left:0;filter:drop-shadow(0 2px 4px rgba(0,0,0,.4))">
          <path d="M13 0C5.8 0 0 5.8 0 13c0 9.5 13 21 13 21s13-11.5 13-21C26 5.8 20.2 0 13 0z" fill="${col}"/>
          <circle cx="13" cy="13" r="6.5" fill="#fff"/>
        </svg>
        <div style="position:absolute;top:5px;left:0;width:26px;text-align:center;font-size:11px">👤</div>
      </div>`,
      iconSize:[26,34],iconAnchor:[13,34],popupAnchor:[0,-30]
    });
    L.marker([p.lat,p.lng],{icon}).bindPopup(`<b>👤 ${escH(p.person)}</b>${paInfoHTML(p,{compact:true})}<div style="margin-top:3px;color:${col}">${escH(p.auditor||'')}</div>`).addTo(_paPinsLayer);
  });
  _paPinsLayer.addTo(map);
}

// Tagesplanung auf der Karte: Admins können einen anderen Auditor oder alle wählen (#dayplan-aud)
function dayPlanWho(){
  const sel=document.getElementById('dayplan-aud');
  if(!document.body.classList.contains('admin-mode')||!sel||!sel.value)return currentUser;
  return sel.value;
}
function dayPlanFillAud(){
  const sel=document.getElementById('dayplan-aud');if(!sel)return;
  const adm=document.body.classList.contains('admin-mode');
  sel.style.display=adm?'block':'none';
  if(!adm)return;
  const cur=sel.value||currentUser||'';
  const list=auditors.filter(a=>a!==currentUser).slice().sort((a,b)=>a.localeCompare(b));
  sel.innerHTML=(currentUser?`<option value="${escH(currentUser)}">Ich (${escH(currentUser)})</option>`:'')+list.map(a=>`<option value="${escH(a)}">${escH(a)}</option>`).join('')+'<option value="__all">Alle Auditoren</option>';
  sel.value=[...sel.options].some(o=>o.value===cur)?cur:(currentUser||'__all');
}
function dayPlanIcon(pl,sel){
  const auds=[...new Set(pl.map(p=>p.auditor))];const c=aC(auds[0]);
  return L.divIcon({className:'',iconSize:[30,30],iconAnchor:[15,15],
    html:`<div style="width:${sel?30:26}px;height:${sel?30:26}px;border-radius:50%;background:${c};border:2.5px solid ${auds.length>1?aC(auds[1]):'#fff'};display:flex;align-items:center;justify-content:center;color:#fff;font-size:10px;font-weight:700;box-shadow:0 2px 6px rgba(0,0,0,.35)">${escH(auds.map(audCode).join('/').slice(0,5))}</div>`});
}
function toggleDayPlanMode(){
  window._dayPlanMode=!window._dayPlanMode;
  const btn=document.getElementById('dayplan-toggle');
  const panel=document.getElementById('dayplan-panel');
  const dateEl=document.getElementById('dayplan-date');
  if(dateEl&&!dateEl.value)dateEl.value=today();
  dayPlanFillAud();
  if(window._dayPlanMode){
    btn.style.background='var(--blue)';btn.style.color='#fff';btn.style.borderColor='var(--blue)';
    panel.style.display='block';
  }else{
    btn.style.background='var(--sf)';btn.style.color='var(--tx)';btn.style.borderColor='var(--bd)';
    panel.style.display='none';
  }
  renderMarkers();updatePAPanelBadge();
}
function toggleSidebar(){
  const sb=document.getElementById('sidebar');
  const btn=document.getElementById('sb-toggle');
  const collapsed=sb.classList.toggle('collapsed');
  btn.textContent=collapsed?'›':'‹';
  btn.style.left=collapsed?'0px':'275px';
  setTimeout(()=>map.invalidateSize(),280);
}


function delPlanIdx(i){plans.splice(i,1);renderCalSB();renderKW();updateStats();saveNow();}
let _undoBsId=null, _undoDate=null;
function openAuditUndo(bsId,date){
  const e=data.find(x=>x.id===bsId);if(!e)return;
  _undoBsId=bsId;_undoDate=date;
  document.getElementById('audit-undo-title').textContent=e.name;
  const h=(e.auditHistory||[]).find(x=>x.date===date)||{};
  document.getElementById('audit-undo-info').textContent=
    `Auditiert am ${fd(date)}${h.auditor?' von '+h.auditor:''}
Audit rückgängig machen?`;
  document.getElementById('audit-undo-bg').style.display='flex';
}
function closeAuditUndo(){
  document.getElementById('audit-undo-bg').style.display='none';
  _undoBsId=null;_undoDate=null;
}
function undoAudit(){
  if(!_undoBsId||!_undoDate)return;
  const e=data.find(x=>x.id===_undoBsId);if(!e)return;
  e.auditHistory=(e.auditHistory||[]).filter(h=>h.date!==_undoDate);
  const sorted=[...(e.auditHistory||[])].sort((a,b)=>b.date.localeCompare(a.date));
  const prevAuditor=e.auditor||currentUser;
  e.lastAudit=sorted[0]?.date||null;
  e.lastKW=sorted[0]?.kw||null;
  e.auditor=sorted[0]?.auditor||null;
  // Restore as planned on the same date
  if(!plans.some(p=>p.bsId===_undoBsId&&p.date===_undoDate)){
    plans.push({bsId:_undoBsId,auditor:prevAuditor,date:_undoDate,id:Date.now()+Math.random()});
  }
  log('Audit rückgängig 🗑',e.name,'#6B7280','');
  closeAuditUndo();
  saveNow();renderAll();renderKW();
  showToast('✓ Audit rückgängig – wieder als Geplant',2000);
}
function openCalPop(idx){
  popMode='site';popPersonId=null;
  popIdx=idx;const p=plans[idx];if(!p)return;
  const e=data.find(x=>x.id===p.bsId);
  document.getElementById('pop-n').textContent=e?((e.type==='werkhof'?'🏠 ':'')+e.name):'⚠ Baustelle gelöscht';
  const kwNum=dateToKW(p.date);
  document.getElementById('pop-m').textContent=e?`${e.dept||'—'} · KW ${kwNum} · ${fd(p.date)}`:`KW ${kwNum} · ${fd(p.date)} – die Baustelle existiert nicht mehr. «Nicht besucht» entfernt diese Planung.`;
  // Populate auditor dropdown - always visible for reassignment
  const audSel=document.getElementById('pop-aud-sel');
  if(audSel){
    audSel.innerHTML='<option value="">— Auditor wählen —</option>'+auditors.map(a=>`<option value="${a}"${a===p.auditor?' selected':''}>${a}</option>`).join('');
  }
  // Date picker
  document.getElementById('pop-ai').innerHTML=`<label style="font-size:11px;color:var(--tx2);display:block;margin-bottom:3px">Datum Audit:</label><input type="date" id="pop-date" value="${p.date}" style="width:100%;padding:6px 8px;border:1px solid var(--bd);border-radius:6px;background:var(--sf2);color:var(--tx);font-size:12px">
    <label style="font-size:11px;color:var(--tx2);display:block;margin:8px 0 3px">Uhrzeit <span style="color:var(--tx3)">– optional, einmaliger Termin (z.B. Begehung)</span>:</label><input type="time" id="pop-time" value="${escH(p.time||'')}" style="width:100%;padding:6px 8px;border:1px solid var(--bd);border-radius:6px;background:var(--sf2);color:var(--tx);font-size:12px">`;
  document.getElementById('calpop').style.display='block';
  document.getElementById('calpop-bg').style.display='block';
}
// Personen-Audits nutzen dasselbe Popup wie Baustellen-Audits (Auditiert/Nicht besucht/Zuteilen),
// nur an personAudits statt plans gekoppelt (per id statt Array-Index).
function openPersonAuditPop(id){
  popMode='person';popIdx=null;
  popPersonId=id;const p=personAudits.find(x=>x.id===id);if(!p)return;
  document.getElementById('pop-n').textContent='👤 '+p.person+(p.bs?' – '+p.bs:'');
  const kwNum=dateToKW(p.date);
  document.getElementById('pop-m').textContent=`${p.kat||'—'} · KW ${kwNum} · ${fd(p.date)}`;
  const audSel=document.getElementById('pop-aud-sel');
  if(audSel){
    audSel.innerHTML='<option value="">— Auditor wählen —</option>'+auditors.map(a=>`<option value="${a}"${a===p.auditor?' selected':''}>${a}</option>`).join('');
  }
  document.getElementById('pop-ai').innerHTML=`
    <div style="margin-bottom:8px;padding:6px 8px;background:var(--sf2);border-radius:6px">${paInfoHTML(p,{edit:true})}</div>
    <label style="font-size:11px;color:var(--tx2);display:block;margin-bottom:3px">Datum Audit:</label>
    <input type="date" id="pop-date" value="${p.date}" style="width:100%;padding:6px 8px;border:1px solid var(--bd);border-radius:6px;background:var(--sf2);color:var(--tx);font-size:12px;margin-bottom:8px">
    <div style="position:relative">
      <label style="font-size:11px;color:var(--tx2);display:block;margin-bottom:3px">Adresse <span id="pop-addr-hint" style="font-weight:400;font-size:10px;color:var(--blue)"></span></label>
      <input type="text" id="pop-addr" value="${(p.addr||'').replace(/"/g,'&quot;')}" placeholder="Strasse Nr, PLZ Ort" oninput="addrAutocomplete(this.value,'pop')" autocomplete="off" style="width:100%;padding:6px 8px;border:1px solid var(--bd);border-radius:6px;background:var(--sf2);color:var(--tx);font-size:12px">
      <div id="pop-addr-suggestions" style="display:none;position:absolute;top:100%;left:0;right:0;background:var(--sf);border:1px solid var(--bd);border-radius:var(--rs);z-index:999;max-height:180px;overflow-y:auto;box-shadow:0 4px 12px rgba(0,0,0,.15)"></div>
    </div>`;
  window._popPendingLat=p.lat||null;window._popPendingLng=p.lng||null;
  document.getElementById('calpop').style.display='block';
  document.getElementById('calpop-bg').style.display='block';
}
function popChangeAud(val){
  if(popMode==='person'){if(popPersonId!==null){const p=personAudits.find(x=>x.id===popPersonId);if(p)p.auditor=val;}return;}
  if(popIdx!==null&&plans[popIdx])plans[popIdx].auditor=val;
}
function closeCalPop(){document.getElementById('calpop').style.display='none';document.getElementById('calpop-bg').style.display='none';popIdx=null;popPersonId=null;popMode='site';}
function popAct(action){
  if(popMode==='person'){
    if(popPersonId===null)return;
    const p=personAudits.find(x=>x.id===popPersonId);if(!p)return;
    const selEl=document.getElementById('pop-aud-sel');
    if(selEl&&selEl.value)p.auditor=selEl.value;
    const dateEl=document.getElementById('pop-date');
    const useDate=dateEl?dateEl.value:p.date;
    // Adresse übernehmen, falls im Popup geändert - unabhängig davon, welche der drei
    // Aktionen (Zuteilen/Auditiert/Nicht besucht) gewählt wird.
    const addrEl=document.getElementById('pop-addr');
    if(addrEl){
      p.addr=addrEl.value.trim();
      if(window._popPendingLat!==undefined){p.lat=window._popPendingLat;p.lng=window._popPendingLng;}
    }
    if(action==='assign'){
      if(!p.auditor){showToast('Bitte Auditor wählen');return;}
      if(useDate){p.date=useDate;p.kw=dateToKW(useDate);}
      log('Zugeteilt (Personen-Audit)',p.person,'#6366F1',p.auditor);
      closeCalPop();renderKW();renderPA2();saveNow();return;
    }
    if(action==='done'){
      if(!p.auditor){showToast('Bitte zuerst Auditor zuteilen');return;}
      if(useDate){p.date=useDate;p.kw=dateToKW(useDate);}
      p.planned=false;
      log('Auditiert ✓ (Personen-Audit)',p.person,'#10B981',p.auditor);
    }else{
      log('Nicht besucht ✗ (Personen-Audit)',p.person,'#EF4444',p.auditor||'—');
      personAudits=personAudits.filter(x=>x.id!==popPersonId);
    }
    closeCalPop();renderKW();renderPA2();renderAuditors();saveNow();return;
  }
  if(popIdx===null)return;const p=plans[popIdx];if(!p)return;const e=data.find(x=>x.id===p.bsId);
  if(!e){ // Planung einer gelöschten Baustelle: nur noch entfernen
    undoPoint('Planung (gelöschte Baustelle) entfernt',()=>{if(curView==='cal'){renderCalSB();renderKW();}});
    plans.splice(popIdx,1);closeCalPop();saveNow();renderAll();if(curView==='cal'){renderCalSB();renderKW();}return;
  }
  // Get selected auditor if Unbekannt
  const selEl=document.getElementById('pop-aud-sel');
  if(selEl&&selEl.value)p.auditor=selEl.value;
  // Get precise date from picker (user may have changed it)
  const dateEl=document.getElementById('pop-date');
  const useDate=dateEl?dateEl.value:p.date;
  {const tEl=document.getElementById('pop-time');if(tEl){if(tEl.value)p.time=tEl.value;else delete p.time;}}
  if(action==='assign'){
    if(!p.auditor||p.auditor==='Unbekannt'){showToast('Bitte Auditor wählen');return;}
    if(useDate)p.date=useDate;
    log('Zugeteilt',e.name,'#6366F1',p.auditor);
    closeCalPop();renderAll();saveNow();if(curView==='cal'){renderCalSB();renderKW();}return;
  }
  if(action==='done'){
    if(!p.auditor||p.auditor==='Unbekannt'){showToast('Bitte zuerst Auditor zuteilen');return;}
    const auditDate=useDate||p.date;
    e.lastAudit=auditDate;e.lastKW=dateToKW(auditDate);e.auditor=p.auditor;
    // Add to auditHistory so it appears in detail panel and can be deleted
    if(!e.auditHistory)e.auditHistory=[];
    const exists=e.auditHistory.some(h=>h.date===auditDate&&h.auditor===p.auditor);
    if(!exists)e.auditHistory.push({date:auditDate,kw:dateToKW(auditDate),auditor:p.auditor});usageWF('audit:kw');
    log('Auditiert ✓',e.name,'#10B981',p.auditor);
  }else log('Nicht besucht ✗',e.name,'#EF4444',p.auditor||'—');
  plans.splice(popIdx,1);closeCalPop();saveNow();renderAll();
  if(curView==='cal'){renderCalSB();renderKW();}
}
