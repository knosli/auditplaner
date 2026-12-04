// ═══ ADMIN MODE ═══
let adminMode=sessionStorage.getItem('admin_mode')==='1';


function updateAdminUI(){
  const isAdmin=document.body.classList.contains('admin-mode');
  const els=document.querySelectorAll('.admin-only');
  els.forEach(el=>el.style.display=isAdmin?'':'none');
  const btn=document.getElementById('admin-toggle-btn');
  if(btn){btn.style.display='none';}
  // Stellenprozente-Karte: für Haupt-/Voll-Admin UND Sekundär-Admin sichtbar (zwei getrennte
  // Rollen, die sich nicht überschneiden) - deshalb per JS statt einer einzelnen CSS-Klasse.
  const totalsCard=document.getElementById('aud-totals-card');
  if(totalsCard){
    const isSecAdmin=document.body.classList.contains('secondary-admin');
    totalsCard.style.display=(isAdmin||isSecAdmin)?'':'none';
  }
}

// Kürzel → Auditor-Name mapping (reverse)


// Fuzzy name match: find person in register by name


let _ibPending=[];







// ═══════════════════════════════════════════════════════════════
// PERSONAL-IMPORT: Einsatzlisten → Baustellen pausieren/reaktivieren
// ═══════════════════════════════════════════════════════════════

// Jedes Profil beschreibt EIN Einsatzlisten-Format (eine oder mehrere Einheiten
// können dasselbe Profil teilen). markStyle bestimmt, wie "wie viele Personen
// sind in der Zielwoche zugeteilt" aus dem Rohmaterial berechnet wird.
//
// Die eigentliche Format-Auswertung (Excel/PDF -> Anzahl Personen je Baustelle) laeuft
// jetzt im separaten Einsatzlisten-Konverter (siehe Einsatzlisten_Konverter.html).
// Hier im Planer wird nur noch dessen anonymer JSON-Export eingelesen und gematcht.


let _piPending=null;

function openPersonalImport(){
  document.getElementById('pi-file').value='';
  document.getElementById('pi-preview').style.display='none';
  document.getElementById('pi-error').style.display='none';
  _piPending=null;
  document.getElementById('pi-bg').style.display='flex';
}

// --- Hilfsfunktionen: Text/PSP-Normalisierung & Matching gegen bestehende Baustellen ---
// PSP in Hauptnummer + Unternummer zerlegen: «4226280.13» -> {base:'4226280',suf:'13',full:'4226280.13'}.
// Unternummern exakt als Text (".1" und ".10" sind verschiedene Baustellen).
function pspParts(s){
  if(!s)return null;
  const str=String(s).trim();const i=str.indexOf('.');
  const digits=(i>=0?str.slice(0,i):str).replace(/[^0-9]/g,'');
  const base=digits.length>7?digits.slice(-7):digits;
  if(!base)return null;
  const suf=i>=0?str.slice(i+1).replace(/[^0-9]/g,''):'';
  return{base,suf,full:base+(suf?'.'+suf:'')};
}
function piFullPSP(s){const p=pspParts(s);return p?p.full:'';}
// Planer-Baustelle passt zu Listen-PSP P? 1) exakt inkl. Unternummer (PSP oder Alias)
// 2) Liste mit Unternummer -> Planer-Hauptbaustelle OHNE Unternummer (Etappen). Nie zwischen verschiedenen Unternummern.
function pspMatchLevel(e,P){
  const q=pspParts(e.psp),al=e.pspAliases||[];
  if((q&&q.full===P.full)||al.includes(P.full))return 1;
  if(P.suf&&((q&&!q.suf&&q.base===P.base)||al.includes(P.base)))return 2;
  return 0;
}
// Hat die Planer-Baustelle eine ANDERE PSP als die Listen-Zeile (weder Hauptnummer noch Alias)? Dann ist es nie dieselbe
// Baustelle – auch nicht, wenn die Namen ähnlich klingen («WÜB … Luzern» passt sonst auf jede andere WÜB in Luzern).
function pspConflict(e,P){
  const q=pspParts(e.psp);if(!P||!q)return false;
  if((e.pspAliases||[]).includes(P.full))return false;
  // Gleiche Hauptnummer, aber beide mit VERSCHIEDENEN Unternummern (z.B. .1 und .2): verschiedene Baustellen
  if(q.base===P.base&&q.suf&&P.suf&&q.suf!==P.suf)return true;
  if((e.pspAliases||[]).some(a=>{const x=pspParts(a);return x&&x.base===P.base;}))return false;
  return q.base!==P.base;
}
function piNormPSP(s){
  if(!s)return'';
  const base=String(s).split('.')[0]; // Suffixe wie .1/.2/.3 (Etappen) vor der Ziffernbereinigung abschneiden
  const digits=base.replace(/[^0-9]/g,'');
  return digits.length>7?digits.slice(-7):digits;
}
function piNormName(s){
  return(s||'').toLowerCase().replace(/[^a-z0-9äöüß]+/g,' ').trim();
}
// qDept = Abteilung der Einsatzliste (aus Zuordnung Einsatzliste→Abteilung). Unsichere Namens-Treffer
// werden nur innerhalb dieser Abteilung gesucht - sonst würde z.B. eine Terratech-Baustelle am selben
// Ort fälschlich einer Hochbau-Baustelle zugeordnet. PSP- und bewusst gesetzte Alias-Treffer gelten immer.
function piMatchBaustelle(psp,name,qDept){
  const inDept=e=>!qDept||deptParts(e.dept).includes(qDept);
  const np=piNormPSP(psp);
  const P=pspParts(psp);
  if(P){
    let hit=data.find(e=>e.active&&pspMatchLevel(e,P)===1);
    if(!hit)hit=data.find(e=>e.active&&pspMatchLevel(e,P)===2);
    if(hit)return{entry:hit,how:'psp'};
  }
  if(name){
    const nn=piNormName(name);
    const aliasHit=data.find(e=>e.active&&(e.nameAliases||[]).includes(nn)&&!pspConflict(e,P));
    if(aliasHit)return{entry:aliasHit,how:'alias-name'};
    const words=nn.split(' ').filter(w=>w.length>2);
    let best=null,bestScore=0;
    data.filter(e=>e.active&&inDept(e)&&!pspConflict(e,P)).forEach(e=>{
      const en=piNormName(e.name+' '+(e.addr||''));
      const m=words.filter(w=>en.includes(w)).length;
      const score=words.length?m/words.length:0;
      if(score>bestScore){bestScore=score;best=e;}
    });
    if(best&&bestScore>=0.6)return{entry:best,how:'name',score:Math.round(bestScore*100)};
  }
  // Kein Treffer unter aktiven Baustellen -> zusätzlich unter INAKTIVEN suchen. Wird nie
  // automatisch reaktiviert, sondern nur als eigene Kategorie zur Bestätigung vorgeschlagen.
  if(np){
    const P2=pspParts(psp);
    let hitInactive=P2?(data.find(e=>!e.active&&pspMatchLevel(e,P2)===1)||data.find(e=>!e.active&&pspMatchLevel(e,P2)===2)):null;
    if(hitInactive)return{entry:hitInactive,how:'psp',wasInactive:true};
  }
  if(name){
    const nn=piNormName(name);
    const words=nn.split(' ').filter(w=>w.length>2);
    let best=null,bestScore=0;
    data.filter(e=>!e.active&&inDept(e)&&!pspConflict(e,P)).forEach(e=>{
      const en=piNormName(e.name+' '+(e.addr||''));
      const m=words.filter(w=>en.includes(w)).length;
      const score=words.length?m/words.length:0;
      if(score>bestScore){bestScore=score;best=e;}
    });
    if(best&&bestScore>=0.6)return{entry:best,how:'name',score:Math.round(bestScore*100),wasInactive:true};
  }
  return null;
}


// ═══ Haupteinstieg: liest die anonyme Wochenergebnis-Datei aus dem Konverter ═══
async function runPersonalImport(file){
  if(!file)return;
  document.getElementById('pi-error').style.display='none';
  document.getElementById('pi-preview').style.display='none';
  document.getElementById('pi-loading').style.display='block';
  try{
    if(!file.name.match(/\.json$/i))throw new Error('Bitte die vom Einsatzlisten-Konverter exportierte .json-Datei wählen.');
    const text=await file.text();
    const payload=JSON.parse(text);
    if(payload.type!=='anliker_personal_import'||!Array.isArray(payload.entries))throw new Error('Diese Datei sieht nicht wie ein gültiger Personal-Import-Export aus.');
    const targetKW=payload.kw;
    let raw=payload.entries;

    const dedup={};
    // Doppelte Zeilen nur INNERHALB einer Liste zusammenfassen (grösserer Wert). Dieselbe Baustelle auf zwei Listen (z.B. Olten TB + IFB) bleibt
    // getrennt und wird danach addiert.
    raw.forEach(r=>{const k=(r.quelle||'')+'|'+(r.psp||'')+'|'+piNormName(r.name);if(!dedup[k]||dedup[k].count<r.count)dedup[k]=r;});
    raw=Object.values(dedup);

    if(!raw.length){
      document.getElementById('pi-loading').style.display='none';
      document.getElementById('pi-error').style.display='block';
      document.getElementById('pi-error').textContent='Die Datei enthält keine Baustellen-Einträge.';
      return;
    }

    const buckets={kundendienst:[],pause:[],review:[],reactivate:[],unknown:[],noop:[],reactivateInactive:[],inactiveInfo:[],excluded:[]};
    const qDeptOf=q=>{if(!q)return null;const qm=(deptMeta._quelleMap||{});return(q in qm)?(qm[q]||null):(autoMapQuelle(q)||null);};
    // 1. Zuordnen; 2. mehrere Listen-Einträge derselben Baustelle zusammenfassen (Personen addieren),
    // damit z.B. «0 Pers.» auf der Terratech-Liste eine voll laufende Hochbau-Baustelle nicht pausiert.
    const groups=new Map();
    raw.forEach(r=>{
      const m=piMatchBaustelle(r.psp,r.name,qDeptOf(r.quelle));
      const item={...r,match:m};
      if(!m){const ig=piIgnoreMatch(item);if(ig)buckets.kundendienst.push({...item,ignoreRule:ig});else buckets.unknown.push(item);return;}
      const k=m.entry.id;
      if(!groups.has(k))groups.set(k,[]);
      groups.get(k).push(item);
    });
    const merged=[...groups.values()].map(list=>{
      // bester Treffer (PSP vor Alias vor Name) bestimmt die Anzeige, Personen werden summiert
      const rank=it=>it.match.how==='psp'?0:(it.match.how||'').startsWith('alias')?1:2;
      const main=list.slice().sort((a,b)=>rank(a)-rank(b))[0];
      return{...main,count:list.reduce((s,x)=>s+(+x.count||0),0),sources:list};
    });
    const impQ=new Set(raw.map(r=>r.quelle||'?')),tYr=+payload.year||new Date().getFullYear();
    merged.forEach(item=>piClassify(item,buckets,targetKW,tYr,impQ));
    _piPending={buckets,targetKW,targetYear:+payload.year||new Date().getFullYear(),temporaere:Array.isArray(payload.temporaere)?payload.temporaere:[],rawEntries:payload.entries};
    piComputeMissing();
    piRenderPreview();
  }catch(err){
    document.getElementById('pi-error').style.display='block';
    document.getElementById('pi-error').textContent='Fehler beim Verarbeiten: '+err.message;
  }finally{
    document.getElementById('pi-loading').style.display='none';
  }
}

// Einen zusammengefassten Listen-Eintrag (eine Baustelle, ggf. mehrere Listenzeilen in item.sources) in den passenden Eimer legen
function piClassify(item,buckets,targetKW,tYr,impQ){

    const r=item,m=item.match;
    const e=m.entry;
    // andere Listen derselben KW (früherer Import) dazuzählen; fehlt die andere Liste noch -> warten statt pausieren
    item.ownCount=item.count;item.otherSrc=piOtherSrc(e,targetKW,tYr,impQ);
    item.count+=Object.values(item.otherSrc).reduce((a,b)=>a+b,0);
    item.waitOther=Object.keys(item.otherSrc).length?[]:piWaitOther(e,targetKW,tYr,impQ);
    // Werkhöfe dürfen NIE durch den Personal-Import pausiert/reaktiviert werden - komplett
    // überspringen, taucht in keinem Eimer auf (auch nicht als "ausgeschlossen"), hat schlicht
    // nichts mit dieser Prüfung zu tun.
    if(e.type==='werkhof')return;
    // Dauerhaft von der Personal-Import-Prüfung ausgeschlossen (z.B. Baustellen in Gefängnissen
    // o.ä., die nie auditiert werden) - wird nie mehr in einen Entscheidungs-Eimer gesteckt,
    // egal wie viele Personen laut Liste dort eingeteilt sind.
    if(e.excludeFromPersonalReview||e.noAudit){buckets.excluded.push(item);return;}
    if(m.wasInactive){
      // Inaktive Baustelle taucht auf einer Einsatzliste auf -> eigene Kategorie, nie
      // automatisch reaktiviert. Nur bei mehr als 1 Person schlagen wir Reaktivierung vor.
      if(r.count>=S('pi_react_inactive_min'))buckets.reactivateInactive.push(item);
      else buckets.inactiveInfo.push(item);
      return;
    }
    if(item.waitOther.length&&r.count<=S('pi_review_max')&&!e.paused){buckets.noop.push(item);return;}
    if(r.count===0){
      if(!e.paused)buckets.pause.push(item);else buckets.noop.push(item);
    }else if(r.count<=S('pi_review_max')){
      buckets.review.push(item);
    }else{
      if(e.paused)buckets.reactivate.push(item);else buckets.noop.push(item);
    }
  
}
function piRenderPreview(){
  try{piComputeMissing();}catch(e){console.warn(e);}
  if(!_piPending)return;
  const{buckets,targetKW}=_piPending;
  document.getElementById('pi-summary').textContent=
    `KW ${targetKW}: ${buckets.pause.length} pausieren · ${buckets.review.length} prüfen · ${buckets.reactivate.length} reaktivieren · ${buckets.unknown.length} unbekannt${(buckets.kundendienst||[]).length?` · ${buckets.kundendienst.length} Kundendienst übersprungen`:''}`;
  // Häkchen bleiben beim Neuzeichnen erhalten (z.B. nach «Zuordnen»), pro Eimer + Baustelle gemerkt
  const tick=(key,it,def)=>{const t=_piPending.ticks||{};const k=key+':'+(it.match&&it.match.entry&&it.match.entry.id);return k in t?t[k]:def;};
  const grp=(title,color,arr,key,showCount,defaultChecked)=>{
    if(!arr.length)return'';
    const dc=defaultChecked!==false;
    return`<div style="margin-bottom:14px">
      <div style="font-size:12px;font-weight:700;color:${color};margin-bottom:6px">${title} (${arr.length})</div>
      ${arr.map((it,i)=>`
        <label style="display:flex;align-items:center;gap:8px;padding:6px 10px;background:var(--sf2);border-radius:8px;margin-bottom:4px;font-size:12px;color:var(--tx)">
          <input type="checkbox" ${tick(key,it,dc)?'checked':''} data-key="${key}" data-idx="${i}">
          <span style="flex:1;min-width:0">${it.match?bsLabel(it.match.entry):(listLabel(it)+' — kein Match')}${it.match&&it.match.how==='name'?' <span style="color:var(--tx3);font-size:10px">('+it.match.score+'% Name-Match)</span>':''}${it.match&&it.match.how&&it.match.how.startsWith('alias')?' <span style="color:#3B82F6;font-size:10px">(Alias zugeordnet)</span>':''}${piSourcesHTML(it)}</span>
          ${showCount?`<span style="color:var(--tx3)">${it.count} Pers.</span>`:''}
        </label>`).join('')}
    </div>`;
  };
  const unknownOptions=data.filter(e=>e.active).sort((a,b)=>a.name.localeCompare(b.name)).map(e=>`<option value="${e.id}">${e.name}${e.psp?' ('+e.psp+')':''}</option>`).join('')
    +(data.some(e=>!e.active)?`<optgroup label="— inaktive Baustellen —">${data.filter(e=>!e.active).sort((a,b)=>a.name.localeCompare(b.name)).map(e=>`<option value="${e.id}">${e.name}${e.psp?' ('+e.psp+')':''} (inaktiv)</option>`).join('')}</optgroup>`:'');
  const collectBoxHtml='';
  // Mit Personal zuerst (dringlicher zum Zuordnen), 0-Personal-Fälle darunter mit eigener
  // Trennlinie - macht das Durchgehen der Liste schneller, da die wichtigeren Fälle (echte,
  // aktive Zuteilungen) zuoberst stehen. Original-Index (i) bleibt erhalten, da die
  // Zuordnen/Neue-Baustelle/Sammelbox-Buttons direkt in _piPending.buckets.unknown[i] indexieren.
  const unknownWithPeople=[];const unknownZero=[];
  buckets.unknown.forEach((it,i)=>(it.count>0?unknownWithPeople:unknownZero).push(i));
  const renderUnknownItem=i=>{
    const it=buckets.unknown[i];
    return`<div style="display:flex;align-items:center;gap:8px;padding:6px 10px;background:var(--sf2);border-radius:8px;margin-bottom:4px;font-size:12px;color:var(--tx);flex-wrap:wrap">
      <span style="flex:1;min-width:200px">📄 ${listLabel(it)} <span style="color:var(--tx3)">(${it.count} Pers.)</span></span>
      ${bsPickerHTML('pi-alias-sel-'+i,'width:320px;max-width:100%;flex-shrink:0')}
      <button onclick="piResolveUnknown(${i})" style="padding:4px 10px;border-radius:6px;border:none;background:#3B82F6;color:#fff;font-size:11px;cursor:pointer">Zuordnen</button>
      <button onclick="piCreateFromUnknown(${i})" style="padding:4px 10px;border-radius:6px;border:1px solid #10B981;background:transparent;color:#10B981;font-size:11px;cursor:pointer">+ Neue Baustelle</button>
      <button onclick="piCollectUnknown(${i})" style="padding:4px 10px;border-radius:6px;border:1px solid var(--bd);background:transparent;color:var(--tx2);font-size:11px;cursor:pointer"><i class="ti ti-inbox" style="color:var(--blue)"></i> Sammelbox</button>
      <button onclick="piIgnoreUnknown(${i})" title="Als Kundendienst merken – kommt nie mehr als unbekannt" style="padding:4px 10px;border-radius:6px;border:1px solid #F59E0B;background:transparent;color:#B45309;font-size:11px;cursor:pointer">🔧 Kundendienst</button>
    </div>`;
  };
  const unknownGrp=buckets.unknown.length?`<div style="margin-bottom:14px">
      <div style="font-size:12px;font-weight:700;color:#EF4444;margin-bottom:6px">❓ Unbekannt – kein Match gefunden (${buckets.unknown.length})</div>
      <div style="font-size:11px;color:var(--tx3);margin-bottom:6px">Diese PSP/Namen kennt der Planer nicht. Bestehende Baustelle zuordnen (Alias), direkt neu anlegen, oder für später in die Sammelbox legen (Admin-Menü → "📥 Sammelbox").</div>
      ${unknownWithPeople.map(renderUnknownItem).join('')}
      ${unknownZero.length?`<div style="display:flex;align-items:center;gap:8px;margin:10px 0 8px"><div style="flex:1;height:1px;background:var(--bd)"></div><span style="font-size:11px;color:var(--tx3);white-space:nowrap">Baustellen mit 0 Personal</span><div style="flex:1;height:1px;background:var(--bd)"></div></div>`:''}
      ${unknownZero.map(renderUnknownItem).join('')}
    </div>`:'';
  let html='';
  html+=grp('⏸ Pausieren (0 Personen)','#94A3B8',buckets.pause,'pause',true);
  html+=piMissingHTML();
  // "Prüfen" bekommt einen eigenen Renderer statt des generischen grp() - zusätzlich zum
  // normalen Haken gibt's hier einen Button, um eine Baustelle DAUERHAFT von dieser Prüfung
  // auszuschliessen (z.B. Baustellen in Gefängnissen o.ä., die nie auditiert werden und sonst
  // jede Woche wieder in "Prüfen" auftauchen würden).
  if(buckets.review.length){
    html+=`<div style="margin-bottom:14px">
      <div style="font-size:12px;font-weight:700;color:#F59E0B;margin-bottom:6px">⚠️ Prüfen – anhaken um trotzdem zu pausieren (1–${S('pi_review_max')} Personen) (${buckets.review.length})</div>
      ${buckets.review.map((it,i)=>`
        <label style="display:flex;align-items:center;gap:8px;padding:6px 10px;background:var(--sf2);border-radius:8px;margin-bottom:4px;font-size:12px;color:var(--tx)">
          <input type="checkbox" data-key="review" data-idx="${i}" ${tick('review',it,false)?'checked':''}>
          <span style="flex:1;min-width:0">${it.match?bsLabel(it.match.entry):(listLabel(it)+' — kein Match')}${piSourcesHTML(it)}</span>
          <span style="color:var(--tx3)">${it.count} Pers.</span>
          <button type="button" onclick="event.preventDefault();piExcludePermanently(${i})" title="Diese Baustelle nie mehr fragen, immer pausiert lassen" style="padding:3px 8px;border-radius:6px;border:1px solid var(--bd);background:transparent;color:var(--tx2);font-size:10px;cursor:pointer;white-space:nowrap">🔇 Dauerhaft ausschliessen</button>
        </label>`).join('')}
    </div>`;
  }
  html+=grp('▶ Reaktivieren (wieder Personal)','#10B981',buckets.reactivate,'reactivate',true);
  html+=grp('🔓 Inaktive Baustelle wieder aktivieren? (Personal auf Liste)','#8B5CF6',buckets.reactivateInactive,'reactivateInactive',true,false);
  if(buckets.excluded.length){
    html+=`<div style="margin-bottom:14px">
      <div style="font-size:12px;font-weight:700;color:var(--tx3);margin-bottom:6px">🔇 Dauerhaft ausgeschlossen – keine Aktion (${buckets.excluded.length})</div>
      ${buckets.excluded.map(it=>`<div style="padding:6px 10px;background:var(--sf2);border-radius:8px;margin-bottom:4px;font-size:12px;color:var(--tx3);display:flex;align-items:center;justify-content:space-between">
        <span>${bsLabel(it.match.entry)} — ${it.count} Pers.</span>
        <button onclick="piUnexclude(${it.match.entry.id})" style="padding:3px 8px;border-radius:6px;border:1px solid var(--bd);background:transparent;color:var(--tx2);font-size:10px;cursor:pointer">Wieder einschliessen</button>
      </div>`).join('')}
    </div>`;
  }
  if(buckets.inactiveInfo.length){
    html+=`<div style="margin-bottom:14px">
      <div style="font-size:12px;font-weight:700;color:var(--tx3);margin-bottom:6px">ℹ️ Inaktiv, nur vereinzelt Personal – keine Aktion (${buckets.inactiveInfo.length})</div>
      ${buckets.inactiveInfo.map(it=>`<div style="padding:6px 10px;background:var(--sf2);border-radius:8px;margin-bottom:4px;font-size:12px;color:var(--tx3)">${bsLabel(it.match.entry)} — ${it.count} Pers.</div>`).join('')}
    </div>`;
  }
  html=collectBoxHtml+`<details id="pi-ov" ${_piPending.ovOpen?'open':''} ontoggle="if(_piPending)_piPending.ovOpen=this.open" style="margin-bottom:14px;padding:8px 10px;background:var(--sf2);border-radius:8px"><summary id="pi-ov-sum" style="cursor:pointer;font-size:12px;font-weight:700;color:var(--tx)"></summary><div id="pi-ov-body"></div></details>`+html;
  html+=unknownGrp;
  const kd=buckets.kundendienst||[];
  if(kd.length)html+=`<details style="margin-bottom:14px"><summary style="cursor:pointer;font-size:12px;font-weight:700;color:var(--tx3)">🔧 Kundendienst – übersprungen (${kd.length})</summary>
    <div style="font-size:11px;color:var(--tx3);margin:6px 0">Stehen auf der Kundendienst-Liste (Admin → Kundendienst-Liste) und werden nicht verarbeitet.</div>
    ${kd.map(it=>`<div style="padding:5px 10px;background:var(--sf2);border-radius:8px;margin-bottom:3px;font-size:11px;color:var(--tx3)">${listLabel(it)} · ${it.count} Pers. <span style="opacity:.8">· ${escH(piIgnoreLabel(it.ignoreRule))}</span></div>`).join('')}</details>`;
  if(!html)html='<div style="font-size:12px;color:var(--tx2)">Keine Änderungen nötig – alles bereits konsistent.</div>';
  const pg=document.getElementById('pi-groups');
  pg.innerHTML=html;
  if(!pg._ovListen){pg._ovListen=1;pg.addEventListener('change',e=>{const d=e.target&&e.target.dataset;if(d&&d.key){const it=_piPending&&(_piPending.buckets[d.key]||[])[+d.idx];if(it&&it.match&&it.match.entry){_piPending.ticks=_piPending.ticks||{};_piPending.ticks[d.key+':'+it.match.entry.id]=e.target.checked;}piRenderOverview();}});}
  piRenderOverview();
  document.getElementById('pi-preview').style.display='block';
}
// ═══ Import-Übersicht: alle erkannten Baustellen mit Personal Vorwoche → Import-KW und was beim Übernehmen passiert ═══
// Folgt den Häkchen (wird bei jeder Änderung neu berechnet). Ausklappbar (#pi-ov), Zustand bleibt beim Neuzeichnen.
function piPrevKW(kw,yr){const m=isoMonday(kw,yr),d=new Date(m.getFullYear(),m.getMonth(),m.getDate()-7);const ds=ferISO(d);return{kw:dateToKW(ds),year:isoYear(ds)};}
function piOverviewRows(){
  if(!_piPending)return[];
  const{buckets,targetKW}=_piPending;const yr=_piPending.targetYear||new Date().getFullYear();
  const pv=piPrevKW(targetKW,yr);
  const box=(key,i,def)=>{const el=document.querySelector(`#pi-groups input[data-key="${key}"][data-idx="${i}"]`);return el?el.checked:def;};
  const P='#64748B',G='#10B981',O='#F59E0B',V='#8B5CF6';
  const rows=[];
  const add=(it,cnt,act,col,chg)=>{const e=it.match&&it.match.entry;if(!e)return;const live=data.find(x=>x.id===e.id)||e;const prev=persForKW(live,pv.kw,pv.year);rows.push({e:live,prev:prev?prev.count:null,cnt,act,col,chg,src:piSourcesHTML(it)});};
  buckets.pause.forEach((it,i)=>box('pause',i,true)?add(it,it.count,'⏸ wird pausiert (0 Personen)',P,1):add(it,it.count,'läuft weiter (Haken entfernt)',G,0));
  (buckets.missing||[]).forEach((it,i)=>box('missing',i,!it.isNew)?add(it,0,'⏸ wird pausiert (nicht auf der Liste)',P,1):add(it,0,'läuft weiter (nicht auf der Liste)',O,0));
  buckets.review.forEach((it,i)=>box('review',i,false)?add(it,it.count,'⏸ wird pausiert (wenig Personal)',P,1):add(it,it.count,'läuft weiter – wenig Personal',O,0));
  buckets.reactivate.forEach((it,i)=>box('reactivate',i,true)?add(it,it.count,'▶ wird reaktiviert',G,1):add(it,it.count,'bleibt pausiert (Haken entfernt)',P,0));
  buckets.reactivateInactive.forEach((it,i)=>box('reactivateInactive',i,false)?add(it,it.count,'🔓 wird wieder aktiv',V,1):add(it,it.count,'bleibt inaktiv',P,0));
  buckets.inactiveInfo.forEach(it=>add(it,it.count,'bleibt inaktiv',P,0));
  buckets.excluded.forEach(it=>add(it,it.count,it.match.entry.noAudit?'🛡 Kein Audit – nur Personal erfasst':'🔇 ausgeschlossen – bleibt pausiert',P,0));
  buckets.noop.forEach(it=>add(it,it.count,it.match.entry.paused?'bleibt pausiert':(it.waitOther&&it.waitOther.length?'läuft weiter – wartet auf '+it.waitOther.join(', '):'läuft weiter'),it.match.entry.paused?P:G,0));
  rows.sort((a,b)=>b.chg-a.chg||a.act.localeCompare(b.act)||a.e.name.localeCompare(b.e.name));
  return rows;
}
function piRenderOverview(){
  const sum=document.getElementById('pi-ov-sum'),body=document.getElementById('pi-ov-body');
  if(!sum||!body||!_piPending)return;
  const yr=_piPending.targetYear||new Date().getFullYear(),pv=piPrevKW(_piPending.targetKW,yr);
  const rows=piOverviewRows();const nChg=rows.filter(r=>r.chg).length;
  const totP=rows.reduce((s,r)=>s+(r.prev||0),0),totN=rows.reduce((s,r)=>s+(+r.cnt||0),0);
  sum.innerHTML=`📋 Übersicht: alle ${rows.length} Baustellen · Personal KW ${pv.kw} → KW ${_piPending.targetKW} · <span style="color:var(--blue)">${nChg} Änderung(en)</span>`;
  const only=!!_piPending.ovOnly;
  const shown=only?rows.filter(r=>r.chg):rows;
  const d=r=>{if(r.prev==null)return'<span style="color:var(--tx3)">neu</span>';const x=(+r.cnt||0)-r.prev;return x?`<span style="color:${x>0?'#10B981':'#EF4444'};font-weight:600">${x>0?'+':''}${x}</span>`:'<span style="color:var(--tx3)">±0</span>';};
  const th='padding:4px 6px;text-align:left;font-weight:600;color:var(--tx3);border-bottom:1px solid var(--bd);white-space:nowrap';
  const td='padding:4px 6px;border-bottom:1px solid var(--bd);vertical-align:top';
  body.innerHTML=`<div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:8px 0;font-size:11px;color:var(--tx2)">
      <label style="display:flex;align-items:center;gap:5px;cursor:pointer"><input type="checkbox" ${only?'checked':''} onchange="_piPending.ovOnly=this.checked;piRenderOverview()"> nur Änderungen</label>
      <span>Total Personal: KW ${pv.kw}: <b>${totP}</b> → KW ${_piPending.targetKW}: <b>${totN}</b></span>
      <span style="color:var(--tx3)">folgt den Häkchen unten</span></div>
    <div style="overflow-x:auto;max-height:50vh;overflow-y:auto"><table style="width:100%;border-collapse:collapse;font-size:11px;color:var(--tx)">
      <thead><tr><th style="${th}">Baustelle · was passiert</th><th style="${th};text-align:right">KW ${pv.kw}</th><th style="${th};text-align:right">KW ${_piPending.targetKW}</th><th style="${th};text-align:right">±</th></tr></thead>
      <tbody>${shown.map(r=>`<tr${r.chg?' style="background:var(--sf)"':''}><td style="${td}">${bsLabel(r.e)}<div style="margin-top:2px;color:${r.col};${r.chg?'font-weight:700':''}">${r.act}</div>${r.src||''}</td><td style="${td};text-align:right">${r.prev==null?'–':r.prev}</td><td style="${td};text-align:right;font-weight:600">${r.cnt}</td><td style="${td};text-align:right">${d(r)}</td></tr>`).join('')||`<tr><td colspan="4" style="${td};color:var(--tx3)">Keine Änderungen.</td></tr>`}</tbody>
    </table></div>`;
}

// Baustelle DAUERHAFT von der Personal-Import-Prüfung ausschliessen (z.B. Baustellen in
// Gefängnissen o.ä., die nie auditiert werden) - wird sofort pausiert und taucht ab sofort in
// KEINEM Import mehr in einem Entscheidungs-Eimer auf, unabhängig von der Personenzahl.
async function piExcludePermanently(idx){
  if(!_piPending)return;
  const item=_piPending.buckets.review[idx];
  if(!item||!item.match)return;
  const e=data.find(x=>x.id===item.match.entry.id);
  if(!e)return;
  if(!await askConfirm(`«${e.name}» dauerhaft von der Personal-Import-Prüfung ausschliessen?\n\nWird sofort pausiert und taucht künftig nie mehr in "Prüfen" auf, egal wie viele Personen dort laut Einsatzliste eingeteilt sind. Kann jederzeit wieder rückgängig gemacht werden.`,{ok:'Ausschliessen'}))return;
  e.excludeFromPersonalReview=true;
  e.paused=true;e.pauseReason='Dauerhaft ausgeschlossen (Personal-Import)';e.pauseUntil=null;
  log('Dauerhaft ausgeschlossen 🔇 (Personal-Import)',e.name,'#6B7280','');
  _piPending.buckets.review.splice(idx,1);
  _piPending.buckets.excluded.push(item);
  saveNow();renderAll();
  piRenderPreview();
  showToast('🔇 Dauerhaft ausgeschlossen: '+e.name,2500);
}
function piUnexclude(entryId){
  const e=data.find(x=>x.id===entryId);
  if(!e)return;
  e.excludeFromPersonalReview=false;delete e.noAudit;
  log('Ausschluss aufgehoben (Personal-Import)',e.name,'#3B82F6','');
  saveNow();renderAll();
  if(_piPending){_piPending.buckets.excluded=_piPending.buckets.excluded.filter(it=>it.match.entry.id!==entryId);piRenderPreview();}
  showToast('✓ Wieder eingeschlossen: '+e.name+' – wird beim nächsten Import normal geprüft',2500);
}
function piResolveUnknown(idx){
  if(!_piPending)return;
  const sel=document.getElementById('pi-alias-sel-'+idx);
  const targetId=sel&&sel.value;
  if(!targetId)return;
  const item=_piPending.buckets.unknown[idx];
  const entry=data.find(e=>String(e.id)===String(targetId));
  if(!item||!entry)return;
  item.match={entry,how:'alias',aliasPsp:item.psp,aliasName:item.name,wasInactive:!entry.active};
  _piPending.buckets.unknown.splice(idx,1);
  // Steht die Baustelle schon im Import (andere Zeile der Liste, gleiche Baustelle) → zu EINEM Eintrag zusammenfassen
  // (Personen addieren) und neu einordnen, sonst landet sie in zwei Eimern (z.B. pausieren UND reaktivieren) und die
  // Personalzahl stimmt nicht.
  let list=[item];
  for(const k of ['pause','review','reactivate','noop','reactivateInactive','inactiveInfo','excluded']){
    const arr=_piPending.buckets[k],i=arr.findIndex(x=>x.match&&x.match.entry&&x.match.entry.id===entry.id);
    if(i<0)continue;
    const old=arr.splice(i,1)[0];
    list=[...(old.sources||[{...old,count:old.ownCount??old.count}]),item];
    item.match=old.match;
    break;
  }
  const main=list.find(x=>x!==item)||item;
  const merged={...main,count:list.reduce((a,x)=>a+(+x.count||0),0),sources:list};
  piClassify(merged,_piPending.buckets,_piPending.targetKW,_piPending.targetYear||new Date().getFullYear(),piImportQuellen());
  piRenderPreview();
}

// Öffnet "Neue Baustelle", vorausgefüllt mit Name/PSP aus dem Import. Der Import-Eintrag
// wird aus der Unbekannt-Liste entfernt, da er ab jetzt manuell im Formular fertiggestellt wird.
function piCreateFromUnknown(idx){
  if(!_piPending)return;
  const item=_piPending.buckets.unknown[idx];
  if(!item)return;
  document.getElementById('pi-bg').style.display='none';
  openAdd();
  const nameEl=document.getElementById('f-name');
  const pspEl=document.getElementById('f-psp');
  if(nameEl)nameEl.value=item.name||'';
  if(pspEl&&item.psp)pspEl.value=item.psp;
  piNewSitePending(item,_piPending.targetKW,_piPending.targetYear,'import');
  _piPending.buckets.unknown.splice(idx,1);
}

// ═══ KUNDENDIENST-LISTE (Import) ═══
// Einträge auf Einsatzlisten, die Kundendienst sind (z.B. «Kundenarbeiten», «Divers»), werden beim Import
// übersprungen statt als «unbekannt» zu erscheinen. Regeln in deptMeta._piIgnore (synchronisiert):
// {id,kind:'psp'|'pspall'|'word',value,dept} – PSP exakt (inkl. Unternummer), PSP mit allen Unternummern
// (4225280 → auch 4225280.42) oder Stichwort im Namen, optional nur
// für eine Einheit. Greift NUR bei Einträgen ohne passende Baustelle – echte Baustellen sind nie betroffen.
const PI_IGNORE_DEFAULT=['Kundenarbeiten','Kundendienst','Kudi','Divers'].map((w,i)=>({id:i+1,kind:'word',value:w,dept:''}));
function piIgnoreList(){return Array.isArray(deptMeta._piIgnore)?deptMeta._piIgnore:PI_IGNORE_DEFAULT;}
function piIgnoreSave(list){deptMeta._piIgnore=list;saveDepts();}
function piPspKey(s){return piFullPSP(s)||String(s||'').replace(/\s+/g,'');}
// Passende Regel für einen Import-Eintrag (it.psp, it.name, it.quelle) oder null
function piQuelleDept(q){if(!q)return null;const qm=(deptMeta._quelleMap||{});return(q in qm)?(qm[q]||null):(autoMapQuelle(q)||null);}
function piIgnoreMatch(it){
  const qd=piQuelleDept(it.quelle);
  const nm=' '+piNormName(it.name)+' ',pk=it.psp?piPspKey(it.psp):'';
  return piIgnoreList().find(r=>{
    if(r.dept&&qd&&r.dept!==qd)return false;
    if(r.dept&&!qd)return false;
    if(r.kind==='psp')return !!pk&&piPspKey(r.value)===pk;
    if(r.kind==='pspall'){const a=pspParts(r.value),b=pspParts(it.psp);return !!a&&!!b&&a.base===b.base;}
    const w=piNormName(r.value);return !!w&&nm.includes(w);
  })||null;
}
function piIgnoreLabel(r){return(r.kind==='psp'?'PSP '+r.value:r.kind==='pspall'?'PSP '+((pspParts(r.value)||{}).base||r.value)+'.xx':'Stichwort «'+r.value+'»')+(r.dept?' (nur '+r.dept+')':'');}
function piIgnoreKindLabel(k){return k==='psp'?'PSP-Nummer':k==='pspall'?'PSP-Nummer inkl. aller Unternummern':'Stichwort im Namen';}
// Dialog: Regel für einen Eintrag anlegen
async function piIgnoreAsk(it,noSave){
  if(!document.body.classList.contains('admin-mode')){showToast('Nur Admins können die Kundendienst-Liste ändern');return null;}
  const r=await uiForm({title:'🔧 Als Kundendienst merken – '+(it.psp?it.psp+' · ':'')+it.name,
    fields:[{k:'kind',l:'Erkennen nach',type:'select',v:it.psp?'PSP-Nummer (nur genau diese)':'Stichwort im Namen',opts:['PSP-Nummer (nur genau diese)','PSP-Nummer inkl. aller Unternummern (z.B. 4225280.xx)','Stichwort im Namen']},
      {k:'value',l:'PSP-Nummer bzw. Stichwort (z.B. Kundenarbeiten)',v:it.psp||''},
      {k:'dept',l:'Nur für Einheit (leer = alle)',type:'select',v:'',opts:['',...getAllDepts()]}],
    ok:'Merken',validate:o=>!o.value?'Bitte PSP-Nummer oder Stichwort eingeben':o.kind.startsWith('PSP')&&!pspParts(o.value)?'Keine gültige PSP-Nummer':''});
  if(!r)return null;
  const kind=r.kind.includes('Unternummern')?'pspall':r.kind.startsWith('PSP')?'psp':'word';
  const rule={id:Date.now(),kind,value:kind==='pspall'?pspParts(r.value).base:r.value,dept:r.dept||''};
  if(noSave)return rule;
  piIgnoreSave([...piIgnoreList(),rule]);
  showToast('🔧 Kundendienst gemerkt: '+piIgnoreLabel(rule),3000);
  return rule;
}
async function piIgnoreUnknown(idx){
  if(!_piPending)return;const it=_piPending.buckets.unknown[idx];if(!it)return;
  if(!await piIgnoreAsk(it))return;
  // alle Unbekannten, die jetzt passen, als Kundendienst überspringen
  const U=_piPending.buckets.unknown;_piPending.buckets.unknown=U.filter(x=>{const r=piIgnoreMatch(x);if(r){_piPending.buckets.kundendienst.push({...x,ignoreRule:r});return false;}return true;});
  sammelboxClean();piRenderPreview();
}
async function sbIgnore(ci){
  const it=(window._piCollectBox||[])[ci];if(!it)return;
  if(!await piIgnoreAsk(it))return;
  sammelboxClean();openSammelbox();
}
// Sammelbox aufräumen: Doppelte (gleiche PSP + Name) zusammenführen, Kundendienst entfernen
function sammelboxClean(){
  const box=window._piCollectBox||[],seen=new Map();
  const kd=[];
  box.forEach(it=>{const r=piIgnoreMatch(it);if(r){kd.push({...it,ignoreRule:r});return;}const k=piPspKey(it.psp)+'|'+piNormName(it.name);const o=seen.get(k);if(!o)seen.set(k,{...it});else o.count=it.count;});
  const next=[...seen.values()];
  if(kd.length)piKdFromBox(kd);
  if(!mgEq(next,box)){window._piCollectBox=next;saveNow();}
  if(typeof updateSbBadge==='function')updateSbBadge();
}
// Erkannte Kundendienst-Einträge (bei jedem übernommenen Import nachgeführt), deptMeta._piKdSeen:
// [{key,psp,name,dept,quelle,count,kw,year,rule,hist:[{kw,year,count}]}] – nach 8 Wochen ohne
// Erscheinen entfernt. hist = Personalverlauf der letzten PI_KD_HIST_WEEKS Wochen (0 = Einheit
// importiert, Eintrag nicht auf der Liste).
const PI_KD_KEEP_WEEKS=8,PI_KD_HIST_WEEKS=12;
function piKdSeenList(){return Array.isArray(deptMeta._piKdSeen)?deptMeta._piKdSeen:[];}
const PI_KD_REF=new Date(2000,0,3);// Montag KW 1/2000 (Bezug für fortlaufende Wochen)
function piKdWeek(kw,yr){return Math.round((isoMonday(kw,yr)-PI_KD_REF)/(7*86400000));}
function piKdWeekKW(w){const thu=new Date(PI_KD_REF.getTime()+(w*7+3)*86400000+43200000),y=thu.getFullYear();return{kw:Math.floor((thu-isoMonday(1,y))/(7*86400000))+1,year:y};}
function piKdHist(x){
  const h=Array.isArray(x.hist)?x.hist:(x.kw?[{kw:x.kw,year:x.year,count:+x.count||0}]:[]);
  return h.slice().sort((a,b)=>piKdWeek(a.kw,a.year)-piKdWeek(b.kw,b.year));
}
// Anzahl Wochen am Stück mit Personal, bis zur zuletzt erfassten Woche
function piKdStreak(x){
  const h=piKdHist(x);let n=0,w=null;
  for(let i=h.length-1;i>=0;i--){
    const wi=piKdWeek(h[i].kw,h[i].year);
    if(!(+h[i].count>0)||(w!==null&&wi!==w-1))break;
    n++;w=wi;
  }
  return n;
}
// Hinweis «Audit prüfen»: seit kd_streak_weeks Wochen am Stück Personal, auch in der neuesten Liste
function piKdFlag(x){
  const latest=Math.max(...piKdSeenList().map(y=>piKdWeek(y.kw,y.year)));
  if(piKdWeek(x.kw,x.year)<latest)return 0;
  const n=piKdStreak(x);
  return n>=S('kd_streak_weeks')&&(+x.count||0)>=S('kd_min_pers')?n:0;
}
function piKdRecord(items,kw,yr,quellen){
  const map=new Map(piKdSeenList().map(x=>[x.key,{...x,hist:piKdHist(x)}]));
  const setHist=(x,count)=>{x.hist=x.hist.filter(h=>!(h.kw===kw&&h.year===yr));x.hist.push({kw,year:yr,count});};
  const seen=new Set();
  items.forEach(it=>{
    const key=piPspKey(it.psp)+'|'+piNormName(it.name);
    if(seen.has(key)){const x=map.get(key);if(x){const h=x.hist.find(h=>h.kw===kw&&h.year===yr);if(h)h.count+=it.count||0;if(x.kw===kw&&x.year===yr)x.count=(+x.count||0)+(it.count||0);}return;}
    seen.add(key);
    const prev=map.get(key);
    const x=prev||{key,hist:[]};
    setHist(x,it.count||0);
    // Stammdaten/Zahl: neueste KW gewinnt (ältere Listen nachträglich importiert → nicht überschreiben)
    if(!prev||!(prev.year>yr||(prev.year===yr&&prev.kw>kw)))
      Object.assign(x,{psp:it.psp||'',name:it.name||'',dept:piQuelleDept(it.quelle)||it.quelle||'',quelle:it.quelle||'',count:it.count||0,kw,year:yr,rule:it.ignoreRule?piIgnoreLabel(it.ignoreRule):''});
    map.set(key,x);
  });
  // Einheit importiert, Eintrag nicht mehr auf der Liste → 0 für diese Woche
  if(quellen&&quellen.length)map.forEach((x,key)=>{if(!seen.has(key)&&quellen.includes(x.quelle))setHist(x,0);});
  const limit=Date.now()-PI_KD_KEEP_WEEKS*7*86400000,cut=piKdWeek(kw,yr)-PI_KD_HIST_WEEKS;
  map.forEach(x=>{x.hist=x.hist.filter(h=>piKdWeek(h.kw,h.year)>cut).sort((a,b)=>piKdWeek(a.kw,a.year)-piKdWeek(b.kw,b.year));});
  deptMeta._piKdSeen=[...map.values()].filter(x=>isoMonday(x.kw,x.year).getTime()>=limit);
}
function piKdHistToast(key){
  const x=piKdSeenList().find(y=>y.key===key);if(!x)return;
  showToast((x.name||x.psp)+': '+(piKdHist(x).map(h=>'KW '+h.kw+' '+(+h.count||0)).join(' · ')||'kein Verlauf'),7000);
}
// Mini-Balkendiagramm der letzten PI_KD_HIST_WEEKS Wochen (bis zur neuesten Liste)
function piKdBars(x,lastWeek){
  const h=new Map(piKdHist(x).map(v=>[piKdWeek(v.kw,v.year),v]));
  const max=Math.max(1,...[...h.values()].map(v=>+v.count||0));
  let out='';
  for(let w=lastWeek-PI_KD_HIST_WEEKS+1;w<=lastWeek;w++){
    const v=h.get(w),c=v?+v.count||0:null;
    const k=piKdWeekKW(w),lbl='KW '+k.kw+(k.year!==curIsoYear()?' / '+k.year:'');
    const ht=c?Math.max(3,Math.round(c/max*18)):2;
    out+=`<span title="${lbl}: ${c===null?'keine Angabe':c+' Pers.'}" style="display:inline-block;width:5px;height:${ht}px;margin-right:1px;vertical-align:bottom;border-radius:1px;background:${c?'var(--blue)':c===0?'var(--bd)':'transparent'};${c===null?'border-bottom:1px dotted var(--tx3)':''}"></span>`;
  }
  return `<span style="display:inline-flex;align-items:flex-end;height:20px">${out}</span>`;
}
// Aus der Sammelbox als Kundendienst erkannt → sofort in die erkannten Einträge (KW des Imports,
// bei älteren Sammelbox-Einträgen ohne KW: neueste bekannte Liste bzw. aktuelle Woche)
function piKdFromBox(items){
  const L=piKdSeenList(),last=L.length?L.reduce((a,x)=>piKdWeek(x.kw,x.year)>piKdWeek(a.kw,a.year)?x:a):{kw:dateToKW(today()),year:curIsoYear()};
  const groups=new Map();
  items.forEach(it=>{const kw=it.kw||last.kw,yr=it.kw?(it.year||curIsoYear()):last.year,k=kw+'|'+yr;if(!groups.has(k))groups.set(k,{kw,yr,list:[]});groups.get(k).list.push(it);});
  groups.forEach(g=>piKdRecord(g.list,g.kw,g.yr));
  saveDepts();
}
// ═══ PERSONAL-ÜBERSICHT (Admin) ═══
// Pro Import eine Wochen-Zusammenfassung pro Einheit (Quelle): deptMeta._piWeeks =
// [{kw,year,u:{[quelle]:[total,kundendienst,temporäre,einträgeMitPersonal]}}]. Ein Import ersetzt nur die
// Einheiten, die er enthält (Teil-Importe möglich). Temporäre = Anzahl Personal-Nummern auf der separaten
// Liste, NICHT in den Personenzahlen der Einträge enthalten → für das Total dazugezählt (sie arbeiten auch auf
// den Baustellen, sind aber keiner Baustelle zugeordnet).
function piWeeksList(){return Array.isArray(deptMeta._piWeeks)?deptMeta._piWeeks:[];}
function piWeekRecord(raw,kd,temps,kw,yr){
  const u={},add=(q,i,v)=>{q=q||'?';(u[q]=u[q]||[0,0,0,0])[i]+=v;};
  raw.forEach(r=>{const c=+r.count||0;add(r.quelle,0,c);if(c>0)add(r.quelle,3,1);});
  kd.forEach(r=>add(r.quelle,1,+r.count||0));
  temps.forEach(t=>String(t.quelle||'?').split(', ').forEach(q=>add(q,2,1)));
  Object.values(u).forEach(a=>{a[0]=Math.round(a[0]*10)/10;a[1]=Math.round(a[1]*10)/10;});
  const list=piWeeksList().map(w=>({...w,u:{...w.u}}));
  let w=list.find(x=>x.kw===kw&&x.year===yr);
  if(!w){w={kw,year:yr,u:{}};list.push(w);}
  // Temporäre total: pro Quellen-Angabe (auch «A, B» = eine Person auf zwei Einheiten) gezählt, damit
  // Teil-Importe derselben KW niemanden doppelt zählen
  const t={...(w.t||{})},qs=new Set(raw.map(r=>r.quelle).concat(temps.flatMap(x=>String(x.quelle||'?').split(', '))));
  Object.keys(t).forEach(k=>{if(k.split(', ').some(q=>qs.has(q)))delete t[k];});
  const seenP=new Set();temps.forEach(x=>{if(seenP.has(x.pnr))return;seenP.add(x.pnr);const k=String(x.quelle||'?');t[k]=(t[k]||0)+1;});
  Object.assign(w.u,u);w.t=t;w.tempN=Object.values(t).reduce((a,n)=>a+n,0);
  list.sort((a,b)=>piKdWeek(a.kw,a.year)-piKdWeek(b.kw,b.year));
  deptMeta._piWeeks=list.slice(-S('pi_history_weeks'));
}
// Alle Wochen (Import-Zusammenfassung; ältere Wochen rückwirkend aus dem Personalverlauf der Baustellen)
function piWeekRows(){
  const byW=new Map();
  piWeeksList().forEach(w=>{
    const d={};Object.entries(w.u||{}).forEach(([q,a])=>{const k=piQuelleDept(q)||q;const o=d[k]=d[k]||{total:0,kd:0,temp:0,n:0};o.total+=a[0];o.kd+=a[1];o.temp+=a[2];o.n+=a[3];});
    byW.set(piKdWeek(w.kw,w.year),{kw:w.kw,year:w.year,depts:d,full:true,tempN:w.tempN||0});
  });
  data.forEach(e=>(e.personalHistory||[]).forEach(h=>{
    if(h.manual||!(+h.count>0))return;const wk=piKdWeek(h.kw,h.year);
    if(byW.has(wk)&&byW.get(wk).full)return;
    if(!byW.has(wk))byW.set(wk,{kw:h.kw,year:h.year,depts:{},full:false,tempN:0});
    const d=byW.get(wk).depts,k=deptParts(e.dept)[0]||e.dept||'?',o=d[k]=d[k]||{total:0,kd:0,temp:0,n:0};o.total+=+h.count;o.n++;
  }));
  const rows=[...byW.entries()].sort((a,b)=>a[0]-b[0]).map(([wk,r])=>{
    const t=Object.values(r.depts).reduce((a,o)=>({own:a.own+o.total,kd:a.kd+o.kd,n:a.n+o.n}),{own:0,kd:0,n:0});
    const own=Math.round(t.own*10)/10;
    return{wk,...r,own,total:Math.round((own+(r.full?r.tempN:0))*10)/10,kd:Math.round(t.kd*10)/10,n:t.n};
  });
  return rows;
}
let _pwSel=null,_pwRange=26;
function piNum(v){return(Math.round(v*10)/10).toLocaleString('de-CH');}
function openPersonalWeeks(){_pwSel=null;admModal('👷 Personal-Übersicht (Einsatzlisten)','<div id="pw-body"></div>',true);renderPersonalWeeks();}
function renderPersonalWeeks(){
  const el=document.getElementById('pw-body');if(!el)return;
  const all=piWeekRows();
  if(!all.length){el.innerHTML='<p>Noch keine Daten – die Übersicht füllt sich mit dem nächsten Personal-Import.</p>';return;}
  const last=all[all.length-1].wk,rows=all.filter(r=>r.wk>last-_pwRange);
  if(_pwSel===null||!all.some(r=>r.wk===_pwSel))_pwSel=last;
  const sel=all.find(r=>r.wk===_pwSel);
  const max=Math.max(1,...rows.map(r=>r.total));
  const lbl=r=>'KW '+r.kw+(r.year!==curIsoYear()?' / '+r.year:'');
  // Säulen: eine Serie (Total Personal pro KW); Hover = Tooltip, Klick = Details
  const bars=rows.map(r=>{const h=Math.max(2,Math.round(r.total/max*140)),on=r.wk===_pwSel;
    return`<button type="button" onclick="_pwSel=${r.wk};renderPersonalWeeks()" title="${lbl(r)}: ${piNum(r.total)} Personen${r.full?` (${piNum(r.own)} laut Einsatzlisten + ${r.tempN} Temporäre)`:' (nur Baustellen, rückwirkend, ohne Temporäre)'}" style="flex:1 1 0;min-width:6px;max-width:34px;height:160px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;background:none;border:none;padding:0 1px;cursor:pointer">
      <span style="display:block;width:100%;height:${h}px;border-radius:4px 4px 0 0;background:var(--blue);opacity:${on?1:r.full?.55:.3};${on?'outline:2px solid var(--tx);outline-offset:1px':''}"></span></button>`;}).join('');
  const ticks=rows.map((r,i)=>`<span style="flex:1 1 0;min-width:6px;max-width:34px;text-align:center;font-size:10px;color:var(--tx3);overflow:hidden">${i%Math.ceil(rows.length/13)===0||r.wk===_pwSel?r.kw:''}</span>`).join('');
  const depts=Object.entries(sel.depts).sort((a,b)=>b[1].total-a[1].total);
  const sitesFor=k=>data.filter(e=>(deptParts(e.dept)[0]||e.dept||'?')===k||deptParts(e.dept).includes(k)).map(e=>({e,h:persForKW(e,sel.kw,sel.year)})).filter(x=>x.h&&+x.h.count>0).sort((a,b)=>b.h.count-a.h.count);
  el.innerHTML=`<div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap;margin:10px 0">
      <span style="color:var(--tx2)">Zeitraum:</span>${[12,26,52].map(n=>`<button type="button" class="ui-btn${_pwRange===n?' ui-btn-pri':''}" onclick="_pwRange=${n};renderPersonalWeeks()">${n} Wochen</button>`).join('')}</div>
    <div style="font-size:12px;color:var(--tx2);margin-bottom:4px">Personen im Einsatz pro KW (Einsatzlisten + Temporäre) – Säule anklicken für Details</div>
    <div style="display:flex;align-items:flex-end;gap:2px;border-bottom:1px solid var(--bd);padding-top:4px">${bars}</div>
    <div style="display:flex;gap:2px;margin-top:2px">${ticks}</div>
    <div style="font-size:11px;color:var(--tx3);margin-top:4px">Helle Säulen: ältere Wochen, rückwirkend nur aus den Baustellen (ohne Kundendienst, Werkhöfe, unbekannte Einträge und Temporäre).</div>
    <h3 style="margin-top:16px">${lbl(sel)}: ${piNum(sel.total)} Personen${sel.full?` <span style="font-size:12px;font-weight:400;color:var(--tx3)">(${piNum(sel.own)} laut Einsatzlisten + ${sel.tempN} Temporäre)</span>`:' <span style="font-size:12px;font-weight:400;color:var(--tx3)">(rückwirkend, nur Baustellen)</span>'}</h3>
    <div style="overflow-x:auto"><table class="adm-tbl"><tr><th>Abteilung / Einheit</th><th style="text-align:right">Total</th><th style="text-align:right" title="Personenzahlen der Einträge auf den Einsatzlisten">Einsatzlisten</th><th style="text-align:right" title="Personal-Nummern auf der Liste der Temporären (zusätzlich gezählt)">Temporäre</th><th style="text-align:right" title="davon auf Kundendienst-Aufträgen (Teil der Einsatzlisten)">davon Kundendienst</th><th style="text-align:right" title="Einträge (Baustellen/Aufträge) mit Personal">Einsatzorte</th></tr>
    ${depts.map(([k,o])=>{const st=sitesFor(k);return`<tr><td>${st.length?`<details><summary style="cursor:pointer">${escH(k)}</summary><div style="font-size:11px;color:var(--tx2);padding:4px 0 2px 14px">${st.slice(0,40).map(x=>`${escH(x.e.name)}: <b>${piNum(+x.h.count)}</b>`).join('<br>')}${st.length>40?`<br>… +${st.length-40}`:''}</div></details>`:escH(k)}</td><td style="text-align:right"><b>${piNum(o.total+(sel.full?o.temp:0))}</b></td><td style="text-align:right">${piNum(o.total)}</td><td style="text-align:right">${sel.full?(o.temp||'–'):'–'}</td><td style="text-align:right">${o.kd?piNum(o.kd):'–'}</td><td style="text-align:right">${o.n||'–'}</td></tr>`;}).join('')}
    <tr><td><b>Total</b></td><td style="text-align:right"><b>${piNum(sel.total)}</b></td><td style="text-align:right"><b>${piNum(sel.own)}</b></td><td style="text-align:right"><b>${sel.full&&sel.tempN?sel.tempN:'–'}</b></td><td style="text-align:right"><b>${sel.kd?piNum(sel.kd):'–'}</b></td><td style="text-align:right"><b>${sel.n||'–'}</b></td></tr></table></div>
    <p style="font-size:11px;color:var(--tx3)">«Einsatzlisten» = Summe der Personenzahlen aller Einträge (Baustellen, Kundendienst, Werkhöfe, unbekannte). «Temporäre» = Anzahl Personal-Nummern auf der separaten Liste der Temporären – sie sind in den Einsatzlisten nicht enthalten und werden fürs Total dazugezählt (einer Baustelle zuordnen lassen sie sich nicht; eine Person auf zwei Einheiten zählt im Total einmal). Bruchzahlen kommen von Teilzeit-/Teilwochen-Angaben auf den Listen. Wurde eine Einheit in einer KW nicht importiert, fehlt sie in dieser Woche.</p>`;
}
// ═══ EINSATZLISTEN-KONTROLLE ═══
// Welche Einheit (Quelle der Einsatzliste) wurde für welche KW importiert? Erwartet wird jede Einheit, die in den
// letzten EK_LOOKBACK Wochen mindestens einmal importiert wurde. Fehlt sie in der aktuellen KW → Erinnerung
// (Badge am Admin-Knopf, Hinweis beim Start, Liste unter Admin → Einsatzlisten-Kontrolle).
const EK_LOOKBACK=8;
function ekWeek(offset){
  const d=parseDate(today());d.setDate(d.getDate()-((d.getDay()||7)-1)+offset*7);
  const ds=d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
  const year=isoYear(ds),kw=dateToKW(ds);
  return{kw,year,wk:piKdWeek(kw,year)};
}
function ekState(){
  const weeks=[-3,-2,-1,0,1].map(ekWeek),cur=weeks[3];
  const byWk=new Map(piWeeksList().map(w=>[piKdWeek(w.kw,w.year),w]));
  const exp=new Set();
  byWk.forEach((w,wk)=>{if(wk>cur.wk-EK_LOOKBACK&&wk<=cur.wk+1)Object.keys(w.u||{}).forEach(q=>{if(q!=='?')exp.add(q);});});
  // 1 = Liste importiert, 2 = Personal dieser KW für die Abteilung von Hand erfasst («Personal manuell erfassen»), 0 = fehlt
  const manual=(q,w)=>{const d=piQuelleDept(q);return!!d&&data.some(e=>deptParts(e.dept).includes(d)&&(e.personalHistory||[]).some(h=>h.manual&&h.kw===w.kw&&h.year===w.year));};
  const rows=[...exp].sort((a,b)=>a.localeCompare(b)).map(q=>({q,dept:piQuelleDept(q),cells:weeks.map(w=>{const r=byWk.get(w.wk);return(r&&r.u&&q in r.u)?1:manual(q,w)?2:0;})}));
  return{weeks,rows,missing:rows.filter(r=>!r.cells[3]),cur};
}
function ekRefreshBadge(){
  const n=document.body.classList.contains('admin-mode')?ekState().missing.length:0;
  const b=document.getElementById('ek-badge');if(b)b.textContent=n?`(${n} fehlen)`:'';
  const h=document.getElementById('ek-hbadge');if(h){h.textContent=n?String(n):'';h.style.display=n?'inline-block':'none';h.title=n?n+' Einsatzliste(n) für diese KW fehlen':'';}
}
// Einmal pro Tag beim Start: Hinweis, wenn Einsatzlisten der aktuellen KW fehlen
function ekRemind(){
  ekRefreshBadge();
  if(!document.body.classList.contains('admin-mode'))return;
  const st=ekState();if(!st.missing.length)return;
  try{if(localStorage.getItem('ap_ek_day')===today())return;localStorage.setItem('ap_ek_day',today());}catch(e){}
  showToast(`📋 KW ${st.cur.kw}: Einsatzliste fehlt für ${st.missing.slice(0,4).map(r=>r.q).join(', ')}${st.missing.length>4?' +'+(st.missing.length-4):''} – Admin → Einsatzlisten-Kontrolle`,9000);
}
function openEinsatzCheck(){admModal('📋 Einsatzlisten-Kontrolle','<div id="ek-body"></div>',true);renderEinsatzCheck();}
function renderEinsatzCheck(){
  const el=document.getElementById('ek-body');if(!el)return;
  const st=ekState();
  if(!st.rows.length){el.innerHTML='<p>Noch keine Importe vorhanden – die Kontrolle füllt sich mit dem nächsten Personal-Import.</p><p><button type="button" class="ui-btn ui-btn-pri" onclick="document.getElementById(\'adm-bg\').remove();openPersonalImport()">Zum Personal-Import</button></p>';return;}
  const th=st.weeks.map((w,i)=>`<th style="text-align:center;${i===3?'background:var(--sf2)':''}">KW ${w.kw}${w.year!==curIsoYear()?'<br><span style="font-weight:400;font-size:10px">'+w.year+'</span>':''}${i===3?'<br><span style="font-weight:400;font-size:10px">aktuell</span>':i===4?'<br><span style="font-weight:400;font-size:10px">nächste</span>':''}</th>`).join('');
  const cell=(ok,i)=>ok===2?'<td style="text-align:center;color:#10B981;font-weight:700" title="Personal von Hand erfasst">✓<div style="font-size:9px;font-weight:400">manuell</div></td>':ok?'<td style="text-align:center;color:#10B981;font-weight:700">✓</td>':`<td style="text-align:center;${i===3?'color:#DC2626;font-weight:700;background:#FEE2E2':'color:var(--tx3)'}">${i===4?'offen':'✕'}</td>`;
  el.innerHTML=`<p>${st.missing.length?`<b style="color:#DC2626">⚠ ${st.missing.length} von ${st.rows.length} Einheiten ohne Einsatzliste für KW ${st.cur.kw}:</b> ${st.missing.map(r=>escH(r.q)).join(', ')}`:`<b style="color:#10B981">✓ Alle ${st.rows.length} Einheiten haben eine Einsatzliste für KW ${st.cur.kw}.</b>`}</p>
    <div style="overflow-x:auto"><table class="adm-tbl"><tr><th>Einheit (Liste)</th><th>Abteilung</th>${th}</tr>
    ${st.rows.map(r=>`<tr><td><b>${escH(r.q)}</b></td><td>${escH(r.dept||'–')}</td>${r.cells.map((c,i)=>cell(c,i)).join('')}</tr>`).join('')}</table></div>
    <p style="font-size:11px;color:var(--tx3)">Erwartet wird jede Einheit, die in den letzten ${EK_LOOKBACK} Wochen importiert wurde. Pflicht ist die aktuelle KW; die nächste Woche ist nur zur Info. Importe: Admin → Personal-Import.</p>
    <p><button type="button" class="ui-btn ui-btn-pri" onclick="document.getElementById('adm-bg').remove();openPersonalImport()">Zum Personal-Import</button></p>`;
}
// Bestehende Baustelle ist eigentlich Kundendienst: Regel anlegen, Personalverlauf in die erkannten
// Kundendienst-Einträge übernehmen, Baustelle (inkl. offener Planungen) löschen – mit «Rückgängig».
async function siteToKundendienst(id){
  if(!document.body.classList.contains('admin-mode')){showToast('Nur Admins können die Kundendienst-Liste ändern');return;}
  const e=data.find(x=>x.id===id);if(!e)return;
  const nPlans=plans.filter(p=>p.bsId===id&&p.date>=today()).length+beratPlan.filter(p=>p.bsId===id).length;
  const al=(e.pspAliases||[]).filter(a=>a&&piFullPSP(a)!==piFullPSP(e.psp));
  if(!await askConfirm(`«${e.name}» ist eine Kundendienst-Baustelle?\n\n• Die Baustelle wird gelöscht${nPlans?` (inkl. ${nPlans} offener Planung${nPlans===1?'':'en'})`:''}, Audit-Verlauf inklusive.\n• Sie kommt auf die Kundendienst-Liste${al.length?` (auch die Listen-Nummern ${al.join(', ')})`:''} und wird beim Import übersprungen.\n• Ihr Personalverlauf erscheint unter «Erkannte Kundendienst-Einträge».\n\nRückgängig ist direkt danach möglich.`,{ok:'Weiter',danger:true}))return;
  const rule=await piIgnoreAsk({psp:e.psp||'',name:e.name||''},true);
  if(!rule)return;
  undoPoint('«'+e.name+'» als Kundendienst übernommen',()=>{renderAll();if(curView==='cal'){renderCalSB();renderKW();}});
  const rules=[...piIgnoreList(),rule];
  al.forEach((a,i)=>{if(!rules.some(r=>r.kind==='psp'&&piPspKey(r.value)===piPspKey(a)))rules.push({id:Date.now()+i+1,kind:'psp',value:a,dept:rule.dept||''});});
  deptMeta._piIgnore=rules;
  // Personalverlauf → erkannte Kundendienst-Einträge (wie bei einem Import, KW für KW)
  const hist=(e.personalHistory||[]).slice().sort((a,b)=>piKdWeek(a.kw,a.year)-piKdWeek(b.kw,b.year));
  const it={psp:e.psp||'',name:e.name||'',quelle:deptParts(e.dept)[0]||e.dept||'',ignoreRule:rule};
  hist.forEach(h=>piKdRecord([{...it,count:+h.count||0}],h.kw,h.year));
  if(!hist.length&&e.lastPersonalKW)piKdRecord([{...it,count:+e.lastPersonalCount||0}],e.lastPersonalKW,curIsoYear());
  log('Als Kundendienst übernommen (gelöscht)',e.name,'#F59E0B','');
  plans=plans.filter(p=>p.bsId!==id);beratPlan=beratPlan.filter(p=>p.bsId!==id);
  data=data.filter(x=>x.id!==id);
  closeModal();if(selId===id)closeDP();
  saveDepts();saveNow();renderAll();if(curView==='cal'){renderCalSB();renderKW();}
  showToast('🔧 Als Kundendienst übernommen: '+piIgnoreLabel(rule),3500);
}
// Admin → Kundendienst-Liste
function openPiIgnore(){admModal('🔧 Kundendienst-Liste (Personal-Import)','<div id="pii-body"></div>');renderPiIgnore();}
function renderPiIgnore(){
  const el=document.getElementById('pii-body');if(!el)return;
  const list=piIgnoreList();
  el.innerHTML=`<p>Einträge auf den Einsatzlisten, die hier passen, überspringt der Import (sie erscheinen nicht als «unbekannt» und nicht in der Sammelbox). Gilt nur für Einträge, die keiner Baustelle zugeordnet werden können.</p>
    <table class="adm-tbl"><tr><th>Erkennen nach</th><th>Wert</th><th>Einheit</th><th></th></tr>${list.map(r=>`<tr><td>${piIgnoreKindLabel(r.kind)}</td><td><b>${escH(r.kind==='pspall'?r.value+'.xx':r.value)}</b></td><td>${escH(r.dept||'alle')}</td><td style="text-align:right"><button type="button" class="ui-btn" onclick="rmPiIgnore(${r.id})">Löschen</button></td></tr>`).join('')||'<tr><td colspan="4">Keine Einträge.</td></tr>'}</table>
    <p style="margin-top:12px"><button type="button" class="ui-btn ui-btn-pri" onclick="addPiIgnore()">+ Eintrag hinzufügen</button></p>
    <h3>Erkannte Kundendienst-Einträge</h3>
    <p>Alles, was beim Personal-Import als Kundendienst übersprungen wurde (Stand des jeweils neuesten Imports, Einträge ohne Erscheinen seit ${PI_KD_KEEP_WEEKS} Wochen fallen weg). «Verlauf» zeigt das Personal der letzten ${PI_KD_HIST_WEEKS} Wochen (Maus auf einen Balken oder antippen = KW und Anzahl). 🔔 = seit mindestens ${S('kd_streak_weeks')} Wochen am Stück Personal (einstellbar unter Einstellungen → Personal-Import). Ist etwas dabei, das eine echte Baustelle ist: «+ Baustelle» – danach wird der Eintrag normal zugeordnet.</p>
    <input id="pii-q" class="ui-dlg-inp" placeholder="Suchen (PSP, Name, Einheit …)" oninput="renderPiKdSeen()">
    <div id="pii-seen"></div>`;
  renderPiKdSeen();
}
function renderPiKdSeen(){
  const el=document.getElementById('pii-seen');if(!el)return;
  const q=(document.getElementById('pii-q')?.value||'').toLowerCase();
  const all=piKdSeenList(),lastWeek=Math.max(...all.map(x=>piKdWeek(x.kw,x.year)));
  const flag=new Map(all.map(x=>[x.key,piKdFlag(x)]));
  const rows=all.filter(x=>!q||(x.psp+' '+x.name+' '+x.dept+' '+x.rule).toLowerCase().includes(q))
    .sort((a,b)=>flag.get(b.key)-flag.get(a.key)||(a.dept||'').localeCompare(b.dept||'')||(a.name||'').localeCompare(b.name||''));
  if(!rows.length){el.innerHTML='<p>'+(all.length?'Keine Treffer.':'Noch nichts erkannt – die Liste füllt sich beim nächsten Personal-Import.')+'</p>';return;}
  const sum=rows.reduce((a,x)=>a+(+x.count||0),0),nFlag=all.filter(x=>flag.get(x.key)).length;
  const banner=nFlag?`<div style="margin:8px 0;padding:8px 10px;border-radius:8px;background:rgba(245,158,11,.15);border:1px solid var(--orange)">🔔 <b>${nFlag} Kundendienst-Auftr${nFlag===1?'ag':'äge'}</b> seit mindestens ${S('kd_streak_weeks')} Wochen am Stück mit Personal – ein Audit könnte sich lohnen. «+ Baustelle» legt den Auftrag als normale Baustelle an.</div>`:'';
  el.innerHTML=`${banner}<div style="overflow-x:auto"><table class="adm-tbl"><tr><th>PSP</th><th>Name</th><th>Einheit</th><th style="text-align:right">Pers.</th><th style="white-space:nowrap" title="Personal pro Woche, letzte ${PI_KD_HIST_WEEKS} Wochen (grau = 0, leer = keine Angabe) – antippen für Details">Verlauf</th><th>Zuletzt</th><th>Erkannt durch</th><th></th></tr>
    ${rows.map(x=>{const f=flag.get(x.key);return`<tr${f?' style="background:rgba(245,158,11,.10)"':''}><td style="white-space:nowrap">${escH(x.psp||'–')}</td><td>${escH(x.name)}${f?`<div style="color:var(--orange);font-weight:600;font-size:12px">🔔 seit ${f} Wochen Personal – Audit prüfen</div>`:''}</td><td>${escH(x.dept||'–')}</td><td style="text-align:right">${+x.count||0}</td><td style="white-space:nowrap;cursor:pointer" onclick="piKdHistToast('${escH(x.key)}')">${piKdBars(x,lastWeek)}</td><td style="white-space:nowrap">KW ${x.kw}${x.year!==curIsoYear()?' / '+x.year:''}</td><td style="color:var(--tx3)">${escH(x.rule||'–')}</td>
      <td style="text-align:right"><button type="button" class="ui-btn${f?' ui-btn-pri':''}" title="Ist eine echte Baustelle – als Baustelle anlegen" onclick="piKdToSite('${escH(x.key)}')">+ Baustelle</button></td></tr>`;}).join('')}
    <tr><td colspan="3"><b>${rows.length} Einträge</b></td><td style="text-align:right"><b>${sum}</b></td><td colspan="4"></td></tr></table></div>`;
}
function piKdToSite(key){
  const x=piKdSeenList().find(y=>y.key===key);if(!x)return;
  document.getElementById('adm-bg')?.remove();
  openAdd();
  const n=document.getElementById('f-name'),p=document.getElementById('f-psp');
  if(n)n.value=x.name||'';if(p&&x.psp)p.value=x.psp;
  piNewSitePending(x,x.kw,x.year,'kd');
  showToast('Baustelle erfassen – beim nächsten Import wird der Eintrag dann normal zugeordnet',4500);
}
async function addPiIgnore(){if(await piIgnoreAsk({psp:'',name:''})){sammelboxClean();renderPiIgnore();}}
function rmPiIgnore(id){
  if(!document.body.classList.contains('admin-mode')){showToast('Nur Admins');return;}
  undoPoint('Kundendienst-Eintrag gelöscht',()=>renderPiIgnore());
  piIgnoreSave(piIgnoreList().filter(r=>r.id!==id));renderPiIgnore();
}
// Legt den Eintrag in eine einfache Sammelbox (nur für diese Session), damit man mehrere
// unbekannte Baustellen sammeln und anschliessend nacheinander in Ruhe anlegen kann.
function piCollectUnknown(idx){
  if(!_piPending)return;
  const item=_piPending.buckets.unknown[idx];
  if(!item)return;
  window._piCollectBox=window._piCollectBox||[];
  const dup=window._piCollectBox.find(x=>piPspKey(x.psp)===piPspKey(item.psp)&&piNormName(x.name)===piNormName(item.name));
  if(dup){dup.count=item.count;dup.quelle=item.quelle||dup.quelle;}
  else window._piCollectBox.push({psp:item.psp||'',name:item.name,count:item.count,quelle:item.quelle||'',kw:_piPending.targetKW,year:_piPending.targetYear||curIsoYear()});
  if(dup){dup.kw=_piPending.targetKW;dup.year=_piPending.targetYear||curIsoYear();}
  _piPending.buckets.unknown.splice(idx,1);
  saveNow();
  piRenderPreview();
}
// ═══ Temporäre Mitarbeitende (aus Personal-Import) ═══
function twOpenOnly(){try{return localStorage.getItem('ap_tw_open')==='1';}catch(e){return false;}}
function twSetOpenOnly(v){try{localStorage.setItem('ap_tw_open',v?'1':'');}catch(e){}openTempWorkers();}
function openTempWorkers(){
  const all=window._tempWorkers||[],oo=twOpenOnly();
  const list=oo?all.filter(t=>!twCopied(t.pnr)):all;
  const cb=document.getElementById('tw-open-only');if(cb)cb.checked=oo;
  const tbody=document.getElementById('tw-list');
  if(tbody){
    tbody.innerHTML=list.length?list.map((t,i)=>{
      // Trennlinie einfügen, sobald sich die Einheit gegenüber der vorherigen Zeile ändert
      const newGroup=i===0||list[i-1].quelle!==t.quelle;
      const sep=newGroup&&i>0?'border-top:2px solid var(--tx3)':'';
      return`
      <tr style="border-bottom:1px solid var(--bd);${sep}">
        <td style="padding:6px 8px;color:var(--tx);font-weight:600">
          <span style="display:inline-flex;align-items:center;gap:6px">
            ${t.pnr}
            ${twBtnHTML(t.pnr)}
          </span>
        </td>
        <td style="padding:6px 8px;color:var(--tx3)">${t.quelle||''}</td>
      </tr>`;
    }).join('')
      :`<tr><td colspan="2" style="padding:14px 8px;text-align:center;color:var(--tx3)">${all.length?'✓ Alle diesen Monat kopiert.':'Keine temporären Mitarbeitenden importiert.'}</td></tr>`;
  }
  twCopiedInfo();
  document.getElementById('tw-bg').style.display='flex';
}
// «Kopiert»-Haken pro Personal-Nr, gilt für den laufenden Monat (deptMeta._twCopied = {pnr:'JJJJ-MM'}):
// bleibt über Neuzeichnen und weitere Importe erhalten, im nächsten Monat sind alle wieder offen
function twMonth(){return today().slice(0,7);}
function twCopied(pnr){return((deptMeta._twCopied||{})[pnr])===twMonth();}
function twBtnHTML(pnr){
  const c=twCopied(pnr);
  return`<button onclick="copyTempPnr('${pnr}',this)" title="${c?'Diesen Monat kopiert – nochmals kopieren':'Personal-Nr kopieren'}" style="border:none;background:${c?'#D1FAE5':'var(--sf2)'};border-radius:6px;padding:6px 10px;min-width:36px;min-height:32px;cursor:pointer;font-size:13px;color:${c?'#047857':'var(--tx2)'};font-weight:${c?'700':'400'};line-height:1">${c?'✓':'📋'}</button>`;
}
function copyTempPnr(pnr,btn){
  return navigator.clipboard.writeText(pnr).then(()=>{
    deptMeta._twCopied=deptMeta._twCopied||{};
    deptMeta._twCopied[pnr]=twMonth();
    saveDepts();
    if(twOpenOnly()||!btn)openTempWorkers();else{btn.outerHTML=twBtnHTML(pnr);twCopiedInfo();}
    return true;
  }).catch(()=>{showToast('⚠ Kopieren nicht möglich',2500);return false;});
}
// Kopiert die erste noch nicht kopierte Personal-Nr (Reihenfolge der Liste) und meldet, wie viele noch offen sind
function twCopyNext(){
  const list=window._tempWorkers||[];
  const t=list.find(x=>!twCopied(x.pnr));
  if(!t){showToast(list.length?'✓ Alle diesen Monat kopiert':'Keine temporären Mitarbeitenden',2500);return;}
  copyTempPnr(t.pnr,null).then(ok=>{if(!ok)return;
    const rest=new Set(list.filter(x=>!twCopied(x.pnr)).map(x=>x.pnr)).size;
    showToast(`📋 ${t.pnr} kopiert${t.quelle?' ('+t.quelle+')':''} – noch ${rest} offen`,3000);});
}
function twResetCopied(){deptMeta._twCopied={};saveDepts();openTempWorkers();}
function twCopiedInfo(){
  const el=document.getElementById('tw-copied-info');if(!el)return;
  const list=window._tempWorkers||[],n=new Set(list.filter(t=>twCopied(t.pnr)).map(t=>t.pnr)).size,all=new Set(list.map(t=>t.pnr)).size;
  el.textContent=all?`✓ ${n} von ${all} diesen Monat kopiert`:'';
}
function updateTempWorkersBadge(){
  const badge=document.getElementById('tw-count-badge');
  if(badge){const n=(window._tempWorkers||[]).length;badge.textContent=n?`(${n})`:'';}
}
function exportTempWorkersCSV(){
  const list=window._tempWorkers||[];
  let csv='Personal-Nr;Einheit\n';
  list.forEach(t=>{csv+=`${t.pnr};${t.quelle||''}\n`;});
  const blob=new Blob([csv],{type:'text/csv;charset=utf-8'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='temporaere_mitarbeitende_'+today()+'.csv';
  a.click();
}
function openSammelbox(){
  sammelboxClean();
  const box=window._piCollectBox||[];
  const activeOptions=data.filter(e=>e.active).sort((a,b)=>a.name.localeCompare(b.name)).map(e=>`<option value="${e.id}">${e.name}${e.psp?' ('+e.psp+')':''}</option>`).join('')
    +(data.some(e=>!e.active)?`<optgroup label="— inaktive Baustellen —">${data.filter(e=>!e.active).sort((a,b)=>a.name.localeCompare(b.name)).map(e=>`<option value="${e.id}">${e.name}${e.psp?' ('+e.psp+')':''} (inaktiv)</option>`).join('')}</optgroup>`:'');
  const stEl=document.getElementById('pisb-store');
  if(stEl)stEl.innerHTML=!sbConnected?'<span style="color:#D97706">⚠ Keine Verbindung zur Datenbank – zurzeit nur auf diesem Gerät gespeichert.</span>'
    :sbMissingCols.has('piCollectBox')?'<span style="color:#DC2626">⚠ Die Sammelbox wird zurzeit <b>nur auf diesem Gerät</b> gespeichert (Spalte fehlt in der Datenbank). Admin → Anleitung & SQL → Skript ausführen, dann ist sie für alle gespeichert.</span>'
    :'<span style="color:#10B981">✓ In der Datenbank gespeichert – auf allen Geräten und für das ganze Team verfügbar.</span>';
  const list=document.getElementById('sb-list');
  if(list){
    list.innerHTML=box.length?box.map((it,ci)=>`
      <div style="padding:8px 10px;background:var(--sf2);border-radius:8px;margin-bottom:6px;font-size:12px;color:var(--tx)">
        <div style="margin-bottom:6px">${it.manual?'✍️':'📄'} ${listLabel(it)} <span style="color:var(--tx3)">(${it.count} Pers.${it.kw?` · KW ${it.kw}`:''})</span>${it.manual?' <span style="font-size:10px;padding:1px 6px;border-radius:4px;background:#DBEAFE;color:#1D4ED8">von Hand erfasst</span>':''}</div>
        <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
          ${bsPickerHTML('sb-sel-'+ci,'width:320px;max-width:100%')}
          <button onclick="sbAssign(${ci})" style="padding:4px 10px;border-radius:6px;border:none;background:#3B82F6;color:#fff;font-size:11px;cursor:pointer">Zuordnen</button>
          <button onclick="sbCreate(${ci})" style="padding:4px 10px;border-radius:6px;border:1px solid #10B981;background:transparent;color:#10B981;font-size:11px;cursor:pointer">+ Neue Baustelle</button>
          <button onclick="sbIgnore(${ci})" style="padding:4px 10px;border-radius:6px;border:1px solid #F59E0B;background:transparent;color:#B45309;font-size:11px;cursor:pointer" title="Als Kundendienst merken – kommt nie mehr">🔧 Kundendienst</button>
          <button onclick="sbRemove(${ci})" style="padding:4px 10px;border-radius:6px;border:1px solid var(--bd);background:transparent;color:var(--tx2);font-size:11px;cursor:pointer">✕ Entfernen</button>
        </div>
      </div>`).join('')
      :'<div style="font-size:12px;color:var(--tx2)">Sammelbox ist leer.</div>';
  }
  document.getElementById('pisb-bg').style.display='flex';
}
function sbRemove(ci){(window._piCollectBox||[]).splice(ci,1);saveNow();openSammelbox();}
// Direktes Zuordnen aus der Sammelbox zu einer bestehenden Baustelle - wendet dieselbe
// Pausieren/Reaktivieren-Logik an wie ein normaler Import, nur ausserhalb des Import-Flows.
function sbAssign(ci){
  const it=(window._piCollectBox||[])[ci];
  const sel=document.getElementById('sb-sel-'+ci);
  const targetId=sel&&sel.value;
  if(!it||!targetId)return;
  const e=data.find(x=>String(x.id)===String(targetId));
  if(!e)return;
  if(it.psp){
    const np=piFullPSP(it.psp);
    e.pspAliases=e.pspAliases||[];
    if(!e.pspAliases.includes(np))e.pspAliases.push(np);
  }else{
    const nn=piNormName(it.name);
    e.nameAliases=e.nameAliases||[];
    if(!e.nameAliases.includes(nn))e.nameAliases.push(nn);
  }
  {const w=piItemWeek(it);if(w&&it.count!=null)recordPersonalManual(e,w.kw,w.year,+it.count||0,!!it.manual);}
  if(it.manual){}   // von Hand erfasst: wie «Personal manuell erfassen» – Status bleibt
  else if(it.count===0){if(!e.paused){e.paused=true;e.pauseReason='Import (Sammelbox): kein Personal';e.pauseUntil=null;log('Pausiert ⏸ (Sammelbox)',e.name,'#94A3B8','');}}
  else if(it.count>S('pi_review_max')){if(e.paused){e.paused=false;e.pauseReason=null;e.pauseUntil=null;log('Reaktiviert ▶ (Sammelbox)',e.name,'#10B981','');}}
  window._piCollectBox.splice(ci,1);
  saveNow();renderAll();
  showToast('✓ Zugeordnet: '+e.name,2000);
  openSammelbox();
}
// KW eines Import-Eintrags; ältere Sammelbox-Einträge ohne KW: neueste importierte Woche
function piItemWeek(it,kw,yr){
  if(kw)return{kw,year:yr||curIsoYear()};
  if(it&&it.kw)return{kw:it.kw,year:it.year||curIsoYear()};
  let best=null;
  data.forEach(e=>(e.personalHistory||[]).forEach(h=>{if(!h.manual&&(!best||h.year>best.year||(h.year===best.year&&h.kw>best.kw)))best=h;}));
  return best?{kw:best.kw,year:best.year}:null;
}
// «+ Neue Baustelle» aus Sammelbox / Import / Kundendienst-Liste: Personal beim Speichern übernehmen
function piNewSitePending(it,kw,yr,src){
  const w=piItemWeek(it,kw,yr);
  window._newSitePersonal={src,psp:it.psp||'',name:it.name||'',count:it.count==null?null:+it.count||0,kw:w&&w.kw,year:w&&w.year,hist:src==='kd'?piKdHist(it):null,manual:!!it.manual};
}
function piApplyNewSite(e){
  const x=window._newSitePersonal;window._newSitePersonal=null;
  if(!x)return;
  if(x.src==='box'){
    const box=window._piCollectBox||[],i=box.findIndex(b=>piPspKey(b.psp)===piPspKey(x.psp)&&piNormName(b.name)===piNormName(x.name));
    if(i>=0)box.splice(i,1);
    if(typeof updateSbBadge==='function')updateSbBadge();
  }
  // Abweichende Schreibweise auf der Liste als Alias merken, damit der nächste Import zuordnet
  if(x.psp&&piFullPSP(x.psp)&&piFullPSP(x.psp)!==piFullPSP(e.psp)){e.pspAliases=e.pspAliases||[];if(!e.pspAliases.includes(piFullPSP(x.psp)))e.pspAliases.push(piFullPSP(x.psp));}
  else if(!x.psp&&x.name&&piNormName(x.name)!==piNormName(e.name)){e.nameAliases=e.nameAliases||[];if(!e.nameAliases.includes(piNormName(x.name)))e.nameAliases.push(piNormName(x.name));}
  if(x.count==null||!x.kw)return;
  (x.hist||[]).forEach(h=>recordPersonalManual(e,h.kw,h.year,+h.count||0,false));   // Kundendienst: ganzer Verlauf
  recordPersonalManual(e,x.kw,x.year,x.count,!!x.manual);
  setTimeout(()=>showToast(`👷 Personal übernommen: ${x.count} Pers. (KW ${x.kw}${x.year!==curIsoYear()?' / '+x.year:''})`,3500),400);
}
function sbCreate(ci){
  const it=(window._piCollectBox||[])[ci];
  if(!it)return;
  document.getElementById('pisb-bg').style.display='none';
  openAdd();
  const nameEl=document.getElementById('f-name');
  const pspEl=document.getElementById('f-psp');
  if(nameEl)nameEl.value=it.name||'';
  if(pspEl&&it.psp)pspEl.value=it.psp;
  if(it.dept&&getAllDepts().includes(it.dept))fillFDept(it.dept);
  // Personal und Entfernen aus der Sammelbox erst beim Speichern (Abbrechen → bleibt in der Sammelbox)
  piNewSitePending(it,it.kw,it.year,'box');
}
function confirmPersonalImport(){
  if(!_piPending)return;
  usageWF('import');
  const{buckets,targetKW,temporaere}=_piPending;
  // Immer die AKTUELLE Baustelle aus data per ID nachschlagen, statt der beim Öffnen der
  // Vorschau gespeicherten Referenz zu vertrauen - falls in der Zwischenzeit ein
  // Supabase-Sync die data-Liste ausgetauscht hat, würde man sonst ein verwaistes,
  // nicht mehr angezeigtes Objekt verändern (Änderung würde nirgends sichtbar).
  const liveEntry=it=>it.match&&it.match.entry?(data.find(x=>x.id===it.match.entry.id)||it.match.entry):null;
  // Personal-Zahl an der Baustelle festhalten - unabhängig von Häkchen (Detail-Panel, Verlauf, Tourguide).
  //  - alle erkannten Baustellen inkl. «dauerhaft ausgeschlossen»: Zahl laut Liste
  //  - «nicht auf der Liste» (nur vollständig importierte Abteilungen): 0 für diese KW
  // Werkhöfe und «Unbekannt» erhalten nichts.
  const yr=_piPending.targetYear||new Date().getFullYear();
  let kdNewFlags=0;
  if((buckets.kundendienst||[]).length||piKdSeenList().length){
    const before=new Set(piKdSeenList().filter(x=>piKdFlag(x)).map(x=>x.key));
    piKdRecord(buckets.kundendienst||[],targetKW,yr,(_piPending.coverage&&_piPending.coverage.quellen)||[...new Set((_piPending.rawEntries||[]).map(r=>r.quelle).filter(Boolean))]);
    kdNewFlags=piKdSeenList().filter(x=>piKdFlag(x)&&!before.has(x.key)).length;
    saveDepts();
  }
  piWeekRecord(_piPending.rawEntries||[],buckets.kundendienst||[],temporaere||[],targetKW,yr);saveDepts();
  const impQ=piImportQuellen();
  const recordPersonal=(e,count,src)=>{
    if(!e)return;
    // Personen pro Liste: Listen dieses Imports ersetzen, andere Listen derselben KW behalten -> Summe
    const old=(e.personalHistory||[]).find(h=>h.kw===targetKW&&h.year===yr);
    if(src){const o={};if(old&&old.src)Object.entries(old.src).forEach(([q,n])=>{if(!impQ.has(q))o[q]=n;});Object.assign(o,src);src=o;count=Object.values(src).reduce((a,b)=>a+b,0);}
    // Personalverlauf: pro KW ein Wert (erneuter Import derselben KW überschreibt), max. 52 Wochen
    e.personalHistory=(e.personalHistory||[]).filter(h=>!(h.kw===targetKW&&h.year===yr));
    e.personalHistory.push(src?{kw:targetKW,year:yr,count,src}:{kw:targetKW,year:yr,count});
    e.personalHistory.sort((a,b)=>a.year-b.year||a.kw-b.kw);
    if(e.personalHistory.length>S('pi_history_weeks'))e.personalHistory=e.personalHistory.slice(-S('pi_history_weeks'));
    // «letzter Wert» = neueste Woche im Verlauf (ein Nachimport einer älteren Woche ändert ihn nicht)
    const last=e.personalHistory[e.personalHistory.length-1];
    if(last){e.lastPersonalKW=last.kw;e.lastPersonalCount=last.count;}
  };
  [...buckets.pause,...buckets.review,...buckets.reactivate,...buckets.noop,...buckets.reactivateInactive,...buckets.inactiveInfo,...(buckets.excluded||[])].forEach(it=>{
    if(!it.match)return;
    recordPersonal(liveEntry(it),it.count,it.sources||it.quelle?piSrcOf(it):null);
  });
  (buckets.missing||[]).forEach(it=>recordPersonal(liveEntry(it),0,{}));
  // pausierte Baustellen geprüfter Abteilungen, die nicht auf der Liste stehen: 0 festhalten (Liste links zeigt sonst alte Zahlen)
  {const cov=new Set(((_piPending.coverage&&_piPending.coverage.covered)||[]).map(x=>x.dept));
   const seen=new Set();['pause','review','reactivate','noop','reactivateInactive','inactiveInfo','excluded','missing'].forEach(k=>(buckets[k]||[]).forEach(it=>{if(it.match&&it.match.entry)seen.add(it.match.entry.id);}));
   if(cov.size)data.filter(e=>e.active!==false&&e.paused&&e.type!=='werkhof'&&!seen.has(e.id)&&deptParts(e.dept).some(d=>cov.has(d))&&!piWaitOther(e,targetKW,yr,impQ).length).forEach(e=>recordPersonal(e,0,{}));}
  // Temporäre Mitarbeitende: PRO EINHEIT ersetzen, nicht global anhängen. Wenn eine Einheit
  // (z.B. "Terratech AG") neu importiert wird, fliegen ihre alten Nummern raus und werden durch
  // die neuen ersetzt - so verschwinden auch Nummern korrekt wieder, wenn die Person nicht mehr
  // temporär im Einsatz ist. Andere, in diesem Import nicht enthaltene Einheiten bleiben
  // unangetastet.
  if(temporaere&&temporaere.length){
    const quellenInDiesemImport=new Set(temporaere.map(t=>t.quelle));
    window._tempWorkers=(window._tempWorkers||[]).filter(t=>!quellenInDiesemImport.has(t.quelle));
    window._tempWorkers.push(...temporaere);
    window._tempWorkers.sort((a,b)=>a.quelle.localeCompare(b.quelle)||a.pnr.localeCompare(b.pnr));
  }
  let n=0,aliasesSaved=0;
  const checked=(key,idx)=>{
    const el=document.querySelector(`input[data-key="${key}"][data-idx="${idx}"]`);
    return el?el.checked:false;
  };
  const persistAlias=it=>{
    if(!it.match||it.match.how!=='alias')return;
    const e=liveEntry(it);
    const np=piFullPSP(it.match.aliasPsp);
    const nn=piNormName(it.match.aliasName);
    e.pspAliases=e.pspAliases||[];
    e.nameAliases=e.nameAliases||[];
    let added=false;
    if(np&&!e.pspAliases.includes(np)){e.pspAliases.push(np);added=true;}
    if(nn&&!e.nameAliases.includes(nn)){e.nameAliases.push(nn);added=true;}
    if(added)aliasesSaved++;
  };
  [...buckets.pause,...buckets.review,...buckets.reactivate,...buckets.noop,...buckets.reactivateInactive,...buckets.inactiveInfo,...(buckets.excluded||[])].forEach(persistAlias);
  buckets.pause.forEach((it,i)=>{
    if(!checked('pause',i)||!it.match)return;
    const e=liveEntry(it);
    e.paused=true;e.pauseReason='Import: kein Personal (KW '+_piPending.targetKW+')';e.pauseUntil=null;
    log('Pausiert ⏸ (Import)',e.name,'#94A3B8','');n++;
  });
  (buckets.missing||[]).forEach((it,i)=>{
    if(!checked('missing',i))return;
    const e=liveEntry(it);if(!e||e.paused)return;
    e.paused=true;e.pauseReason='Import: nicht auf Einsatzliste (KW '+_piPending.targetKW+')';e.pauseUntil=null;
    log('Pausiert ⏸ (nicht auf Liste)',e.name,'#94A3B8','');n++;
  });
  buckets.reactivate.forEach((it,i)=>{
    if(!checked('reactivate',i)||!it.match)return;
    const e=liveEntry(it);
    e.paused=false;e.pauseReason=null;e.pauseUntil=null;
    log('Reaktiviert ▶ (Import)',e.name,'#10B981','');n++;
  });
  buckets.review.forEach((it,i)=>{
    if(!checked('review',i)||!it.match)return;
    const e=liveEntry(it);
    e.paused=true;e.pauseReason='Import: nur '+it.count+' Person(en) (KW '+_piPending.targetKW+')';e.pauseUntil=null;
    log('Pausiert ⏸ (Prüfen, Import)',e.name,'#F59E0B','');n++;
  });
  buckets.reactivateInactive.forEach((it,i)=>{
    if(!checked('reactivateInactive',i)||!it.match)return;
    const e=liveEntry(it);
    e.active=true;e.paused=false;e.pauseReason=null;e.pauseUntil=null;
    log('Reaktiviert (war inaktiv) ▶ (Import)',e.name,'#8B5CF6','');n++;
  });
  // "Unbekannt" (unaufgelöst) wird bewusst nicht automatisch verändert.
  renderAll();
  saveNow();
  document.getElementById('pi-bg').style.display='none';
  const impYear=_piPending.targetYear||new Date().getFullYear();
  setTimeout(()=>checkPlansAfterImport(targetKW,impYear),600);
  showToast(`✓ ${n} Baustellen aktualisiert`+(aliasesSaved?`, ${aliasesSaved} Alias-Zuordnung(en) gespeichert`:'')
    +(kdNewFlags?` · 🔔 ${kdNewFlags} Kundendienst-Auftr${kdNewFlags===1?'ag':'äge'} seit ${S('kd_streak_weeks')} Wochen mit Personal – Audit prüfen (Admin → Kundendienst-Liste)`:''),kdNewFlags?9000:4000);
}

async function clearGhostAudits(){
  const count=(window._ghostAudits||[]).length;
  if(!await askConfirm(`${count} Ghost-Audits (IB/ASP Zählungen) löschen?`,{ok:'Löschen',danger:true}))return;
  if(!await askAdminPw('Ghost-Audits löschen'))return;
  undoPoint(`${count} Ghost-Audits gelöscht`);
  window._ghostAudits=[];
  saveNow();
  showToast('🗑 Ghost-Audits gelöscht',2000);
}
async function clearAllPersons(){
  if(!await askConfirm('Alle '+persons.length+' Personen löschen? Personen-Audits bleiben erhalten.',{ok:'Alle löschen',danger:true}))return;
  if(!await askAdminPw('Alle Personen löschen'))return;
  undoPoint('Alle Personen gelöscht',()=>renderPersonRegister());
  persons=[];
  localStorage.setItem('anliker_persons',JSON.stringify(persons));
  saveNow();
  showToast('🗑 Alle Personen gelöscht',2000);
}
function openReset(){
  if(!adminMode){showToast('Admin-Modus erforderlich');return;}
  document.getElementById('reset-bg').style.display='flex';
}

async function confirmReset(){
  if(!await askAdminPw('Alles zurücksetzen (alle Baustellen, Planungen und Audits für alle Benutzer)'))return;
  document.getElementById('reset-bg').style.display='none';
  // Vor dem Löschen automatisch eine Sicherung herunterladen
  teamExport();
  data=[];plans=[];ferien=[];auditors=['Alain Groelly','René Rottenberger','Niklaus Meier','Matthias Knotz'];
  personAudits=[];window._ghostAudits=[];tlog=[];
  // Über den normalen Speicherweg: die Löschung wird wie jede Änderung synchronisiert.
  // Der alte Stand bleibt im Verlauf (Admin → Verlauf & Wiederherstellen) erhalten.
  saveNow();
  showToast(sbConnected?'🗑 Alles gelöscht – Sicherung wurde heruntergeladen':'🗑 Lokal gelöscht',3000);
  renderAll();buildDF();buildAudSels();updateAdminUI();
}

