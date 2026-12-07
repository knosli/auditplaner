// ═══ QUICK AUDIT ═══
function closeQA(){document.getElementById('qa').style.display='none';qaId=null;}
// ═══ MORE MENU ═══
function toggleMore(ev){
  const m=document.getElementById('more-m');
  const badge=document.getElementById('sb-count-badge');
  if(badge){const n=(window._piCollectBox||[]).length;badge.textContent=n?`(${n})`:'';}
  updateTempWorkersBadge();updateInactBadge();ekRefreshBadge();
  if(getComputedStyle(m).display!=='none'){m.style.display='none';return;}   // CSS-Start = versteckt (style.display ist dann leer)
  // Move menu to body to escape any overflow/z-index stacking context
  if(m.parentElement!==document.body)document.body.appendChild(m);
  const btn=ev?ev.currentTarget:document.getElementById('more-w').querySelector('button');
  if(btn){
    const r=btn.getBoundingClientRect();
    m.style.position='fixed';
    m.style.top=(r.bottom+4)+'px';
    m.style.right=(window.innerWidth-r.right)+'px';
    m.style.left='auto';
    m.style.zIndex='99999';
    m.style.maxHeight=Math.max(200,window.innerHeight-r.bottom-12)+'px';m.style.overflowY='auto';   // kleine Bildschirme / Querformat: scrollen
  }
  m.style.display='block';
}
function toggleDark(){document.body.classList.toggle('dark');localStorage.setItem('audit_dark',document.body.classList.contains('dark')?'1':'0');}
// ═══ PRINT ═══
function openKWPrintDialog(){
  // Populate auditor dropdown
  const audSel=document.getElementById('kw-print-aud');
  audSel.innerHTML='<option value="">Alle Auditoren</option>'+auditors.map(a=>`<option value="${a}">${a}</option>`).join('');
  // Populate KW dropdown (current KW ± 8 weeks)
  const curKW=dateToKW(today());
  const kwSel=document.getElementById('kw-print-kw');
  kwSel.innerHTML='';
  for(let i=-2;i<=10;i++){
    const kw=curKW+i;
    const ks=kwToDate(kw);
    const ke=kwToDate(kw+1);
    const d=parseDate(ks);
    const label=`${kwLabel(kw)} (${d.getDate()}.${d.getMonth()+1}. – ${parseDate(ke).getDate()-1}.${parseDate(ke).getMonth()+1}.)${i===0?' ← aktuell':''}`;
    const opt=document.createElement('option');opt.value=kw;opt.textContent=label;if(i===0)opt.selected=true;
    kwSel.appendChild(opt);
  }
  document.getElementById('kw-print-bg').style.display='flex';
}

function doKWPrint(){
  const aud=document.getElementById('kw-print-aud').value;
  const kw=+document.getElementById('kw-print-kw').value;
  document.getElementById('kw-print-bg').style.display='none';
  const ks=kwToDate(kw);
  const days=['Montag','Dienstag','Mittwoch','Donnerstag','Freitag'];
  const audLabel=aud||'Alle Auditoren';
  const title=`${kwLabel(kw,true)} – ${escH(audLabel)}`;
  document.getElementById('pv-ti').textContent=title;
  document.getElementById('pv-da').textContent=`${parseDate(ks).toLocaleDateString('de-CH',{day:'2-digit',month:'2-digit',year:'numeric'})}`;
  const ts=document.getElementById('pv-ts');if(ts)ts.textContent=new Date().toLocaleString('de-CH',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit'});

  // Build 5-column week view like the calendar
  let cols='';
  for(let di=0;di<5;di++){
    const d=parseDate(ks);d.setDate(d.getDate()+di);
    const ds=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
    let dayP=plans.filter(p=>p.date===ds);
    if(aud)dayP=dayP.filter(p=>p.auditor===aud);
    // Also show completed audits
    let dayAud=data.flatMap(e=>(e.auditHistory||[]).filter(h=>h.date===ds).map(h=>({...h,eName:e.name,eAddr:e.addr,eDept:e.dept})));
    if(aud)dayAud=dayAud.filter(h=>h.auditor===aud);

    const isToday2=ds===today();
    cols+=`<td style="border:1px solid #e5e7eb;padding:0;vertical-align:top;width:20%">
      <div style="background:${isToday2?'#E24B4A':'#1A1D2E'};color:#fff;padding:8px 10px;font-weight:700;font-size:13px">${days[di]}<span style="font-weight:400;font-size:11px;opacity:.8;margin-left:6px">${d.getDate()}.${d.getMonth()+1}.</span></div>
      ${dayAud.map(h=>`<div style="padding:6px 10px;border-bottom:1px solid #e5e7eb;background:#F0FDF4;display:flex;align-items:flex-start;gap:6px">
        <span style="color:#10B981;font-size:13px;flex-shrink:0;margin-top:1px">✓</span>
        <div>
          <div style="font-size:14px;font-weight:600;color:#065F46">${escH(h.eName)}</div>
          <div style="font-size:12px;color:#6B7280">${escH(h.eAddr||'')}</div>
          <div style="font-size:10px;color:#10B981;font-weight:500">${escH(h.auditor||'')}</div>
        </div>
      </div>`).join('')}
      ${dayP.map(p=>{const e=data.find(x=>x.id===p.bsId);return`<div style="padding:6px 10px;border-bottom:1px solid #e5e7eb;display:flex;align-items:flex-start;gap:6px">
        <span style="color:#6366F1;font-size:13px;flex-shrink:0;margin-top:1px">●</span>
        <div>
          <div style="font-size:14px;font-weight:600">${e?(e.type==='werkhof'?'🏠 ':'')+e.name:'⚠ Baustelle gelöscht'}</div>
          <div style="font-size:10px;color:#6B7280">${escH(e?e.addr||'':'')}</div>
          <div style="font-size:10px;color:#6366F1;font-weight:500">${escH(p.auditor||'')}</div>
        </div>
      </div>`;}).join('')}
      ${!dayP.length&&!dayAud.length?'<div style="padding:16px 8px;font-size:11px;color:#D1D5DB;text-align:center;font-style:italic">— frei —</div>':''}
    </td>`;
  }

  document.getElementById('pv-hd').innerHTML='';
  document.getElementById('pv-bd').innerHTML=`<tr style="vertical-align:top">${cols}</tr>`;
  document.getElementById('pv').style.display='block';
}


function openPrintSel(){if(!planned.size)return;let sel=nnSort(data.filter(e=>planned.has(e.id)));document.getElementById('pv-ti').textContent='Route / Ausgewählte Baustellen';document.getElementById('pv-da').textContent=new Date().toLocaleDateString('de-CH',{weekday:'long',year:'numeric',month:'long',day:'numeric'});document.getElementById('pv-hd').innerHTML='<tr><th>#</th><th>Baustelle</th><th>Adresse</th><th>Abteilung</th><th>Auditor</th><th>Notiz</th></tr>';document.getElementById('pv-bd').innerHTML=sel.map((e,i)=>`<tr><td style="color:var(--tx3)">${i+1}</td><td style="font-weight:600">${e.type==='werkhof'?'🏠 ':''}${escH(e.name)}</td><td>${escH(e.addr||'—')}</td><td>${escH(e.dept||'—')}</td><td>${escH(e.auditor||'—')}</td><td style="color:var(--tx3);font-style:italic">${escH(e.note||'')}</td></tr>`).join('');document.getElementById('pv').style.display='block';}
function closePrint(){document.getElementById('pv').style.display='none';}
// ═══ MODAL ═══
function openAudAdmin(){
  renderAudAdminList();
  document.getElementById('aud-admin-bg').style.display='flex';
}
function addAudAdmin(){
  const v=document.getElementById('new-aud-admin').value.trim();
  if(!v||auditors.includes(v)){showToast('Name bereits vorhanden oder leer');return;}
  auditors.push(v);
  document.getElementById('new-aud-admin').value='';
  buildAudSels();renderAudTags();renderAuditors();saveNow();
  renderAudAdminList();
  showToast('✓ Auditor hinzugefügt');
}
// Auditor umbenennen: ALLE Verweise mitziehen (Planungen, Audits, Beratungen, Personen-Audits,
// Ferien, Wunschferien, Ghost-Audits, Log, Farben, Kürzel, Metadaten). Der alte Name wird als
// Login-Alias gespeichert, damit der Supabase-Login (Anzeigename) weiterhin zugeordnet wird.
function doRenameAuditor(oldName,newName){
  newName=(newName||'').trim();
  if(!newName||newName===oldName)return false;
  if(auditors.includes(newName)){showToast('Name bereits vorhanden',2500);return false;}
  let n=0;
  const fix=o=>{
    if(!o||typeof o!=='object')return;
    if(Array.isArray(o)){o.forEach(fix);return;}
    for(const k of Object.keys(o)){
      const v=o[k];
      if(typeof v==='string'&&v===oldName&&(/auditor/i.test(k)||k==='who'||k==='by')){o[k]=newName;n++;}
      else if(v&&typeof v==='object')fix(v);
    }
  };
  [data,plans,beratPlan,personAudits,ferien,ferienWunsch,window._ghostAudits||[],tlog].forEach(fix);
  auditors=auditors.map(a=>a===oldName?newName:a);
  const meta=auditorMeta[oldName]||{};
  meta.loginAliases=[...new Set([...(meta.loginAliases||[]),oldName])];
  delete auditorMeta[oldName];auditorMeta[newName]=meta;
  if(auditorColors[oldName]){auditorColors[newName]=auditorColors[oldName];delete auditorColors[oldName];try{localStorage.setItem('auditorColors',JSON.stringify(auditorColors));}catch(e){}}
  if(AUD_CODES[oldName]){AUD_CODES[newName]=AUD_CODES[oldName];delete AUD_CODES[oldName];saveAudCodes();}
  if(currentUser===oldName){currentUser=newName;try{localStorage.setItem(USER_KEY,newName);}catch(e){}}
  saveAudMeta();
  buildAudSels();renderAudTags();renderAuditors();renderAll();saveNow();
  renderAudAdminList();
  showToast(`✓ Umbenannt: ${oldName} → ${newName} (${n} Einträge angepasst)`,3500);
  return true;
}
function removeAudAdmin(name){
  undoPoint('Auditor «'+name+'» gelöscht (Audits bleiben erhalten)',()=>{renderAudTags();renderAuditors();renderAudAdminList();});
  auditors=auditors.filter(a=>a!==name);
  buildAudSels();renderAudTags();renderAuditors();saveNow();
  renderAudAdminList();
  showToast('🗑 Auditor gelöscht');
}
function saveAudMeta2(name){
  const meta=auditorMeta[name]||{};
  meta.title=document.getElementById('am-title-'+name.replace(/ /g,'_'))?.value||'';
  meta.soll=+document.getElementById('am-soll-'+name.replace(/ /g,'_'))?.value||0;
  meta.qms=+document.getElementById('am-qms-'+name.replace(/ /g,'_'))?.value||0;
  meta.ums=+document.getElementById('am-ums-'+name.replace(/ /g,'_'))?.value||0;
  meta.ams=+document.getElementById('am-ams-'+name.replace(/ /g,'_'))?.value||0;
  const visEl=document.getElementById('am-vis-'+name.replace(/ /g,'_'));
  meta.hidden=visEl?!visEl.checked:false;
  const roleEl=document.getElementById('am-role-'+name.replace(/ /g,'_'));
  const role=roleEl?roleEl.value:'normal';
  meta.secondaryAdmin=role==='secondary';
  delete meta.fullAdmin; // Voll-Admin wird nur noch in der Datenbank vergeben
  const code=document.getElementById('am-code-'+name.replace(/ /g,'_'))?.value||'';
  if(code){AUD_CODES[name]=code.toUpperCase().slice(0,4);saveAudCodes();}
  const col=document.getElementById('am-col-'+name.replace(/ /g,'_'))?.value||'';
  if(col){auditorColors[name]=col;localStorage.setItem('auditorColors',JSON.stringify(auditorColors));}
  // Tourguide: Startadresse + Abteilungs-Präferenzen
  const id_=name.replace(/ /g,'_');
  const homeV=(document.getElementById('am-home-'+id_)?.value||'').trim();
  if(homeV!==(meta.home||'')){meta.home=homeV;meta.homeLat=null;meta.homeLng=null;if(homeV)tgGeocodeHome(name,homeV);}
  const chips=[...document.querySelectorAll('#am-depts-'+id_+' span[data-d]')];
  {const rk=+(document.getElementById('am-region-'+id_)?.value||0);if(rk>0)meta.regionKm=rk;else delete meta.regionKm;
   const rp=(document.getElementById('am-regplace-'+id_)?.value||'').trim();
   if(rp!==(meta.regionPlace||'')){if(rp){meta.regionPlace=rp;meta.regionLat=null;meta.regionLng=null;tgGeocodeRegion(name,rp);}else{delete meta.regionPlace;delete meta.regionLat;delete meta.regionLng;}}}
  if(chips.length){meta.prefDepts=chips.filter(x=>x.dataset.st==='pref').map(x=>x.dataset.d);meta.exclDepts=chips.filter(x=>x.dataset.st==='excl').map(x=>x.dataset.d);}
  auditorMeta[name]=meta;
  saveAudMeta();
  const newName=(document.getElementById('am-name-'+name.replace(/ /g,'_'))?.value||'').trim();
  if(newName&&newName!==name){doRenameAuditor(name,newName);return;}
  renderAuditors();
  showToast('✓ Gespeichert',1500);
}
function renderAudAdminList(){
  const el=document.getElementById('aud-admin-list');if(!el)return;
  el.innerHTML=auditors.map(a=>{
    const meta=auditorMeta[a]||{};
    const col=aC(a);
    const code=AUD_CODES[a]||a.split(' ').map(w=>w[0]).join('').toUpperCase().slice(0,2);
    const id=a.replace(/ /g,'_');
    return`<div style="border:1px solid var(--bd);border-radius:10px;padding:14px;margin-bottom:10px;background:var(--sf2)">
      <div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:10px">
        <div style="display:flex;align-items:center;gap:8px">
          <div style="width:32px;height:32px;border-radius:50%;background:${col};display:flex;align-items:center;justify-content:center;font-size:${code.length>3?9:12}px;font-weight:700;color:#fff">${code}</div>
          <span style="font-size:13px;font-weight:600;color:var(--tx)">${a}</span>
        </div>
        <button onclick="removeAudAdmin('${a}')" style="background:none;border:none;cursor:pointer;color:#EF4444;font-size:13px">🗑</button>
      </div>
      <div style="display:grid;grid-template-columns:1.4fr 1.2fr .6fr .6fr;gap:8px;margin-bottom:8px">
        <div><label style="font-size:10px;color:var(--tx2);display:block;margin-bottom:2px">Name</label>
          <input id="am-name-${id}" value="${a.replace(/"/g,'&quot;')}" style="width:100%;padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:11px;font-weight:600"></div>
        <div><label style="font-size:10px;color:var(--tx2);display:block;margin-bottom:2px">Stellenbezeichnung</label>
          <input id="am-title-${id}" value="${meta.title||''}" placeholder="z.B. Leitender Auditor" style="width:100%;padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:11px"></div>
        <div><label style="font-size:10px;color:var(--tx2);display:block;margin-bottom:2px">Kürzel</label>
          <input id="am-code-${id}" value="${code}" maxlength="4" style="width:100%;padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:11px;text-transform:uppercase"></div>
        <div><label style="font-size:10px;color:var(--tx2);display:block;margin-bottom:2px">Farbe</label>
          <input id="am-col-${id}" type="color" value="${col}" style="width:100%;height:30px;border:1px solid var(--bd);border-radius:5px;padding:2px;cursor:pointer;background:var(--sf)"></div>
      </div>
      <div style="display:grid;grid-template-columns:1fr 1fr 1fr 1fr;gap:8px;margin-bottom:10px">
        <div><label style="font-size:10px;color:var(--tx2);display:block;margin-bottom:2px">Soll-Audits/Jahr</label>
          <input id="am-soll-${id}" type="number" value="${meta.soll||''}" placeholder="120" min="0" style="width:100%;padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:11px"></div>
        <div><label style="font-size:10px;color:var(--tx2);display:block;margin-bottom:2px">QMS %</label>
          <input id="am-qms-${id}" type="number" value="${meta.qms||''}" placeholder="40" min="0" max="100" style="width:100%;padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:11px"></div>
        <div><label style="font-size:10px;color:var(--tx2);display:block;margin-bottom:2px">UMS %</label>
          <input id="am-ums-${id}" type="number" value="${meta.ums||''}" placeholder="40" min="0" max="100" style="width:100%;padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:11px"></div>
        <div><label style="font-size:10px;color:var(--tx2);display:block;margin-bottom:2px">AMS %</label>
          <input id="am-ams-${id}" type="number" value="${meta.ams||''}" placeholder="20" min="0" max="100" style="width:100%;padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:11px"></div>
      </div>
      <div style="display:flex;flex-direction:column;gap:8px;margin-bottom:8px">
        <label style="display:flex;align-items:center;gap:6px;font-size:12px;color:var(--tx);cursor:pointer">
          <input type="checkbox" id="am-vis-${id}" ${(auditorMeta[a]||{}).hidden?'':'checked'} style="width:14px;height:14px;cursor:pointer">
          Karte im Auditoren-Tab anzeigen
        </label>
        <div>
          <label style="font-size:10px;color:var(--tx2);display:block;margin-bottom:4px">Berechtigungsstufe</label>
          <select id="am-role-${id}" style="width:100%;padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:12px">
            <option value="normal" ${!(auditorMeta[a]||{}).secondaryAdmin?'selected':''}>⚪ Normal</option>
            <option value="secondary" ${(auditorMeta[a]||{}).secondaryAdmin?'selected':''}>🔵 Sekundär-Admin (Statistiken)</option>
          </select>
          <div style="font-size:10px;color:var(--tx3);margin-top:3px">🔴 Voll-Admin wird in der Datenbank vergeben: Admin → Anleitung & SQL → Abschnitt 7</div>
        </div>
      </div>
      <div style="border-top:1px solid var(--bd);padding-top:10px;margin-bottom:10px">
        <div style="font-size:11px;font-weight:700;color:var(--tx);margin-bottom:6px"><i class="ti ti-compass" style="color:var(--blue)"></i> Tourguide</div>
        <label style="font-size:10px;color:var(--tx2);display:block;margin-bottom:2px">Startadresse (Rundtour ab/bis hier)</label>
        <input id="am-home-${id}" value="${escH(meta.home||'')}" placeholder="Strasse Nr, PLZ Ort" style="width:100%;padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:12px;margin-bottom:8px">
        <label style="font-size:10px;color:var(--tx2);display:block;margin-bottom:2px">Hauptregion <span style="color:var(--tx3)">(leer = keine) – Baustellen darin schlägt der Tourguide zuerst vor</span></label>
        <div style="display:flex;align-items:center;gap:6px;margin-bottom:8px;flex-wrap:wrap"><input id="am-region-${id}" type="number" min="0" max="200" step="5" value="${meta.regionKm||''}" placeholder="z.B. 30" style="width:80px;padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:12px"><span style="font-size:12px;color:var(--tx2)">km um</span><input id="am-regplace-${id}" value="${escH(meta.regionPlace||'')}" placeholder="Ort (leer = Startadresse)" style="flex:1;min-width:140px;padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:12px">${meta.regionKm>0?`<span style="font-size:11px;color:var(--tx3)">· ${data.filter(e=>e.active&&tgInRegion(a,e)).length} aktive Baustellen darin</span>`:''}</div>
        <label style="font-size:10px;color:var(--tx2);display:block;margin-bottom:4px">Abteilungen – antippen zum Wechseln: neutral → <b style="color:#10B981">★ bevorzugt</b> → <b style="color:#EF4444">⛔ ausgeschlossen</b></label>
        <div id="am-depts-${id}" style="display:flex;flex-wrap:wrap;gap:4px">${getAllDepts().map(d=>{const st=(meta.prefDepts||[]).includes(d)?'pref':(meta.exclDepts||[]).includes(d)?'excl':'';return`<span data-d="${escH(d)}" data-st="${st}" onclick="tgCycleDept(this)" style="${tgChipStyle(st)}">${tgChipLbl(st)}${escH(d)}</span>`;}).join('')}</div>
      </div>
      <button onclick="saveAudMeta2('${a}')" style="width:100%;padding:7px;border-radius:var(--rs);border:none;background:var(--blue);color:#fff;cursor:pointer;font-size:12px;font-weight:600">✓ Speichern</button>
    </div>`;
  }).join('');
}

function openAdd(){editId=null;linkFormRefresh(null);{const c=document.getElementById('f-noaudit');if(c)c.checked=false;}FV_DAYS.forEach((_,i)=>{const c=document.getElementById('f-fv-'+i);if(c)c.checked=false;});{const t=document.getElementById('f-fv-time');if(t)t.value='';}{const k=document.getElementById('m-to-kd');if(k)k.style.display='none';}window._newSitePersonal=null;window._pendingLat=null;window._pendingLng=null;{const z=document.getElementById('f-zb');if(z)z.value='';}{const la=document.getElementById('f-lat'),ln=document.getElementById('f-lng');if(la)la.value='';if(ln)ln.value='';}document.getElementById('m-title').textContent='Neue Baustelle';document.getElementById('form-s').style.display='block';(document.getElementById('imp-s')||{style:{},classList:{remove(){}}}).style.display='none';(document.getElementById('json-s')||{style:{},classList:{remove(){}}}).style.display='none';document.getElementById('m-save').style.display='';['f-name','f-addr','f-psp','f-sap','f-prv','f-bc','f-note'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});fillFDept('');setDefaultRhythm('baustelle');document.getElementById('f-last').value='';document.getElementById('f-type').value='baustelle';document.getElementById('addr-suggestions').style.display='none';const hint=document.getElementById('f-addr-hint');if(hint)hint.textContent='';document.getElementById('mbg').classList.add('open');}
function openEdit(id){
  {const k=document.getElementById('m-to-kd');if(k)k.style.display=document.body.classList.contains('admin-mode')?'':'none';}
  // Reset manual marker
  const latEl=document.getElementById('f-lat');
  const lngEl=document.getElementById('f-lng');
  if(latEl)latEl.value='';
  if(lngEl)lngEl.value='';
  document.getElementById('f-addr-hint').textContent='';
  const e=data.find(x=>x.id===id);if(!e)return;
  linkFormRefresh(id);
  editId=id;window._pendingLat=null;window._pendingLng=null;
  document.getElementById('m-title').textContent='Bearbeiten';
  document.getElementById('form-s').style.display='block';
  (document.getElementById('imp-s')||{style:{},classList:{remove(){}}}).style.display='none';
  (document.getElementById('json-s')||{style:{},classList:{remove(){}}}).style.display='none';
  document.getElementById('m-save').style.display='';
  document.getElementById('f-name').value=e.name||'';
  document.getElementById('f-addr').value=e.addr||'';
  document.getElementById('f-psp').value=e.psp||'';
  const fsap=document.getElementById('f-sap');if(fsap)fsap.value=e.sap||'';
  document.getElementById('f-prv').value=e.prv||'';
  document.getElementById('f-bc').value=e.bc||'';
  fillFDept(e.dept||'');
  document.getElementById('f-rh').value=e.rhythm||28;
  document.getElementById('f-zb').value=e.zeitbedarf||'';
  FV_DAYS.forEach((_,i)=>{const c=document.getElementById('f-fv-'+i);if(c)c.checked=!!(e.fixVisit&&(e.fixVisit.days||[]).includes(i));});
  {const t=document.getElementById('f-fv-time');if(t)t.value=(e.fixVisit&&e.fixVisit.time)||'';}
  {const c=document.getElementById('f-noaudit');if(c)c.checked=!!e.noAudit;}
  document.getElementById('f-last').value=e.lastAudit||'';
  document.getElementById('f-note').value=e.note||'';
  document.getElementById('f-type').value=e.type||'baustelle';
  const sug=document.getElementById('addr-suggestions');if(sug)sug.style.display='none';
  const hint=document.getElementById('f-addr-hint');if(hint)hint.textContent='';
  document.getElementById('mbg').classList.add('open');
}
function closeModal(){document.getElementById('mbg').classList.remove('open');editId=null;window._newSitePersonal=null;}
async function saveEntry(){
  const name=document.getElementById('f-name').value.trim(),addr=document.getElementById('f-addr').value.trim();
  const manLat=parseFloat(document.getElementById('f-lat')?.value||0);
  const manLng=parseFloat(document.getElementById('f-lng')?.value||0);
  if(!name||(!addr&&!manLat)){showToast('Name und Adresse (oder Marker-Position) erforderlich');return;}
  const btn=document.getElementById('m-save');btn.textContent='…';btn.disabled=true;
  const dept=document.getElementById('f-dept').value,type=document.getElementById('f-type').value;
  let lat=null,lng=null;
  // Manual marker coords have highest priority
  if(manLat&&manLng){
    lat=manLat;lng=manLng;
  } else if(window._pendingLat&&window._pendingLng){
    lat=window._pendingLat;lng=window._pendingLng;
    window._pendingLat=null;window._pendingLng=null;
  } else if(editId&&(()=>{const o=data.find(e=>e.id===editId);return o&&o.lat&&o.lng&&(o.addr||'').trim()===addr;})()){
    // Bearbeiten ohne Adressänderung: Kartenpunkt bleibt (sonst springt er, wenn die Adresssuche diesmal anders trifft)
    const o=data.find(e=>e.id===editId);lat=o.lat;lng=o.lng;
  } else {
    // Try PLZ-based fast geocode first
    const gFast=geocode(addr,dept);if(gFast){lat=gFast.lat;lng=gFast.lng;}
    // Then try Swisstopo for precision
    try{const gPrecise=await nominatimGeocode(addr);if(gPrecise){lat=gPrecise.lat;lng=gPrecise.lng;}}catch(ex){}
  }
  btn.textContent='Speichern';btn.disabled=false;
  let rh=+document.getElementById('f-rh').value;if(type==='werkhof'&&rh===S('rh_baustelle'))rh=S('rh_werkhof');
  const _zb=+document.getElementById('f-zb').value||0;
  const _fvT=(document.getElementById('f-fv-time')||{}).value||'',_fvD=FV_DAYS.map((_,i)=>i).filter(i=>document.getElementById('f-fv-'+i)?.checked);
  const entry={id:editId||Date.now(),name,addr,zeitbedarf:_zb>0?_zb:undefined,fixVisit:_fvT?{days:_fvD,time:_fvT}:undefined,noAudit:document.getElementById('f-noaudit')?.checked||undefined,psp:document.getElementById('f-psp').value.trim(),sap:name,prv:document.getElementById('f-prv').value.trim(),bc:document.getElementById('f-bc').value.trim(),dept,rhythm:rh,type,lastAudit:document.getElementById('f-last').value||null,lastKW:null,note:document.getElementById('f-note').value.trim(),auditor:editId?data.find(e=>e.id===editId)?.auditor:null,active:true,paused:false,auditHistory:[],plannedKW:[],lat,lng};
  if(entry.noAudit)entry.excludeFromPersonalReview=undefined;   // «Kein Audit» deckt den Import-Ausschluss mit ab
  if(editId){const old=data.find(e=>e.id===editId);if(old){entry.active=old.active!==false;entry.lastKW=old.lastKW??null;entry.auditor=old.auditor;entry.paused=old.paused;entry.pauseReason=old.pauseReason;entry.auditHistory=old.auditHistory||[];entry.plannedKW=old.plannedKW||[];}data[data.findIndex(e=>e.id===editId)]={...old,...entry};}
  else{entry.createdAt=today();data.push(entry);if(window._newSitePersonal)piApplyNewSite(entry);}
  log(editId?'Bearbeitet':'Hinzugefügt',name,editId?'#F59E0B':'#3B82F6','');
  const _lk=+((document.getElementById('f-link-sel')||{}).value||0),_isNew=!editId;
  if(_lk&&_lk!==entry.id)linkSites(entry.id,_lk);
  closeModal();renderAll();buildCalBS();buildDF();if(entry.lat)selEntry(entry.id);saveNow();
  // neue Baustelle am selben Ort wie eine bestehende: Verknüpfen anbieten (gemeinsam auditieren)
  const _e=data.find(x=>x.id===entry.id);
  if(_isNew&&!_lk&&_e&&_e.lat){
    const same=data.filter(x=>x.id!==_e.id&&x.active!==false&&x.lat&&x.type!=='werkhof'&&Math.abs(x.lat-_e.lat)<0.0008&&Math.abs(x.lng-_e.lng)<0.0011&&!(_e.linkGroup&&x.linkGroup===_e.linkGroup));
    for(const x of same){
      if(await askConfirm(`Am selben Ort gibt es schon «${x.name}»${x.dept?' ('+x.dept+')':''}.\n\nBeide gemeinsam auditieren (verknüpfen)? Dann werden sie immer zusammen fällig und zusammen geplant.`,{ok:'🔗 Verknüpfen'})){linkSites(_e.id,x.id);saveNow();renderAll();selEntry(_e.id);}
    }
  }
}
// ═══ ONBOARDING GUIDE ═══
const GUIDE_KEY='anliker_guide_seen';
let _guideStep=0;
const GUIDE_STEPS=[
  {icon:'👋',title:'Willkommen beim Audit Planer!',text:'<p style="font-size:14px;color:var(--tx2);line-height:1.8;margin-bottom:20px">Der <strong>Anliker Audit Planer</strong> hilft dem Audit-Team, Baustellenaudits und Personen-Audits zu planen, erfassen und überwachen – für alle Auditoren gemeinsam und in Echtzeit.</p><div style="padding:12px 16px;background:#EFF6FF;border-radius:10px;font-size:13px;color:#1D4ED8;line-height:1.6">💡 Diese Anleitung ist jederzeit über den <strong>❓</strong> Button oben rechts abrufbar.</div>'},
  {icon:'🏗️',title:'Neue Baustelle erfassen',menuHint:'Button: + Neu',text:'<div style="display:flex;flex-direction:column;gap:14px"><div style="padding:14px;background:var(--sf2);border-radius:10px"><div style="font-weight:700;font-size:13px;margin-bottom:10px">So findest du den Button:</div><div style="background:#1A1D2E;border-radius:8px;padding:8px 12px;display:flex;align-items:center;gap:6px"><span style="padding:5px 10px;background:#10B981;border-radius:6px;font-size:12px;font-weight:600;color:#fff">✦ Neu</span><span style="color:rgba(255,255,255,.4);font-size:12px">← oben im Header</span></div></div><div style="padding:14px;background:#FEF3C7;border-radius:10px;border-left:3px solid #F59E0B"><div style="font-weight:700;font-size:13px;margin-bottom:8px;color:#92400E">⚠️ Wichtig: Korrekte Adresse</div><div style="font-size:12px;color:#92400E;line-height:1.7">Die Adresse wird für Kartenpositionierung und Google Maps verwendet.<br><br><span style="background:#fff;border-radius:4px;padding:2px 6px">✓ Richtig:</span> <strong>«Bahnhofstrasse 12, 6000 Luzern»</strong><br><span style="background:#fff;border-radius:4px;padding:2px 6px">✗ Falsch:</span> «Bahnhofstrasse» oder «12-14»<br><br>Falls keine genaue Adresse bekannt: <strong>nächste Nachbaradresse</strong> verwenden.</div></div><div style="padding:10px 14px;background:var(--sf2);border-radius:8px;font-size:12px;color:var(--tx2)">💡 PSP, PrV und BC sind wichtig für Suche und Übersicht.</div></div>'},
  {icon:'🗺️',title:'Karte – Ampelsystem & Zeichen',menuHint:'Reiter: Karte',text:(function(){var r=[['#EF4444','🔴 Überfällig','länger über dem Rhythmus (bei 4 Wochen &gt;10 Tage)'],['#F97316','🟠 Fällig','Rhythmus erreicht (bei 4 Wochen 0–10 Tage darüber)'],['#EAB308','🟡 Bald fällig','kurz vor Fälligkeit (bei 4 Wochen ≤10 Tage)'],['#10B981','🟢 OK','noch genug Zeit bis zur Fälligkeit'],['#6366F1','🔵 Geplant','Audit-Termin vorhanden'],['#8B5CF6','🟣 Beratung','Beratungstermin geplant'],['#7C3AED','★ Neu','Noch nie auditiert'],['#94A3B8','⏸ Pausiert','Rhythmus unterbrochen'],['#6B7280','◼ Inaktiv','Baustelle abgeschlossen'],['#EA580C','🏠 Werkhof','Werkhof-Standort'],['#7C3AED','◆ GU','Generalunternehmung']];return '<p style="font-size:12px;color:var(--tx2);margin-bottom:8px">Jede Baustelle hat einen <strong>Audit-Rhythmus</strong> (Standard: 4 Wochen):</p><div style="display:flex;flex-direction:column;gap:4px">'+r.map(function(x){return '<div style="display:flex;align-items:center;gap:10px;padding:5px 8px;background:var(--sf2);border-radius:6px"><div style="width:12px;height:12px;border-radius:50%;background:'+x[0]+';flex-shrink:0"></div><div style="font-weight:600;font-size:11px;min-width:100px">'+x[1]+'</div><div style="font-size:11px;color:var(--tx2)">'+x[2]+'</div></div>';}).join('')+'</div>';})()},
  {icon:'🔍',title:'Filter & Suche',menuHint:'Filter oben links',text:'<div style="display:flex;flex-direction:column;gap:12px"><div style="padding:14px;background:var(--sf2);border-radius:10px"><div style="font-weight:700;font-size:13px;margin-bottom:8px">📂 Abteilungs-Filter</div><div style="font-size:13px;color:var(--tx2);line-height:1.6">Dropdown direkt unter dem Header (oben links) → Abteilung wählen → Karte und Liste zeigen nur diese Abteilung. Kombinierbar mit Statusfilter.</div></div><div style="padding:14px;background:var(--sf2);border-radius:10px"><div style="font-weight:700;font-size:13px;margin-bottom:8px">🚦 Status-Filter</div><div style="font-size:13px;color:var(--tx2);line-height:1.6">Zweites Dropdown oben links → Überfällig / Fällig / OK etc. → kombinierbar mit Abteilungs-Filter.</div></div><div style="padding:14px;background:var(--sf2);border-radius:10px"><div style="font-weight:700;font-size:13px;margin-bottom:6px">🔎 Suche</div><div style="font-size:13px;color:var(--tx2)">Suchfeld oben links – sucht in Name, Adresse, PSP, PrV, BC. Bei aktiver Suche auch pausierte und inaktive Baustellen sichtbar.</div></div></div>'},
  {icon:'📋',title:'Detail-Panel – Buttons erklärt',menuHint:'Klick auf Baustelle',text:(function(){var b=[['#6366F1','📅 Planen','Audit planen (KW oder Datum, optional mit Uhrzeit)'],['#8B5CF6','💬 Beratung','Beratung planen – immer mit Datum und Uhrzeit'],['#3B82F6','✏️ Bearbeiten','Baustellen-Daten und Notiz bearbeiten'],['#94A3B8','⏸ Pausieren','Baustelle pausieren (optional bis KW)'],['#6B7280','Inaktiv','Als abgeschlossen markieren']];return '<p style="font-size:12px;color:var(--tx2);margin-bottom:8px">Baustelle anklicken → Detail-Panel öffnet sich rechts:</p><div style="display:flex;flex-direction:column;gap:6px">'+b.map(function(x){return '<div style="display:flex;align-items:center;gap:10px;padding:7px 10px;background:var(--sf2);border-radius:8px"><span style="padding:3px 8px;background:'+x[0]+';color:#fff;border-radius:5px;font-size:11px;font-weight:600;white-space:nowrap">'+x[1]+'</span><span style="font-size:12px;color:var(--tx2)">'+x[2]+'</span></div>';}).join('')+'</div><div style="padding:8px 12px;background:#FEF3C7;border-radius:8px;font-size:11px;color:#92400E;margin-top:6px">⚠️ Erledigte Audits und Beratungen werden in der Handy-Ansicht oder in der KW-Planung bestätigt.</div>';})()},
  {icon:'📅',title:'KW-Planung',menuHint:'Reiter: KW-Planung',text:'<div style="display:flex;flex-direction:column;gap:12px"><div style="padding:14px;background:var(--sf2);border-radius:10px"><div style="font-weight:700;font-size:13px;margin-bottom:6px">📋 Wochenübersicht</div><div style="font-size:13px;color:var(--tx2);line-height:1.6">Mo–Fr mit allen geplanten Audits. <span style="background:#F0FDF4;color:#065F46;padding:1px 5px;border-radius:3px;font-size:11px">✓ Grün = erledigt</span> Auditor-Badge in seiner Farbe = geplant. BC des Baustellenleiters wird angezeigt.</div></div><div style="padding:14px;background:var(--sf2);border-radius:10px"><div style="font-weight:700;font-size:13px;margin-bottom:6px">↔️ Termine verschieben</div><div style="font-size:13px;color:var(--tx2)">Auf geplanten Eintrag klicken → Tages-Buttons Mo/Di/Mi/Do/Fr → Termin verschiebt. ← → für andere Woche.</div></div><div style="padding:14px;background:var(--sf2);border-radius:10px"><div style="font-weight:700;font-size:13px;margin-bottom:6px">📧 Outlook & 🖨️ Drucken</div><div style="font-size:13px;color:var(--tx2)">Buttons neben «Heute» → Auditor + KW wählen → .ics Export für Outlook (07:00–17:00) oder PDF-Druck.</div></div></div>'},
  {icon:'🧑',title:'Personen-Audits',menuHint:'Reiter: Personen-Audits',text:'<div style="display:flex;flex-direction:column;gap:12px"><div style="padding:10px 14px;background:#FEF3C7;border-radius:8px;border-left:3px solid #F59E0B;font-size:12px;color:#92400E"><strong>📌 Wichtig:</strong> Import aller Mitarbeitenden per <strong>Juli 2026</strong>. Neue ab diesem Datum müssen <strong>manuell erfasst</strong> werden: Register-Tab → «+ Hinzufügen».</div><div style="padding:14px;background:var(--sf2);border-radius:10px"><div style="font-weight:700;font-size:13px;margin-bottom:8px">✅ Personen-Audit erfassen</div><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;font-size:12px;color:var(--tx2);margin-bottom:6px"><span style="padding:3px 8px;background:var(--sf);border:1px solid var(--bd);border-radius:4px">Person suchen</span><span>→</span><span style="padding:3px 8px;background:var(--sf);border:1px solid var(--bd);border-radius:4px">Datum + Auditor</span><span>→</span><span style="padding:3px 8px;background:#7C3AED;color:#fff;border-radius:4px">Erfassen</span></div><div style="font-size:11px;color:var(--tx3)">Suche nach Name oder Personalnummer. Optional: PSP, Baustelle, Notiz.</div></div><div style="padding:14px;background:var(--sf2);border-radius:10px"><div style="font-weight:700;font-size:13px;margin-bottom:6px">👥 Register & 📊 Jahresmatrix</div><div style="font-size:13px;color:var(--tx2);line-height:1.6"><strong>Register:</strong> Alle Personen – Spezialität (Bodenbeläge / Brandschutz / Asbest) direkt editierbar.<br><strong>Jahresmatrix:</strong> KW1–52 pro Person, filterbar nach Firma, Abteilung, Spezialität, Ort.</div></div></div>'},
  {icon:'📊',title:'Jahresübersicht',menuHint:'Reiter: Übersicht',text:'<div style="display:flex;flex-direction:column;gap:12px"><div style="padding:14px;background:var(--sf2);border-radius:10px"><div style="font-weight:700;font-size:13px;margin-bottom:6px">📊 Tabellarische Jahresübersicht</div><div style="font-size:13px;color:var(--tx2);line-height:1.6">Alle Baustellen mit KW1–52 Spalten – wann welcher Auditor auditiert hat. Filterbar nach Jahr und Abteilung.</div></div><div style="padding:10px 14px;background:var(--sf2);border-radius:8px;font-size:12px;color:var(--tx2)"><strong>Admin:</strong> «Excel Export» erstellt Jahresbericht als Excel (Jahresübersicht + Baustellen-Liste).</div><div style="padding:10px 14px;background:#EFF6FF;border-radius:8px;font-size:12px;color:#1D4ED8">💡 Dient als Archiv und Nachweis – ideal für Jahresberichte und Controlling.</div></div>'}
];

function openGuide(force=false){
  _guideStep=0;
  renderGuideStep();
  document.getElementById('guide-bg').style.display='flex';
}
function closeGuide(){
  document.getElementById('guide-bg').style.display='none';
  localStorage.setItem(GUIDE_KEY,'1');
}
function guideStep(dir){
  _guideStep=Math.max(0,Math.min(GUIDE_STEPS.length-1,_guideStep+dir));
  renderGuideStep();
}
function renderGuideStep(){
  const s=GUIDE_STEPS[_guideStep];
  const total=GUIDE_STEPS.length;
  document.getElementById('guide-step-lbl').textContent=`Schritt ${_guideStep+1} von ${total}`;
  document.getElementById('guide-progress').style.width=`${(_guideStep+1)/total*100}%`;
  document.getElementById('guide-content').innerHTML=
    '<div style="text-align:center;font-size:36px;margin-bottom:8px">'+s.icon+'</div>'+
    (s.menuHint?'<div style="text-align:center;margin-bottom:10px"><span style="padding:3px 12px;background:var(--blue);color:#fff;border-radius:20px;font-size:11px;font-weight:600">'+s.menuHint+'</span></div>':'')+
    '<h3 style="font-size:16px;font-weight:700;color:var(--tx);text-align:center;margin-bottom:16px">'+s.title+'</h3>'+
    s.text;
  document.getElementById('guide-dots').innerHTML=GUIDE_STEPS.map((_,i)=>
    `<div style="width:8px;height:8px;border-radius:50%;background:${i===_guideStep?'var(--blue)':'var(--bd)'}"></div>`).join('');
  document.getElementById('guide-back').style.visibility=_guideStep===0?'hidden':'visible';
  const nextBtn=document.getElementById('guide-next');
  if(_guideStep===total-1){nextBtn.textContent='✓ Fertig';nextBtn.onclick=closeGuide;}
  else{nextBtn.textContent='Weiter →';nextBtn.onclick=()=>guideStep(1);}
}


// ═══ ARBEITSLISTE «DIESE WOCHE KLÄREN» ═══
// Sammelt, was in dieser und der nächsten KW eine Entscheidung braucht; jeder Eintrag führt zur passenden Aktion.
// Nicht-Admins sehen nur ihre eigenen Termin-Konflikte; Einsatzlisten nur für Admins.
function weekTodoItems(){
  const admin=document.body.classList.contains('admin-mode'),cur=dateToKW(today());
  const ws=kwToDate(cur),we=kwToDate(cur+2),inRange=ds=>ds&&ds>=ws&&ds<we;
  const planned=new Set(plans.filter(p=>inRange(p.date)).map(p=>p.bsId));
  const out=[];
  // 1. Rote Baustellen ohne Planung in dieser/nächster Woche
  data.filter(e=>e.active&&!e.noAudit&&e.type!=='werkhof'&&status(e)==='overdue'&&!planned.has(e.id))
    .sort((a,b)=>dl(a)-dl(b)).forEach(e=>out.push({grp:'red',txt:bsLabel(e)+` <span style="color:var(--tx3)">· ${-dl(e)} Tage überfällig</span>`,act:`weekTodoGo('site',${e.id})`,btn:'Anzeigen / planen'}));
  // 2. Fällige Baustellen ohne Kartenpunkt (Tourguide und Route können sie nicht rechnen)
  data.filter(e=>e.active&&!e.noAudit&&['overdue','due'].includes(status(e))&&!(+e.lat&&+e.lng))
    .forEach(e=>out.push({grp:'geo',txt:bsLabel(e)+(e.addr?` <span style="color:var(--tx3)">· ${escH(e.addr)}</span>`:' <span style="color:var(--tx3)">· keine Adresse</span>'),act:`weekTodoGo('edit',${e.id})`,btn:'Bearbeiten'}));
  // 3. Einsatzlisten der aktuellen KW fehlen (nur Admin)
  if(admin&&typeof ekState==='function'){const st=ekState();st.missing.forEach(r=>out.push({grp:'ek',txt:`Einsatzliste KW ${st.cur.kw} fehlt: <b>${escH(r.q)}</b>`,act:`weekTodoGo('ek')`,btn:'Einsatzlisten-Kontrolle'}));}
  // 4. Fixtermine, die sich am selben Tag überschneiden (Planungen mit Uhrzeit, Beratungen, Rapporte)
  const auds=admin?auditors:[currentUser].filter(Boolean);
  for(let i=0;i<14;i++){const ds=rpAddDays(ws,i);if(!inRange(ds))continue;
    auds.forEach(a=>{
      const items=[];
      plans.filter(p=>p.date===ds&&p.auditor===a).forEach(p=>{const e=data.find(x=>x.id===p.bsId);const t=planTimeMin(p)??(e?fvTime(e):null);if(t!=null&&e)items.push({t,d:tgAuditMin(e),l:e.name});});
      beratPlan.filter(p=>p.date===ds&&p.auditor===a&&planTimeMin(p)!=null).forEach(p=>{const e=data.find(x=>x.id===p.bsId);items.push({t:planTimeMin(p),d:S('tg_fixed_berat'),l:'Beratung '+(e?e.name:'')});});
      rapporte.filter(r=>r.date===ds&&(r.auditor===a||(r.auditors||[]).includes(a))&&planTimeMin(r)!=null).forEach(r=>items.push({t:planTimeMin(r),d:+r.dur||60,l:r.type||'Rapport'}));
      items.sort((x,y)=>x.t-y.t);
      // mit dem am längsten laufenden Termin vergleichen (A 8–11 überschneidet B 9:00 UND C 10:00)
      let run=items[0];for(let k=1;k<items.length;k++){const p0=run,p1=items[k];if(p1.t+p1.d>run.t+run.d)run=p1;if(p1.t<p0.t+p0.d)out.push({grp:'fix',txt:`${escH(a)} · ${['So','Mo','Di','Mi','Do','Fr','Sa'][parseDate(ds).getDay()]} ${fd(ds)}: <b>${escH(p0.l)}</b> ${tgHM(p0.t)} (${p0.d} min) überschneidet <b>${escH(p1.l)}</b> ${tgHM(p1.t)}`,act:`weekTodoGo('kw','${ds}')`,btn:'In KW-Planung'});}
    });}
  return out;
}
function openWeekTodo(){
  const items=weekTodoItems(),cur=dateToKW(today());
  const G=[['red','🔴 Dringend (rot) und nicht geplant'],['fix','⏰ Fixtermine überschneiden sich'],['geo','📍 Fällig, aber ohne Kartenpunkt'],['ek','📋 Einsatzlisten fehlen']];
  const html=`<p style="font-size:12px;color:var(--tx2)">Was in ${kwLabel(cur)} und ${kwLabel(cur+1)} geklärt werden muss. Jede Zeile führt direkt zur passenden Stelle.</p>`+
    (items.length?G.map(([g,t])=>{const l=items.filter(x=>x.grp===g);if(!l.length)return'';
      return`<h4 style="margin:14px 0 6px;font-size:13px">${t} (${l.length})</h4>`+l.slice(0,40).map(x=>`<div style="display:flex;align-items:center;gap:8px;padding:5px 0;border-top:1px solid var(--bd);font-size:12px"><span style="flex:1;min-width:0">${x.txt}</span><button type="button" class="ui-btn" style="white-space:nowrap" onclick="${x.act}">${x.btn}</button></div>`).join('')+(l.length>40?`<div style="font-size:11px;color:var(--tx3)">… und ${l.length-40} weitere</div>`:'');}).join('')
    :'<p style="font-size:13px">✓ Nichts zu klären.</p>');
  admModal('🗒 Diese Woche klären',html);
}
function weekTodoGo(kind,arg){
  document.getElementById('adm-bg')?.remove();
  if(kind==='site'){setView('map',[...document.querySelectorAll('#tabs .tab')].find(t=>(t.getAttribute('onclick')||'').includes("'map'")));selEntry(arg);}
  else if(kind==='edit')openEdit(arg);
  else if(kind==='ek')openEinsatzCheck();
  else if(kind==='kw'){setView('cal',[...document.querySelectorAll('#tabs .tab')].find(t=>(t.getAttribute('onclick')||'').includes("'cal'")));setCalView('week');weekOff=kwIdx(arg)-dateToKW(today());renderKW();}
}
