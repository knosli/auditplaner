// ═══ MERGE: Änderungen mehrerer Benutzer zusammenführen ═══
// Reine Funktionen ohne Zugriff auf den App-Zustand (dadurch einzeln testbar, siehe tests/).
//
// Prinzip (3-Wege-Merge): «base» ist der letzte gemeinsame Stand vom Server, «local» der
// eigene Stand, «remote» der aktuelle Server-Stand. Was nur eine Seite geändert hat, wird
// übernommen. Haben beide denselben Datensatz geändert, wird Feld für Feld zusammengeführt;
// nur wenn beide dasselbe Feld geändert haben, gewinnt die eigene (neuere) Änderung.

function mgClone(v){return v===undefined?undefined:JSON.parse(JSON.stringify(v));}
// Gleichheit nach INHALT: Reihenfolge der Schlüssel in Objekten zählt nicht (die Datenbank – z.B. der Admin-Schutz mit jsonb –
// darf sie umsortieren), Reihenfolge in Listen schon.
function mgCanon(v){
  if(Array.isArray(v))return '['+v.map(x=>x===undefined?'null':mgCanon(x)).join(',')+']';
  if(v!==null&&typeof v==='object'){
    if(typeof v.toJSON==='function')return mgCanon(v.toJSON());
    return '{'+Object.keys(v).filter(k=>v[k]!==undefined&&typeof v[k]!=='function').sort().map(k=>JSON.stringify(k)+':'+mgCanon(v[k])).join(',')+'}';
  }
  const s=JSON.stringify(v);return s===undefined?'undefined':s;
}
function mgEq(a,b){if(a===b)return true;const sa=JSON.stringify(a),sb=JSON.stringify(b);return sa===sb||(sa!==undefined&&sb!==undefined&&sa.length===sb.length&&mgCanon(a)===mgCanon(b));}
function mgIsObj(v){return v!==null&&typeof v==='object'&&!Array.isArray(v);}

// Liste von Datensätzen mit eindeutiger id?
function mgHasIds(arr){
  const seen=new Set();
  for(const x of arr){
    if(!mgIsObj(x)||x.id===undefined||x.id===null)return false;
    const k=String(x.id);if(seen.has(k))return false;seen.add(k);
  }
  return true;
}

function mgMerge(base,local,remote){
  if(mgEq(local,base))return remote;
  if(mgEq(remote,base)||mgEq(local,remote))return local;
  if(mgIsObj(local)&&mgIsObj(remote))return mgMergeObj(mgIsObj(base)?base:{},local,remote);
  if(Array.isArray(local)&&Array.isArray(remote)){
    const b=Array.isArray(base)?base:[];
    if(mgHasIds(b)&&mgHasIds(local)&&mgHasIds(remote))return mgMergeById(b,local,remote);
    return mgMergeSet(b,local,remote);
  }
  return local;
}

function mgMergeObj(b,l,r){
  const out={};
  for(const k of new Set([...Object.keys(r),...Object.keys(l)])){
    const inB=k in b,inL=k in l,inR=k in r;
    if(inB&&!inL&&(!inR||mgEq(r[k],b[k])))continue; // lokal gelöscht
    if(inB&&!inR&&(!inL||mgEq(l[k],b[k])))continue; // anderswo gelöscht
    if(!inL){out[k]=r[k];continue;}
    if(!inR){out[k]=l[k];continue;}
    // Nutzungsstatistik (deptMeta._usage): Zähler beider Seiten addieren statt «eigene gewinnt» (Review v3.65 M6)
    out[k]=k==='_usage'?mgMergeCount(b[k],l[k],r[k]):mgMerge(b[k],l[k],r[k]);
  }
  return out;
}
// Zähler zusammenführen: Zahlen = Basis + eigener Zuwachs + fremder Zuwachs; Listen positionsweise (z.B. Wochentage);
// Objekte Schlüssel für Schlüssel; Texte wie sonst (eigene Änderung gewinnt).
function mgMergeCount(b,l,r){
  if(l===undefined)return r;if(r===undefined)return l;
  if(typeof l==='number'&&typeof r==='number'){const bn=typeof b==='number'?b:0;return Math.max(0,l+r-bn);}
  if(Array.isArray(l)&&Array.isArray(r)){const B=Array.isArray(b)?b:[],out=[];
    for(let i=0;i<Math.max(l.length,r.length);i++)out.push(mgMergeCount(B[i],i<l.length?l[i]:B[i],i<r.length?r[i]:B[i]));
    return out;}
  if(mgIsObj(l)&&mgIsObj(r)){const B=mgIsObj(b)?b:{},out={};
    for(const k of new Set([...Object.keys(r),...Object.keys(l)]))out[k]=mgMergeCount(B[k],k in l?l[k]:B[k],k in r?r[k]:B[k]);
    return out;}
  return mgMerge(b,l,r);
}

function mgMergeById(b,l,r){
  const idx=a=>new Map(a.map(x=>[String(x.id),x]));
  const B=idx(b),L=idx(l),R=idx(r),done=new Set(),out=[];
  for(const x of [...r,...l]){
    const id=String(x.id);if(done.has(id))continue;done.add(id);
    const inB=B.has(id),inL=L.has(id),inR=R.has(id);
    if(inB&&!inL&&(!inR||mgEq(R.get(id),B.get(id))))continue; // lokal gelöscht
    if(inB&&!inR&&(!inL||mgEq(L.get(id),B.get(id))))continue; // anderswo gelöscht
    if(!inL){out.push(R.get(id));continue;}
    if(!inR){out.push(L.get(id));continue;}
    out.push(mgMerge(B.get(id),L.get(id),R.get(id)));
  }
  return out;
}

// Listen ohne ids (z.B. Namen, ältere Planungen): Einträge werden als Ganzes verglichen.
// Hinzufügen und Entfernen beider Seiten wird übernommen; gleiche Ergänzungen nur einmal.
function mgMergeSet(b,l,r){
  const key=x=>mgCanon(x);   // nach Inhalt (Schlüssel-Reihenfolge egal), wie mgEq – Review v3.65 M7
  const cnt=a=>{const m=new Map();for(const x of a){const k=key(x);m.set(k,(m.get(k)||0)+1);}return m;};
  const B=cnt(b),L=cnt(l),R=cnt(r),F=new Map();
  for(const k of new Set([...B.keys(),...L.keys(),...R.keys()])){
    const bn=B.get(k)||0,dl=(L.get(k)||0)-bn,dr=(R.get(k)||0)-bn;
    F.set(k,dl>0&&dr>0?bn+Math.max(dl,dr):Math.max(0,bn+dl+dr));
  }
  const out=[];
  for(const x of [...r,...l]){const k=key(x),n=F.get(k)||0;if(n>0){out.push(x);F.set(k,n-1);}}
  return out;
}

// Ganzen Zustand (Objekt mit einem Eintrag pro Datenfeld) zusammenführen.
// Felder, die auf dem Server fehlen (undefined), bleiben lokal unverändert.
function mgMergeAll(base,local,remote){
  const out={};
  for(const f of Object.keys(local)){
    if(remote[f]===undefined){out[f]=local[f];continue;}
    out[f]=mgMerge(base?base[f]:undefined,local[f],remote[f]);
  }
  return out;
}

// Lesbare Zusammenfassung, was sich zwischen zwei Ständen geändert hat.
const MG_LABELS={plans:'Planungen',auditors:'Auditoren',ferien:'Ferien',ghostAudits:'Ghost-Audits',
  personAudits:'Personen-Audits',beratPlan:'Beratungs-Planungen',persons:'Personen',auditorMeta:'Auditor-Angaben',
  auditorColors:'Auditor-Farben',piCollectBox:'Sammelbox',auditTarget:'Audit-Ziel',tempWorkers:'Temporäre Mitarbeitende',
  ferienWunsch:'Wunschferien',orsKey:'Routen-Schlüssel',deptMeta:'Abteilungen',rapporte:'Rapporte'};

// Felder, die beim Vergleich einer Baustelle nicht einzeln aufgeführt werden (automatisch nachgeführt)
const MG_SKIP={lat:1,lng:1,auditHistory:1,personalHistory:1,lastPersonalKW:1,lastPersonalCount:1,lastKW:1,createdAt:1,plannedKW:1,pausedAt:1,beratungen:1};
const MG_FIELD_LABELS={name:'Name',addr:'Adresse',psp:'PSP',prv:'PRV',bc:'BC',sap:'SAP',dept:'Abteilung',rhythm:'Rhythmus',type:'Art',
  lastAudit:'Letztes Audit',note:'Notiz',paused:'Pausiert',pauseReason:'Pausegrund',pauseUntil:'Pausiert bis',active:'Aktiv',auditor:'Auditor',
  zeitbedarf:'Zeitbedarf',fixVisit:'Fester Besuchstermin',noAudit:'Kein Audit',linkGroup:'Verknüpfung',date:'Datum',time:'Uhrzeit',von:'von',bis:'bis',
  person:'Person',bs:'Baustelle',kat:'Abteilung',firma:'Firma',planned:'Geplant',vorname:'Vorname',nachname:'Nachname',abt:'Abteilung',ort:'Ort',
  spez:'Spezialität',pnr:'Personalnummer',type_:'Art',count:'Anzahl'};
function mgVal(v){
  if(v===undefined||v===null||v==='')return '–';
  if(v===true)return 'ja';if(v===false)return 'nein';
  if(typeof v==='object')return '(geändert)';
  const s=String(v);return '«'+(s.length>40?s.slice(0,38)+'…':s)+'»';
}
// Geänderte Felder zweier Datensätze: «Feld: alt → neu», höchstens max Stück
function mgFieldDiff(o,x,max){
  const out=[];
  for(const k of new Set([...Object.keys(o),...Object.keys(x)])){
    if(MG_SKIP[k]||k==='id'||mgEq(o[k],x[k]))continue;
    out.push((MG_FIELD_LABELS[k]||k)+': '+mgVal(o[k])+' → '+mgVal(x[k]));
  }
  return out.length>max?[...out.slice(0,max),'+'+(out.length-max)+' weitere']:out;
}
// Lesbarer Name eines Eintrags je Liste (Baustellenname bei Planungen usw.)
function mgItemName(f,x,sites){
  if(!mgIsObj(x))return '«'+String(x)+'»';
  const site=id=>{const s=(sites||[]).find(e=>String(e.id)===String(id));return s?s.name:'(gelöschte Baustelle)';};
  const dt=x.date?' am '+x.date:'';
  const who=x.auditor?' ('+x.auditor+')':'';
  switch(f){
    case 'plans':return 'Audit-Planung «'+site(x.bsId)+'»'+dt+who;
    case 'beratPlan':return 'Beratung «'+site(x.bsId)+'»'+dt+who;
    case 'personAudits':return 'Personen-Audit «'+(x.person||'?')+'»'+(x.bs?' / '+x.bs:'')+dt+who;
    case 'ferien':case 'ferienWunsch':return (f==='ferien'?'Ferien ':'Wunschferien ')+(x.auditor||'?')+(x.von?' '+x.von+' bis '+x.bis:'');
    case 'rapporte':return 'Rapport «'+(x.type||'?')+'»'+dt;
    case 'persons':return 'Person «'+((x.nachname||'')+' '+(x.vorname||'')).trim()+'»';
    default:return '«'+(x.name||x.title||x.person||x.id)+'»';
  }
}

// Schlüssel in deptMeta, die einen lesbaren Namen haben (der Rest sind Abteilungsnamen)
const MG_DEPTMETA_LABELS={_usage:'',_twCopied:'',_piWeeks:'Personal-Übersicht',_piIgnore:'Kundendienst-Liste',_piKdSeen:'Erkannte Kundendienst-Einträge',
  _personLists:'Personen-Listen',_quelleMap:'Zuordnung der Einsatzlisten'};
// Änderungen in Objekt-Feldern (Auditor-Angaben, Farben, Abteilungen): ein Text pro geändertem Schlüssel.
// Die Nutzungsstatistik wird absichtlich nicht protokolliert (ändert sich alle paar Minuten).
function mgObjDiff(f,x,y){
  const out=[];
  if(f==='deptMeta'){
    const cx=new Set(x.customDepts||[]),cy=new Set(y.customDepts||[]);
    cy.forEach(d=>{if(!cx.has(d))out.push('Abteilung «'+d+'» neu');});
    cx.forEach(d=>{if(!cy.has(d))out.push('Abteilung «'+d+'» entfernt');});
    const mx=x.deptMeta||{},my=y.deptMeta||{};
    for(const k of new Set([...Object.keys(mx),...Object.keys(my)])){
      if(mgEq(mx[k],my[k]))continue;
      const lbl=k in MG_DEPTMETA_LABELS?MG_DEPTMETA_LABELS[k]:'Abteilung «'+k+'»';
      if(lbl==='')continue;
      out.push(lbl+' geändert');
    }
    return out;
  }
  for(const k of new Set([...Object.keys(x),...Object.keys(y)])){
    if(mgEq(x[k],y[k]))continue;
    if(mgIsObj(x[k])&&mgIsObj(y[k])){const d=mgFieldDiff(x[k],y[k],4);out.push(k+(d.length?': '+d.join('; '):' geändert'));}
    else out.push(k+(k in x?(k in y?': '+mgVal(x[k])+' → '+mgVal(y[k]):' entfernt'):' neu'));
  }
  return out;
}

function mgDescribe(before,after){
  const lines=[];
  if(!before||!after)return lines;
  const b=before.data||[],a=after.data||[];
  if(!mgEq(b,a)){
    const B=new Map(b.map(x=>[String(x.id),x])),A=new Map(a.map(x=>[String(x.id),x]));
    const nm=x=>'«'+(x.name||x.psp||'?')+'»';
    for(const [id,x] of A){
      const o=B.get(id);
      if(!o){lines.push('Baustelle '+nm(x)+' erfasst'+(x.dept?' ('+x.dept+')':''));continue;}
      if(mgEq(o,x))continue;
      const det=mgFieldDiff(o,x,5).filter(t=>!/^Letztes Audit:/.test(t));
      const tail=det.length?': '+det.join('; '):'';
      if(o.lastAudit!==x.lastAudit&&x.lastAudit){
        const h=(x.auditHistory||[]).filter(v=>v.date===x.lastAudit).pop();
        lines.push('Audit erfasst: '+nm(x)+' ('+x.lastAudit+')'+(h&&h.auditor?' von '+h.auditor:''));
      }
      else if(!o.paused&&x.paused)lines.push('Baustelle '+nm(x)+' pausiert'+(x.pauseReason?' ('+x.pauseReason+')':''));
      else if(o.paused&&!x.paused)lines.push('Baustelle '+nm(x)+' reaktiviert');
      else if(o.active!==false&&x.active===false)lines.push('Baustelle '+nm(x)+' deaktiviert');
      else lines.push('Baustelle '+nm(x)+' geändert'+tail);
    }
    for(const [id,x] of B)if(!A.has(id))lines.push('Baustelle '+nm(x)+' gelöscht');
  }
  const sites=a.length?a:b;
  for(const f of Object.keys(MG_LABELS)){
    const x=before[f],y=after[f];
    if(x===undefined||y===undefined||mgEq(x,y))continue;
    if(Array.isArray(x)&&Array.isArray(y)){
      const cx=new Set(x.map(v=>mgCanon(v))),cy=new Set(y.map(v=>mgCanon(v)));
      let add=0,del=0;cy.forEach(v=>{if(!cx.has(v))add++;});cx.forEach(v=>{if(!cy.has(v))del++;});
      const parts=[];
      if(add&&del&&add===del)parts.push(add+' geändert');
      else{if(add)parts.push(add+' neu/geändert');if(del)parts.push(del+' entfernt');}
      lines.push(MG_LABELS[f]+': '+(parts.join(', ')||'geändert'));
      // Einzelheiten: welcher Eintrag, was genau
      if(mgHasIds(x)&&mgHasIds(y)){
        const X=new Map(x.map(v=>[String(v.id),v])),Y=new Map(y.map(v=>[String(v.id),v]));
        for(const [id,v] of Y){
          const o=X.get(id);
          if(!o)lines.push('  + '+mgItemName(f,v,sites));
          else if(!mgEq(o,v)){const d=mgFieldDiff(o,v,4);lines.push('  ~ '+mgItemName(f,v,sites)+(d.length?': '+d.join('; '):''));}
        }
        for(const [id,v] of X)if(!Y.has(id))lines.push('  − '+mgItemName(f,v,sites));
      }else{
        cy.forEach(v=>{if(!cx.has(v))lines.push('  + '+mgItemName(f,JSON.parse(v),sites));});
        cx.forEach(v=>{if(!cy.has(v))lines.push('  − '+mgItemName(f,JSON.parse(v),sites));});
      }
    }else if(mgIsObj(x)&&mgIsObj(y)){
      const det=mgObjDiff(f,x,y);
      if(det.length)lines.push(MG_LABELS[f]+' geändert');
      det.forEach(t=>lines.push('  ~ '+t));
    }else lines.push(MG_LABELS[f]+' geändert');
  }
  return lines;
}

// Schutz vor eingeschleustem HTML/JavaScript (Cross-Site-Scripting): Zeichen, mit denen sich
// in der Anzeige HTML-Tags oder Code bilden liessen, werden durch gleich aussehende, harmlose
// Zeichen ersetzt. Gilt für alle Texte (auch Schlüssel), die aus der Datenbank, aus Dateien
// oder von anderen Benutzern kommen.
const MG_SAFE={'<':'‹','>':'›','"':'”',"'":'’','`':'´','\\':'∖'};
function mgSafe(v){
  if(typeof v==='string')return v.replace(/[<>"'`\\]/g,c=>MG_SAFE[c]).replace(/&(?=#|[a-zA-Z][a-zA-Z0-9]*;)/g,'＆');
  if(Array.isArray(v))return v.map(mgSafe);
  if(mgIsObj(v)){const o={};for(const k in v)o[mgSafe(k)]=mgSafe(v[k]);return o;}
  return v;
}

if(typeof module!=='undefined')module.exports={mgSafe,mgClone,mgEq,mgCanon,mgMerge,mgMergeCount,mgMergeAll,mgMergeSet,mgMergeById,mgDescribe};
