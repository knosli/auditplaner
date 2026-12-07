// ═══ PERSONEN-AUDITS ═══

function rmPA(id){personAudits=personAudits.filter(p=>p.id!==id);renderPA();renderPA2();renderAuditors();saveNow();showToast('🗑 Gelöscht',1500);}
// ═══ PERSONEN-AUDITS ═══
let _selectedPersons=[];

function setPATab(tab){
  ['audit','register','matrix'].forEach(t=>{
    document.getElementById('pa-panel-'+t).style.display=t===tab?'flex':'none';
    const btn=document.getElementById('pa-tab-'+t);
    if(btn){
      btn.style.borderBottomColor=t===tab?'var(--blue)':'transparent';
      btn.style.color=t===tab?'var(--blue)':'var(--tx2)';
    }
  });
  if(tab==='register')renderPersonRegister();
  if(tab==='matrix')renderPersonMatrix();
  if(tab==='audit'){
    // Prefill auditor
    const sel=document.getElementById('pa-aud2');
    if(sel&&currentUser)[...sel.options].forEach(o=>{if(o.value===currentUser)sel.value=currentUser;});
  }
}

function paSuggest(q){
  const sug=document.getElementById('pa-suggestions');
  if(!q||q.length<2){sug.style.display='none';return;}
  const ql=q.toLowerCase();
  const matches=persons.filter(p=>
    String(p.pnr).includes(q)||
    (p.nachname||'').toLowerCase().includes(ql)||
    (p.vorname||'').toLowerCase().includes(ql)
  ).filter(p=>!_selectedPersons.some(s=>s.id===p.id)).slice(0,8);
  if(!matches.length){sug.style.display='none';return;}
  sug.innerHTML=matches.map(p=>`<div onclick="selectPerson(${p.id})" style="padding:8px 12px;cursor:pointer;font-size:12px;border-bottom:1px solid var(--bd)"
    onmouseover="this.style.background='var(--sf2)'" onmouseout="this.style.background=''">
    <strong>${p.nachname} ${p.vorname}</strong>
    <span style="color:var(--tx2);margin-left:6px">${p.pnr}</span>
    <span style="color:var(--tx3);margin-left:6px;font-size:11px">${p.abt} · ${p.firma||''}</span>
  </div>`).join('');
  sug.style.display='block';
}

function selectPerson(id){
  const p=persons.find(x=>x.id===id);if(!p)return;
  if(!_selectedPersons.some(x=>x.id===id))_selectedPersons.push(p);
  document.getElementById('pa-search').value='';
  document.getElementById('pa-suggestions').style.display='none';
  renderSelectedPersons();
  document.getElementById('pa-search').focus();
}
function unselectPerson(id){_selectedPersons=_selectedPersons.filter(x=>x.id!==id);renderSelectedPersons();}
function renderSelectedPersons(){
  const box=document.getElementById('pa-selected');if(!box)return;
  if(!_selectedPersons.length){box.style.display='none';return;}
  box.style.display='block';
  document.getElementById('pa-sel-chips').innerHTML=_selectedPersons.map((p,i)=>`<span style="display:inline-flex;align-items:center;gap:6px;padding:4px 6px 4px 10px;background:var(--sf);border:1px solid ${i===0?'var(--blue)':'var(--bd)'};border-radius:14px;font-size:12px"><b>${escH(p.nachname)} ${escH(p.vorname||'')}</b><span style="color:var(--tx3);font-size:10px">${escH(String(p.pnr))}</span><button onclick="unselectPerson(${p.id})" title="Entfernen" style="border:none;background:none;cursor:pointer;color:#EF4444;font-size:12px;line-height:1">✕</button></span>`).join('');
  const n=_selectedPersons.length,f=_selectedPersons[0];
  const spezBox=_selectedPersons.map(x=>x.spez
    ?`<span style="display:inline-block;margin:0 6px 2px 0;padding:1px 7px;border-radius:9px;background:#EDE9FE;color:#6D28D9;font-weight:600">🎓 ${n>1?escH(x.nachname||'')+': ':''}${escH(x.spez)}</span>`
    :`<select onchange="setPersonSpez(${x.id},this.value)" style="margin:0 6px 2px 0;padding:3px 6px;border:1px dashed var(--bd);border-radius:6px;background:var(--sf);color:var(--tx2);font-size:11px"><option value="">🎓 ${n>1?escH(x.nachname||'')+': ':''}Spezialität wählen…</option>${PERSON_SPEZ.map(z=>`<option>${z}</option>`).join('')}</select>`).join('');
  document.getElementById('pa-sel-info').innerHTML=escH(n>1
    ?`${n} Personen in einem Audit – zählt als 1 Audit, in der Jahresmatrix erhalten alle den Eintrag. Die erstgenannte Person (${f.nachname}) bestimmt die Abteilung: ${f.abt||'–'}`
    :[f.abt,f.firma,f.ort].filter(Boolean).join(' · '))+`<div style="margin-top:6px">${spezBox}</div>`;
}
// ═══ PERSONEN-REGISTER: Auswahllisten (Abteilung / Arbeitsort / Firma) ═══
// Listen liegen in deptMeta._personLists (synchronisiert). Werte, die im Register vorkommen, werden
// automatisch ergänzt (Gross-/Kleinschreibung wird als gleich behandelt) - so geht beim Umstellen nichts verloren.
const PL_KINDS={abt:{l:'Abteilung'},ort:{l:'Arbeitsort'},firma:{l:'Firma'}};
function paPnrs(a){return(a.pnrs&&a.pnrs.length?a.pnrs:[a.pnr]).filter(x=>x!==undefined&&x!==null&&x!=='').map(String);}
// ═══ PERSONEN-AUDIT: alle Angaben anzeigen (Karten, Pins, Listen) ═══
// Name, Abteilung, Baustelle + Adresse, PSP, Notiz und Spezialität der Person(en). Hat eine Person noch keine
// Spezialität, lässt sie sich direkt hier wählen (edit:true) – gespeichert wird sie im Personen-Register.
const PERSON_SPEZ=['Bodenbeläge','Brandschutz','Asbest'];
function paPersonsOf(a){return paPnrs(a).map(n=>persons.find(x=>String(x.pnr)===n)).filter(Boolean);}
function setPersonSpez(id,val){
  const x=persons.find(p=>p.id===id);if(!x)return;
  x.spez=val;saveNow();
  showToast(val?`🎓 ${x.nachname||''}: ${val}`:'Spezialität entfernt',1800);
  try{renderPA2();renderSelectedPersons();if(curView==='pa'){renderPersonRegister();renderPersonMatrix();}
    if(document.getElementById('mobile-view')?.style.display!=='none')renderMobPlan();}catch(e){console.warn(e);}
}
function paSpezHTML(a,edit){
  const ps=paPersonsOf(a),multi=ps.length>1;
  return ps.map(x=>{
    const nm=multi?escH(x.nachname||'')+': ':'';
    if(x.spez)return`<span style="display:inline-block;margin:0 6px 2px 0;padding:1px 7px;border-radius:9px;background:#EDE9FE;color:#6D28D9;font-weight:600">🎓 ${nm}${escH(x.spez)}</span>`;
    if(!edit)return'';
    return`<select onclick="event.stopPropagation()" onchange="setPersonSpez(${x.id},this.value)" style="margin:0 6px 2px 0;max-width:100%;padding:3px 6px;border:1px dashed var(--bd);border-radius:6px;background:var(--sf2);color:var(--tx2);font-size:11px"><option value="">🎓 ${nm}Spezialität wählen…</option>${PERSON_SPEZ.map(z=>`<option>${z}</option>`).join('')}</select>`;
  }).join('');
}
function paInfoHTML(p,o={}){
  const fs=o.compact?10:12;
  const L=(ic,t)=>t?`<div style="font-size:${fs}px;color:var(--tx2);margin-top:${o.compact?1:3}px;line-height:1.35">${ic} ${t}</div>`:'';
  return L('🏢',escH(p.kat||p.firma||''))
    +L('🏗️',p.bs?escH(p.bs):'')
    +L('📍',escH(p.addr||''))
    +L('🔖',p.psp?'PSP '+escH(p.psp):'')
    +L('📝',p.note?`<span style="font-style:italic">${escH(p.note)}</span>`:'')
    +(()=>{const h=paSpezHTML(p,o.edit);return h?`<div style="font-size:${fs}px;margin-top:${o.compact?2:5}px">${h}</div>`:'';})();
}
function personLists(){
  deptMeta._personLists=deptMeta._personLists||{};
  const pl=deptMeta._personLists;
  ['abt','ort','firma'].forEach(k=>{
    if(!Array.isArray(pl[k]))pl[k]=[];
    let ch=false;
    persons.forEach(p=>{
      const v=(p[k]||'').trim();if(!v)return;
      const ex=pl[k].find(x=>x.toLowerCase()===v.toLowerCase());
      if(ex){if(p[k]!==ex)p[k]=ex;}          // abweichende Schreibweise auf die Listen-Schreibweise vereinheitlichen
      else{pl[k].push(v);ch=true;}
    });
    if(ch)pl[k].sort((a,b)=>a.localeCompare(b));
  });
  return pl;
}
function fillPersonSelects(vals){
  const pl=personLists();
  [['pf-abt','abt'],['pf-ort','ort'],['pf-firma','firma']].forEach(([id,k])=>{
    const el=document.getElementById(id);if(!el)return;
    const cur=(vals&&vals[k]!==undefined)?vals[k]:el.value;
    const canon=cur?pl[k].find(o=>o.toLowerCase()===String(cur).trim().toLowerCase()):null;
    el.innerHTML='<option value="">— wählen —</option>'+pl[k].map(o=>`<option value="${escH(o)}">${escH(o)}</option>`).join('')+'<option value="__new__">＋ Neuer Eintrag…</option>';
    el.value=canon||'';
  });
}
async function pfSelChange(kind,el){
  if(el.value!=='__new__')return;
  const v=((await askText(`Neue ${PL_KINDS[kind].l} (steht danach für alle zur Auswahl):`,'',{ok:'Hinzufügen'}))||'').trim();
  if(!v){el.value='';return;}
  const pl=personLists();
  const ex=pl[kind].find(x=>x.toLowerCase()===v.toLowerCase());
  if(ex){showToast(`«${ex}» gibt es schon – ausgewählt`,2500);fillPersonSelects({[kind]:ex});return;}
  pl[kind].push(v);pl[kind].sort((a,b)=>a.localeCompare(b));saveDepts();
  fillPersonSelects({[kind]:v});
}
let _editPersonId=null;
function pfTitle(){const t=document.getElementById('pf-title');if(t)t.textContent=_editPersonId!==null?'Person bearbeiten':'Person hinzufügen';}
function closePersonForm(){_editPersonId=null;document.getElementById('pa-add-form').style.display='none';pfTitle();}
function openAddPerson(){
  const f=document.getElementById('pa-add-form');
  const opening=f.style.display==='none'||_editPersonId!==null;
  _editPersonId=null;
  f.style.display=opening?'block':'none';
  ['pf-pnr','pf-nach','pf-vor'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  fillPersonSelects({abt:'',ort:'',firma:''});
  const sp=document.getElementById('pf-spez');if(sp)sp.value='';
  pfTitle();
}
function openEditPerson(id){
  const p=persons.find(x=>x.id===id);if(!p)return;
  _editPersonId=id;
  const f=document.getElementById('pa-add-form');f.style.display='block';
  document.getElementById('pf-pnr').value=p.pnr;
  document.getElementById('pf-nach').value=p.nachname||'';
  document.getElementById('pf-vor').value=p.vorname||'';
  fillPersonSelects({abt:p.abt||'',ort:p.ort||'',firma:p.firma||''});
  document.getElementById('pf-spez').value=p.spez||'';
  pfTitle();f.scrollIntoView({block:'nearest'});
}
function savePerson(){
  const pnr=document.getElementById('pf-pnr').value.trim();
  const nach=document.getElementById('pf-nach').value.trim();
  const vor=document.getElementById('pf-vor').value.trim();
  const sv=id=>{const v=document.getElementById(id).value;return v==='__new__'?'':v.trim();};
  const abt=sv('pf-abt'),ort=sv('pf-ort'),firma=sv('pf-firma');
  if(!pnr||!nach){showToast('Personalnummer und Nachname erforderlich');return;}
  if(!abt){showToast('Bitte eine Abteilung wählen');return;}
  const spez=document.getElementById('pf-spez').value;
  if(_editPersonId!==null){
    const p=persons.find(x=>x.id===_editPersonId);if(!p){closePersonForm();return;}
    if(persons.some(x=>x.id!==p.id&&String(x.pnr)===pnr)){showToast('Personalnummer bereits vorhanden');return;}
    const oldPnr=String(p.pnr),full=(nach+' '+vor).trim();
    Object.assign(p,{pnr,nachname:nach,vorname:vor,abt,ort,firma,spez});
    // Bestehende Personen-Audits mitziehen (Nummer, Name, Abteilung/Firma der erstgenannten Person)
    personAudits.forEach(a=>{
      if(a.pnrs){
        const i=a.pnrs.findIndex(x=>String(x)===oldPnr);if(i<0)return;
        a.pnrs[i]=pnr;a.names=a.names||[];a.names[i]=full;a.person=a.names.join(', ');
        if(i===0){a.pnr=pnr;a.kat=abt;a.firma=firma;}
      }else if(String(a.pnr)===oldPnr){a.pnr=pnr;a.person=full;a.kat=abt;a.firma=firma;}
    });
    closePersonForm();saveNow();renderPersonRegister();renderPA2();
    showToast('✓ Person aktualisiert');return;
  }
  if(persons.find(p=>String(p.pnr)===pnr)){showToast('Personalnummer bereits vorhanden');return;}
  persons.push({id:Date.now(),pnr,nachname:nach,vorname:vor,abt,ort,firma,spez});
  document.getElementById('pa-add-form').style.display='none';
  saveNow();renderPersonRegister();
  showToast('✓ Person hinzugefügt');
}
// ── Admin: Listen verwalten ──
function openPersonLists(){renderPersonLists();document.getElementById('pl-bg').style.display='flex';}
function renderPersonLists(){
  const pl=personLists();
  const used=(k,v)=>persons.filter(p=>(p[k]||'').trim().toLowerCase()===v.toLowerCase()).length;
  document.getElementById('pl-body').innerHTML=['abt','ort','firma'].map(k=>`<div style="margin-bottom:16px">
    <div style="font-size:12px;font-weight:700;color:var(--tx);margin-bottom:6px">${PL_KINDS[k].l}</div>
    <div style="border:1px solid var(--bd);border-radius:8px">
      ${pl[k].map(v=>`<div style="display:grid;grid-template-columns:1fr 70px 28px;gap:6px;align-items:center;padding:5px 10px;border-bottom:1px solid var(--bd)">
        <input value="${escH(v)}" data-k="${k}" data-old="${escH(v)}" onchange="renamePersonListItem(this.dataset.k,this.dataset.old,this.value)" style="padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf);color:var(--tx);font-size:12px">
        <span style="text-align:center;font-size:11px;color:var(--tx3)">${used(k,v)} Pers.</span>
        <button data-k="${k}" data-v="${escH(v)}" onclick="removePersonListItem(this.dataset.k,this.dataset.v)" title="${used(k,v)?'In Verwendung – nicht löschbar':'Löschen'}" style="background:none;border:none;cursor:pointer;color:${used(k,v)?'var(--tx3)':'#EF4444'};font-size:13px">🗑</button>
      </div>`).join('')||'<div style="padding:8px 10px;font-size:11px;color:var(--tx3)">Noch keine Einträge.</div>'}
      <div style="display:flex;gap:6px;padding:6px 10px">
        <input id="pl-new-${k}" placeholder="Neu hinzufügen…" onkeydown="if(event.key==='Enter')addPersonListItem('${k}')" style="flex:1;padding:5px 7px;border:1px solid var(--bd);border-radius:5px;background:var(--sf2);color:var(--tx);font-size:12px">
        <button onclick="addPersonListItem('${k}')" style="padding:5px 12px;border:none;border-radius:5px;background:var(--blue);color:#fff;font-size:12px;font-weight:600;cursor:pointer">+</button>
      </div>
    </div></div>`).join('');
}
function addPersonListItem(k){
  const inp=document.getElementById('pl-new-'+k);const v=(inp.value||'').trim();if(!v)return;
  const pl=personLists();
  if(pl[k].some(x=>x.toLowerCase()===v.toLowerCase())){showToast('Eintrag existiert bereits',2500);return;}
  pl[k].push(v);pl[k].sort((a,b)=>a.localeCompare(b));saveDepts();renderPersonLists();fillPersonSelects();
}
async function renamePersonListItem(k,oldV,newV){
  newV=(newV||'').trim();
  if(!newV||newV===oldV){renderPersonLists();return;}
  const pl=personLists();
  const ex=pl[k].find(x=>x!==oldV&&x.toLowerCase()===newV.toLowerCase());
  if(ex&&!await askConfirm(`«${ex}» existiert bereits. «${oldV}» damit zusammenführen?`,{ok:'Zusammenführen'})){renderPersonLists();return;}
  const tgt=ex||newV;let n=0;
  persons.forEach(p=>{if((p[k]||'').trim().toLowerCase()===oldV.toLowerCase()){p[k]=tgt;n++;}});
  if(k==='abt'){
    personAudits.forEach(a=>{if((a.kat||'').toLowerCase()===oldV.toLowerCase())a.kat=tgt;});
    const m=deptMeta._abtMap||{};   // Zuordnung Register-Abteilung → Planer-Abteilung mitnehmen
    Object.keys(m).forEach(key=>{if(key.toLowerCase()===oldV.toLowerCase()){if(!m[tgt])m[tgt]=m[key];delete m[key];}});
  }
  if(k==='firma')personAudits.forEach(a=>{if((a.firma||'').toLowerCase()===oldV.toLowerCase())a.firma=tgt;});
  pl[k]=pl[k].filter(x=>x!==oldV);if(!ex)pl[k].push(newV);pl[k].sort((a,b)=>a.localeCompare(b));
  saveDepts();saveNow();renderPersonLists();renderPersonRegister();fillPersonSelects();
  showToast(`✓ «${oldV}» → «${tgt}» (${n} Personen angepasst)`,3000);
}
function removePersonListItem(k,v){
  const n=persons.filter(p=>(p[k]||'').trim().toLowerCase()===v.toLowerCase()).length;
  if(n){showToast(`«${v}» wird von ${n} Person(en) verwendet – erst umbenennen oder Personen ändern`,4500);return;}
  undoPoint(`«${v}» aus der Liste gelöscht`,()=>{renderPersonLists();fillPersonSelects();});
  const pl=personLists();pl[k]=pl[k].filter(x=>x!==v);saveDepts();renderPersonLists();fillPersonSelects();
}
function deletePerson(id){
  undoPoint('Person gelöscht',()=>renderPersonRegister());
  persons=persons.filter(p=>p.id!==id);
  saveNow();renderPersonRegister();
  showToast('🗑 Person gelöscht');
}

function renderPersonRegister(){
  personLists();
  const q=(document.getElementById('pa-reg-search')?.value||'').toLowerCase();
  const firma=document.getElementById('pa-reg-firma')?.value||'';
  // Build firma dropdown
  const firmen=[...new Set(persons.map(p=>p.abt).filter(Boolean))].sort();
  const firmaSel=document.getElementById('pa-reg-firma');
  if(firmaSel){
    const cur=firmaSel.value;
    firmaSel.innerHTML='<option value="">Alle Abteilungen</option>'+firmen.map(f=>`<option value="${f}"${f===cur?' selected':''}>${f}</option>`).join('');
  }
  const spezFilter=document.getElementById('pa-reg-spez')?.value||'';
  const filtered=persons.filter(p=>{
    if(firma&&p.abt!==firma)return false;
    if(spezFilter&&p.spez!==spezFilter)return false;
    if(q&&!String(p.pnr).includes(q)&&!(p.nachname||'').toLowerCase().includes(q)&&!(p.vorname||'').toLowerCase().includes(q)&&!(p.abt||'').toLowerCase().includes(q))return false;
    return true;
  }).sort((a,b)=>(a.abt||'').localeCompare(b.abt||'')||(a.nachname||'').localeCompare(b.nachname||''));
  const count=document.getElementById('pa-reg-count');
  if(count)count.textContent='('+filtered.length+' von '+persons.length+')';
  const tbody=document.getElementById('pa-reg-tbody');
  if(!tbody)return;
  tbody.innerHTML=filtered.map(p=>{
    const lastAudit=personAudits.filter(a=>!a.planned&&paPnrs(a).includes(String(p.pnr))).sort((a,b)=>b.date.localeCompare(a.date))[0];
    const spezSel='<select onchange="setPersonSpez('+p.id+',this.value)" style="border:1px solid var(--bd);border-radius:4px;background:var(--sf2);color:var(--tx);font-size:11px;padding:2px 4px">'+
      '<option value="">—</option>'+['Bodenbeläge', 'Brandschutz', 'Asbest'].map(s=>'<option value="'+s+'"'+(p.spez===s?' selected':'')+'>'+s+'</option>').join('')+'</select>';
    return'<tr>'+
      '<td style="font-family:monospace;font-size:11px">'+p.pnr+'</td>'+
      '<td style="font-weight:600">'+p.nachname+'</td>'+
      '<td>'+p.vorname+'</td>'+
      '<td style="font-size:11px">'+p.abt+'</td>'+
      '<td>'+spezSel+'</td>'+
      '<td style="font-size:11px">'+p.ort+'</td>'+
      '<td style="font-size:11px">'+p.firma+'</td>'+
      '<td style="color:var(--tx2);font-size:11px">'+(lastAudit?fd(lastAudit.date)+'<br><span style="color:var(--tx3)">'+lastAudit.auditor+'</span>':'—')+'</td>'+
      '<td style="white-space:nowrap"><button onclick="openEditPerson('+p.id+')" title="Bearbeiten" style="background:none;border:none;cursor:pointer;color:var(--tx2);font-size:13px">✏️</button><button onclick="deletePerson('+p.id+')" class="admin-only" style="background:none;border:none;cursor:pointer;color:#EF4444;font-size:13px">🗑</button></td>'+
    '</tr>';
  }).join('');
}

function renderPersonMatrix(){
  personLists();
  const yr=+(document.getElementById('pa-mx-year')?.value||new Date().getFullYear());
  const firma=document.getElementById('pa-mx-firma')?.value||'';
  const abt=document.getElementById('pa-mx-abt')?.value||'';
  // Populate dropdowns
  const firmen=[...new Set(persons.map(p=>p.firma).filter(Boolean))].sort();
  const abts=[...new Set(persons.map(p=>p.abt).filter(Boolean))].sort();
  const firmaSel=document.getElementById('pa-mx-firma');
  if(firmaSel){const cur=firmaSel.value;firmaSel.innerHTML='<option value="">Alle Firmen</option>'+firmen.map(f=>`<option value="${f}"${f===cur?' selected':''}>${f}</option>`).join('');}
  const abtSel=document.getElementById('pa-mx-abt');
  if(abtSel){const cur=abtSel.value;abtSel.innerHTML='<option value="">Alle Abteilungen</option>'+abts.map(a=>`<option value="${a}"${a===cur?' selected':''}>${a}</option>`).join('');}
  // Year dropdown
  const years=[...new Set([new Date().getFullYear(),...personAudits.map(a=>a.date?+a.date.slice(0,4):0).filter(Boolean)])].sort((a,b)=>b-a);
  const yrSel=document.getElementById('pa-mx-year');
  if(yrSel){const cur=+yrSel.value||new Date().getFullYear();yrSel.innerHTML=years.map(y=>`<option value="${y}"${y===cur?' selected':''}>${y}</option>`).join('');}
  // Filter persons
  const spezF=document.getElementById('pa-mx-spez')?.value||'';
  const ortF=document.getElementById('pa-mx-ort')?.value||'';
  // Populate ort dropdown
  const orte=[...new Set(persons.map(p=>p.ort).filter(Boolean))].sort();
  const ortSel=document.getElementById('pa-mx-ort');
  if(ortSel){const cur=ortSel.value;ortSel.innerHTML='<option value="">Alle Orte</option>'+orte.map(o=>`<option value="${o}"${o===cur?' selected':''}>${o}</option>`).join('');}
  let filtered=persons.filter(p=>{
    if(firma&&p.firma!==firma)return false;
    if(abt&&p.abt!==abt)return false;
    if(spezF&&p.spez!==spezF)return false;
    if(ortF&&p.ort!==ortF)return false;
    return true;
  }).sort((a,b)=>(a.abt||'').localeCompare(b.abt||'')||(a.nachname||'').localeCompare(b.nachname||''));
  const wrap=document.getElementById('pa-matrix-wrap');
  if(!wrap)return;
  if(!filtered.length){wrap.innerHTML='<div style="padding:20px;color:var(--tx3);text-align:center">Keine Personen gefunden.</div>';return;}
  // Build matrix
  const curKW=dateToKW(today());
  let html='<table id="pa-mx-table" style="border-collapse:collapse;font-size:11px;white-space:nowrap"><thead style="position:sticky;top:0;z-index:4"><tr>';
  html+='<th style="position:sticky;left:0;background:var(--sf);z-index:3;padding:5px 8px;border:1px solid var(--bd);min-width:140px;white-space:nowrap">Name</th>';
  html+='<th style="position:sticky;left:140px;background:var(--sf);z-index:3;padding:5px 8px;border:1px solid var(--bd);min-width:60px">Pers.Nr</th>';
  html+='<th style="position:sticky;left:200px;background:var(--sf);z-index:3;padding:5px 8px;border:1px solid var(--bd);min-width:100px">Abt.</th>';
  for(let kw=1;kw<=52;kw++){
    const isCur=kw===curKW;
    html+=`<th style="padding:3px 5px;border:1px solid var(--bd);min-width:28px;text-align:center;background:${isCur?'#EFF6FF':'var(--sf)'};color:${isCur?'var(--blue)':'var(--tx2)'}">`;
    html+=kw+'</th>';
  }
  html+='</tr></thead><tbody>';
  filtered.forEach(function(p,rowI){
    const zebraColor=rowI%2===0?'#fff':'#F8F9FC';
    const auditsThisYear=personAudits.filter(a=>paPnrs(a).includes(String(p.pnr))&&a.date&&a.date.startsWith(yr));
    // Hellgrün: in diesem Jahr bereits auditiert (nur durchgeführte, geplante zählen nicht)
    const audDone=auditsThisYear.some(a=>!a.planned);
    const nameBg=audDone?'#DCFCE7':zebraColor;
    html+='<tr>';
    html+=`<td style="position:sticky;left:0;background:${nameBg};z-index:1;padding:4px 8px;border:1px solid var(--bd);font-weight:600;white-space:nowrap">`+(audDone?'✓ ':'')+p.nachname+' '+p.vorname+'</td>';
    html+=`<td style="position:sticky;left:140px;background:${nameBg};z-index:1;padding:4px 8px;border:1px solid var(--bd);font-family:monospace;font-size:10px">`+p.pnr+'</td>';
    html+=`<td style="position:sticky;left:200px;background:${nameBg};z-index:1;padding:4px 8px;border:1px solid var(--bd);color:var(--tx2);font-size:10px;white-space:nowrap">`+p.abt+'</td>';
    for(let kw=1;kw<=52;kw++){
      const as=auditsThisYear.filter(a=>dateToKW(a.date)===kw);
      const isCur=kw===curKW;
      if(as.length){
        const a=as.find(x=>!x.planned)||as[0],done=!a.planned;
        const ini=(a.auditor||'?').split(' ').map(w=>w[0]).join('');
        const mates=paPnrs(a).length>1?' · gemeinsam mit '+(a.names||[]).filter((n,i)=>String(paPnrs(a)[i])!==String(p.pnr)).join(', '):'';
        html+=`<td style="padding:3px 4px;border:1px solid var(--bd);text-align:center;background:${done?'#F0FDF4':'#EFF6FF'};color:${done?'#065F46':'#1D4ED8'};font-weight:600" title="${escH((a.auditor||'')+' · '+fd(a.date)+(done?'':' (geplant)')+mates)}">${ini}${done?'':'<span style="font-size:8px">📅</span>'}</td>`;
      } else {
        html+=`<td style="padding:3px 4px;border:1px solid var(--bd);background:${isCur?'#EFF6FF':zebraColor}"></td>`;
      }
    }
    html+='</tr>';
  });
  html+='</tbody></table>';
  const _doneN=filtered.filter(p=>personAudits.some(a=>!a.planned&&paPnrs(a).includes(String(p.pnr))&&a.date&&a.date.startsWith(yr))).length;
  const _pct=filtered.length?Math.round(_doneN/filtered.length*100):0;
  const _sum=`<div style="padding:4px 2px 10px;font-size:12px;color:var(--tx2);display:flex;align-items:center;gap:14px;flex-wrap:wrap"><span>✅ <b style="color:var(--tx)">${_doneN} von ${filtered.length}</b> Personen in ${yr} auditiert (${_pct} %)</span><span><span style="display:inline-block;width:11px;height:11px;background:#DCFCE7;border:1px solid #86EFAC;border-radius:2px;vertical-align:-1px"></span> Name grün = bereits auditiert</span><span><span style="display:inline-block;width:11px;height:11px;background:#EFF6FF;border:1px solid #93C5FD;border-radius:2px;vertical-align:-1px"></span> 📅 = geplant</span></div>`;
  wrap.innerHTML=_sum+html;
}

function paBsSelected(){
  const bsInput=document.getElementById('pa-bs2');
  const val=bsInput?bsInput.value.trim():'';
  if(!val)return;
  // Nur automatisch übernehmen, wenn der eingegebene Name EXAKT einer bestehenden Baustelle
  // entspricht (z.B. per Datalist-Klick) - bei freiem Tippen wird nichts überschrieben.
  const e=data.find(x=>x.name===val);
  if(!e)return;
  const addrEl=document.getElementById('pa-addr');
  if(addrEl&&e.addr)addrEl.value=e.addr;
  // PSP bewusst NICHT übernehmen: Personen können eine andere Firmen-PSP haben
  // (z.B. Spezialitäten AG), auch wenn sie örtlich auf einer Anliker-Baustelle arbeiten.
  if(e.lat&&e.lng){
    window._paPendingLat=e.lat;window._paPendingLng=e.lng;
    const hint=document.getElementById('pa-addr-hint');
    if(hint)hint.textContent=`✓ Koordinaten von "${e.name}" übernommen`;
  }
}
function addPersonAudit2(){
  if(!_selectedPersons.length){showToast('Bitte zuerst mindestens eine Person auswählen');return;}
  const date=document.getElementById('pa-date2').value;
  const aud=document.getElementById('pa-aud2').value;
  if(!date||!aud){showToast('Datum und Auditor erforderlich');return;}
  const bs=document.getElementById('pa-bs2').value.trim();
  const psp=document.getElementById('pa-psp2').value.trim();
  const note=document.getElementById('pa-note2').value.trim();
  const addr=document.getElementById('pa-addr')?.value.trim()||'';
  // Checkbox bedeutet jetzt "bereits durchgeführt" -> Standard ist PLANEN (Kalender/Karte),
  // nur bei explizitem Haken wird sofort als erledigt erfasst.
  const planned=!document.getElementById('pa-planned2')?.checked;
  const lat=window._paPendingLat||null,lng=window._paPendingLng||null;
  // Mehrere Personen = EIN Audit (zählt 1x); pnrs/names führen alle Personen für die Jahresmatrix,
  // pnr/kat/firma gehören zur erstgenannten Person (Abteilungs-Zuordnung).
  const _first=_selectedPersons[0];
  const _names=_selectedPersons.map(p=>((p.nachname||'')+' '+(p.vorname||'')).trim());
  personAudits.push({
    id:Date.now(),
    pnr:_first.pnr,
    pnrs:_selectedPersons.map(p=>String(p.pnr)),
    names:_names,
    kat:_first.abt,
    person:_names.join(', '),
    firma:_first.firma||'',
    bs,psp,date,kw:dateToKW(date),
    auditor:aud,note,addr,planned,lat,lng
  });
  personAudits.sort((a,b)=>b.date.localeCompare(a.date));
  // Reset form
  _selectedPersons=[];
  document.getElementById('pa-search').value='';
  renderSelectedPersons();
  ['pa-bs2','pa-psp2','pa-note2','pa-addr'].forEach(id=>{const el=document.getElementById(id);if(el)el.value='';});
  const pc=document.getElementById('pa-planned2');if(pc)pc.checked=false;
  const ah=document.getElementById('pa-addr-hint');if(ah)ah.textContent='';
  window._paPendingLat=null;window._paPendingLng=null;
  renderPA2();renderAuditors();renderKW();saveNow();
  log('Personen-Audit '+(planned?'📅 geplant':'✓'),note||aud,'#7C3AED',aud);
  showToast(planned?'📅 Personen-Audit geplant':'✓ Personen-Audit erfasst',2000);
}
function renderPA2(){
  // Populate dept dropdown from data
  const depts=getAllDepts();
  const katSel=document.getElementById('pa-kat2');
  if(katSel){
    const cur=katSel.value;
    katSel.innerHTML='<option value="">— Bitte wählen —</option>'+depts.map(d=>`<option value="${d}"${d===cur?' selected':''}>${d}</option>`).join('');
  }
  // Sync pa-aud2
  const sel=document.getElementById('pa-aud2');
  if(sel){sel.innerHTML='<option value="">—</option>'+auditors.map(a=>`<option${a===currentUser?' selected':''}>${a}</option>`).join('');}
  // Sync pa-bs2: Datalist mit aktiven, nicht pausierten Baustellen (Freitext bleibt trotzdem möglich)
  const bsList=document.getElementById('pa-bs2-list');
  if(bsList){
    bsList.innerHTML=data.filter(e=>e.active&&!e.paused).sort((a,b)=>a.name.localeCompare(b.name)).map(e=>`<option value="${e.name.replace(/"/g,'&quot;')}" label="${escH([e.psp,e.dept].filter(Boolean).join(' · '))}">${escH([e.psp,e.dept].filter(Boolean).join(' · '))}</option>`).join('');
  }
  const el=document.getElementById('pa-list2');if(!el)return;
  if(!personAudits.length){el.innerHTML='<div style="font-size:11px;color:var(--tx3);padding:6px">Noch keine Personen-Audits erfasst.</div>';return;}
  el.innerHTML=`<div style="overflow-x:auto"><table class="dtbl" style="margin-top:6px">
    <thead><tr><th>Datum</th><th>Person</th><th>Pers.Nr</th><th>Abteilung</th><th>Spezialität</th><th>Baustelle</th><th>Adresse</th><th>PSP</th><th>Auditor</th><th>Notiz</th><th></th></tr></thead>
    <tbody>${personAudits.map(p=>{const col=aC(p.auditor),ini=p.auditor.split(' ').map(w=>w[0]).join('');
      return`<tr>
        <td style="white-space:nowrap">${fd(p.date)}</td>
        <td style="font-weight:600">${p.person||'—'}</td>
        <td style="font-family:monospace;font-size:11px;color:var(--tx2)">${paPnrs(p).join(', ')||'—'}</td>
        <td>${p.kat||p.firma||'—'}</td>
        <td style="font-size:11px">${paSpezHTML(p,true)||'—'}</td>
        <td>${p.bs||'—'}</td>
        <td style="font-size:11px;color:var(--tx2)">${escH(p.addr||'—')}</td>
        <td style="color:var(--tx2);font-size:10px">${p.psp||'—'}</td>
        <td><span style="display:inline-flex;align-items:center;gap:5px"><span style="width:18px;height:18px;border-radius:50%;background:${col};display:inline-flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;color:#fff">${ini}</span>${p.auditor}</span></td>
        <td style="color:var(--tx2);font-style:italic">${p.note||''}</td>
        <td><button onclick="rmPA(${p.id})" style="background:none;border:none;cursor:pointer;color:var(--red);font-size:13px"><i class="ti ti-trash"></i></button></td>
      </tr>`;}).join('')}
    </tbody>
  </table></div>`;
}
function renderPA(){
  const el=document.getElementById('pa-list');if(!el)return;
  // Update datalist with known categories
  const cats=[...new Set(personAudits.map(p=>p.kat))];
  const dl=document.getElementById('pa-kat-list');
  if(dl)dl.innerHTML=cats.map(k=>`<option value="${k}">`).join('');
  if(!personAudits.length){el.innerHTML='<div style="font-size:11px;color:var(--tx3);padding:6px">Noch keine Personen-Audits erfasst.</div>';return;}
  // Group by category
  const byKat={};
  personAudits.forEach(p=>{if(!byKat[p.kat])byKat[p.kat]=[];byKat[p.kat].push(p);});
  el.innerHTML=`<table class="dtbl" style="margin-top:6px">
    <thead><tr><th>Kategorie</th><th>Kontakt</th><th>Datum</th><th>Auditor</th><th>Notiz</th><th></th></tr></thead>
    <tbody>${personAudits.map(p=>{const c=aC(p.auditor),ini=p.auditor.split(' ').map(w=>w[0]).join('');
      return`<tr>
        <td style="font-weight:600">${p.kat}</td>
        <td>${p.person||'—'}</td>
        <td>${fd(p.date)}</td>
        <td><span style="display:inline-flex;align-items:center;gap:5px"><span style="width:18px;height:18px;border-radius:50%;background:${c};display:inline-flex;align-items:center;justify-content:center;font-size:9px;font-weight:700;color:#fff;flex-shrink:0">${ini}</span>${p.auditor}</span></td>
        <td style="color:var(--tx2);font-style:italic">${p.note||''}</td>
        <td><button onclick="rmPA(${p.id})" style="background:none;border:none;cursor:pointer;color:var(--red);font-size:13px"><i class="ti ti-trash"></i></button></td>
      </tr>`;}).join('')}
    </tbody>
  </table>`;
}

// ═══ Gesamtübersicht (alle Auditoren, alle Audit-Arten, wählbarer Monatsbereich) ═══
function setAuditTarget(v){
  window._auditTarget=Math.max(0,+v||0);
  try{localStorage.setItem('anliker_audit_target',String(window._auditTarget));}catch(e){}
  saveNow(); // sorgt für Team-weite Synchronisation über Supabase, nicht nur lokal
  renderOverview();
}
function initOverviewDefaults(){
  try{window._auditTarget=+localStorage.getItem('anliker_audit_target')||240;}catch(e){window._auditTarget=240;}
  const toEl=document.getElementById('ov-to'),fromEl=document.getElementById('ov-from');
  if(toEl&&!toEl.value){
    const now=new Date();
    const toStr=now.getFullYear()+'-'+String(now.getMonth()+1).padStart(2,'0');
    // Standard: 1. Januar des aktuellen Jahres bis heute (nicht "letzte 12 Monate")
    const fromStr=now.getFullYear()+'-01';
    toEl.value=toStr;fromEl.value=fromStr;
  }
}
function renderOverview(){
  // Gesamt-Soll = Summe der Soll-Werte aller Auditoren (Auditoren verwalten) - keine separate Eingabe mehr
  const sollSum=auditors.reduce((s,a)=>s+(+((auditorMeta[a]||{}).soll)||0),0);
  const targetEl=document.getElementById('ov-target');
  if(targetEl)targetEl.textContent=sollSum||'—';
  const fromV=document.getElementById('ov-from')?.value; // "YYYY-MM"
  const toV=document.getElementById('ov-to')?.value;
  if(!fromV||!toV)return;
  const inRange=dateStr=>{
    if(!dateStr)return false;
    const ym=dateStr.slice(0,7);
    return ym>=fromV&&ym<=toV;
  };
  let siteCount=0,personCount=0,beratCount=0;
  data.forEach(e=>{
    siteCount+=(e.auditHistory||[]).filter(h=>inRange(h.date)).length;
    beratCount+=(e.beratungen||[]).filter(b=>inRange(b.date)).length;
  });
  siteCount+=(window._ghostAudits||[]).filter(h=>inRange(h.date)).length;
  personCount=personAudits.filter(p=>!p.planned&&inRange(p.date)).length;
  // Soll/Fortschritt: nur Baustellen- und Personen-Audits; Beratungen und Rapporte werden separat gezählt
  const total=siteCount+personCount;
  document.getElementById('ov-total').textContent=total;
  document.getElementById('ov-c-site').textContent=siteCount;
  document.getElementById('ov-c-person').textContent=personCount;
  document.getElementById('ov-c-berat').textContent=beratCount;
  const rpEl=document.getElementById('ov-c-rapp');if(rpEl)rpEl.textContent=rpTermine(rapporte.filter(r=>!r.planned&&inRange(r.date)));
  // Soll auf den gewählten Zeitraum skalieren (Jahres-Soll ÷ 12 × Anzahl Monate im Bereich)
  const [fy,fm]=fromV.split('-').map(Number),[ty,tm]=toV.split('-').map(Number);
  const monthsInRange=Math.max(1,(ty-fy)*12+(tm-fm)+1);
  const scaledTarget=Math.round(sollSum*monthsInRange/12);
  const pct=scaledTarget>0?Math.min(100,Math.round(total/scaledTarget*100)):0;
  document.getElementById('ov-bar').style.width=pct+'%';
  document.getElementById('ov-bar').style.background=pct>=100?'#10B981':pct>=60?'#3B82F6':'#F59E0B';
  document.getElementById('ov-progress-label').textContent=scaledTarget>0?`${total} / ${scaledTarget} (${pct}%)`:'Kein Soll gesetzt (Auditoren verwalten)';
  // Kuchendiagramm per CSS conic-gradient - kein zusätzliches Chart-Tool nötig für 3 Segmente
  const pie=document.getElementById('ov-pie');
  if(total===0){
    pie.innerHTML=`<div style="width:110px;height:110px;border-radius:50%;background:var(--sf2);display:flex;align-items:center;justify-content:center;font-size:10px;color:var(--tx3);text-align:center">Keine<br>Audits</div>`;
  }else{
    const pSite=siteCount/total*360;
    const g=`conic-gradient(#3B82F6 0deg ${pSite}deg, #F59E0B ${pSite}deg 360deg)`;
    pie.innerHTML=`<div style="width:110px;height:110px;border-radius:50%;background:${g};box-shadow:0 2px 8px rgba(0,0,0,.1)"></div>`;
  }
}
