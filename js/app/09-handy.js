// ═══ MOBILE VIEW ═══
let _mobDate=today();
let _mobMap=null;
let _mobSelId=null;

let _beratPopId=null;
function openBeratPlanPop(id){
  const p=beratPlan.find(x=>x.id===id);if(!p)return;
  _beratPopId=id;
  const e=data.find(x=>x.id===p.bsId);
  document.getElementById('berat-pop-info').textContent=(e?e.name:'')+(p.auditor?' · '+p.auditor:'')+' · '+fd(p.date);
  document.getElementById('berat-pop-note').value=p.note||'';
  {const t=document.getElementById('berat-pop-time');if(t)t.value=p.time||'';}
  document.getElementById('berat-pop-bg').style.display='flex';
}
function saveBeratPlanNote(){
  const p=beratPlan.find(x=>x.id===_beratPopId);if(!p)return;
  p.note=document.getElementById('berat-pop-note').value.trim();
  {const t=document.getElementById('berat-pop-time');if(t){if(t.value)p.time=t.value;else delete p.time;}}
  saveNow();renderKW();
  document.getElementById('berat-pop-bg').style.display='none';
  showToast('✓ Gespeichert',1500);
}
function deleteBeratPlanPop(){
  undoPoint('Beratungs-Planung gelöscht',()=>renderKW());
  beratPlan=beratPlan.filter(x=>x.id!==_beratPopId);
  saveNow();renderKW();
  document.getElementById('berat-pop-bg').style.display='none';
  showToast('🗑 Gelöscht',1500);
}
function confirmBeratPlanDone(){
  const p=beratPlan.find(x=>x.id===_beratPopId);if(!p)return;
  const e=data.find(x=>x.id===p.bsId);if(!e)return;
  const note=document.getElementById('berat-pop-note').value.trim()||p.note||'';
  // Add to beratungen
  if(!e.beratungen)e.beratungen=[];
  e.beratungen.push({id:Date.now()+Math.random(),date:p.date,kw:p.kw||dateToKW(p.date),auditor:p.auditor,note});
  // Remove from beratPlan
  beratPlan=beratPlan.filter(x=>x.id!==_beratPopId);
  log('Beratung ✓',e.name,'#8B5CF6',p.auditor);
  saveNow();renderKW();renderAuditors();
  document.getElementById('berat-pop-bg').style.display='none';
  showToast('💬 Beratung erfasst – '+e.name,2500);
}
let _beratDoneUndoBsId=null, _beratDoneUndoId=null;
function openBeratDoneUndo(bsId,beratId){
  const e=data.find(x=>x.id===bsId);if(!e)return;
  const b=(e.beratungen||[]).find(x=>x.id===beratId);if(!b)return;
  _beratDoneUndoBsId=bsId;_beratDoneUndoId=beratId;
  document.getElementById('berat-done-undo-info').textContent=
    e.name+' · Beratung am '+fd(b.date)+(b.auditor?' von '+b.auditor:'')+(b.note?' · '+b.note:'');
  document.getElementById('berat-done-undo-bg').style.display='flex';
}
function undoBeratDone(){
  const e=data.find(x=>x.id===_beratDoneUndoBsId);if(!e)return;
  const b=(e.beratungen||[]).find(x=>x.id===_beratDoneUndoId);if(!b)return;
  // Move back to beratPlan
  beratPlan.push({id:Date.now()+Math.random(),bsId:_beratDoneUndoBsId,date:b.date,kw:b.kw,auditor:b.auditor,note:b.note});
  e.beratungen=e.beratungen.filter(x=>x.id!==_beratDoneUndoId);
  saveNow();renderKW();renderAll();
  document.getElementById('berat-done-undo-bg').style.display='none';
  showToast('↩ Beratung wieder geplant',2000);
}
function moveBeratPlan(id,ks,dayOffset){
  const p=beratPlan.find(x=>x.id===id);if(!p)return;
  const d=parseDate(ks);d.setDate(d.getDate()+dayOffset);
  p.date=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  p.kw=dateToKW(p.date);
  saveNow();renderKW();
  showToast('💬 Beratung verschoben auf '+fd(p.date),2000);
}
let _adjMap=null,_adjMarker=null,_adjLat=null,_adjLng=null;

// Auditor hat an diesem Tag Ferien? (Tourguide)
function distIsFerien(aud,ds){return ferien.some(f=>f.auditor===aud&&f.von<=ds&&f.bis>=ds);}












// ═══ MARKER SETZEN / VERSCHIEBEN ═══
// Adresse suchen -> Marker springt dorthin und ist sofort sichtbar/ziehbar. Karte wird bei jedem Öffnen
// neu auf die aktuelle Baustelle (bzw. das Formular) ausgerichtet. Nur Ziehen oder Doppelklick setzen um,
// ein einfacher Klick verschiebt nichts mehr versehentlich.
let _adjTimer=null;
function adjSetMarker(lat,lng,zoom){
  _adjLat=lat;_adjLng=lng;
  if(_adjMarker){_adjMarker.setLatLng([lat,lng]);}
  else{
    _adjMarker=L.marker([lat,lng],{draggable:true,autoPan:true}).addTo(_adjMap);
    _adjMarker.on('dragend',ev=>{const p=ev.target.getLatLng();_adjLat=p.lat;_adjLng=p.lng;updAdjCoords();});
  }
  if(zoom)_adjMap.setView([lat,lng],zoom);
  updAdjCoords();
}
function openMarkerAdjust(){
  document.getElementById('marker-adj-bg').style.display='flex';
  const e=editId?data.find(x=>x.id===editId):null;
  const fLat=parseFloat(document.getElementById('f-lat')?.value),fLng=parseFloat(document.getElementById('f-lng')?.value);
  const pendLat=window._pendingLat,pendLng=window._pendingLng;
  // Reihenfolge: manuell im Formular gesetzt > per Adresse gefunden > gespeicherte Baustelle
  let cur=null;
  if(fLat&&fLng)cur=[fLat,fLng];
  else if(pendLat&&pendLng)cur=[pendLat,pendLng];
  else if(e&&e.lat&&e.lng)cur=[e.lat,e.lng];
  const name=(document.getElementById('f-name')?.value||'').trim()||(e?e.name:'Neue Baustelle');
  const addr=(document.getElementById('f-addr')?.value||'').trim()||(e?e.addr||'':'');
  document.getElementById('marker-adj-name').textContent=[name,addr].filter(Boolean).join(' · ');
  const search=document.getElementById('marker-adj-search');
  search.value=addr;document.getElementById('marker-adj-sugg').style.display='none';
  setTimeout(()=>{
    if(!_adjMap){
      _adjMap=L.map('marker-adj-map',{doubleClickZoom:false}).setView([46.85,8.2],8);
      const base=L.tileLayer('https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg',{attribution:'© swisstopo',maxZoom:19});
      const air=L.tileLayer('https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.swissimage/default/current/3857/{z}/{x}/{y}.jpeg',{attribution:'© swisstopo',maxZoom:19});
      base.addTo(_adjMap);
      L.control.layers({'Karte':base,'Luftbild':air},null,{position:'bottomright'}).addTo(_adjMap);
      _adjMap.on('dblclick',ev=>adjSetMarker(ev.latlng.lat,ev.latlng.lng));
    }
    _adjMap.invalidateSize();
    if(_adjMarker){_adjMap.removeLayer(_adjMarker);_adjMarker=null;}
    _adjLat=_adjLng=null;
    if(cur){adjSetMarker(cur[0],cur[1],17);}
    else{_adjMap.setView([46.85,8.2],8);updAdjCoords();
      if(addr.length>4)adjGeocodeFirst(addr);}
    search.focus();search.select();
  },150);
}
async function adjGeocodeFirst(q){
  try{
    const r=await fetch(`https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=${encodeURIComponent(q)}&type=locations&limit=1&sr=4326&lang=de`);
    const d=await r.json();const a=d.results&&d.results[0]&&d.results[0].attrs;
    if(a&&a.lat)adjSetMarker(a.lat,a.lon,17);
  }catch(e){}
}
function adjSearch(q){
  clearTimeout(_adjTimer);
  const box=document.getElementById('marker-adj-sugg');
  if(!q||q.trim().length<3){box.style.display='none';return;}
  _adjTimer=setTimeout(async()=>{
    try{
      const r=await fetch(`https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=${encodeURIComponent(q)}&type=locations&limit=8&sr=4326&lang=de`);
      const d=await r.json();
      const hits=(d.results||[]).filter(x=>x.attrs&&x.attrs.lat);
      if(!hits.length){box.innerHTML='<div style="padding:8px 10px;font-size:12px;color:var(--tx3)">Keine Treffer</div>';box.style.display='block';return;}
      box.innerHTML=hits.map(h=>{const lbl=(h.attrs.label||'').replace(/<[^>]+>/g,'');return`<div data-lat="${h.attrs.lat}" data-lng="${h.attrs.lon}" data-lbl="${escH(lbl)}" onmousedown="adjPick(this)" style="padding:8px 10px;font-size:12px;color:var(--tx);cursor:pointer;border-bottom:1px solid var(--bd)">${escH(lbl)}</div>`;}).join('');
      box.style.display='block';
    }catch(e){box.style.display='none';}
  },300);
}
function adjPick(el){
  document.getElementById('marker-adj-search').value=el.dataset.lbl;
  document.getElementById('marker-adj-sugg').style.display='none';
  adjSetMarker(parseFloat(el.dataset.lat),parseFloat(el.dataset.lng),18);
}
function updAdjCoords(){
  const el=document.getElementById('marker-adj-coords');
  if(el)el.textContent=(_adjLat&&_adjLng)?_adjLat.toFixed(5)+', '+_adjLng.toFixed(5):'noch kein Marker';
}
function confirmMarkerAdj(){
  if(!_adjLat||!_adjLng){showToast('Bitte zuerst eine Adresse suchen oder Doppelklick auf die Karte',3000);return;}
  let latEl=document.getElementById('f-lat');
  let lngEl=document.getElementById('f-lng');
  if(!latEl){latEl=document.createElement('input');latEl.id='f-lat';latEl.type='hidden';document.getElementById('f-addr').parentNode.appendChild(latEl);}
  if(!lngEl){lngEl=document.createElement('input');lngEl.id='f-lng';lngEl.type='hidden';document.getElementById('f-addr').parentNode.appendChild(lngEl);}
  latEl.value=_adjLat;lngEl.value=_adjLng;
  document.getElementById('marker-adj-bg').style.display='none';
  document.getElementById('f-addr-hint').textContent='📍 Koordinaten manuell gesetzt';
  showToast('✓ Marker-Position übernommen – jetzt Speichern',2500);
}

function toggleMobileView(){
  const mv=document.getElementById('mobile-view');
  const isOpen=mv.style.display!=='none';
  if(isOpen){
    mv.style.display='none';
    document.getElementById('mobile-btn').style.opacity='1';
    if(_mobMap){_mobMap.remove();_mobMap=null;}
    // Auf dem Handy war die normale Ansicht beim Start ausgeblendet → wieder einblenden und merken
    document.getElementById('mob-hide')?.remove();document.body.classList.add('full-view');
    try{sessionStorage.setItem('ap_full','1');}catch(e){}
    setTimeout(()=>{if(map)map.invalidateSize();renderAll();},100);
  } else {
    document.body.classList.remove('full-view');
    try{sessionStorage.removeItem('ap_full');}catch(e){}
    mv.style.display='flex';
    mv.style.flexDirection='column';
    document.getElementById('mobile-btn').style.opacity='0.5';
    _mobDate=today();
    document.getElementById('mob-user').textContent=currentUser||'';
    {const v=document.querySelector('#hdr [title="Version"]'),mv2=document.getElementById('mob-ver');if(v&&mv2)mv2.textContent=v.textContent;}
    document.getElementById('mob-audit-date').value=today();
    if(navigator.geolocation&&!_mobGPSPos){navigator.geolocation.getCurrentPosition(
      pos=>{_mobGPSPos={lat:pos.coords.latitude,lng:pos.coords.longitude};_mobGPSTime=Date.now();renderMobPlan();const btn=document.getElementById('mob-gps-btn');if(btn){btn.textContent='📍 ✓';btn.style.background='#D1FAE5';}},
      ()=>{},
      {timeout:8000,maximumAge:30000,enableHighAccuracy:true}
    );}
    const audSel=document.getElementById('mob-audit-aud');
    audSel.innerHTML=auditors.map(a=>`<option value="${a}"${a===currentUser?' selected':''}>${a}</option>`).join('');
    setMobTab('plan');
    renderMobPlan();
  }
}

function setMobTab(tab){
  ['plan','map'].forEach(t=>{
    document.getElementById('mob-panel-'+t).style.display=t===tab?'flex':'none';
    if(t==='plan')document.getElementById('mob-panel-'+t).style.flexDirection='column';
    const btn=document.getElementById('mob-tab-'+t);
    btn.style.color=t===tab?'var(--blue)':'var(--tx2)';
    btn.style.borderBottomColor=t===tab?'var(--blue)':'transparent';
  });
  if(tab==='map'&&!_mobMap){
    setTimeout(()=>{
      // Use same center as main map
      const mc=map.getCenter();
      const mz=map.getZoom();
      _mobMap=L.map('mob-map').setView([mc.lat,mc.lng],mz);
      L.tileLayer('https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg',{attribution:'© swisstopo',maxZoom:19}).addTo(_mobMap);
      renderMobMapMarkers();
    },100);
  }
}

let _mobSitePinsVisible=true,_mobDayPlanMode=false;
function mobToggleSitePins(){
  _mobDayPlanMode=!_mobDayPlanMode;
  const btn=document.getElementById('mob-map-filter-btn');
  if(btn){
    btn.style.background=_mobDayPlanMode?'var(--blue)':'var(--sf)';
    btn.style.color=_mobDayPlanMode?'#fff':'var(--tx)';
    btn.style.borderColor=_mobDayPlanMode?'var(--blue)':'var(--bd)';
    btn.textContent='📅 Mein Tagesplan';
  }
  renderMobMapMarkers();
}
let _mobSiteLayer=null;
function renderMobMapMarkers(){
  if(!_mobMap)return;
  if(_mobSiteLayer){_mobMap.removeLayer(_mobSiteLayer);_mobSiteLayer=null;}
  if(_mobBeratLayer){_mobMap.removeLayer(_mobBeratLayer);_mobBeratLayer=null;}
  _mobSiteLayer=L.layerGroup();
  const siteAudPopup=e=>`<div style="min-width:180px">
      <div style="font-weight:700;font-size:13px;margin-bottom:3px">${pspPre(e.psp)}${e.name}</div>
      ${mobPersHTML(e)?`<div style="margin-bottom:4px">${mobPersHTML(e)}</div>`:''}
      <div style="font-size:11px;color:#6B7280;margin-bottom:10px">${e.addr||''}</div>
      <div style="display:flex;flex-direction:column;gap:6px">
        <button onclick="_mobMap.closePopup();setMobTab('plan');mobPlanFor(${e.id})" style="padding:7px;background:#6366F1;color:#fff;border:none;border-radius:7px;cursor:pointer;font-size:12px;font-weight:600;width:100%">📅 Planen</button>
        <button onclick="mobOpenMaps('${(e.addr||'').replace(/'/g,'').replace(/"/g,'')}','${e.name.replace(/'/g,'').replace(/"/g,'')}');" style="padding:7px;background:#F59E0B;color:#fff;border:none;border-radius:7px;cursor:pointer;font-size:12px;font-weight:600;width:100%">🛣️ Route</button>
        <button onclick="_mobMap.closePopup();setMobTab('plan');mobQuickAuditFor(${e.id})" style="padding:7px;background:#10B981;color:#fff;border:none;border-radius:7px;cursor:pointer;font-size:12px;font-weight:600;width:100%">✓ Auditiert</button>
      </div>
    </div>`;
  if(_mobDayPlanMode){
    // "Mein Tagesplan": nur die für DIESEN Tag beim eingeloggten Nutzer geplanten Baustellen
    // zeigen (nicht alle aktiven Baustellen) - Personen-Audits und Beratungen des Tages
    // kommen unten ergänzend dazu.
    data.filter(e=>e.lat&&e.lng&&plans.some(p=>p.bsId===e.id&&p.date===_mobDate&&p.auditor===currentUser)).forEach(e=>{
      const col=statusColor(e);
      const m=L.circleMarker([e.lat,e.lng],{radius:8,fillColor:col,color:'#fff',weight:2,fillOpacity:0.9});
      m.bindPopup(siteAudPopup(e));
      m.addTo(_mobSiteLayer);
    });
    _mobSiteLayer.addTo(_mobMap);
    _mobBeratLayer=L.layerGroup();
    data.filter(e=>e.lat&&e.lng&&beratPlan.some(b=>b.bsId===e.id&&b.date===_mobDate&&b.auditor===currentUser)).forEach(e=>{
      const icon=L.divIcon({className:'',html:`<div style="position:relative;width:26px;height:34px">
          <svg width="26" height="34" viewBox="0 0 26 34" style="position:absolute;top:0;left:0;filter:drop-shadow(0 2px 4px rgba(0,0,0,.4))">
            <path d="M13 0C5.8 0 0 5.8 0 13c0 9.5 13 21 13 21s13-11.5 13-21C26 5.8 20.2 0 13 0z" fill="#8B5CF6"/>
            <circle cx="13" cy="13" r="6.5" fill="#fff"/>
          </svg>
          <div style="position:absolute;top:5px;left:0;width:26px;text-align:center;font-size:11px">💬</div>
        </div>`,iconSize:[26,34],iconAnchor:[13,34],popupAnchor:[0,-30]});
      L.marker([e.lat,e.lng],{icon}).addTo(_mobBeratLayer).bindPopup(`<div style="min-width:180px">
        <div style="font-weight:700;font-size:13px;margin-bottom:3px">💬 ${e.name}</div>
        <div style="font-size:11px;color:#6B7280">${e.addr||''}</div>
      </div>`);
    });
    _mobBeratLayer.addTo(_mobMap);
  }else{
    // Normalansicht: alle aktiven Baustellen nach Status eingefärbt (unverändertes bisheriges
    // Verhalten, wenn "Mein Tagesplan" nicht aktiv ist).
    data.filter(e=>e.active&&e.lat&&e.lng).forEach(e=>{
      const col=statusColor(e);
      const m=L.circleMarker([e.lat,e.lng],{radius:8,fillColor:col,color:'#fff',weight:2,fillOpacity:0.9});
      m.bindPopup(siteAudPopup(e));
      m.addTo(_mobSiteLayer);
    });
    _mobSiteLayer.addTo(_mobMap);
  }
  // Geplante Personen-Audits für den aktuell gewählten Tag - immer sichtbar (in beiden Modi),
  // da sie ohnehin schon auf den eingeloggten Nutzer + den gewählten Tag gefiltert sind.
  personAudits.filter(p=>p.planned&&p.date===_mobDate&&p.lat&&p.lng&&(!currentUser||p.auditor===currentUser)).forEach(p=>{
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
    L.marker([p.lat,p.lng],{icon}).addTo(_mobMap).bindPopup(`<div style="min-width:180px">
      <div style="font-weight:700;font-size:13px;margin-bottom:3px">👤 ${p.person}</div>
      <div style="margin-bottom:10px;color:#374151">${paInfoHTML(p,{compact:true})}</div>
      <button onclick="_mobMap.closePopup();setMobTab('plan');mobConfirmPersonAudit(${p.id})" style="padding:7px;background:#10B981;color:#fff;border:none;border-radius:7px;cursor:pointer;font-size:12px;font-weight:600;width:100%">✓ Auditiert</button>
    </div>`);
  });
}
let _mobBeratLayer=null;

function statusColor(e){
  const s=status(e);
  if(s==='overdue')return'#EF4444';
  if(s==='due')return'#F97316';
  if(s==='soon')return'#EAB308';
  if(s==='ok')return'#10B981';
  if(s==='planned')return'#6366F1';
  return'#7C3AED';
}

function mobPrevDay(){
  const d=parseDate(_mobDate);d.setDate(d.getDate()-1);
  _mobDate=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  renderMobPlan();
}
function mobNextDay(){
  const d=parseDate(_mobDate);d.setDate(d.getDate()+1);
  _mobDate=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  renderMobPlan();
}
function mobToday(){_mobDate=today();renderMobPlan();}

function renderMobPlan(){
  const d=parseDate(_mobDate);
  const dayNames=['Sonntag','Montag','Dienstag','Mittwoch','Donnerstag','Freitag','Samstag'];
  const isToday=_mobDate===today();
  document.getElementById('mob-date-label').textContent=`${dayNames[d.getDay()]}, ${d.getDate()}.${d.getMonth()+1}.${d.getFullYear()}`;
  // Get plans for this day for current user
  let dayPlans=plans.filter(p=>p.date===_mobDate&&(!currentUser||p.auditor===currentUser));
  const dayBeratPlans=beratPlan.filter(p=>p.date===_mobDate&&(!currentUser||p.auditor===currentUser));
  const dayPersonPlans=personAudits.filter(p=>p.planned&&p.date===_mobDate&&(!currentUser||p.auditor===currentUser));
  const dayAudits=data.filter(e=>(e.auditHistory||[]).some(h=>h.date===_mobDate&&(!currentUser||h.auditor===currentUser)));
  const dayBeratDone=data.filter(e=>(e.beratungen||[]).some(b=>b.date===_mobDate&&(!currentUser||b.auditor===currentUser)));
  const dayPersonDone=personAudits.filter(p=>!p.planned&&p.date===_mobDate&&(!currentUser||p.auditor===currentUser));
  const _dayRapp=rapporte.filter(r=>r.date===_mobDate&&(!currentUser||(r.auditors||[]).includes(currentUser))).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
  const _rpPlanN=_dayRapp.filter(r=>r.planned).length,_rpDoneN=_dayRapp.length-_rpPlanN;
  document.getElementById('mob-count-label').textContent=`${dayPlans.length+dayBeratPlans.length+dayPersonPlans.length+_rpPlanN} geplant · ${dayAudits.length+dayBeratDone.length+dayPersonDone.length+_rpDoneN} erledigt`;
  const el=document.getElementById('mob-plan-list');
  if(!dayPlans.length&&!dayBeratPlans.length&&!dayPersonPlans.length&&!dayAudits.length&&!dayBeratDone.length&&!dayPersonDone.length&&!_dayRapp.length){
    el.innerHTML=`<div style="text-align:center;padding:40px 20px;color:var(--tx3)">
      <div style="font-size:40px;margin-bottom:12px">${isToday?'☀️':'📅'}</div>
      <div style="font-size:14px;font-weight:600">Keine Audits ${isToday?'heute':'an diesem Tag'}</div>
    </div>`;
    return;
  }
  let html='';
  // 1.-2b. Geplante Stopps (Baustellen-Audits, Beratungen, Personen-Audits). Mit optimierter
  // Route in Routen-Reihenfolge inkl. Fahrzeit-Etappen, sonst wie bisher nach Typ gruppiert.
  const _cardFns={
    P:p=>{
    const e=data.find(x=>x.id===p.bsId);if(!e)return'';
    const col=aC(p.auditor||'');
    return`<div style="padding:14px;background:var(--sf);border-radius:12px;margin-bottom:10px;border-left:4px solid ${col};box-shadow:0 2px 8px rgba(0,0,0,.08)">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <span style="font-size:10px;font-weight:700;color:${col}">GEPLANT</span>
        <span style="font-size:11px;color:var(--tx3)">${e.dept||''}</span>
      </div>
      <div style="font-size:16px;font-weight:700;color:var(--tx);margin-bottom:4px;line-height:1.3">${planTimeTag(p)}${pspPre(e.psp)}${e.name}</div>
      <div style="font-size:12px;color:var(--tx2)">${e.addr||''}</div>
      ${mobPersHTML(e)?`<div style="margin-top:5px">${mobPersHTML(e)}</div>`:''}
      ${e.bc?`<div style="font-size:11px;color:var(--tx3);margin-bottom:10px">BC: ${e.bc}</div>`:'<div style="margin-bottom:10px"></div>'}
      <div style="display:flex;gap:10px">
        <button onclick="mobQuickAuditFor(${e.id})" style="flex:1;min-height:44px;padding:10px 9px;background:#10B981;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">✓ Auditiert</button>
        <button onclick="mobOpenMaps('${(e.addr||'').replace(/'/g,"\'")}','${(e.name||'').replace(/'/g,"\'")}');" title="Navigieren (Google Maps ab aktuellem Standort)" aria-label="Navigieren" style="min-height:44px;padding:9px 12px;background:var(--sf2);border:1px solid var(--bd);border-radius:8px;cursor:pointer;font-size:13px;white-space:nowrap;color:var(--tx)">🗺️ Navi</button>
        <button onclick="openMobPlanMenu(${e.id},'${p.date}')" title="Stopp-Optionen (verschieben, absagen …)" aria-label="Stopp-Optionen" style="min-height:44px;min-width:44px;padding:9px 12px;background:var(--sf2);border:1px solid var(--bd);border-radius:8px;cursor:pointer;font-size:18px;line-height:1;color:var(--tx)">⋯</button>
      </div>
    </div>`;
  },
    B:p=>{
    const e=data.find(x=>x.id===p.bsId);if(!e)return'';
    return`<div style="padding:14px;background:var(--sf);border-radius:12px;margin-bottom:10px;border-left:4px solid #8B5CF6;box-shadow:0 2px 8px rgba(0,0,0,.08)">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <span style="font-size:10px;font-weight:700;color:#8B5CF6">💬 BERATUNG GEPLANT</span>
        <span style="font-size:11px;color:var(--tx3)">${e.dept||''}</span>
      </div>
      <div style="font-size:16px;font-weight:700;color:var(--tx);margin-bottom:4px;line-height:1.3">${planTimeTag(p)}${pspPre(e.psp)}${e.name}</div>
      ${mobPersHTML(e)?`<div style="margin-bottom:5px">${mobPersHTML(e)}</div>`:''}
      <div style="font-size:12px;color:var(--tx2);margin-bottom:${p.note?'4px':'10px'}">${e.addr||''}</div>
      ${p.note?`<div style="font-size:12px;color:#8B5CF6;margin-bottom:10px">📝 ${p.note}</div>`:''}
      <div style="display:flex;gap:10px">
        <button onclick="mobConfirmBerat(${p.id})" style="flex:1;min-height:44px;padding:10px 9px;background:#8B5CF6;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">💬 Durchgeführt</button>
        <button onclick="mobOpenMaps('${(e.addr||'').replace(/'/g,"\'")}','${(e.name||'').replace(/'/g,"\'")}');" title="Navigieren (Google Maps ab aktuellem Standort)" aria-label="Navigieren" style="min-height:44px;padding:9px 12px;background:var(--sf2);border:1px solid var(--bd);border-radius:8px;cursor:pointer;font-size:13px;white-space:nowrap;color:var(--tx)">🗺️ Navi</button>
        <button onclick="openMobBeratMenu(${p.id})" title="Stopp-Optionen (verschieben, absagen …)" aria-label="Stopp-Optionen" style="min-height:44px;min-width:44px;padding:9px 12px;background:var(--sf2);border:1px solid var(--bd);border-radius:8px;cursor:pointer;font-size:18px;line-height:1;color:var(--tx)">⋯</button>
      </div>
    </div>`;
  },
    A:p=>{
    const col=aC(p.auditor||'');
    return`<div style="padding:14px;background:var(--sf);border-radius:12px;margin-bottom:10px;border-left:4px solid ${col};box-shadow:0 2px 8px rgba(0,0,0,.08)">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <span style="font-size:10px;font-weight:700;color:${col}">👤 PERSONEN-AUDIT GEPLANT</span>
        <span style="font-size:11px;color:var(--tx3)">${p.kat||''}</span>
      </div>
      <div style="font-size:16px;font-weight:700;color:var(--tx);margin-bottom:4px;line-height:1.3">${p.person}</div>
      <div style="margin-bottom:10px">${paInfoHTML(p,{edit:true})}</div>
      <div style="display:flex;gap:10px">
        <button onclick="mobConfirmPersonAudit(${p.id})" style="flex:1;min-height:44px;padding:10px 9px;background:#10B981;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">✓ Auditiert</button>
        ${p.addr?`<button onclick="mobOpenMaps('${p.addr.replace(/'/g,"\'")}','${p.person.replace(/'/g,"\'")}');" title="Navigieren (Google Maps ab aktuellem Standort)" aria-label="Navigieren" style="min-height:44px;padding:9px 12px;background:var(--sf2);border:1px solid var(--bd);border-radius:8px;cursor:pointer;font-size:13px;white-space:nowrap;color:var(--tx)">🗺️ Navi</button>`:''}
        <button onclick="openMobPAMenu(${p.id})" title="Stopp-Optionen (verschieben, absagen …)" aria-label="Stopp-Optionen" style="min-height:44px;min-width:44px;padding:9px 12px;background:var(--sf2);border:1px solid var(--bd);border-radius:8px;cursor:pointer;font-size:18px;line-height:1;color:var(--tx)">⋯</button>
      </div>
    </div>`;
  },
  };
  const _stops=mobOrderedStops(dayPlans,dayBeratPlans,dayPersonPlans);
  // Geplante Rapporte des Tages (oben, nach Uhrzeit; nicht Teil der Fahrzeit-Route)
  _dayRapp.filter(r=>r.planned).forEach(r=>{
    const col='#0EA5E9';
    const others=(r.team||[]).filter(a=>a!==r.auditor);
    html+=`<div style="padding:14px;background:var(--sf);border-radius:12px;margin-bottom:10px;border-left:4px solid ${col};box-shadow:0 2px 8px rgba(0,0,0,.08)">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:6px">
        <span style="font-size:10px;font-weight:700;color:${col}">📋 RAPPORT GEPLANT${r.seriesId?' 🔁':''}</span>
        <span style="font-size:11px;color:var(--tx3)">${r.time?r.time+' Uhr':''}</span>
      </div>
      <div style="font-size:16px;font-weight:700;color:var(--tx);margin-bottom:4px;line-height:1.3">${r.type}${r.dept?' – '+r.dept:''}</div>
      <div style="font-size:12px;color:var(--tx2);margin-bottom:${(r.ort||r.note||others.length)?'4px':'10px'}">${r.addr||''}</div>
      ${r.ort?`<div style="font-size:12px;color:var(--tx2);margin-bottom:4px">🏷️ ${r.ort}</div>`:''}
      ${others.length?`<div style="font-size:11px;color:var(--tx3);margin-bottom:4px">👥 mit ${others.join(', ')}</div>`:''}
      ${r.note?`<div style="font-size:12px;color:${col};margin-bottom:10px">📝 ${r.note}</div>`:'<div style="height:6px"></div>'}
      <div style="display:flex;gap:10px">
        <button onclick="confirmRapport(${r.id})" style="flex:1;min-height:44px;padding:10px 9px;background:#10B981;color:#fff;border:none;border-radius:8px;cursor:pointer;font-size:13px;font-weight:600">✓ Teilgenommen</button>
        ${r.addr?`<button onclick="mobOpenMaps('${r.addr.replace(/'/g,"\\'")}','${r.type.replace(/'/g,"\\'")}');" title="Navigieren (Google Maps ab aktuellem Standort)" aria-label="Navigieren" style="min-height:44px;padding:9px 12px;background:var(--sf2);border:1px solid var(--bd);border-radius:8px;cursor:pointer;font-size:13px;white-space:nowrap;color:var(--tx)">🗺️ Navi</button>`:''}
        <button onclick="openMobRPMenu(${r.id})" title="Stopp-Optionen (verschieben, absagen …)" aria-label="Stopp-Optionen" style="min-height:44px;min-width:44px;padding:9px 12px;background:var(--sf2);border:1px solid var(--bd);border-radius:8px;cursor:pointer;font-size:18px;line-height:1;color:var(--tx)">⋯</button>
      </div>
    </div>`;
  });
  html+=mobRouteBannerHTML(_stops);
  _stops.forEach(st=>{html+=mobLegHTML(st);html+='<div data-stop="1">'+_cardFns[st.type](st.ref)+'</div>';});
  html+=mobReturnLegHTML(_stops);
  // 3. Erledigte Audits (unten)
  dayAudits.forEach(e=>{
    const h=(e.auditHistory||[]).find(h=>h.date===_mobDate);
    html+=`<div style="padding:14px;background:#F0FDF4;border-radius:12px;margin-bottom:10px;border-left:4px solid #10B981">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
        <span style="font-size:10px;color:#10B981;font-weight:700">✓ ERLEDIGT</span>
        <span style="font-size:10px;color:var(--tx3)">${h?h.auditor:''}</span>
      </div>
      <div style="font-size:15px;font-weight:700;color:var(--tx);margin-bottom:4px">${pspPre(e.psp)}${e.name}</div>
      <div style="font-size:12px;color:var(--tx2)">${e.addr||''}</div>
      ${e.bc?`<div style="font-size:11px;color:var(--tx3)">BC: ${e.bc}</div>`:''}
      ${mobPersHTML(e)?`<div style="margin-top:5px">${mobPersHTML(e)}</div>`:''}
    </div>`;
  });
  // 4. Erledigte Beratungen (ganz unten)
  dayBeratDone.forEach(e=>{
    const b=(e.beratungen||[]).find(b=>b.date===_mobDate);
    html+=`<div style="padding:14px;background:#F5F3FF;border-radius:12px;margin-bottom:10px;border-left:4px solid #8B5CF6">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
        <span style="font-size:10px;color:#8B5CF6;font-weight:700">💬 BERATUNG</span>
        <span style="font-size:10px;color:var(--tx3)">${b?b.auditor:''}</span>
      </div>
      <div style="font-size:15px;font-weight:700;color:var(--tx);margin-bottom:4px">${pspPre(e.psp)}${e.name}</div>
      <div style="font-size:12px;color:var(--tx2)">${e.addr||''}${b&&b.note?' · '+b.note:''}</div>
      ${e.bc?`<div style="font-size:11px;color:var(--tx3)">BC: ${e.bc}</div>`:''}
      ${mobPersHTML(e)?`<div style="margin-top:5px">${mobPersHTML(e)}</div>`:''}
    </div>`;
  });
  // 4b. Erledigte Rapporte
  _dayRapp.filter(r=>!r.planned).forEach(r=>{
    html+=`<div style="padding:14px;background:#F0F9FF;border-radius:12px;margin-bottom:10px;border-left:4px solid #0EA5E9">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
        <span style="font-size:10px;color:#0284C7;font-weight:700">✓ 📋 RAPPORT</span>
        <span style="font-size:10px;color:var(--tx3)">${r.auditor||''}</span>
      </div>
      <div style="font-size:15px;font-weight:700;color:var(--tx);margin-bottom:4px">${r.type}${r.dept?' – '+r.dept:''}</div>
      <div style="font-size:12px;color:var(--tx2)">${[r.addr,r.ort].filter(Boolean).join(' · ')}</div>
    </div>`;
  });
  // 5. Erledigte Personen-Audits (ganz unten)
  dayPersonDone.forEach(p=>{
    html+=`<div style="padding:14px;background:#F0FDF4;border-radius:12px;margin-bottom:10px;border-left:4px solid #10B981">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:4px">
        <span style="font-size:10px;color:#10B981;font-weight:700">✓ 👤 PERSONEN-AUDIT</span>
        <span style="font-size:10px;color:var(--tx3)">${p.auditor||''}</span>
      </div>
      <div style="font-size:15px;font-weight:700;color:var(--tx);margin-bottom:4px">${p.person}</div>
      ${paInfoHTML(p,{edit:true})}
    </div>`;
  });
    el.innerHTML=html;
  mobAutoRouteSoon();
}
function mobConfirmPersonAudit(id){
  const p=personAudits.find(x=>x.id===id);if(!p)return;
  p.planned=false;
  log('Auditiert ✓ (Personen-Audit)',p.person,'#10B981',p.auditor);
  saveNow();renderMobPlan();
  showToast('✓ '+p.person+' auditiert',2500);
}


function mobOpenMaps(addr,name){
  // Ziel möglichst als Koordinaten (genauer als Adresstext); Start = aktueller Standort der Karten-App
  // (nicht die gespeicherte Startadresse)
  const matches=mobCurrentDayStops().filter(s=>s.addr===addr&&mobGeo(s));
  const destination=matches.length===1?Number(matches[0].lat)+','+Number(matches[0].lng):(addr||'').trim();
  if(!destination){showToast('Keine Adresse für diesen Stopp vorhanden',3000);return;}
  const qs=new URLSearchParams({api:'1',destination,travelmode:'driving',dir_action:'navigate'});
  window.open('https://www.google.com/maps/dir/?'+qs.toString(),'_blank','noopener');
}

function mobPlanFor(id){
  const e=data.find(x=>x.id===id);if(!e)return;
  // Add plan for today with current user
  const dt=_mobDate;
  const aud=currentUser||auditors[0]||'';
  if(!aud){showToast('Bitte zuerst Benutzer wählen');return;}
  if(plans.some(p=>p.bsId===id&&p.date===dt)){showToast('Bereits geplant für diesen Tag');renderMobPlan();return;}
  plans.push({bsId:id,auditor:aud,date:dt,id:Date.now()+Math.random()});usageWF('plan:mob','',dt);
  log('Geplant',e.name,'#6366F1',aud);
  saveNow();renderMobPlan();
  showToast('📅 '+e.name+' geplant',2500);
}
let _mobGPSPos=null;
// Startadresse direkt aus dem Handy-Tagesplan setzen und die Route neu rechnen
async function mobSetStart(){await setStart();_mobAutoTried='';_mobNoStart='';renderMobPlan();mobAutoRouteSoon();}
function mobSortByGPS(){
  const btn=document.getElementById('mob-gps-btn');
  if(!navigator.geolocation){showToast('GPS nicht verfügbar – Route startet an der Startadresse',3000);computeMobRoute();return;}
  if(btn){btn.textContent='⏳ GPS…';btn.disabled=true;btn.style.background='#EFF6FF';}
  navigator.geolocation.getCurrentPosition(
    pos=>{
      _mobGPSPos={lat:pos.coords.latitude,lng:pos.coords.longitude};_mobGPSTime=Date.now();_mobAutoTried='';
      if(btn){btn.textContent='⏳ Route…';}
      computeMobRoute().finally(()=>{if(btn){btn.textContent='📍 ✓';btn.disabled=false;btn.style.background='#D1FAE5';}});
    },
    err=>{
      if(btn){btn.textContent='📍 Route ab Standort';btn.disabled=false;btn.style.background='';}
      let msg='GPS nicht verfügbar';
      if(err.code===1)msg='GPS-Berechtigung verweigert – bitte in Browser-Einstellungen erlauben';
      else if(err.code===2)msg='Standort konnte nicht ermittelt werden';
      else if(err.code===3)msg='GPS Timeout – bitte nochmals versuchen';
      showToast(msg,4000);
    },
    {timeout:10000,maximumAge:30000,enableHighAccuracy:true}
  );
}
// ═══ AUTOMATISCHE SORTIERUNG (Handy-Tagesplan) ═══
// Der Tagesplan ist immer sortiert: beim Öffnen eines Tages und sobald sich die offenen Stopps ändern
// (Audit erledigt, neu geplant, verschoben, abgesagt). Nach einem erledigten Stopp startet die Route ab
// dieser Baustelle (dort steht man gerade); sonst ab aktuellem GPS-Standort (falls frisch) bzw. Startadresse.
let _mobAutoTimer=null,_mobAutoTried='';
function mobAutoRouteSoon(){clearTimeout(_mobAutoTimer);_mobAutoTimer=setTimeout(mobAutoRoute,60);}
// Beleg, dass ein früherer Stopp der Tagesroute wirklich ERLEDIGT wurde (und nicht gelöscht, abgesagt oder verschoben):
// Audit-/Beratungs-Eintrag vom Tag bzw. Personen-Audit als durchgeführt.
function mobStopDone(key,c){
  const mine=h=>h.date===_mobDate&&(!currentUser||h.auditor===currentUser);
  if(key[0]==='P'){const e=data.find(x=>String(x.id)===key.slice(1));return!!e&&(e.auditHistory||[]).some(mine);}
  if(key[0]==='B')return data.some(e=>Math.abs((+e.lat)-c.lat)<0.000001&&Math.abs((+e.lng)-c.lng)<0.000001&&(e.beratungen||[]).some(mine));
  if(key[0]==='A'){const p=personAudits.find(x=>String(x.id)===key.slice(1));return!!p&&!p.planned&&p.date===_mobDate;}
  return false;
}
function mobAutoRoute(){
  if(_mobRouteBusy||!document.getElementById('mob-plan-list'))return;
  const all=mobCurrentDayStops(),stops=all.filter(mobGeo);
  if(!stops.length){_mobRoute=null;return;}
  const freshGPS=!!(_mobGPSPos&&_mobGPSTime&&Date.now()-_mobGPSTime<15*60000);
  if(!freshGPS)_mobGPSPos=null;                                // alter GPS-Standort -> Startadresse verwenden
  const old=_mobRoute&&_mobRoute.date===_mobDate?_mobRoute:null;
  // Route ab GPS, der Standort ist aber inzwischen abgelaufen: Route gilt nicht mehr (neu ab Ersatzstart rechnen)
  const gpsExpired=!!(old&&old.startKind==='gps'&&!freshGPS);
  // Route passt zu den offenen Stopps – ausser sie wurde ab Startadresse gerechnet und es gibt inzwischen einen frischen GPS-Standort
  if(old&&mobRouteValid(all)&&!(old.startKind==='home'&&freshGPS)&&!gpsExpired)return;
  const locSig=freshGPS?'GPS:'+Number(_mobGPSPos.lat).toFixed(3)+','+Number(_mobGPSPos.lng).toFixed(3):'HOME:'+(startAddr()||'');
  const sig=_mobDate+'#'+all.map(s=>[s.key,s.lat,s.lng,s.time,s.dur,s.loc||'',s.pers??''].join(':')).sort().join('|')+'#'+(_mobFirstPin[_mobDate]||'')+'#'+locSig+'#'+mobRulesSig();
  if(_mobAutoTried===sig)return;                               // gleiche Lage schon versucht (z.B. keine Startadresse)
  _mobAutoTried=sig;
  // Nach einem ERLEDIGTEN Stopp startet die Route ab dieser Baustelle. Ein entfernter Stopp, für den es keinen Beleg
  // gibt (gelöscht, abgesagt, verschoben), wird nie als besuchter Standort unterstellt.
  let start=null,startName=null,startKind=null;
  if(old&&old.coords){
    const done=old.keys.filter(k=>old.coords[k]&&!all.some(s=>s.key===k)&&mobStopDone(k,old.coords[k]));
    if(done.length){const last=done.sort((a,b)=>old.keys.indexOf(b)-old.keys.indexOf(a))[0];
      start=old.coords[last];startName=(old.coords[last].name||'').replace(/^[^A-Za-zÀ-ÿ0-9]+/,'');startKind='stop';}
    else if(old.startKind==='stop'&&old.start){start=old.start;startName=old.startName||null;startKind='stop';}   // früherer erledigter Stopp bleibt der Start
  }
  // warnNoStart: fehlt nach abgelaufenem GPS jeder Ersatzstart, wird das gemeldet (statt still die alte Route zu behalten)
  computeMobRoute({silent:true,warnNoStart:gpsExpired,start,startName,startKind});
}
let _mobGPSTime=0;
// ═══ ROUTEN-OPTIMIERUNG NACH FAHRZEIT ═══
// Start = aktueller GPS-Standort (sonst Startadresse), Ende = Startadresse (Rundtour).
// Fahrzeiten kommen als Matrix von openrouteservice (Strassennetz). Ohne Schlüssel oder ohne
// Netz: Schätzung aus Luftlinie (Umwegfaktor). Reihenfolge: bis 12 Stopps exakt optimal
// (Held-Karp), darüber Nearest-Neighbour + 2-Opt. Optional fester erster Stopp.
let _mobRoute=null;            // {date,keys:[...],legs:[sec],back:sec,total:sec,src:'ors'|'air'}
let _mobFirstPin={};           // date -> stopKey (fest gewählter erster Stopp)
const _orsMatrixCache={};
// ===== Hilfsfunktionen und Zustände =====
// Gültiger Kartenpunkt (Zahlen, nicht 0/leer)
function mobGeo(o){return!!o&&Number.isFinite(+o.lat)&&Number.isFinite(+o.lng)&&!!+o.lat&&!!+o.lng;}
// Anzahl Baustellen pro Google-Maps-Link: max. drei Zwischenziele (Grenze der mobilen Karten-Links), siehe mobOpenTourMaps
const MAPS_STOPS_PER_LINK=3;
// Grenze der gehosteten ORS-Matrix: 3500 Quell-/Ziel-Paare (59×59)
const ORS_MAX_PAIRS=3500;
const _orsMatrixPending={};
let _orsRetryAfter=0;
function mobWhyText(why){
  return why==='nokey'?'Sortiert nach Luftlinie – für echte Fahrzeiten Routen-Schlüssel im Admin-Menü hinterlegen'
    :why==='limit'?'Routen-Dienst vorübergehend limitiert – Fahrzeiten nach Luftlinie geschätzt'
    :why==='key'?'Routen-Schlüssel ungültig – Fahrzeiten nach Luftlinie geschätzt'
    :why==='size'?'Zu viele Punkte für den Routen-Dienst – Fahrzeiten nach Luftlinie geschätzt'
    :why==='invalid'?'Routen-Dienst lieferte keine vollständige Antwort – Fahrzeiten nach Luftlinie geschätzt'
    :'Routen-Dienst nicht erreichbar – Fahrzeiten nach Luftlinie geschätzt';
}
function mobDayStopList(dayPlans,dayBeratPlans,dayPersonPlans){
  const out=[];
  // time = feste Uhrzeit in Minuten (oder null), dur = Aufenthaltsdauer in Minuten. Nur Hilfsfelder für die Berechnung,
  // am gespeicherten Datenformat ändert sich nichts.
  const timeOf=p=>{const t=planTimeMin(p);return t==null||!Number.isFinite(+t)?null:+t;};
  dayPlans.forEach(p=>{
    const e=data.find(x=>x.id===p.bsId);if(!e)return;
    const pt=timeOf(p),ft=fvDayOK(e,p.date)?fvTime(e):null;   // einmaliger Termin geht dem festen Besuchstermin vor
    const time=pt!=null?pt:(ft!=null&&Number.isFinite(+ft)?+ft:null);
    out.push({key:'P'+p.bsId,type:'P',ref:p,lat:e.lat,lng:e.lng,addr:e.addr||'',name:e.name,time,dur:Math.max(0,+tgAuditMin(e,dateToKW(p.date),isoYear(p.date))||0),fixDur:!!e.zeitbedarf,loc:tgLocKey(e),pers:tgPersCount(e,dateToKW(p.date),isoYear(p.date))});
  });
  dayBeratPlans.forEach(p=>{
    const e=data.find(x=>x.id===p.bsId);if(!e)return;
    out.push({key:'B'+p.id,type:'B',ref:p,lat:e.lat,lng:e.lng,addr:e.addr||'',name:'💬 '+e.name,time:timeOf(p),dur:S('tg_fixed_berat')});
  });
  dayPersonPlans.forEach(p=>out.push({key:'A'+p.id,type:'A',ref:p,lat:p.lat,lng:p.lng,addr:p.addr||'',name:'👤 '+p.person,time:timeOf(p),dur:S('tg_fixed_pa')}));
  return out;
}
function mobCurrentDayStops(){
  const f=x=>x.date===_mobDate&&(!currentUser||x.auditor===currentUser);
  return mobDayStopList(plans.filter(f),beratPlan.filter(f),personAudits.filter(p=>p.planned&&f(p)));
}
// Reihenfolge für die Anzeige: gespeicherte Route (erledigte Stopps fallen raus, neue hinten an),
// sonst Standard-Gruppierung nach Typ.
function mobOrderedStops(dayPlans,dayBeratPlans,dayPersonPlans){
  const stops=mobDayStopList(dayPlans,dayBeratPlans,dayPersonPlans);
  if(!mobRouteValid(stops))return stops;   // veraltete Route nicht mehr für die Anzeige verwenden
  const pos=new Map(_mobRoute.keys.map((k,i)=>[k,i]));
  return stops.slice().sort((a,b)=>(pos.get(a.key)??9999)-(pos.get(b.key)??9999));
}
function fmtDur(sec){const m=Math.round(sec/60);return m<60?m+' min':Math.floor(m/60)+' h '+String(m%60).padStart(2,'0')+' min';}
// Eine gespeicherte Route gilt nur, solange Stoppmenge, Kartenpunkte, Uhrzeiten und Aufenthaltsdauern unverändert sind
function mobRouteValid(stops){
  const r=_mobRoute;
  if(!r||r.date!==_mobDate||!stops.length||!r.keys||r.keys.length!==stops.length||!r.coords||!r.times||!r.durations)return false;
  if(r.homeAddr!==(startAddr()||''))return false;   // Startadresse geändert -> neu rechnen
  const have=new Set(r.keys);
  return stops.every(s=>{
    if(!have.has(s.key))return false;
    const c=r.coords[s.key],geo=mobGeo(s);
    if(geo!==!!c)return false;
    if(geo&&(Math.abs(+s.lat-c.lat)>0.000001||Math.abs(+s.lng-c.lng)>0.000001))return false;
    if(r.locs&&((s.loc||null)!==(r.locs[s.key]??null)||(s.pers??null)!==(r.pers[s.key]??null)))return false;   // M5: gemeinsamer Rundgang geändert
    return(s.time??null)===(r.times[s.key]??null)&&(+s.dur||0)===(r.durations[s.key]??0);
  })&&(!r.rules||r.rules===mobRulesSig());
}
// Zeitregeln, mit denen eine Route gerechnet wurde (Review v3.65 M5): ändern sie, gilt die Route nicht mehr
function mobRulesSig(){return['tg_day_start','tg_znueni_start','tg_znueni_dur','tg_znueni_through','tg_lunch_start','tg_lunch_dur','tg_audit_flex','tg_arrive_min','tg_max_am','tg_min_1_3','tg_min_4_9','tg_min_10_19','tg_min_20','tg_min_unknown'].map(k=>S(k)).join(',');}
function mobRouteBannerHTML(stops){
  const withCoords=stops.filter(mobGeo),noCoord=stops.filter(s=>!mobGeo(s));
  if(withCoords.length<1)return'';
  const pin=_mobFirstPin[_mobDate]||'';
  const opts='<option value="">Automatisch (nach Fahrzeit, Fixtermine berücksichtigt)</option>'+withCoords.map(s=>
    '<option value="'+escH(s.key)+'"'+(s.key===pin?' selected':'')+'>'+escH(s.name)+'</option>').join('');
  let info='';
  if(mobRouteValid(stops)){
    const r=_mobRoute,chunks=mobMapsChunks(r);
    const srcLabel=r.src==='ors'?'<span style="color:#10B981">✓ Fahrzeiten über Strassennetz</span>':'<span style="color:#F59E0B">⚠ '+escH(mobWhyText(r.why))+'</span>';
    const note=r.late>0.5?'<div style="font-size:11px;color:#DC2626;margin-top:2px">⚠ Fixtermine voraussichtlich ca. '+Math.ceil(r.late)+' min verspätet – bitte prüfen</div>'
      :r.timed?'<div style="font-size:10px;color:var(--tx3);margin-top:2px">Fixtermine berücksichtigt'+(r.exact?'':' (Näherung bei vielen Stopps)')+'</div>':'';
    const label=i=>chunks.length>1?'Etappe '+(i+1)+'/'+chunks.length:'Route in Google Maps';
    info='<div style="font-size:13px;font-weight:700;color:var(--tx)">🚗 '+fmtDur(r.total)+' Fahrzeit'+(r.back?' <span style="font-weight:400;color:var(--tx2);font-size:11px">(inkl. Rückfahrt)</span>':'')+'</div>'+
      '<div style="font-size:10px;margin-top:2px">'+srcLabel+'</div>'+note+
      '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">'+
      chunks.map((c,i)=>'<button type="button" class="ui-btn" onclick="mobOpenTourMaps('+i+')">🗺️ '+label(i)+'</button>').join('')+'</div>'+
      '<div style="font-size:10px;color:var(--tx3);margin-top:6px;line-height:1.4">'+
      chunks.map((c,i)=>(chunks.length>1?'Etappe '+(i+1)+': ':'')+c.keys.map(k=>escH(r.coords[k].name)).join(' → ')+(c.last&&r.home?' → 🏠':'')).join('<br>')+
      '<br>Google Maps berechnet die Strecke selbst – Reihenfolge und Fahrzeit können leicht abweichen.</div>';
  }else if(_mobNoStart===_mobDate&&!_mobRouteBusy)info='<div style="font-size:13px;font-weight:700;color:#B45309">📍 Kein Startpunkt für die Route</div>'+
    '<div style="font-size:12px;color:var(--tx2);margin-top:2px">Startadresse hinterlegen oder den aktuellen Standort verwenden.</div>'+
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px"><button type="button" class="ui-btn" style="min-height:44px" onclick="mobSetStart()">🏠 Startadresse hinterlegen</button>'+
    '<button type="button" class="ui-btn" style="min-height:44px" onclick="mobSortByGPS()">📍 Route ab Standort</button></div>';
  else info='<div style="font-size:12px;color:var(--tx2)">⏳ Reihenfolge wird berechnet…</div>';
  const warn=noCoord.length?'<div style="font-size:11px;color:#B45309;margin-top:8px">⚠ Ohne Kartenpunkt (nicht in der Navigation): '+noCoord.map(s=>escH(s.name)).join(', ')+'</div>':'';
  return '<div style="padding:12px 14px;background:var(--sf);border:1px solid var(--bd);border-radius:12px;margin-bottom:10px">'+
    info+warn+'<div style="display:flex;align-items:center;gap:6px;margin-top:8px">'+
    '<label style="font-size:11px;color:var(--tx2);white-space:nowrap">Erster Stopp:</label>'+
    '<select onchange="mobSetFirstPin(this.value)" style="flex:1;min-width:0;padding:6px;border:1px solid var(--bd);border-radius:8px;background:var(--sf2);color:var(--tx);font-size:12px">'+opts+'</select></div></div>';
}
// Aufteilung der berechneten Reihenfolge in Google-Maps-Links (je max. MAPS_STOPS_PER_LINK Baustellen); nur Stopps mit Kartenpunkt
function mobMapsChunks(r){
  const keys=r.keys.filter(k=>r.coords&&r.coords[k]),out=[];
  for(let i=0;i<keys.length;i+=MAPS_STOPS_PER_LINK)out.push({from:i,keys:keys.slice(i,i+MAPS_STOPS_PER_LINK),last:i+MAPS_STOPS_PER_LINK>=keys.length});
  return out;
}
// Mehrstopp-Navigation in der berechneten Reihenfolge. Jede Etappe: Zwischenziele (waypoints) + Ziel; die nächste Etappe
// beginnt am letzten Ziel der vorherigen. Die letzte Etappe endet bei der Startadresse (Rückfahrt), falls vorhanden.
function mobOpenTourMaps(chunk){
  const r=_mobRoute,all=mobCurrentDayStops();
  if(!mobRouteValid(all)){showToast('Route zuerst aktualisieren (📍 Route ab Standort)',3000);return;}
  const chunks=mobMapsChunks(r);
  if(!Number.isInteger(chunk)||chunk<0||chunk>=chunks.length)return;
  const c=chunks[chunk],coord=k=>r.coords[k].lat+','+r.coords[k].lng;
  const via=c.keys.map(coord);
  const destination=c.last&&r.home?r.home.lat+','+r.home.lng:via.pop();
  const qs=new URLSearchParams({api:'1',destination,travelmode:'driving'});
  if(chunk>0)qs.set('origin',coord(chunks[chunk-1].keys[chunks[chunk-1].keys.length-1]));
  else if(!r.fromGPS&&r.start)qs.set('origin',r.start.lat+','+r.start.lng);
  else qs.set('dir_action','navigate');   // ab aktuellem Standort: Navigation direkt starten
  if(via.length)qs.set('waypoints',via.join('|'));
  window.open('https://www.google.com/maps/dir/?'+qs.toString(),'_blank','noopener');
}
function mobLegHTML(st){
  if(!_mobRoute||_mobRoute.date!==_mobDate)return'';
  const i=_mobRoute.keys.indexOf(st.key);if(i<0||_mobRoute.legs[i]==null)return'';
  return`<div style="display:flex;align-items:center;gap:6px;margin:-2px 0 6px 10px;font-size:11px;color:var(--tx3)"><span>↓</span><span>🚗 ${fmtDur(_mobRoute.legs[i])}${i===0?' '+(_mobRoute.fromLabel||(_mobRoute.fromGPS?'ab Standort':'ab Startadresse')):''}</span></div>`;
}
function mobReturnLegHTML(stops){
  if(!mobRouteValid(stops)||!_mobRoute.back)return'';
  return`<div style="display:flex;align-items:center;gap:6px;margin:-2px 0 12px 10px;font-size:11px;color:var(--tx3)"><span>↓</span><span>🏠 Rückfahrt zur Startadresse ${fmtDur(_mobRoute.back)}</span></div>`;
}
function mobSetFirstPin(key){
  if(key)_mobFirstPin[_mobDate]=key;else delete _mobFirstPin[_mobDate];
  computeMobRoute();
}
async function getHomeCoords(){
  const addr=(startAddr()||'').trim();
  if(!addr)return null;
  if(localStorage.getItem('audit_start_geo_for')===addr){
    const la=+localStorage.getItem('audit_start_lat'),ln=+localStorage.getItem('audit_start_lng');
    if(la&&ln)return{lat:la,lng:ln};
  }
  try{
    const r=await fetch(`https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=${encodeURIComponent(addr)}&type=locations&limit=1&sr=4326&lang=de`);
    const d=await r.json();const a=d.results&&d.results[0]&&d.results[0].attrs;
    if(!a)return null;
    localStorage.setItem('audit_start_lat',a.lat);localStorage.setItem('audit_start_lng',a.lon);localStorage.setItem('audit_start_geo_for',addr);
    return{lat:a.lat,lng:a.lon};
  }catch(e){return null;}
}
async function getDurationMatrix(pts){
  const key=window._orsKey;
  const points=pts.map(p=>({lat:+p.lat,lng:+p.lng}));
  if(points.some(p=>!Number.isFinite(p.lat)||!Number.isFinite(p.lng)))throw new Error('Ungültige Kartenkoordinaten');
  const n=points.length;
  // Rückfall: Luftlinie × Umwegfaktor 1.35 bei Ø 50 km/h – mit Grund (why), damit die Anzeige es erklären kann
  const air=why=>({D:points.map(a=>points.map(b=>haversine(a.lat,a.lng,b.lat,b.lng)*1.35/50*3600)),src:'air',why});
  if(!key)return air('nokey');
  if(n*n>ORS_MAX_PAIRS)return air('size');                 // gehostete Vollmatrix: höchstens 3500 Paare
  if(Date.now()<_orsRetryAfter)return air('limit');         // Rückfragepause nach 429/401/403
  // Cache-Schlüssel: Startpunkt (GPS) auf 4 Stellen (≈ 10 m) gerundet, alle anderen Punkte auf 5 Stellen
  const sig=points.map((p,i)=>p.lat.toFixed(i===0?4:5)+','+p.lng.toFixed(i===0?4:5)).join('|');
  if(_orsMatrixCache[sig])return{D:_orsMatrixCache[sig],src:'ors'};
  if(_orsMatrixPending[sig])return _orsMatrixPending[sig];  // gleichzeitige gleiche Anfrage: ein Netzaufruf für alle
  const task=(async()=>{
    let why='error';const ctl=typeof AbortController!=='undefined'?new AbortController():null;const to=ctl?setTimeout(()=>ctl.abort(),20000):0;
    try{
      const r=await fetch('https://api.heigit.org/openrouteservice/v2/matrix/driving-car',{method:'POST',
        headers:{'Authorization':key,'Content-Type':'application/json'},signal:ctl?ctl.signal:undefined,
        body:JSON.stringify({locations:points.map(p=>[p.lng,p.lat]),metrics:['duration']})});
      if(r.status===429){why='limit';const ra=+r.headers.get('Retry-After');_orsRetryAfter=Date.now()+(ra>0?Math.min(ra,3600)*1000:10*60000);}
      else if(r.status===401||r.status===403){why='key';_orsRetryAfter=Date.now()+60*60000;}
      if(!r.ok)throw new Error('ORS '+r.status);
      const d=await r.json(),v=d.durations;
      // Die ganze n×n-Matrix muss aus endlichen, nicht negativen Zahlen bestehen (null = Ort nicht erreichbar)
      if(!Array.isArray(v)||v.length!==n||!v.every(row=>Array.isArray(row)&&row.length===n&&row.every(x=>typeof x==='number'&&Number.isFinite(x)&&x>=0))){why='invalid';throw new Error('Unvollständige Matrix');}
      _orsMatrixCache[sig]=v;
      return{D:v,src:'ors'};
    }catch(ex){console.warn('Routen-Matrix fehlgeschlagen, Luftlinie:',ex);return air(why);}
    finally{if(to)clearTimeout(to);}
  })();
  _orsMatrixPending[sig]=task;
  try{return await task;}finally{delete _orsMatrixPending[sig];}
}
// Optimale Reihenfolge der Knoten 'nodes' zwischen festem Start s und optionalem Ende e.
function solveRoute(D,s,nodes,e){
  const n=nodes.length;
  const pathCost=seq=>{let c=0,cur=s;seq.forEach(j=>{c+=D[cur][j];cur=j;});if(e!=null)c+=D[cur][e];return c;};
  if(n<=1)return nodes.slice();
  if(n<=12){
    const FULL=1<<n,INF=1e18;
    const dp=new Float64Array(FULL*n).fill(INF),par=new Int16Array(FULL*n).fill(-1);
    for(let j=0;j<n;j++)dp[(1<<j)*n+j]=D[s][nodes[j]];
    for(let m=1;m<FULL;m++)for(let j=0;j<n;j++){
      const v=dp[m*n+j];if(v>=INF||!(m&(1<<j)))continue;
      for(let k=0;k<n;k++){if(m&(1<<k))continue;const nm=m|(1<<k),nv=v+D[nodes[j]][nodes[k]];if(nv<dp[nm*n+k]){dp[nm*n+k]=nv;par[nm*n+k]=j;}}
    }
    let best=INF,bj=0;
    for(let j=0;j<n;j++){const v=dp[(FULL-1)*n+j]+(e!=null?D[nodes[j]][e]:0);if(v<best){best=v;bj=j;}}
    const seq=[];let m=FULL-1,j=bj;
    while(j>=0){seq.push(nodes[j]);const pj=par[m*n+j];m&=~(1<<j);j=pj;}
    return seq.reverse();
  }
  // Grösser: Nearest-Neighbour als Start, dann 2-Opt (Segment umdrehen) solange Verbesserung
  let rem=nodes.slice(),seq=[],cur=s;
  while(rem.length){let bi=0;rem.forEach((j,i)=>{if(D[cur][j]<D[cur][rem[bi]])bi=i;});cur=rem.splice(bi,1)[0];seq.push(cur);}
  let bestC=pathCost(seq),improved=true;
  while(improved){improved=false;
    for(let i=0;i<seq.length-1;i++)for(let k=i+1;k<seq.length;k++){
      const cand=seq.slice(0,i).concat(seq.slice(i,k+1).reverse(),seq.slice(k+1));
      const cc=pathCost(cand);if(cc<bestC-1){seq=cand;bestC=cc;improved=true;}
    }
  }
  return seq;
}
let _mobRouteBusy=false;
let _mobNoStart='';            // Datum, für das weder GPS noch Startadresse da war (Hinweis im Routen-Kasten)
// Reihenfolge mit Fixterminen: minimiert zuerst die Verspätung gegenüber den festen Uhrzeiten, dann die Fahrzeit, dann das Ende.
// Bis 8 freie Stopps werden ALLE Reihenfolgen durchgerechnet (im Modell optimal), darüber nur eine Einfüge-Heuristik.
// Das Modell kennt Fahrzeit, Aufenthaltsdauer, Baustellen-Znüni/-Mittag – NICHT die eigene Pause und keinen Verkehr.
// Es ist keine exakte Lösung des Tourenproblems mit Zeitfenstern.
function solveMobTimedRoute(D,start,nodes,end,stops,date,first){
  const firstNode=first!=null&&nodes.includes(first)?first:null;
  const rest=nodes.filter(n=>n!==firstNode);
  const time=n=>stops[n-1].time;
  const duration=n=>Math.max(0,+stops[n-1].dur||0);
  const ZS=S('tg_znueni_start')*60,ZE=ZS+S('tg_znueni_dur'),ZT=S('tg_znueni_through')>0;
  const LS=S('tg_lunch_start')*60,BE=LS+S('tg_lunch_dur'),AF0=S('tg_audit_flex');
  const d0=new Date(),localDay=d0.getFullYear()+'-'+String(d0.getMonth()+1).padStart(2,'0')+'-'+String(d0.getDate()).padStart(2,'0');
  const nowMinute=date===localDay?d0.getHours()*60+d0.getMinutes():-Infinity;
  const evaluate=seq=>{
    if(!seq.length)return{late:0,drive:0,finish:0};
    const firstDrive=D[start][seq[0]]/60;
    // Erster Audit-Beginn am konfigurierten Tagesbeginn (Abfahrt allenfalls früher); heute nie vor «jetzt»
    // Ankommen pro Baustelle (Parkieren, Bauleiter suchen) wie im Tourguide; nicht bei der nächsten Einheit am gleichen Ort
    // Gleiche Regeln wie tgSim (Review v3.61 H4): Ankommen bei jedem Baustellen-Audit, ausser es ist die nächste Einheit am
    // GLEICHEN Ort (gemeinsamer Rundgang, Schlüssel tgLocKey) – zwei eigenständige Termine am selben Punkt (z.B. Beratung, dann
    // Audit) bekommen es also; höchstens tg_max_am Audits beginnen vor dem Baustellen-Mittag, weitere ohne Uhrzeit erst danach.
    const ARR=S('tg_arrive_min'),MAXAM=S('tg_max_am');
    const st0=stops[seq[0]-1];
    let t=Math.max(S('tg_day_start')*60-firstDrive-(st0&&st0.type==='P'?ARR:0),nowMinute),drive=0,late=0,cur=start,gKey=null,gPers=0,gDur=0,amN=0;
    for(const n of seq){
      const tr=D[cur][n]/60;drive+=tr;const stp=stops[n-1],tm=time(n);let du=duration(n);const AF=AF0;   // auch fest erfasste Dauer darf gekürzt werden (Nutzer-Entscheid 2026-12-07)
      const isP=stp.type==='P',sameLoc=isP&&!!stp.loc&&stp.loc===gKey;
      // Gemeinsamer Rundgang wie tgSim (Review v3.65 H9): folgt eine Einheit am gleichen Ort DIREKT auf die vorherige, kommt nur die
      // zusätzliche Rundgangdauer dazu (Personen aller Einheiten zusammen). Jeder andere Stopp (z.B. Beratung) beendet den Besuch.
      if(isP&&stp.loc){
        if(sameLoc){const pn=+stp.pers||0;du=Math.max(0,tgMinForCount(gPers+pn)-gDur);gPers+=pn;gDur+=du;}
        else{gKey=stp.loc;gPers=+stp.pers||0;gDur=du;}
      }else gKey=null;
      const arr=isP&&!sameLoc?ARR:0;
      if(isP&&!sameLoc&&tm==null&&amN>=MAXAM&&t+tr+arr<LS)t=Math.max(t,BE-tr-arr);
      let st=t+tr+arr;
      if(tm!=null)st=Math.max(st,tm);
      if(stp.type==='P'){
        // Znüni wie im Tourguide (tgSim): nie darin beginnen; hineinlaufen nur, wenn erlaubt – sonst kürzen (bis AF) oder danach
        if(S('tg_znueni_dur')>0){
          if(st>=ZS&&st<ZE)st=ZE;
          else if(!ZT&&st<ZS&&st+du>ZS){if(st+du-ZS<=AF+0.01)du=ZS-st;else st=ZE;}
        }
        if(S('tg_lunch_dur')>0&&st<BE&&st+du>LS){
          // kleine Kürzung wie im Tourguide möglich; sonst erst nach der Baustellenpause
          if(st<LS&&st+du-LS<=AF){
            if(!sameLoc&&st<LS-0.01)amN++;
            t=LS;cur=n;
            if(tm!=null)late+=Math.max(0,st-tm);
            continue;
          }
          st=Math.max(st,BE);
        }
      }
      if(isP&&!sameLoc&&st<LS-0.01)amN++;
      if(tm!=null)late+=Math.max(0,st-tm);
      t=st+du;cur=n;
    }
    if(end!=null)drive+=D[cur][end]/60;
    return{late,drive,finish:t};
  };
  const better=(a,b)=>a.late<b.late-0.01||
    (Math.abs(a.late-b.late)<0.01&&(a.drive<b.drive-0.01||(Math.abs(a.drive-b.drive)<0.01&&a.finish<b.finish-0.01)));
  const head=firstNode!=null?[firstNode]:[];
  if(rest.length<=8){
    let best=null;
    const rec=(seq,left)=>{
      if(!left.length){const full=head.concat(seq),v=evaluate(full);if(!best||better(v,best.v))best={seq:full,v};return;}
      for(let i=0;i<left.length;i++)rec(seq.concat(left[i]),left.slice(0,i).concat(left.slice(i+1)));
    };
    rec([],rest);
    return{order:best.seq,late:best.v.late,exact:true};
  }
  // Heuristik für grosse Tage: Fixtermine zeitlich sortiert, freie Stopps an der besten Stelle einfügen, dann einzeln verbessern
  const locked=rest.filter(n=>time(n)!=null).sort((a,b)=>time(a)-time(b)||String(stops[a-1].key).localeCompare(String(stops[b-1].key)));
  const flex=rest.filter(n=>time(n)==null);
  let seq=head.concat(locked);
  for(const n of flex){
    let chosen=null,score=null;
    for(let p=head.length;p<=seq.length;p++){const s=seq.slice(0,p).concat(n,seq.slice(p)),v=evaluate(s);if(!score||better(v,score)){chosen=s;score=v;}}
    seq=chosen;
  }
  for(let pass=0;pass<3;pass++){
    let improvement=false,baseline=evaluate(seq);
    for(const n of flex){
      const r2=seq.filter(x=>x!==n);let chosen=null,score=baseline;
      for(let p=head.length;p<=r2.length;p++){const s=r2.slice(0,p).concat(n,r2.slice(p)),v=evaluate(s);if(better(v,score)){chosen=s;score=v;}}
      if(chosen){seq=chosen;baseline=score;improvement=true;}
    }
    if(!improvement)break;
  }
  return{order:seq,late:evaluate(seq).late,exact:false};
}
async function computeMobRoute(opts){
  opts=opts||{};
  if(_mobRouteBusy)return;
  const date=_mobDate,all=mobCurrentDayStops();
  const stops=all.filter(mobGeo),noCoord=all.filter(s=>!mobGeo(s));
  if(!stops.length){_mobRoute=null;renderMobPlan();return;}
  _mobRouteBusy=true;
  try{
    const home=await getHomeCoords();
    // GPS nur, wenn der Standort frisch ist (< 15 min); alter Standort wird nie als aktueller ausgegeben
    const gpsFresh=!!(_mobGPSPos&&_mobGPSTime&&Date.now()-_mobGPSTime<15*60000);
    const startPt=opts.start||(gpsFresh?_mobGPSPos:null)||home;
    const startKind=opts.start?(opts.startKind||'stop'):gpsFresh?'gps':'home';
    const fromLabel=opts.start?('ab '+(opts.startName||'letztem Stopp')):gpsFresh?'ab Standort':'ab Startadresse';
    if(date!==_mobDate)return;
    if(!startPt||!mobGeo(startPt)){_mobRoute=null;_mobNoStart=date;if(!opts.silent||opts.warnNoStart)showToast('Kein GPS und keine Startadresse – bitte Standort oder Startadresse setzen',4000);return;}
    // Punkte: [Start, Stopp1..n, (Heim)]
    _mobNoStart='';
    const pts=[startPt,...stops,...(home?[home]:[])];
    const{D,src,why}=await getDurationMatrix(pts);
    if(date!==_mobDate)return;   // Tag wurde während der Abfrage gewechselt: Ergebnis gehört nicht mehr zur Anzeige
    const end=home?pts.length-1:null,idxs=stops.map((_,i)=>i+1);
    const pinKey=_mobFirstPin[date],pinIdx=pinKey?stops.findIndex(s=>s.key===pinKey):-1;
    let order,late=0,timed=false,exact=true;
    if(stops.some(s=>s.time!=null)){
      // Fixtermine: zeitfensterbewusste Reihenfolge (siehe solveMobTimedRoute – im Modell optimal bis 8 freie Stopps, sonst Heuristik)
      const result=solveMobTimedRoute(D,0,idxs,end,stops,date,pinIdx>=0?pinIdx+1:null);
      order=result.order;late=result.late;timed=true;exact=result.exact;
    }else if(pinIdx>=0){
      const p=pinIdx+1;order=[p,...solveRoute(D,p,idxs.filter(i=>i!==p),end)];
    }else order=solveRoute(D,0,idxs,end);
    const legs=[];let cur=0;
    order.forEach(i=>{legs.push(D[cur][i]);cur=i;});
    const back=end!=null?D[cur][end]:0;
    _mobRoute={date,keys:[...order.map(i=>stops[i-1].key),...noCoord.map(s=>s.key)],
      legs:[...legs,...noCoord.map(()=>null)],back,total:legs.reduce((a,b)=>a+b,0)+back,
      src,why:why||null,late,timed,exact,startKind,startName:opts.startName||null,fromGPS:startKind==='gps',fromLabel,
      start:{lat:+startPt.lat,lng:+startPt.lng},home:home?{lat:+home.lat,lng:+home.lng}:null,homeAddr:startAddr()||'',
      coords:Object.fromEntries(stops.map(s=>[s.key,{lat:+s.lat,lng:+s.lng,name:s.name}])),
      times:Object.fromEntries(all.map(s=>[s.key,s.time??null])),
      durations:Object.fromEntries(all.map(s=>[s.key,+s.dur||0])),
      locs:Object.fromEntries(all.map(s=>[s.key,s.loc||null])),pers:Object.fromEntries(all.map(s=>[s.key,s.pers??null])),rules:mobRulesSig()};
    if(!opts.silent){
      if(late>0.5)showToast('Achtung: Fixtermine voraussichtlich verspätet (ca. '+Math.ceil(late)+' min) – Tagesplan prüfen',5000);
      else if(src==='air')showToast(mobWhyText(why),4000);
      else showToast('✓ Route berechnet: '+fmtDur(_mobRoute.total),2500);
      if(noCoord.length)showToast('⚠ '+noCoord.length+' Stopp(s) ohne Kartenpunkt – ans Ende gestellt, nicht in der Navigation',4000);
    }
  }catch(ex){console.error('Route konnte nicht berechnet werden:',ex);_mobRoute=null;
    if(!opts.silent)showToast('Route konnte nicht berechnet werden',4000);
  }finally{_mobRouteBusy=false;renderMobPlan();}
}
// Prüft einen openrouteservice-Schlüssel mit einer kleinen Fahrzeit-Abfrage (Luzern ↔ Zürich)
async function orsTestKey(key){
  try{
    const r=await fetch('https://api.heigit.org/openrouteservice/v2/matrix/driving-car',{method:'POST',
      headers:{'Authorization':key,'Content-Type':'application/json'},
      body:JSON.stringify({locations:[[8.3093,47.0502],[8.5417,47.3769]],metrics:['duration']})});
    if(r.status===401||r.status===403)return{ok:false,msg:'Schlüssel ungültig (vollständig kopiert?)'};
    if(r.status===429)return{ok:false,msg:'Tageslimit erreicht – morgen nochmals versuchen'};
    if(!r.ok)return{ok:false,msg:'Fehler '+r.status};
    const d=await r.json();const sec=d.durations&&d.durations[0]&&d.durations[0][1];
    if(!sec)return{ok:false,msg:'unerwartete Antwort'};
    return{ok:true,msg:`Luzern → Zürich ≈ ${Math.round(sec/60)} min Fahrzeit`};
  }catch(e){return{ok:false,msg:'keine Verbindung zum Routen-Dienst (api.heigit.org)'};}
}
async function setOrsKey(){
  const v=await askText(`Routen-Schlüssel für echte Fahrzeiten (statt Luftlinie)

So bekommst du ihn (kostenlos, einmalig, ca. 5 Minuten):
1. openrouteservice.org öffnen → «Sign up» → Konto anlegen und E-Mail bestätigen
2. Anmelden → Dashboard → bei «Request a token» Typ «Standard» wählen, Name z.B. «Auditplaner» → CREATE TOKEN
3. Den angezeigten Schlüssel (Key) kopieren und hier einfügen

Er gilt danach für alle Benutzer. Leer lassen = Fahrzeiten nach Luftlinie.`,window._orsKey||'');
  if(v===null)return;
  const key=v.trim();
  if(key){
    showToast('🔎 Schlüssel wird geprüft…',3000);
    const t=await orsTestKey(key);
    if(!t.ok&&!await askConfirm(`⚠ Der Schlüssel funktioniert nicht: ${t.msg}.\n\nTrotzdem speichern?`,{ok:'Trotzdem speichern',cancel:'Abbrechen'}))return;
    if(t.ok)setTimeout(()=>showToast('✓ Schlüssel funktioniert: '+t.msg,4500),50);
  }
  window._orsKey=key;
  try{localStorage.setItem('anliker_ors_key',window._orsKey);}catch(e){}
  saveNow();
  if(!key)showToast('Routen-Schlüssel entfernt – Fahrzeiten nach Luftlinie',3000);
}
function haversine(lat1,lng1,lat2,lng2){const R=6371,dLat=(lat2-lat1)*Math.PI/180,dLng=(lng2-lng1)*Math.PI/180,a=Math.sin(dLat/2)**2+Math.cos(lat1*Math.PI/180)*Math.cos(lat2*Math.PI/180)*Math.sin(dLng/2)**2;return R*2*Math.atan2(Math.sqrt(a),Math.sqrt(1-a));}

let _mobMenuBsId=null,_mobMenuDate=null,_mobMenuBeratId=null;

function openMobPlanMenu(bsId,date){
  const e=data.find(x=>x.id===bsId);if(!e)return;
  _mobMenuBsId=bsId;_mobMenuDate=date;
  document.getElementById('mob-plan-menu-name').textContent=e.name;
  document.getElementById('mob-plan-menu-addr').textContent=e.addr||'';
  document.getElementById('mob-plan-menu-bg').style.display='flex';
}

function mobMoveDay(offset){
  const p=plans.find(x=>x.bsId===_mobMenuBsId&&x.date===_mobMenuDate);
  if(!p)return;
  const d=parseDate(p.date);d.setDate(d.getDate()+offset);
  p.date=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  saveNow();renderMobPlan();
  document.getElementById('mob-plan-menu-bg').style.display='none';
  showToast('📅 Verschoben auf '+fd(p.date),2000);
}

function mobCancelPlan(){
  plans=plans.filter(p=>!(p.bsId===_mobMenuBsId&&p.date===_mobMenuDate));
  saveNow();renderMobPlan();renderAll();
  document.getElementById('mob-plan-menu-bg').style.display='none';
  showToast('✕ Planung abgesagt',2000);
}

function openMobBeratMenu(beratId){
  const p=beratPlan.find(x=>x.id===beratId);if(!p)return;
  const e=data.find(x=>x.id===p.bsId);
  _mobMenuBeratId=beratId;
  document.getElementById('mob-berat-menu-name').textContent=(e?e.name:'')+(p.note?' · '+p.note:'');
  document.getElementById('mob-berat-menu-bg').style.display='flex';
}

function mobBeratMoveDay(offset){
  const p=beratPlan.find(x=>x.id===_mobMenuBeratId);if(!p)return;
  const d=parseDate(p.date);d.setDate(d.getDate()+offset);
  p.date=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  p.kw=dateToKW(p.date);
  saveNow();renderMobPlan();
  document.getElementById('mob-berat-menu-bg').style.display='none';
  showToast('💬 Verschoben auf '+fd(p.date),2000);
}

function mobCancelBerat(){
  beratPlan=beratPlan.filter(x=>x.id!==_mobMenuBeratId);
  saveNow();renderMobPlan();
  document.getElementById('mob-berat-menu-bg').style.display='none';
  showToast('✕ Beratung abgesagt',2000);
}

let _mobMenuPAId=null;
function openMobPAMenu(id){
  const p=personAudits.find(x=>x.id===id);if(!p)return;
  _mobMenuPAId=id;
  document.getElementById('mob-pa-menu-name').textContent='👤 '+p.person+(p.bs?' – '+p.bs:'');
  document.getElementById('mob-pa-menu-bg').style.display='flex';
}
function mobPAMoveDay(offset){
  const p=personAudits.find(x=>x.id===_mobMenuPAId);if(!p)return;
  const d=parseDate(p.date);d.setDate(d.getDate()+offset);
  p.date=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  p.kw=dateToKW(p.date);
  saveNow();renderMobPlan();
  document.getElementById('mob-pa-menu-bg').style.display='none';
  showToast('📅 Verschoben auf '+fd(p.date),2000);
}
function mobCancelPA(){
  const p=personAudits.find(x=>x.id===_mobMenuPAId);
  personAudits=personAudits.filter(x=>x.id!==_mobMenuPAId);
  saveNow();renderMobPlan();renderAuditors();
  document.getElementById('mob-pa-menu-bg').style.display='none';
  showToast('✕ Personen-Audit abgesagt',2000);
  if(p)log('Abgesagt (Personen-Audit)',p.person,'#EF4444',p.auditor||'—');
}

let _mobMenuRPId=null;
function openMobRPMenu(id){
  const r=rapporte.find(x=>x.id===id);if(!r)return;
  _mobMenuRPId=id;
  document.getElementById('mob-rp-menu-name').textContent='📋 '+r.type+(r.time?' · '+r.time+' Uhr':'')+(r.dept?' – '+r.dept:'');
  document.getElementById('mob-rp-menu-bg').style.display='flex';
}
function mobRPMoveDay(offset){
  const r=rapporte.find(x=>x.id===_mobMenuRPId);if(!r)return;
  document.getElementById('mob-rp-menu-bg').style.display='none';
  moveRapportTo(r.id,rpAddDays(r.date,offset));
}
function mobCancelRP(){
  document.getElementById('mob-rp-menu-bg').style.display='none';
  rmRapport(_mobMenuRPId);
}
function mobConfirmBerat(id){
  const p=beratPlan.find(x=>x.id===id);if(!p)return;
  const e=data.find(x=>x.id===p.bsId);if(!e)return;
  if(!e.beratungen)e.beratungen=[];
  e.beratungen.push({id:Date.now()+Math.random(),date:p.date,kw:p.kw||dateToKW(p.date),auditor:p.auditor,note:p.note||''});
  beratPlan=beratPlan.filter(x=>x.id!==id);
  log('Beratung ✓',e.name,'#8B5CF6',p.auditor);
  saveNow();renderMobPlan();
  showToast('💬 Beratung erfasst – '+e.name,2500);
}


function mobSearch(q){
  const res=document.getElementById('mob-search-res');
  if(!q||q.length<2){res.style.display='none';return;}
  const ql=q.toLowerCase();
  const hits=data.filter(e=>e.active&&(e.name.toLowerCase().includes(ql)||(e.addr||'').toLowerCase().includes(ql))).slice(0,5);
  if(hits.length){
    res.innerHTML=hits.map(e=>`<div onclick="mobMapGo(${e.lat},${e.lng},'${e.name.replace(/'/g,'')}');document.getElementById('mob-search').value='';document.getElementById('mob-search-res').style.display='none'"
      style="padding:10px 14px;border-bottom:1px solid var(--bd);cursor:pointer;font-size:13px">
      <div style="font-weight:600">${e.name}</div><div style="font-size:11px;color:var(--tx2)">${e.addr||''}</div>
    </div>`).join('');
    res.style.display='block';
  } else res.style.display='none';
  if(q.length>=3){
    fetch(`https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=${encodeURIComponent(q)}&type=locations&limit=3&sr=4326&lang=de`)
      .then(r=>r.json()).then(d=>{
        if(!d.results)return;
        const extra=d.results.map(r=>`<div onclick="mobMapGo(${+r.attrs.lat||0},${+r.attrs.lon||0},'${mgSafe((r.attrs.label||'').replace(/<[^>]+>/g,''))}');document.getElementById('mob-search').value='';document.getElementById('mob-search-res').style.display='none'"
          style="padding:10px 14px;border-bottom:1px solid var(--bd);cursor:pointer;font-size:13px">
          <div style="font-weight:600;color:var(--blue)">📍 ${mgSafe((r.attrs.label||'').replace(/<[^>]+>/g,''))}</div>
        </div>`).join('');
        const cur=document.getElementById('mob-search-res');
        cur.innerHTML=(hits.length?cur.innerHTML:'')+extra;
        cur.style.display='block';
      }).catch(()=>{});
  }
}

function mobMapGo(lat,lng,label){
  if(_mobMap){_mobMap.setView([lat,lng],15);}
}


function mobQuickAuditFor(id){
  const e=data.find(x=>x.id===id);if(!e)return;
  _mobSelId=id;
  document.getElementById('mob-audit-search').value=e.name;
  document.getElementById('mob-audit-sel').textContent=e.name+' · '+e.addr;
  document.getElementById('mob-audit-sel').style.display='block';
  document.getElementById('mob-audit-date').value=_mobDate;
  document.getElementById('mob-audit-res').style.display='none';
  // Eigener, geplanter Stopp (heute oder früher): Datum und Auditor stehen fest -> nur Zusammenfassung + «Audit bestätigen»
  const audSel=document.getElementById('mob-audit-aud');
  const own=!!currentUser&&auditors.includes(currentUser)&&_mobDate<=today()&&plans.some(p=>p.bsId===id&&p.date===_mobDate&&p.auditor===currentUser);
  if(own)audSel.value=currentUser;
  mobAuditMode(own?'quick':'full');
  document.getElementById('mob-audit-bg').style.display='flex';
}
function mobAuditMode(m){
  const quick=m==='quick',e=data.find(x=>x.id===_mobSelId);
  const sum=document.getElementById('mob-audit-sum');
  if(quick&&e){
    const dt=document.getElementById('mob-audit-date').value,d=parseDate(dt);
    const wd=['So','Mo','Di','Mi','Do','Fr','Sa'][d.getDay()];
    sum.innerHTML=`<div style="font-weight:700">${pspPre(e.psp)}${escH(e.name)}</div><div style="color:var(--tx2);font-size:13px">${escH(e.addr||'')}</div>`+
      `<div style="margin-top:6px">📅 ${dt===today()?'Heute, ':''}${wd} ${d.getDate()}.${d.getMonth()+1}.${d.getFullYear()} · 👤 ${escH(document.getElementById('mob-audit-aud').value)}</div>`;
  }
  sum.style.display=quick&&e?'block':'none';
  document.getElementById('mob-audit-chg').style.display=quick&&e?'block':'none';
  document.getElementById('mob-audit-edit').style.display=quick&&e?'none':'block';
}
function closeMobAudit(){document.getElementById('mob-audit-bg').style.display='none';}

function mobAuditSearch(q){
  const res=document.getElementById('mob-audit-res');
  if(!q){res.style.display='none';return;}
  const hits=data.filter(e=>e.active&&e.name.toLowerCase().includes(q.toLowerCase())).slice(0,6);
  if(!hits.length){res.style.display='none';return;}
  res.innerHTML=hits.map(e=>`<div onclick="mobSelectAuditBS(${e.id})" style="padding:10px 14px;border-bottom:1px solid var(--bd);cursor:pointer">
    <div style="font-size:13px;font-weight:600">${e.name}</div>
    <div style="font-size:11px;color:var(--tx2)">${e.addr||''}</div>
  </div>`).join('');
  res.style.display='block';
}
function mobSelectAuditBS(id){
  const e=data.find(x=>x.id===id);if(!e)return;
  _mobSelId=id;
  document.getElementById('mob-audit-search').value=e.name;
  document.getElementById('mob-audit-sel').textContent=e.name+' · '+e.addr;
  document.getElementById('mob-audit-sel').style.display='block';
  document.getElementById('mob-audit-res').style.display='none';
}
function confirmMobAudit(){
  if(!_mobSelId){showToast('Bitte Baustelle wählen');return;}
  const e=data.find(x=>x.id===_mobSelId);if(!e)return;
  const dt=document.getElementById('mob-audit-date').value;
  const aud=document.getElementById('mob-audit-aud').value;
  if(!dt||!aud){showToast('Datum und Auditor erforderlich');return;}
  undoPoint('Audit erfasst – '+e.name,()=>{renderMobPlan();try{renderAll();}catch(x){}},'✓');   // vor jeder Änderung
  e.lastAudit=dt;e.lastKW=dateToKW(dt);e.auditor=aud;
  if(!e.auditHistory)e.auditHistory=[];
  if(!e.auditHistory.some(h=>h.date===dt))e.auditHistory.push({date:dt,kw:dateToKW(dt),auditor:aud});usageWF('audit:mob');
  const _sid=_mobSelId;
  plans=plans.filter(p=>!(p.bsId===_sid&&p.date<=dt));
  log('Auditiert ✓',e.name,'#10B981',aud);
  closeMobAudit();saveNow();renderMobPlan();
  // Zum nächsten offenen Stopp scrollen (oberste geplante Karte)
  setTimeout(()=>{const nx=document.querySelector('#mob-plan-list [data-stop]');if(nx)nx.scrollIntoView({behavior:'smooth',block:'center'});},50);
}

