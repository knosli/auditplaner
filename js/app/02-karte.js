// ═══ MAP ═══
function initMap(){
  map=L.map('map').setView([47.15,8.1],8);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{attribution:'© OpenStreetMap',maxZoom:19}).addTo(map);
  cluster=L.markerClusterGroup({showCoverageOnHover:false,maxClusterRadius:45,iconCreateFunction(c){const n=c.getChildCount(),sz=n<10?30:n<50?36:44;return L.divIcon({className:'marker-cluster-custom',html:`<div style="width:${sz}px;height:${sz}px;border-radius:50%;background:#1A1D2E;border:3px solid #6366F1;display:flex;align-items:center;justify-content:center;color:#fff;font-size:${sz>36?12:10}px;font-weight:700;box-shadow:0 2px 8px rgba(0,0,0,.3)">${n}</div>`,iconSize:[sz,sz],iconAnchor:[sz/2,sz/2]});}});
  map.addLayer(cluster);
  map.on('click',ev=>{if(!planMode)return;const b=findNN(ev.latlng.lat,ev.latlng.lng);if(b){planned.has(b.id)?planned.delete(b.id):planned.add(b.id);updPB();renderMarkers();renderList();}});
}
function findNN(lat,lng){let best=null,bd=999;data.filter(e=>e.active&&!e.paused&&e.lat&&e.lng).forEach(e=>{const d=Math.sqrt((e.lat-lat)**2+(e.lng-lng)**2);if(d<.06&&d<bd){bd=d;best=e;}});return best;}
function makeIcon(e,sel){
  const c=dotC(e),isPa=e.paused,isWH=e.type==='werkhof',op=isPa?.72:1;
  const isGU=e.type==='gu'||(e.dept&&e.dept.startsWith('Generalunternehmung'));
  // NEW: star icon for baustellen never audited AND no plan
  const isNew=!e.lastAudit&&!isPa&&e.active&&!isWH&&!isGU&&!hasP(e)&&!planned.has(e.id);
  if(isNew){
    const sz=sel?28:22;
    // Stern = noch nie auditiert; Farbe nach Frist ab Erfassung: violett (neu), orange (fällig), rot (überfällig)
    const st=status(e);const sc=st==='overdue'?'#EF4444':st==='due'?'#F59E0B':'#7C3AED';
    return L.divIcon({className:'',html:`<div style="opacity:${op};filter:${sel?'drop-shadow(0 0 6px '+sc+')':'drop-shadow(0 1px 2px rgba(0,0,0,.3))'}">`+
      `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="${sc}" stroke="#fff" stroke-width="1.2" xmlns="http://www.w3.org/2000/svg">`+
      `<path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>`+
      `</svg></div>`,iconSize:[sz,sz],iconAnchor:[sz/2,sz/2]});
  }
  // GU = rotated square (diamond) icon
  if(isGU){
    const s=sel?26:18;
    const sh=sel?'filter:drop-shadow(0 2px 6px rgba(0,0,0,.4))':'filter:drop-shadow(0 1px 3px rgba(0,0,0,.25))';
    return L.divIcon({className:'',html:`<div style="opacity:${op};width:${s}px;height:${s}px;display:flex;align-items:center;justify-content:center"><div style="width:${sel?18:12}px;height:${sel?18:12}px;background:${c};transform:rotate(45deg);border:${sel?'2.5px':'2px'} solid #fff;${sh}"></div></div>`,iconSize:[s,s],iconAnchor:[s/2,s/2]});
  }
  if(sel){
    if(isWH){const s=28;return L.divIcon({className:'',html:`<div style="opacity:${op}"><svg width="${s}" height="${s+10}" viewBox="0 0 24 30"><path d="M3 12l9-9 9 9v9a1 1 0 01-1 1H4a1 1 0 01-1-1v-9z" fill="${c}" filter="drop-shadow(0 2px 4px rgba(0,0,0,.4))"/><rect x="9" y="15" width="6" height="6" fill="rgba(255,255,255,.7)"/><polygon points="12,28 7,22 17,22" fill="${c}"/></svg></div>`,iconSize:[s,s+10],iconAnchor:[s/2,s+10]});}
    return L.divIcon({className:'',html:`<div style="position:relative;width:32px;height:42px;opacity:${op}"><div style="position:absolute;top:0;left:50%;transform:translateX(-50%);width:22px;height:22px;border-radius:50%;background:${c};border:3px solid #fff;box-shadow:0 0 0 3px ${c}44,0 4px 12px rgba(0,0,0,.35)"></div><div style="position:absolute;top:18px;left:50%;transform:translateX(-50%);width:0;height:0;border-left:7px solid transparent;border-right:7px solid transparent;border-top:11px solid ${c}"></div><div style="position:absolute;bottom:0;left:50%;transform:translateX(-50%);width:8px;height:4px;border-radius:50%;background:rgba(0,0,0,.2)"></div></div>`,iconSize:[32,42],iconAnchor:[16,42]});
  }
  if(isWH){const s=22;return L.divIcon({className:'',html:`<div style="opacity:${op}"><svg width="${s}" height="${s}" viewBox="0 0 24 24"><path d="M3 12l9-9 9 9v9a1 1 0 01-1 1H4a1 1 0 01-1-1v-9z" fill="${c}" filter="drop-shadow(0 1px 3px rgba(0,0,0,.3))"/><rect x="9" y="15" width="6" height="6" fill="rgba(255,255,255,.65)"/></svg></div>`,iconSize:[s,s],iconAnchor:[s/2,s/2],className:''});}
  return L.divIcon({className:'',html:`<div style="width:22px;height:22px;border-radius:50%;background:${c};border:2.5px solid #fff;box-shadow:0 2px 6px rgba(0,0,0,.3);opacity:${op};cursor:pointer"></div>`,iconSize:[22,22],iconAnchor:[11,11]});
}
function renderMarkers(){
  if(!cluster||!map)return;
  cluster.clearLayers();
  markers={};
  const q=(document.getElementById('srch')?.value||'').toLowerCase();
  const df=document.getElementById('dsel')?.value||'';
  const sf=document.getElementById('stsel')?.value||'';
  const dayPlanOn=window._dayPlanMode;
  const dayPlanDate=document.getElementById('dayplan-date')?.value||today();
  const dayPlanAud=dayPlanWho();   // Admin: anderer Auditor oder '__all'; sonst immer der eigene
  const dpPlans=new Map();          // Baustelle → Planungen des Tages (für Farbe/Tooltip bei «alle»)
  const ms=[];
  const visible=[];
  data.forEach(e=>{
    if(!e.lat||!e.lng)return;
    // "Meine Tagesplanung": nur Baustellen zeigen, die für den gewählten Tag beim eingeloggten
    // Nutzer eingeplant sind - überschreibt alle anderen Filter, da es ein bewusst enger
    // Fokus-Modus ist (nur der eigene Tagesplan, sonst nichts).
    if(dayPlanOn){
      const mine=p=>p.bsId===e.id&&p.date===dayPlanDate&&(dayPlanAud==='__all'||p.auditor===dayPlanAud);
      const pl=[...plans.filter(mine),...beratPlan.filter(mine).map(b=>({...b,_berat:1}))];
      if(!pl.length)return;
      dpPlans.set(e.id,pl);
      visible.push(e);
      return;
    }
    // Active/inactive logic
    const isInact=!e.active;
    const isPaused=e.paused;
    if(statFilters.size===0){
      // Default: only show active non-paused
      if(!e.active||e.paused)return;
    }
    // Dept filter
    if(df&&!(e.dept||'').includes(df))return;
    // Status dropdown
    if(sf&&status(e)!==sf)return;
    // Stat card filters
    if(statFilters.size>0){
      const s=status(e);
      const ok=statFilters.has(s)||
        (statFilters.has('werkhof')&&e.type==='werkhof')||
        (statFilters.has('inactive')&&isInact)||
        (statFilters.has('paused')&&isPaused);
      if(!ok)return;
    }
    // Text search
    if(q&&!(e.name+(e.addr||'')+(e.dept||'')+(e.psp||'')).toLowerCase().includes(q))return;
    visible.push(e);
  });

  // Gruppiere Baustellen die am (fast) selben Ort liegen (~5m Toleranz)
  const TOL=0.00005; // ca. 5 Meter
  const groups=[];
  const used=new Set();
  visible.forEach(e=>{
    if(used.has(e.id))return;
    const group=[e];used.add(e.id);
    visible.forEach(o=>{
      if(o.id===e.id||used.has(o.id))return;
      if(Math.abs(o.lat-e.lat)<TOL&&Math.abs(o.lng-e.lng)<TOL){group.push(o);used.add(o.id);}
    });
    groups.push(group);
  });

  groups.forEach(group=>{
    if(group.length===1){
      const e=group[0];
      const dpl=dpPlans.get(e.id);
      const m=L.marker([e.lat,e.lng],{icon:dpl&&dayPlanAud==='__all'?dayPlanIcon(dpl,selId===e.id):makeIcon(e,selId===e.id)});
      m.bindTooltip(`<div style="font-size:12px;font-weight:600;color:#1A1D2E;max-width:200px">${e.name}<br><span style="font-weight:400;color:#6B7280;font-size:11px">${e.addr||''}</span>${dpl?`<br><span style="font-weight:600;font-size:11px">${dpl.map(p=>`<span style="color:${aC(p.auditor)}">● ${p._berat?'💬 Beratung · ':''}${escH(p.auditor)}</span>${p.time?' '+escH(p.time):''}`).join('<br>')}</span>`:''}</div>`,{direction:'top',offset:[0,-8],opacity:1,className:'bs-tooltip'});
      m.on('click',ev=>{
        if((planMode||multiPlanMode||multiAuditMode)&&e.active&&!e.paused){
          ev.originalEvent.stopPropagation();
          planned.has(e.id)?planned.delete(e.id):planned.add(e.id);
          updPB();renderMarkers();renderList();
        } else selEntry(e.id);
      });
      markers[e.id]=m;ms.push(m);
    }else{
      // Mehrere Baustellen am selben Ort → Auswahl-Marker mit Anzahl
      const repr=group[0];
      const hasGU=group.some(e=>e.type==='gu');
      const icon=L.divIcon({
        className:'',
        html:`<div style="position:relative;width:26px;height:26px">
          <div style="width:24px;height:24px;border-radius:50%;background:#1A1D2E;border:2.5px solid ${hasGU?'#7C3AED':'#fff'};display:flex;align-items:center;justify-content:center;color:#fff;font-size:11px;font-weight:700;box-shadow:0 2px 6px rgba(0,0,0,.35)">${group.length}</div>
        </div>`,
        iconSize:[26,26],iconAnchor:[13,13]
      });
      const m=L.marker([repr.lat,repr.lng],{icon});
      m.on('click',ev=>{ev.originalEvent.stopPropagation();showOverlapPicker(group,ev.originalEvent.clientX,ev.originalEvent.clientY);});
      m.bindTooltip(`<div style="font-size:12px;font-weight:600;color:#1A1D2E">${group.length} Baustellen am selben Ort<br><span style="font-weight:400;color:#6B7280;font-size:11px">${group.map(e=>e.name).join(', ')}</span></div>`,{direction:'top',offset:[0,-8],opacity:1,className:'bs-tooltip'});
      group.forEach(e=>{markers[e.id]=m;});
      ms.push(m);
    }
  });

  cluster.addLayers(ms);
}
function showOverlapPicker(group,x,y){
  const pop=document.getElementById('qa');
  document.getElementById('qa-n').textContent=`${group.length} Baustellen am selben Ort`;
  document.getElementById('qa-auds').innerHTML=group.map(e=>{
    const isGU=e.type==='gu';
    const icon=isGU?'◆':'●';
    const col=isGU?'#7C3AED':dotC(e);
    return`<button class="qaub" onclick="closeQA();selEntry(${e.id})"><span style="color:${col};font-size:13px;flex-shrink:0">${icon}</span><span style="flex:1;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e.name}</span></button>`;
  }).join('');
  pop.style.display='block';
  const vw=window.innerWidth,vh=window.innerHeight;
  pop.style.left=Math.min(x,vw-200)+'px';pop.style.top=Math.min(y,vh-190)+'px';
}

// ═══ MAP SEARCH ═══
function mapSrch(){
  const q=document.getElementById('map-q').value.trim();
  const res=document.getElementById('msrch-res');
  if(!q){res.style.display='none';return;}
  const ql=q.toLowerCase();
  // First: search existing baustellen
  const hits=data.filter(e=>e.active&&(e.name.toLowerCase().includes(ql)||(e.addr||'').toLowerCase().includes(ql)||(e.psp||'').toLowerCase().includes(ql))).slice(0,5);
  let html=hits.map(e=>`<div class="msr" onclick="mapSel(${e.id})"><div class="msrn">${e.name}</div><div class="msrs">${e.addr||'—'}</div></div>`).join('');
  if(hits.length)html+=`<div style="font-size:10px;color:var(--tx3);padding:4px 10px;border-top:1px solid var(--bd)">Adressen:</div>`;
  res.innerHTML=html||'';
  res.style.display=hits.length?'block':'none';
  // Also search Swisstopo for address
  if(q.length>=3){
    fetch(`https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=${encodeURIComponent(q)}&type=locations&limit=4&sr=4326&lang=de`)
      .then(r=>r.json()).then(d=>{
        if(!d.results||!d.results.length)return;
        const addrHits=d.results.map(r=>{
          const a=r.attrs;
          const lbl=mgSafe((a.label||'').replace(/<[^>]+>/g,''));
          return`<div class="msr" onclick="mapGoTo(${+a.lat||0},${+a.lon||0},'${lbl}')">
            <div class="msrn" style="color:var(--blue)">📍 ${lbl}</div>
            <div class="msrs">${mgSafe(String(a.detail||''))}</div>
          </div>`;
        }).join('');
        const cur=document.getElementById('msrch-res');
        cur.innerHTML=(hits.length?cur.innerHTML:'')+addrHits;
        cur.style.display='block';
      }).catch(()=>{});
  }
}
function mapGoTo(lat,lng,label){
  map.setView([lat,lng],15);
  document.getElementById('msrch-res').style.display='none';
  document.getElementById('map-q').value='';
  // Show temporary marker
  if(window._mapGoToMarker)map.removeLayer(window._mapGoToMarker);
  window._mapGoToMarker=L.marker([lat,lng],{icon:L.divIcon({className:'',html:`<div style="background:#3B82F6;color:#fff;border-radius:8px;padding:4px 8px;font-size:11px;font-weight:600;white-space:nowrap;box-shadow:0 2px 8px rgba(0,0,0,.3)">${label}</div>`,iconAnchor:[0,0]})}).addTo(map);
  setTimeout(()=>{if(window._mapGoToMarker){map.removeLayer(window._mapGoToMarker);window._mapGoToMarker=null;}},5000);
}
function mapSel(id){document.getElementById('msrch-res').style.display='none';document.getElementById('map-q').value='';const e=data.find(x=>x.id===id);if(e?.lat)map.setView([e.lat,e.lng],14,{animate:true});selEntry(id);}
// ═══ LIST ═══
function renderList(){
  const q=(document.getElementById('srch')?.value||'').toLowerCase();
  const df=document.getElementById('dsel')?.value||'';
  const sf=document.getElementById('stsel')?.value||'';
  let list=[...data];
  // Übersichtsmodus: sobald gesucht oder eine Abteilung gewählt ist (ohne Status-Einschränkung), zeigt die
  // Liste ALLE Baustellen dazu - aktive nach Dringlichkeit, dann pausierte, dann inaktive.
  const overview=!!(q||df)&&!sf&&statFilters.size===0;
  // Default: show active non-paused (unless stat filter shows paused/inactive)
  if(statFilters.size===0&&!overview)list=list.filter(e=>e.active&&!e.paused);
  if(q){
    // When searching: include ALL baustellen (paused, inactive too)
    list=data.filter(e=>(e.name+(e.addr||'')+(e.dept||'')+(e.psp||'')+(e.sap||'')+(e.prv||'')+(e.bc||'')).toLowerCase().includes(q));
    if(df)list=list.filter(e=>deptParts(e.dept).includes(df));
    if(sf)list=list.filter(e=>status(e)===sf);
  } else {
    if(df)list=list.filter(e=>deptParts(e.dept).includes(df));
    if(sf)list=list.filter(e=>status(e)===sf);
    if(statFilters.size>0){
      list=list.filter(e=>{
        const s=status(e);
        return statFilters.has(s)||(statFilters.has('beratung')&&s==='beratung')||(statFilters.has('werkhof')&&e.type==='werkhof')||
               (statFilters.has('inactive')&&!e.active)||(statFilters.has('paused')&&e.paused);
      });
      if(df)list=list.filter(e=>(e.dept||'').includes(df));
    }
  }
  // Sortierung: aktiv (rot, orange, gelb, grün/ok, blau=geplant, violett=neu) -> pausiert -> inaktiv
  const _grp=e=>!e.active?2:e.paused?1:0;
  const _ord={overdue:0,due:1,soon:2,ok:3,planned:4,beratung:4,new:5};
  if(overview){
    list.sort((a,b)=>{
      const ga=_grp(a),gb=_grp(b);if(ga!==gb)return ga-gb;
      if(ga===0){const oa=_ord[status(a)]??3,ob=_ord[status(b)]??3;if(oa!==ob)return oa-ob;}
      return dl(a)-dl(b)||a.name.localeCompare(b.name);
    });
  }else if(statFilters.size===1&&statFilters.has('paused')){   // Pausierte: mit Personal in der aktuellen KW zuerst
    const cur=e=>{const c=listPersCur(e);return c?c.count:-1;};
    list.sort((a,b)=>cur(b)-cur(a)||(listPersN(b)??-1)-(listPersN(a)??-1)||a.name.localeCompare(b.name));
  }
  else list.sort((a,b)=>dl(a)-dl(b));
  if(!data.length){document.getElementById('bslist').innerHTML=`<div class="empty-s"><h3>Keine Baustellen</h3><p>Über «+ Neue Baustelle» erfassen oder ein Backup laden.</p></div>`;return;}
  const tc={overdue:'tov',due:'tdu',soon:'tsn',ok:'tok',new:'tnew',paused:'tpa',inactive:'tin',planned:'tpl',beratung:'tpl',noaudit:'tpa'};
  const sl=e=>{const s=status(e);if(s==='planned'){const p=plans.filter(x=>x.bsId===e.id&&x.date>=today()).sort((a,b)=>a.date.localeCompare(b.date))[0];return p?`KW ${dateToKW(p.date)}`:'Geplant';}if(s==='overdue')return`${Math.abs(dl(e))-dueOverDays(e)}T überfällig`;if(s==='due')return`${Math.abs(dl(e))}T über`;if(s==='soon')return`in ${dl(e)}T`;if(s==='new')return'Neu – kein Audit';if(s==='noaudit')return'🛡 Kein Audit (nicht im Lead)';if(dl(e)===-999)return'Kein Audit';if(s==='beratung')return'Beratung geplant';if(s==='paused')return'Pausiert';if(s==='inactive')return'Inaktiv';return`in ${dl(e)}T`;};
  const _cardHTML=e=>{
    const s=status(e),ip=planned.has(e.id);
    const chk=(planMode||multiPlanMode||multiAuditMode)&&e.active&&!e.paused?`<div class="pchk${ip?' on':''}" onclick="togPI(event,${e.id})">${ip?'✓':''}</div>`:'';
    return`<div class="bsc${selId===e.id?' sel':''}${ip?' rsel':''}${!e.active?' inact':''}${e.paused?' paused':''}" onclick="selEntry(${e.id})">
      <div style="display:flex;align-items:flex-start;gap:5px">${chk}<div style="flex:1;min-width:0">
        <div class="bn">${e.type==='werkhof'?'🏠 ':''}${e.name}${(()=>{const t=personalTrend(e);return t?` <span title="Personal ${t.txt}" style="color:${t.col};font-weight:700">${t.sym}</span>`:'';})()}</div>
        <div class="bsub"><span class="ddot" style="background:${dC(e.dept)}"></span>${e.dept||'—'}</div>
        ${e.prv?`<div class="bsub" style="padding-left:14px">${e.prv}</div>`:''}
        ${e.psp?`<div class="bsub" style="padding-left:14px;color:var(--tx3);font-size:10px">${e.psp}</div>`:''}
        <div class="btags">
          <span class="tag ${tc[s]||'tgr'}">${sl(e)}</span>
          <span class="tag tgr" title="Audit-Rhythmus: alle ${rhLabel(e.rhythm,true)}">${rhLabel(e.rhythm)}</span>
          ${e.lastKW?`<span class="tag tgr">KW${e.lastKW}</span>`:''}
          ${e.auditor?`<span class="tag" style="background:${aC(e.auditor)}18;color:${aC(e.auditor)}">${e.auditor.split(' ').pop()}</span>`:''}
          ${e.note?'<span class="tag tgr">📝</span>':''}
          ${listPersTag(e)}
        </div>
      </div></div>
    </div>`;
  };
  let _html='';
  if(overview){
    const cnt=[0,0,0];list.forEach(x=>cnt[_grp(x)]++);
    const heads=[['🟢 Aktiv – nach Dringlichkeit','#10B981'],['⏸ Pausiert','#94A3B8'],['⛔ Inaktiv','#64748B']];
    let last=-1;
    list.forEach(x=>{const g=_grp(x);if(g!==last){last=g;_html+=`<div style="position:sticky;top:0;z-index:2;background:var(--sf);padding:6px 10px;font-size:11px;font-weight:700;color:${heads[g][1]};border-bottom:1px solid var(--bd)">${heads[g][0]} (${cnt[g]})</div>`;}_html+=_cardHTML(x);});
    _html=`<div style="padding:6px 10px;font-size:11px;color:var(--tx2);background:var(--sf2);border-bottom:1px solid var(--bd)">📋 Übersicht: ${list.length} Baustellen${df?' · '+escH(df):''}${q?' · «'+escH(q)+'»':''}</div>`+_html;
  }else _html=list.map(_cardHTML).join('');
  document.getElementById('bslist').innerHTML=_html||`<div style="padding:12px;font-size:11px;color:var(--tx3);text-align:center">Keine Einträge.</div>`;
}
// ═══ STATS ═══
function updateStats(){
  document.getElementById('sn-t').textContent=data.filter(e=>e.active&&!e.paused).length;
  document.getElementById('sn-o').textContent=data.filter(e=>status(e)==='overdue').length;
  document.getElementById('sn-d').textContent=data.filter(e=>status(e)==='due').length;
  document.getElementById('sn-s').textContent=data.filter(e=>status(e)==='soon').length;
  document.getElementById('sn-k').textContent=data.filter(e=>status(e)==='ok').length;
  const snnw=document.getElementById('sn-nw');if(snnw)snnw.textContent=data.filter(e=>status(e)==='new').length;
  document.getElementById('sn-pl').textContent=data.filter(e=>status(e)==='planned').length;
  document.getElementById('sn-p').textContent=data.filter(e=>e.paused).length;
  document.getElementById('sn-i').textContent=data.filter(e=>!e.active).length;
  const snwh=document.getElementById('sn-wh');if(snwh)snwh.textContent=data.filter(e=>e.type==='werkhof').length;
}
function statFlt(f){
  if(f==='all'){statFilters.clear();document.querySelectorAll('.stat').forEach(s=>s.classList.remove('on'));}
  else{statFilters.has(f)?statFilters.delete(f):statFilters.add(f);const map2={overdue:'ov',due:'du',soon:'sn',ok:'ok',new:'nw',planned:'pl',paused:'pa',inactive:'in',werkhof:'wh'};document.getElementById('st-'+(map2[f]||f))?.classList.toggle('on');}
  renderMarkers();renderList();
}
// ═══ DETAIL PANEL ═══
function delPlan(planId,bsId,date){
  undoPoint(`Planung vom ${fd(date)} gelöscht`,()=>{buildCalBS();if(selId==+bsId)selEntry(+bsId);});
  plans=plans.filter(p=>!(p.bsId==bsId&&p.date===date));
  const bs=data.find(x=>x.id==bsId);
  saveNow();renderAll();buildCalBS();
  if(bs)log('Planung gelöscht 🗑',bs.name,'#6B7280',fd(date));
  setTimeout(()=>selEntry(+bsId),100);
  showToast('🗑 Planung gelöscht',2000);
}
function delBeratPlan(id){
  beratPlan=beratPlan.filter(p=>p.id!==id);
  saveNow();selEntry(+selId);
  showToast('🗑 Beratungs-Planung gelöscht',1500);
}
function delBeratung(bsId,beratId){
  const e=data.find(x=>x.id===+bsId);if(!e)return;
  e.beratungen=(e.beratungen||[]).filter(b=>b.id!==beratId);
  saveNow();selEntry(bsId);
  showToast('🗑 Beratung gelöscht',1500);
}
function toggleHistExpand(id){
  const histEl=document.getElementById('dp-hist');
  if(!histEl)return;
  histEl.dataset.expanded=histEl.dataset.expanded==='1'?'0':'1';
  selEntry(id);
}
function delAudit(bsId,date,kw){
  undoPoint(`Audit vom ${fd(date)} gelöscht`,()=>{if(selId===bsId)selEntry(bsId);});
  const e=data.find(x=>x.id===bsId);if(!e)return;
  e.auditHistory=(e.auditHistory||[]).filter(h=>!(h.date===date&&(h.kw||0)===(kw||0)));
  // Recalculate lastAudit from remaining history
  const sorted=[...(e.auditHistory||[])].sort((a,b)=>b.date.localeCompare(a.date));
  e.lastAudit=sorted[0]?.date||null;
  e.lastKW=sorted[0]?.kw||null;
  e.auditor=sorted[0]?.auditor||null;
  saveNow();renderMarkers();renderList();updateStats();
  log('Audit gelöscht 🗑',e.name,'#6B7280',`${fd(date)}`);
  selEntry(bsId);
}
function selEntry(id){
  const prev=selId;selId=id;
  ['audit-form','plan-form','note-form','pause-form','resume-form','delc'].forEach(x=>document.getElementById(x).style.display='none');
  const e=data.find(x=>x.id===id);if(!e)return;
  document.getElementById('dp-name').textContent=(e.type==='werkhof'?'🏠 ':'')+e.name;
  document.getElementById('dp-sub').textContent=e.dept||'Baustelle';
  document.getElementById('dp-psp').textContent=e.psp||'—';
  document.getElementById('dp-sap').textContent=e.sap||'—';
  document.getElementById('dp-addr').textContent=e.addr||'—';
  document.getElementById('dp-prv').textContent=e.prv||'—';
  const bcEl=document.getElementById('dp-bc');if(bcEl)bcEl.textContent=e.bc||'—';
  document.getElementById('dp-dept').textContent=e.dept||'—';
  {const r=document.getElementById('dp-link-row');if(r){const m=linkMembers(e);r.style.display=m.length?'':'none';document.getElementById('dp-link').innerHTML=m.map(x=>`<a href="#" onclick="event.preventDefault();selEntry(${x.id})" style="color:#7DD3FC">${escH(x.name)}</a>`).join(', ');}}
  {const r=document.getElementById('dp-fv-row');if(r){r.style.display=fvTime(e)!=null?'':'none';document.getElementById('dp-fv').textContent=fvTime(e)!=null?'🕖 '+fvLabel(e)+(e.zeitbedarf?' · '+e.zeitbedarf+' min':''):'';}}
  document.getElementById('dp-rh').textContent=rhLabel(e.rhythm,true);
  {const zr=document.getElementById('dp-zb-row');if(zr){zr.style.display=e.zeitbedarf?'':'none';if(e.zeitbedarf)document.getElementById('dp-zb').textContent=e.zeitbedarf+' min (fix)';}}
  renderPersonalHistory(e);
  // Personal aus dem letzten Einsatzlisten-Import (Personal-Import Feature) - nur sichtbar,
  // wenn diese Baustelle je in einem Import geführt wurde (kein Wert = nie importiert).
  const perRow=document.getElementById('dp-personal-row');
  if(perRow){
    const has=e.lastPersonalKW!==undefined&&e.lastPersonalCount!==undefined;
    const man=(e.personalHistory||[]).some(h=>h.kw===e.lastPersonalKW&&h.manual);
    document.getElementById('dp-personal-lbl').textContent=has?'Personal KW '+e.lastPersonalKW:'Personal';
    document.getElementById('dp-personal-cnt').textContent=has?e.lastPersonalCount+(man?' (manuell)':''):'– keine Angabe';
    document.getElementById('dp-personal-edit').onclick=()=>openPersonalManual(e.id);
    perRow.style.display=e.type==='werkhof'?'none':'flex';
  }
  // lastAudit always derived from auditHistory - never from resumeFrom
  const lastAuditEntry=(e.auditHistory||[]).sort((a,b)=>b.date.localeCompare(a.date))[0];
  document.getElementById('dp-last').textContent=lastAuditEntry?`${fd(lastAuditEntry.date)}${lastAuditEntry.kw?' (KW'+lastAuditEntry.kw+')':''}`:'Kein Audit';
  const clrBtn=document.getElementById('dp-last-clr');
  if(clrBtn)clrBtn.style.display='none';
  document.getElementById('dp-aud').textContent=e.auditor||'—';
  if(e.lastAudit&&!e.paused){const nd=dueDate(e,e.lastAudit);const nds=nd.getFullYear()+'-'+String(nd.getMonth()+1).padStart(2,'0')+'-'+String(nd.getDate()).padStart(2,'0');document.getElementById('dp-next').textContent=`${fd(nds)} (${dl(e)}T)`;}
  else if(e.paused){
    if(e.pauseUntil){const kw=dateToKW(e.pauseUntil);document.getElementById('dp-next').textContent='⏸ Pausiert bis KW '+kw;}
    else document.getElementById('dp-next').textContent='⏸ Pausiert (unbegrenzt)';
  } else document.getElementById('dp-next').textContent='—';
  const cnt=e.auditHistory?.length||0;const cb=document.getElementById('dp-cntb');
  if(cnt>0){const bA={};(e.auditHistory||[]).forEach(h=>{const a=h.auditor||'Unbek.';bA[a]=(bA[a]||0)+1;});document.getElementById('dp-cnt').textContent=`${cnt}× — ${Object.entries(bA).map(([a,n])=>a.split(' ').pop()+': '+n).join(' · ')}`;cb.style.display='block';}else cb.style.display='none';
  // Verlauf: Audits + Beratungen zusammen chronologisch
  const histEl=document.getElementById('dp-hist');
  if(histEl){
    const audits=(e.auditHistory||[]).map(h=>({...h,_type:'audit'}));
    const berats=(e.beratungen||[]).map(b=>({...b,_type:'berat'}));
    const combined=[...audits,...berats].sort((a,b)=>b.date.localeCompare(a.date));
    if(combined.length){
      const rowStyle='display:grid;grid-template-columns:130px 1fr auto;align-items:center;gap:4px;padding:4px 12px;font-size:11px;border-bottom:1px solid var(--bd)';
      const showAll=histEl.dataset.expanded==='1';
      const visible=showAll?combined:combined.slice(0,4);
      histEl.innerHTML=`<div style="font-size:11px;font-weight:600;color:var(--tx2);margin:8px 0 4px;padding:0 12px">Verlauf</div>`+
        visible.map(h=>{
          const isBerat=h._type==='berat';
          const delFn=isBerat?`delBeratung(${id},${h.id})`:`delAudit(${id},'${h.date}',${h.kw||0})`;
          return`<div style="${rowStyle}">
            <span style="${isBerat?'color:#8B5CF6':''}">${isBerat?'💬 ':''}${fd(h.date)}${h.kw?' KW'+h.kw:''}</span>
            <span style="color:var(--tx2)">${h.auditor||'Unbekannt'}${h.note?' · '+h.note:''}</span>
            <button onclick="${delFn}" style="background:none;border:none;cursor:pointer;color:#EF4444;font-size:13px;padding:0 2px">🗑</button>
          </div>`;
        }).join('')+
        (combined.length>4?`<div onclick="toggleHistExpand(${id})" style="padding:6px 12px;font-size:11px;color:var(--blue);cursor:pointer;text-align:center;border-bottom:1px solid var(--bd)">
          ${showAll?'▲ Weniger anzeigen':`▼ Alle ${combined.length} anzeigen`}
        </div>`:'');
      histEl.style.display='block';
    } else histEl.style.display='none';
  }
  const nb=document.getElementById('dp-noteb');if(e.note){nb.textContent='📝 '+e.note;nb.style.display='block';}else nb.style.display='none';
  // Planungs-Liste mit Lösch-Button
  const plansEl=document.getElementById('dp-plans');
  if(plansEl){
    const rowStyle='display:grid;grid-template-columns:110px 1fr auto;align-items:center;gap:4px;padding:4px 12px;font-size:11px;border-bottom:1px solid var(--bd)';
    const curKWStart=kwToDate(dateToKW(today()));
    const ePlans=plans.filter(p=>p.bsId===e.id&&(p.date>=today()||p.date>=curKWStart)).sort((a,b)=>a.date.localeCompare(b.date));
    const eBeratPlans=beratPlan.filter(p=>p.bsId===e.id&&p.date>=today()).sort((a,b)=>a.date.localeCompare(b.date));
    if(ePlans.length||eBeratPlans.length){
      let html='<div style="font-size:11px;font-weight:600;color:var(--tx2);margin:8px 0 4px;padding:0 12px">Planungen</div>';
      ePlans.forEach(p=>{
        html+=`<div style="${rowStyle}">
          <span style="color:#6366F1">📅 ${fd(p.date)}${p.time?' · '+escH(p.time):''}</span>
          <span style="color:var(--tx2)">${p.auditor||'Unbekannt'}</span>
          <button onclick="delPlan('${p.id||p.date}',${e.id},'${p.date}')" style="background:none;border:none;cursor:pointer;color:#EF4444;font-size:13px;padding:0 2px">🗑</button>
        </div>`;
      });
      eBeratPlans.forEach(p=>{
        html+=`<div style="${rowStyle}">
          <span style="color:#8B5CF6">💬 ${fd(p.date)}${p.time?' · '+escH(p.time):''}</span>
          <span style="color:var(--tx2)">${p.auditor||'Unbekannt'}${p.note?' · '+p.note:''}</span>
          <button onclick="delBeratPlan(${p.id})" style="background:none;border:none;cursor:pointer;color:#EF4444;font-size:13px;padding:0 2px">🗑</button>
        </div>`;
      });
      plansEl.innerHTML=html;
      plansEl.style.display='block';
    } else plansEl.style.display='none';
  }
  const pb=document.getElementById('dp-pb'),ab=document.getElementById('dp-ab');
  if(e.active){pb.style.display='';pb.textContent=e.paused?'▶ Reaktivieren':'⏸ Pausieren';pb.className=e.paused?'bg':'bpu';}else pb.style.display='none';
  const puEl=document.getElementById('dp-pause-until');
  if(puEl){if(e.paused&&e.pauseUntil){const kw=dateToKW(e.pauseUntil);const d=parseDate(e.pauseUntil);puEl.textContent='⏸ Pausiert bis KW '+kw+' ('+d.getDate()+'.'+(d.getMonth()+1)+'.)';puEl.style.display='block';}else if(e.paused){const pd=e.pausedAt,lim=S('pause_to_inactive');puEl.textContent='⏸ Pausiert'+(pd?' seit '+fd(pd):' (unbegrenzt)')+(pd&&lim>0&&e.type!=='werkhof'?' – wird ab '+fd(ferISO(new Date(parseDate(pd).getTime()+(lim+1)*86400000)))+' automatisch inaktiv':'');puEl.style.display='block';}
    else if(e.noAudit&&e.active!==false){puEl.textContent='🛡 Kein Audit – Sicherheit nicht bei uns. Baustelle läuft (Personal wird erfasst), keine Ampel, nie im Tourguide.';puEl.style.display='block';}
    else if(e.active===false&&e.inactiveAt){puEl.textContent='◼ Inaktiv seit '+fd(e.inactiveAt)+(e.extDone?' · in Audit-App erledigt':' · in Audit-App noch nachtragen');puEl.style.display='block';}else puEl.style.display='none';}
  ab.textContent=e.active?'⚫ Inaktiv':'✓ Aktivieren';ab.className=e.active?'bt2':'bg';
  document.getElementById('dp').style.display='block';
  // Karte unsichtbar (z.B. schmaler Bildschirm): nicht fliegen – Leaflet rechnet sonst mit Grösse 0 (NaN-Fehler)
  const mapVisible=map&&map.getSize().x>0&&map.getSize().y>0;
  if(e.lat&&e.lng&&mapVisible){
    const curZ=map.getZoom();
    // If zoomed out too far, zoom in to street level; otherwise just pan
    if(curZ<13)map.flyTo([e.lat,e.lng],14,{animate:true,duration:0.8});
    else map.panTo([e.lat,e.lng],{animate:true});
    // Flash the marker with a circle to make it visible
    setTimeout(()=>{if(markers[id])markers[id].setIcon(makeIcon(e,true));},850);
  }
  if(prev&&prev!==id&&markers[prev]){const pe=data.find(x=>x.id===prev);if(pe)markers[prev].setIcon(makeIcon(pe,false));}
  if(markers[id])markers[id].setIcon(makeIcon(e,true));
  renderList();
  // Scroll selected entry into view in sidebar
  setTimeout(()=>{const el=document.querySelector('.bsc.sel');if(el)el.scrollIntoView({behavior:'smooth',block:'nearest'});},100);
}
function closeDP(){const p=selId;selId=null;document.getElementById('dp').style.display='none';if(p&&markers[p]){const e=data.find(x=>x.id===p);if(e)markers[p].setIcon(makeIcon(e,false));}renderList();}
function getStickyPlanKW(){
  const next=dateToKW(today())+1;
  try{
    const s=JSON.parse(localStorage.getItem('plan_kw_sticky')||'null');
    // gespeicherter Montag muss >= Montag der aktuellen Woche sein (funktioniert auch über den Jahreswechsel)
    if(s&&s.kw&&s.monday&&s.monday>=kwToDate(dateToKW(today())))return kwIdx(s.monday);
  }catch(e){}
  return next;
}
function setStickyPlanKW(kw){
  kw=+kw;if(!kw)return;
  try{localStorage.setItem('plan_kw_sticky',JSON.stringify({kw,monday:kwToDate(kw)}));}catch(e){}
}
function showF(w){
  ['audit-form','plan-form','note-form','pause-form','resume-form','delc'].forEach(x=>document.getElementById(x).style.display='none');
  if(w==='audit'){document.getElementById('audit-form').style.display='block';if(currentUser){const ap=document.getElementById('aud-pick');if(ap)[...ap.options].forEach(o=>{if(o.text===currentUser||o.value===currentUser)ap.value=o.value;});};document.getElementById('aud-date').value=today();}
  if(w==='plan'||w==='berat'){
    _planKind=w==='berat'?'berat':'audit';
    document.getElementById('plan-form').style.display='block';
    if(currentUser){const pa=document.getElementById('plan-aud');if(pa)[...pa.options].forEach(o=>{if(o.text===currentUser||o.value===currentUser)pa.value=o.value;});}
    // Default: KW mode. Zuletzt gewählte KW bleibt stehen (bis man sie ändert), solange sie nicht
    // in der Vergangenheit liegt - sonst nächste KW.
    _planMode='kw';
    setPlanMode('kw');
    document.getElementById('plan-kw').value=kwNum(getStickyPlanKW());
    document.getElementById('plan-date').value='';
    {const t=document.getElementById('plan-time');if(t)t.value='';const n=document.getElementById('plan-note');if(n)n.value='';}
    planKindUI();
  }
  if(w==='note'){const e=data.find(x=>x.id===selId);document.getElementById('note-form').style.display='block';document.getElementById('note-inp').value=e?.note||'';}
}
function showDel(){['audit-form','plan-form','note-form','pause-form','resume-form'].forEach(x=>document.getElementById(x).style.display='none');document.getElementById('delc').style.display='block';}
function hideDel(){document.getElementById('delc').style.display='none';}
function doDelete(){if(!selId)return;const id=selId,e=data.find(x=>x.id===id);
  undoPoint('Baustelle '+(e?'«'+e.name+'» ':'')+'gelöscht (inkl. offener Planungen)',()=>{if(curView==='cal'){renderCalSB();renderKW();}});
  if(e)log('Gelöscht',e.name,'#EF4444','');
  // offene Planungen und Beratungs-Planungen dieser Baustelle mitentfernen (sonst «Baustelle gelöscht» im Kalender)
  plans=plans.filter(p=>p.bsId!==id);beratPlan=beratPlan.filter(p=>p.bsId!==id);
  data=data.filter(x=>x.id!==id);closeDP();saveNow();renderAll();if(curView==='cal'){renderCalSB();renderKW();}}
function confirmAudit(){
  const aud=document.getElementById('aud-pick').value,dt=document.getElementById('aud-date').value;
  if(!aud||!dt){showToast('Auditor und Datum erforderlich');return;}
  const e=data.find(x=>x.id===selId);if(!e)return;
  e.lastAudit=dt;e.lastKW=dateToKW(dt);e.auditor=aud;
  // Add to auditHistory if not already there
  if(!e.auditHistory)e.auditHistory=[];
  const exists=e.auditHistory.some(h=>h.date===dt&&h.auditor===aud);
  if(!exists)e.auditHistory.push({date:dt,kw:dateToKW(dt),auditor:aud});
  usageWF('audit:panel');
  plans=plans.filter(p=>!(p.bsId===e.id&&p.date<=dt));
  log('Auditiert ✓',e.name,'#10B981',aud);
  document.getElementById('audit-form').style.display='none';
  const sid=+selId;
  saveNow();renderAll();
  setTimeout(()=>selEntry(sid),100);
  showToast('✓ Audit erfasst',2000);
}
let _planMode='kw',_planKind='audit';
// Planen und Beratung im Detail-Panel: dasselbe Formular. Beratung = immer genaues Datum + Uhrzeit (+ Notiz).
function planKindUI(){
  const b=_planKind==='berat';
  const ttl=document.getElementById('plan-title');if(ttl)ttl.innerHTML=b?'💬 Beratung planen':'📅 Audit planen';
  const kwBtn=document.getElementById('plan-mode-kw');if(kwBtn)kwBtn.style.display=b?'none':'';
  if(b){setPlanMode('date');const d=document.getElementById('plan-date');if(d&&!d.value)d.value=today();}
  const lbl=document.getElementById('plan-time-lbl');if(lbl)lbl.innerHTML=b?'Uhrzeit <span style="font-weight:400;color:#FCA5A5">– erforderlich</span>':'Uhrzeit <span style="font-weight:400;color:var(--tx3)">– optional, z.B. Begehung (braucht ein Datum)</span>';
  const nr=document.getElementById('plan-note-row');if(nr)nr.style.display=b?'block':'none';
  const sv=document.getElementById('plan-save');if(sv){sv.textContent=b?'+ Beratung speichern':'+ Planung speichern';sv.style.background=b?'#8B5CF6':'';}
}
// Uhrzeit = einmaliger Termin an einem bestimmten Tag -> im KW-Modus auf Datum umschalten (Montag der KW vorschlagen)
function planTimeInput(){
  const t=document.getElementById('plan-time');if(!t||!t.value||_planMode!=='kw')return;
  const kv=document.getElementById('plan-kw').value;
  setPlanMode('date');
  if(kv){document.getElementById('plan-date').value=kwToDate(kwFromInput(kv));}
  showToast('🕖 Termin mit Uhrzeit: bitte den genauen Tag wählen',3500);
}
function setPlanMode(mode){
  _planMode=mode;
  const kwBtn=document.getElementById('plan-mode-kw');
  const dtBtn=document.getElementById('plan-mode-date');
  if(kwBtn){kwBtn.style.background=mode==='kw'?'var(--blue)':'var(--sf2)';kwBtn.style.color=mode==='kw'?'#fff':'var(--tx)';}
  if(dtBtn){dtBtn.style.background=mode==='date'?'var(--blue)':'var(--sf2)';dtBtn.style.color=mode==='date'?'#fff':'var(--tx)';}
  if(mode==='kw')document.getElementById('plan-date').value='';
  else document.getElementById('plan-kw').value='';
}
function confirmPlan(){
  if(_planKind==='berat')return confirmPlanBerat();
  const aud=document.getElementById('plan-aud').value;
  const kwVal=document.getElementById('plan-kw').value;
  if(kwVal)setStickyPlanKW(kwFromInput(kwVal));
  const dtVal=document.getElementById('plan-date').value;
  let dt=_planMode==='kw'?kwToDate(kwFromInput(kwVal)):dtVal;
  if(!aud||!dt||(dt==='Invalid Date')){showToast('Auditor und KW/Datum erforderlich');return;}
  const e=data.find(x=>x.id===selId);if(!e)return;
  // Fester Besuchstermin: im KW-Modus direkt den (ersten) festen Wochentag nehmen, sonst bei falschem Tag warnen
  if(fvTime(e)!=null&&(e.fixVisit.days||[]).length){
    if(_planMode==='kw'){const m=parseDate(dt);m.setDate(m.getDate()+e.fixVisit.days[0]);dt=ferISO(m);}
    else if(!fvDayOK(e,dt))setTimeout(()=>showToast(`🕖 Fester Besuchstermin: ${fvLabel(e)} – geplanter Tag passt nicht`,5000),300);
  }
  if(onVac(aud,dt))showToast(`⚠️ ${aud.split(' ').pop()} hat Ferien!`,4000);
  {const bf=bauferienAt(data.find(x=>x.id===selId),dt);if(bf)setTimeout(()=>showToast(`🏖 ${bf.dept} hat Bauferien (${fd(bf.von)}–${fd(bf.bis)}) – niemand auf der Baustelle!`,5000),onVac(aud,dt)?4100:0);}
  const _pt=(document.getElementById('plan-time')||{}).value||'';
  if(_pt&&_planMode==='kw'){planTimeInput();return;}
  plans.push(_pt?{bsId:e.id,auditor:aud,date:dt,time:_pt,id:Date.now()+Math.random()}:{bsId:e.id,auditor:aud,date:dt,id:Date.now()+Math.random()});plans.sort((a,b)=>a.date.localeCompare(b.date)||(a.time||'').localeCompare(b.time||''));
  {const t=document.getElementById('plan-time');if(t)t.value='';}
  log('Geplant',e.name,'#6366F1',aud);usageWF('plan:panel','',dt);
  {const lm=linkMembers(e).filter(x=>!x.paused&&!x.noAudit&&!plans.some(p=>p.bsId===x.id&&p.date===dt));
   lm.forEach(x=>plans.push(_pt?{bsId:x.id,auditor:aud,date:dt,time:_pt,id:Date.now()+Math.random()}:{bsId:x.id,auditor:aud,date:dt,id:Date.now()+Math.random()}));
   if(lm.length)setTimeout(()=>showToast('🔗 Verknüpfte Baustelle(n) mitgeplant: '+lm.map(x=>x.name).join(', '),4000),300);}
  document.getElementById('plan-form').style.display='none';
  _planMode='kw';setPlanMode('kw');
  document.getElementById('plan-kw').value='';document.getElementById('plan-date').value='';
  saveNow();renderAll();selEntry(selId);
}
function confirmPlanBerat(){
  const aud=document.getElementById('plan-aud').value;
  const dt=document.getElementById('plan-date').value;
  const tm=(document.getElementById('plan-time')||{}).value||'';
  const note=((document.getElementById('plan-note')||{}).value||'').trim();
  if(!aud||!dt||!tm){showToast('Beratung: Auditor, Datum und Uhrzeit erforderlich',3000);return;}
  const e=data.find(x=>x.id===selId);if(!e)return;
  if(onVac(aud,dt))showToast(`⚠️ ${aud.split(' ').pop()} hat Ferien!`,4000);
  beratPlan.push({id:Date.now()+Math.random(),bsId:e.id,date:dt,kw:dateToKW(dt),auditor:aud,note,time:tm});
  log('Beratung geplant 💬',e.name,'#8B5CF6',aud);usageWF('berat','',dt);
  document.getElementById('plan-form').style.display='none';
  _planKind='audit';
  saveNow();renderAll();if(curView==='cal')renderKW();selEntry(selId);
  showToast('💬 Beratung geplant: '+fd(dt)+' '+tm,2500);
}
function saveNote(){const note=document.getElementById('note-inp').value.trim();const e=data.find(x=>x.id===selId);if(!e)return;e.note=note;log(note?'Notiz':'Notiz gelöscht',e.name,'#8B5CF6','');document.getElementById('note-form').style.display='none';save();selEntry(selId);}
function clearLastAudit(){
  const e=data.find(x=>x.id===+selId);if(!e)return;
  e.lastAudit=null;e.lastKW=null;e.auditor=null;e.resumeFrom=null;
  saveNow();selEntry(selId);renderMarkers();renderList();
  showToast('✓ Letztes Audit Datum gelöscht',2000);
}
function togglePause(){const e=data.find(x=>x.id===selId);if(!e)return;if(e.paused){document.getElementById('resume-form').style.display='block';document.getElementById('resume-d').value=today();}else{
  document.getElementById('pause-form').style.display='block';
  document.getElementById('pause-r').value=e.pauseReason||'';
  const sel=document.getElementById('pause-u');
  if(sel){
    const curKW=dateToKW(today());
    let opts='<option value="">— keine —</option>';
    for(let i=curKW;i<curKW+52;i++){
      const dt=kwToDate(i);
      const d=parseDate(dt);
      opts+='<option value="'+dt+'" style="background:#fff;color:#000">'+kwLabel(i)+' ('+d.getDate()+'.'+(d.getMonth()+1)+'.)</option>';
    }
    sel.innerHTML=opts;
    sel.style.background='var(--sf)';
    sel.style.color='var(--tx)';
  }
}}
function confirmPause(){const e=data.find(x=>x.id===selId);if(!e)return;e.paused=true;e.pauseReason=document.getElementById('pause-r').value.trim();e.pauseUntil=document.getElementById('pause-u').value||null;log('Pausiert ⏸',e.name,'#94A3B8','');document.getElementById('pause-form').style.display='none';renderAll();selEntry(selId);}
// «Pausiert bis KW …»: ist das Datum erreicht, wird die Baustelle automatisch reaktiviert
// ═══ PAUSE → INAKTIV ═══
// pausedAt: seit wann pausiert (wird für jede Pause automatisch gesetzt, egal woher). Bestehende Pausen ohne Datum:
// KW aus dem Grund («… (KW 38)» → Montag dieser KW), sonst heute. Inaktiv-Felder: inactiveAt, inactiveReason,
// extDone (= in der externen Audit-App nachgetragen) – Liste unter Admin → «Inaktiv gesetzt».
function pauseTrack(){
  const t=today();
  data.forEach(e=>{
    // v3.25 hatte «dauerhaft ausgeschlossen» fälschlich in «Kein Audit» umgewandelt -> zurück: pausiert + ausgeschlossen
    // («Kein Audit» setzt nur das Häkchen im Bearbeiten-Dialog, nie zusammen mit excludeFromPersonalReview)
    if(e.noAudit&&e.excludeFromPersonalReview){delete e.noAudit;e.paused=true;e.pauseReason='Dauerhaft ausgeschlossen (Personal-Import)';e.pauseUntil=null;}
    if(e.paused&&e.active!==false&&!e.pausedAt){
      const m=/KW\s*(\d{1,2})/.exec(e.pauseReason||'');let d=t;
      if(m){let yr=curIsoYear(),mo=isoMonday(+m[1],yr);if(mo>parseDate(t))mo=isoMonday(+m[1],yr-1);d=ferISO(mo);}
      e.pausedAt=d;
    }else if(!e.paused&&e.pausedAt)delete e.pausedAt;
    if(e.active!==false&&e.inactiveAt){delete e.inactiveAt;delete e.inactiveReason;delete e.extDone;}
  });
}
function markInactive(e,reason){e.active=false;e.paused=false;delete e.pausedAt;e.inactiveAt=today();e.inactiveReason=reason;e.extDone=false;}
// länger als pause_to_inactive Tage pausiert (ohne festes Ende «pausiert bis») -> automatisch inaktiv
function autoInactivateLongPaused(){
  const days=S('pause_to_inactive');if(!(days>0))return 0;
  pauseTrack();
  const t=parseDate(today()).getTime();let n=0;
  data.forEach(e=>{
    if(e.active===false||!e.paused||e.pauseUntil||!e.pausedAt||e.type==='werkhof'||e.noAudit||e.excludeFromPersonalReview)return;
    const dd=Math.round((t-parseDate(e.pausedAt).getTime())/86400000);
    if(dd>days){markInactive(e,`Automatisch: ${dd} Tage pausiert`+(e.pauseReason?` (${e.pauseReason})`:''));log('Inaktiv ◼ (automatisch, '+dd+' Tage pausiert)',e.name,'#6B7280','');n++;}
  });
  return n;
}
// Admin → «Inaktiv gesetzt»: Baustellen, die (automatisch oder von Hand) inaktiv wurden – zum Nachtragen in der Audit-App
let _inactShowAll=false;
function inactList(){return data.filter(e=>e.active===false&&e.inactiveAt).sort((a,b)=>b.inactiveAt.localeCompare(a.inactiveAt)||(a.psp||'').localeCompare(b.psp||''));}
function updateInactBadge(){const b=document.getElementById('inact-badge');if(b){const n=inactList().filter(e=>!e.extDone).length;b.textContent=n?`(${n})`:'';}}
function openInactList(){admModal('◼ Inaktiv gesetzt – in der Audit-App nachtragen','<div id="inact-body"></div>',true);renderInactList();}
function renderInactList(){
  const el=document.getElementById('inact-body');if(!el)return;
  const all=inactList(),open=all.filter(e=>!e.extDone),rows=_inactShowAll?all:open;
  el.innerHTML=`<p>Baustellen, die im Planer inaktiv gesetzt wurden – automatisch (länger als ${S('pause_to_inactive')} Tage pausiert, einstellbar unter Einstellungen → Personal-Import) oder von Hand. In der Audit-App ebenfalls inaktiv setzen und hier abhaken.</p>
    <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:8px 0">
      <button type="button" class="ui-btn ui-btn-pri" onclick="copyInactPsp()" ${open.length?'':'disabled'}>📋 PSP-Nummern kopieren (${open.length} offen)</button>
      <button type="button" class="ui-btn" onclick="inactDoneAll()" ${open.length?'':'disabled'}>✓ Alle offenen erledigt</button>
      <label style="font-size:12px;color:var(--tx2);display:flex;align-items:center;gap:4px"><input type="checkbox" ${_inactShowAll?'checked':''} onchange="_inactShowAll=this.checked;renderInactList()"> auch erledigte zeigen</label>
    </div>
    ${rows.length?`<div style="overflow-x:auto"><table class="adm-tbl"><tr><th>PSP</th><th>Baustelle</th><th>Abteilung</th><th>Inaktiv seit</th><th>Grund</th><th style="text-align:center">In Audit-App erledigt</th></tr>
    ${rows.map(e=>`<tr style="${e.extDone?'opacity:.55':''}"><td style="white-space:nowrap"><b>${escH(e.psp||'–')}</b></td><td>${escH(e.name)}</td><td>${escH(e.dept||'–')}</td><td style="white-space:nowrap">${fd(e.inactiveAt)}</td><td style="font-size:11px;color:var(--tx2)">${escH(e.inactiveReason||'')}</td>
      <td style="text-align:center"><input type="checkbox" ${e.extDone?'checked':''} onchange="setInactDone(${e.id},this.checked)" style="width:18px;height:18px"></td></tr>`).join('')}</table></div>`
    :`<p style="color:var(--tx3)">${all.length?'Alles erledigt ✓':'Noch keine Baustelle inaktiv gesetzt.'}</p>`}`;
}
function setInactDone(id,v){const e=data.find(x=>x.id===id);if(!e)return;e.extDone=!!v;saveNow();updateInactBadge();renderInactList();}
function inactDoneAll(){undoPoint('Alle als «in Audit-App erledigt» markiert',()=>{renderInactList();updateInactBadge();});inactList().forEach(e=>{e.extDone=true;});saveNow();updateInactBadge();renderInactList();}
function copyInactPsp(){
  const t=inactList().filter(e=>!e.extDone).map(e=>e.psp||e.name).join('\n');
  (navigator.clipboard?navigator.clipboard.writeText(t):Promise.reject()).then(()=>showToast('📋 PSP-Nummern kopiert',2000)).catch(()=>uiDialog({msg:'PSP-Nummern (markieren und kopieren):\n\n'+t}));
}
function autoResumeExpired(){
  const t=today();let n=0;
  {const k=autoInactivateLongPaused();if(k){saveNow();renderAll();updateInactBadge();setTimeout(()=>showToast(`◼ ${k} Baustelle(n) automatisch inaktiv – länger als ${S('pause_to_inactive')} Tage pausiert. Admin → «Inaktiv gesetzt» (für die Audit-App)`,6000),4500);}}
  data.forEach(e=>{if(pauseOverAt(e,t)){const r=e.pauseUntil;e.paused=false;e.pauseReason=null;e.pauseUntil=null;e.resumeFrom=null;
    const hist=(e.auditHistory||[]).slice().sort((a,b)=>b.date.localeCompare(a.date));
    if(hist.length){e.lastAudit=hist[0].date;e.lastKW=hist[0].kw;e.auditor=hist[0].auditor;}
    log('Reaktiviert ▶ (Pause bis '+fd(r)+' abgelaufen)',e.name,'#10B981','');n++;}});
  if(n){saveNow();renderAll();showToast(`▶ ${n} Baustelle(n) automatisch reaktiviert – Pausenende erreicht`,4000);}
}
// Nach dem Personal-Import: geplante Baustellen dieser KW ohne Personal (oder in Bauferien) melden
async function checkPlansAfterImport(kwReal,yr){
  const mon=isoMonday(kwReal,yr),ks=ferISO(mon),ke=ferISO(new Date(mon.getFullYear(),mon.getMonth(),mon.getDate()+7));
  const bad=[];let unknown=0;
  plans.filter(p=>p.date>=ks&&p.date<ke).forEach(p=>{
    const e=data.find(x=>x.id===p.bsId);if(!e||e.type==='werkhof')return;
    const h=persForKW(e,kwReal,yr),bf=bauferienAt(e,p.date);
    const why=bf?`Bauferien (${bf.dept})`:h&&h.count===0?'kein Personal laut Einsatzliste':e.paused?'pausiert ('+(e.pauseReason||'')+')':'';
    if(why)bad.push({p,e,why});else if(!h&&!e.noAudit)unknown++;   // keine Angabe für diese KW (z.B. Liste nicht im Import)
  });
  if(!bad.length){showToast(unknown?`Planung KW ${kwReal}: keine ohne Personal – für ${unknown} geplante Baustelle(n) fehlt noch eine Angabe`:`✓ Planung KW ${kwReal}: alle geplanten Baustellen haben Personal`,unknown?5000:3500);return;}
  const dn=['So','Mo','Di','Mi','Do','Fr','Sa'];
  const txt=bad.slice(0,12).map(b=>`• ${dn[parseDate(b.p.date).getDay()]} ${fd(b.p.date)} · ${b.e.name} (${b.p.auditor||'–'}): ${b.why}`).join('\n')+(bad.length>12?`\n… und ${bad.length-12} weitere`:'');
  const go=await askConfirm(`⚠ ${bad.length} geplante Baustelle(n) in KW ${kwReal} ohne Personal – bitte umplanen:\n\n${txt}`,{ok:'Im Kalender anzeigen',cancel:'Später'});
  if(go){setView('cal',[...document.querySelectorAll('#tabs .tab')].find(t=>t.getAttribute('onclick').includes("'cal'")));setCalView('week');weekOff=kwIdx(ks)-dateToKW(today());renderKW();}
}
function resumeSite(e){
  e.paused=false;e.pauseReason=null;e.pauseUntil=null;e.resumeFrom=null;
  // Restore lastAudit from auditHistory if available
  const hist=(e.auditHistory||[]).sort((a,b)=>b.date.localeCompare(a.date));
  if(hist.length){e.lastAudit=hist[0].date;e.lastKW=hist[0].kw;e.auditor=hist[0].auditor;}
  log('Reaktiviert ▶',e.name,'#10B981','');
}
// Liste links: Personal laut letztem Import; pausierte mit Personal direkt reaktivieren
function listPersLast(e){const h=e.personalHistory||[];return h.length?h[h.length-1]:(e.lastPersonalKW!=null&&e.lastPersonalCount!=null?{kw:e.lastPersonalKW,count:e.lastPersonalCount}:null);}
function listPersN(e){const h=listPersLast(e);return h?+h.count:null;}
// Personal der AKTUELLEN KW (persForKW); fehlt sie, wird der letzte Wert grau mit seiner KW gezeigt
function listPersCur(e){const kw=dateToKW(today()),yr=isoYear(today());const r=persForKW(e,kw,yr);return r?{kw,year:yr,count:+r.count||0}:null;}
function listPersTag(e){
  const c=listPersCur(e),h=c||listPersLast(e);if(!h)return'';
  const n=+h.count||0;
  const hot=e.paused&&e.active!==false&&c&&n>0;   // nur mit Personal in der aktuellen KW
  const yr=h.year&&h.year!==isoYear(today())?'/'+h.year:'';
  return`<span class="tag" title="${c?'Personal diese KW':'Für diese KW kein Wert – letzter Eintrag'} (KW ${h.kw}${yr}): ${n}" style="${hot?'background:#D1FAE5;color:#047857;font-weight:700':!c?'background:var(--sf2);color:var(--tx3)':'background:#E0F2FE;color:#0369A1'}">👷 ${n} · KW ${h.kw}${yr}${hot?' – Personal da':!c?' (alt)':''}</span>${hot?`<button type="button" onclick="event.stopPropagation();quickResume(${e.id})" title="Pausierung aufheben – Baustelle wird wieder auditiert" style="padding:1px 7px;border:none;border-radius:10px;background:#10B981;color:#fff;font-size:10px;font-weight:600;cursor:pointer">▶ Aktivieren</button>`:''}`;
}
function quickResume(id){
  const e=data.find(x=>x.id===id);if(!e||!e.paused)return;
  undoPoint('«'+e.name+'» reaktiviert',()=>{renderAll();});
  resumeSite(e);saveNow();renderAll();if(selId===id)selEntry(id);
  showToast('▶ Reaktiviert: '+e.name,2500);
}
function confirmResume(){
  const e=data.find(x=>x.id===selId);if(!e)return;
  resumeSite(e);
  document.getElementById('resume-form').style.display='none';
  saveNow();renderAll();selEntry(selId);
}
function editSel(){if(selId)openEdit(selId);}
function toggleActive(){const e=data.find(x=>x.id===selId);if(!e)return;if(e.active!==false)markInactive(e,'Manuell'+(e.paused&&e.pauseReason?` (war pausiert: ${e.pauseReason})`:''));else e.active=true;updateInactBadge();log(e.active?'Aktiviert':'Inaktiv',e.name,e.active?'#10B981':'#6B7280','');renderAll();selEntry(selId);}
// ═══ TIMELINE ═══
function log(action,name,color,who){tlog.unshift({ts:new Date().toISOString(),action,name,color,who:who||'',by:currentUser||''});if(tlog.length>60)tlog.pop();renderTL();save();}
function renderTL(){
  const inner=document.getElementById('tli');
  const tls=document.getElementById('tls');
  if(!inner||!tls)return;
  inner.style.display='flex';inner.style.flexDirection='row';inner.style.height='100%';inner.style.width='100%';
  if(!tlog.length){inner.innerHTML='<span style="color:var(--tx3);font-size:11px;align-self:center;padding:8px">Noch keine Aktivitäten.</span>';return;}
  // Calculate how many cards fit in the available width (each card ~140px)
  const cardW=140;
  const available=tls.clientWidth||window.innerWidth-170;
  const maxCards=Math.max(1,Math.floor(available/cardW));
  const entries=tlog.slice(0,maxCards); // tlog[0] = newest (unshift), just take first N
  inner.innerHTML=entries.map(e=>{
    const t=new Date(e.ts);
    const ts=t.toLocaleDateString('de-CH')+' '+String(t.getHours()).padStart(2,'0')+':'+String(t.getMinutes()).padStart(2,'0');
    // Find baustelle by name to enable navigation
    const bs=data.find(x=>x.name===e.name);
    const clickFn=bs?`setView('map',document.querySelector('.tab'));selEntry(${bs.id})`:'';
    return`<div class="tle" style="flex:1;min-width:0" ${clickFn?`onclick="${clickFn}" title="Zur Baustelle navigieren"`:''}>
      <div style="font-size:10px;color:var(--tx3);white-space:nowrap">${ts}</div>
      <div style="font-size:11px;font-weight:600;color:var(--tx);overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${e.name}</div>
      <div style="font-size:11px;color:${e.color};font-weight:500;white-space:nowrap">${e.action}</div>
      ${e.who?`<div style="font-size:10px;color:var(--tx2);white-space:nowrap">${e.who}</div>`:''}
      ${e.by&&e.by!==e.who?`<div style="font-size:10px;color:var(--tx3);white-space:nowrap">von ${e.by.split(' ').pop()}</div>`:''}
    </div>`;
  }).join('');
}
// ═══ NAVIGATION ═══

function setView(v,el){
  curView=v;document.querySelectorAll('.tab').forEach(b=>b.classList.remove('on'));el.classList.add('on');
  document.getElementById('map-view').style.display=v==='map'?'flex':'none';
  document.getElementById('xl-view').style.display=v==='xl'?'flex':'none';
  document.getElementById('pa-view').style.display=v==='pa'?'flex':'none';
  document.getElementById('cal-view').style.display=v==='cal'?'flex':'none';
  document.getElementById('aud-view').style.display=v==='aud'?'block':'none';
  if(v==='map')setTimeout(()=>map.invalidateSize(),120);
  if(v==='cal'){weekOff=0;buildCalBS();renderCalSB();renderKW();}
  if(v==='aud'){buildYearSelects();renderAudTags();renderAudCodes();renderAuditors();renderAudTotals();renderFerList();renderFerChart();renderWunschFerien();renderPA();buildAudPASel();setAudTab('overview');}
  if(v==='xl'){buildYearSelects();buildXLFilter();renderXL();}
  if(v==='pa'){renderPA2();}
}
