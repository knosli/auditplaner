// ═══ TOURGUIDE ═══
// Schlägt für einen Auditor und die gewählten Tage einer KW passende Baustellen vor (Richtwert 4-6, max. 6
// pro Tag inkl. bereits geplanter). Tag = 9 h inkl. Fahrzeit (Rundtour ab/bis Startadresse); bereits geplante
// Baustellen, Rapporte, Personen-Audits und Beratungen werden berücksichtigt. Dringlichkeit: überfällig >
// fällig > bald fällig > neu; bevorzugte Abteilungen zuerst, ausgeschlossene nie. Füllt nur auf.
// kw/yr (optional, echte KW + ISO-Jahr): Personal der geplanten Woche; fehlt sie (z.B. «vorläufig»), gilt der letzte Wert
function tgAuditMin(e,kw,yr){
  if(e.zeitbedarf)return +e.zeitbedarf;
  return tgMinForCount(tgPersCount(e,kw,yr));
}
function tgPersCount(e,kw,yr){
  if(kw!=null){const r=persForKW(e,kw,yr);if(r&&r.count!=null)return +r.count;}
  const n=e.lastPersonalKW!==undefined?e.lastPersonalCount:null;return n===null||n===undefined?null:+n;
}
function tgMinForCount(n){
  if(n===null||n===undefined)return S('tg_min_unknown');
  if(n<=3)return S('tg_min_1_3');if(n<=9)return S('tg_min_4_9');if(n<=19)return S('tg_min_10_19');return S('tg_min_20');
}
// Gleicher Ort (gleiche Koordinaten auf ~10 m): Einheiten dort werden in EINEM Rundgang auditiert
function tgLocKey(e){
  if(!(e&&e.lat&&e.lng&&!e.zeitbedarf&&fvTime(e)==null&&tgPersCount(e)!=null))return null;
  // verknüpfte Baustellen in unmittelbarer Nähe (~300 m): ein gemeinsamer Rundgang, auch wenn die Koordinaten leicht abweichen
  if(e.linkGroup){const m=linkMembers(e).filter(x=>x.lat&&x.lng);if(m.length&&m.every(x=>Math.abs(x.lat-e.lat)<0.003&&Math.abs(x.lng-e.lng)<0.004))return'L:'+e.linkGroup;}
  return(+e.lat).toFixed(4)+','+(+e.lng).toFixed(4);
}
// Personal-Klasse für die Priorität: 0 = 20+, 1 = 10-19, 2 = 4-9, 3 = 1-3, 4 = unbekannt (kein Import)
function tgPersClass(e,kw,yr){
  const n=tgPersCount(e,kw,yr);
  if(n===null||n===undefined)return 4;
  if(n>=20)return 0;if(n>=10)return 1;if(n>=4)return 2;return 3;
}
function tgUrgency(e,ds){const s=status(e,ds?parseDate(ds).getTime()+12*3600000:undefined);return{overdue:0,due:1,soon:2,new:3}[s];}
// «Personal vor Ort» für Tourguide: bekannter Wert grösser 0, und die Angabe ist nicht älter als eingestellt
// (relativ zur geplanten KW). Ohne Angabe oder mit veraltetem Wert gilt das Personal als unbekannt -> nie vorschlagen.
function tgYearForKW(kw){return pmYearFor(kw);}
function isoMonday(kw,yr){
  // Kalendertage statt feste Millisekunden: stimmt auch über Sommer-/Winterzeit hinweg (immer 00:00 lokale Zeit)
  const d=new Date(yr,0,4,12,0,0,0);
  const weekday=(d.getDay()+6)%7;
  d.setDate(d.getDate()-weekday+(kw-1)*7);
  d.setHours(0,0,0,0);
  return d;
}
function persYear(e){
  const h=(e.personalHistory||[]).find(x=>x.kw===e.lastPersonalKW&&(x.count===e.lastPersonalCount));
  if(h)return h.year;
  const y=new Date().getFullYear(),kw=e.lastPersonalKW;
  return isoMonday(kw,y).getTime()>Date.now()+60*86400000?y-1:y;   // ältere Angaben ohne Jahr: nächstliegendes Jahr
}
// Personal vor Ort: Es muss eine Angabe (Einsatzliste oder manuell) für GENAU die geplante KW geben –
// ältere Angaben gelten nicht (Bauferien, Feiertage, Umstellungen → sonst Leerfahrten).
function tgPersonalState(e,targetKW,targetYear){
  const h=persForKW(e,targetKW,targetYear);
  if(h)return h.count>0?'ok':'zero';
  // Einsatzliste der geplanten KW fehlt noch: «vorläufig», wenn die letzte Liste höchstens 2 Wochen vor der
  // geplanten KW liegt und die Baustelle in ihr UND in der Woche davor Personal hatte (stabil, nicht an-/auslaufend).
  // Nach dem Import der richtigen Liste prüft checkPlansAfterImport die Planung nach.
  const W=604800000,tm=isoMonday(targetKW,targetYear).getTime();
  const hist=(e.personalHistory||[]).map(x=>({...x,m:isoMonday(x.kw,x.year).getTime()})).filter(x=>x.m<tm).sort((a,b)=>b.m-a.m);
  const a=hist[0],b=hist[1];
  // Zusätzlich (Nutzer-Entscheid 2026-12): die letzte Liste muss aus der AKTUELLEN Woche (oder später) stammen und dort Personal zeigen.
  // Beispiel: heute KW 49, Planung für KW 50 ohne Liste KW 50 → nur, wenn die Baustelle in KW 49 Personal hat.
  const curMon=isoMonday(dateToKW(today()),isoYear(today())).getTime();
  if(a&&a.m<curMon&&Math.round((tm-a.m)/W)<=2&&a.count>0)return'stale';
  if(a&&Math.round((tm-a.m)/W)<=2){
    if(a.count===0)return'zero';
    // ausdrücklich: Personal in der AKTUELLEN Woche nachgewiesen (zwei künftige Listen allein genügen nicht, Review v3.61 M7)
    const cur=hist.find(x=>x.m===curMon);
    if(b&&Math.round((a.m-b.m)/W)===1&&b.count>0&&cur&&cur.count>0)return'prov';
  }
  if(e.lastPersonalKW===undefined||e.lastPersonalCount===undefined||e.lastPersonalCount===null)return'unknown';
  return'stale';
}
// Pause «bis KW …» abgelaufen (bzw. am Audit-Tag abgelaufen)?
function pauseOverAt(e,ds){return!!(e.paused&&e.pauseUntil&&e.pauseUntil<=ds);}
// Hauptregion eines Auditors: Umkreis (km) um einen Ort (leer = Startadresse), Auditoren verwalten
function tgRegionCenter(m){return m.regionPlace?(m.regionLat&&m.regionLng?[+m.regionLat,+m.regionLng]:null):(m.homeLat&&m.homeLng?[+m.homeLat,+m.homeLng]:null);}
function tgInRegion(aud,e){const m=auditorMeta[aud]||{},c=tgRegionCenter(m);return!!(m.regionKm>0&&c&&e&&e.lat&&e.lng&&haversine(c[0],c[1],+e.lat,+e.lng)<=+m.regionKm);}
// Abteilungsliste eines Auditors (bevorzugt/ausgeschlossen) – nur Texte, Fehlformate (z.B. aus alten Sicherungen) zählen als leer
function tgDeptList(aud,k){const v=(auditorMeta[aud]||{})[k];return Array.isArray(v)?v.filter(x=>typeof x==='string'):[];}
function tgCandidates(aud,kw,noPers,dayDates,noGeo,bfList,provIds=new Set()){
  const pref=new Set(tgDeptList(aud,'prefDepts')),excl=new Set(tgDeptList(aud,'exclDepts'));
  const ks=kwToDate(kw),ke=kwToDate(kw+1);
  const plannedThisKW=new Set(plans.filter(p=>p.date>=ks&&p.date<ke).map(p=>p.bsId));
  const days=dayDates||[null];
  // Ampel am Tag; eine abgelaufene Pause zählt ab ihrem Ende als nicht pausiert
  const urgRaw=(e,ds)=>{if(e.paused&&!(ds&&pauseOverAt(e,ds)))return null;const u=tgUrgency(e.paused?{...e,paused:false}:e,ds);return u===0||u===1?u:(u===3&&S('tg_new_due')>0?1:(u===2&&S('tg_yellow_harvest')>0?2:null));};   // gelb: nur zum «Ort ausschöpfen»   // neu (noch nie auditiert): wie orange, sobald Personal
  const urgAt=(e,ds)=>bauferienAt(e,ds)||!fvDayOK(e,ds)?null:urgRaw(e,ds);   // in den Bauferien der Einheit / nicht am festen Besuchstag: nie
  return data.filter(e=>{
    if(!e.active||e.type==='werkhof')return false;            // Werkhöfe nur manuell planen
    // Mindestabstand zum letzten Audit (fester Riegel, unabhängig von der Ampel): nie kurz nach einem Audit wieder vorschlagen
    {const gap=Math.min(S('tg_min_gap'),+e.rhythm||28);
     if(gap>0&&e.lastAudit&&days.every(ds=>ds&&Math.round((parseDate(ds)-parseDate(e.lastAudit))/86400000)<gap))return false;}
    // nur rot + orange – und zwar am Audit-Tag (was heute gelb ist, kann bis dann orange sein)
    if(!days.some(ds=>urgRaw(e,ds)!==null))return false;
    if(!days.some(ds=>fvDayOK(e,ds)))return false;          // fester Besuchstag nicht unter den gewählten Tagen
    if(!days.some(ds=>urgAt(e,ds)!==null)){if(bfList&&!plannedThisKW.has(e.id)&&e.lat&&days.some(ds=>(urgRaw(e,ds)??9)<=1))bfList.push({e,bf:days.map(ds=>bauferienAt(e,ds)).find(Boolean)});return false;}
    if(plannedThisKW.has(e.id))return false;                  // von irgendwem diese KW eingeplant
    if(deptParts(e.dept).some(d=>excl.has(d)))return false;   // ausgeschlossen (hart)
    if(!e.lat||!e.lng){if(noGeo)noGeo.push(e);return false;}   // ohne Kartenpunkt: auflisten
    // Nur mit Personal vor Ort: bekannt, > 0 und aktuell. Sonst NIE vorschlagen (unbekannt/veraltet werden aufgelistet).
    const ps=tgPersonalState(e,kwNum(kw),kwYear(kw));
    if(ps==='prov'){provIds.add(e.id);return true;}
    if(ps!=='ok'){if(noPers&&(ps==='unknown'||ps==='stale')&&days.some(ds=>(urgAt(e,ds)??9)<=1))noPers.push({e,state:ps});return false;}
    return true;
  }).map(e=>{const inReg=tgInRegion(aud,e),isPref=deptParts(e.dept).some(d=>pref.has(d))||inReg;const urgDay=days.map(ds=>urgAt(e,ds));
    return{e,isPref,inReg,urgDay,urg:Math.min(...urgDay.map(u=>u===null?9:u)),pers:tgPersClass(e,kwNum(kw),kwYear(kw)),min:tgAuditMin(e,kwNum(kw),kwYear(kw))};})
    // Priorität: 1) Ampel (rot vor orange)  2) Personal-Grösse (mehr Personal = höheres Risiko)  3) bevorzugte Abteilung  4) am längsten fällig
    .sort((a,b)=>a.urg-b.urg||a.pers-b.pers||(a.isPref?0:1)-(b.isPref?0:1)||dl(a.e)-dl(b.e));
}
// ─── Tagesablauf-Simulation ───────────────────────────────────────────────────────────────
// Ein Tag = Folge von Stopps (Baustellen + Termine). Termine mit Uhrzeit (Rapporte) sind Zeitfenster:
// rechtzeitig dort sein (sonst «zu spät»), bei Frühankunft warten. Termine ohne Ort: keine Fahrt.
function tgHM(m){m=Math.round(m);const h=Math.floor(m/60),mm=((m%60)+60)%60;return String(h).padStart(2,'0')+':'+String(mm).padStart(2,'0');}
function tgDayEvents(aud,ds){
  const ev=[];
  // geo:true = der Termin hat einen ausdrücklichen Ort (Adresse / Baustelle) und braucht darum einen Kartenpunkt
  rapporte.filter(r=>r.date===ds&&r.auditor===aud).forEach(r=>{
    const tm=r.time&&/^\d{1,2}:\d{2}$/.test(r.time)?(+r.time.split(':')[0]*60+ +r.time.split(':')[1]):null;
    ev.push({kind:'rp',icon:'📋',col:'#0EA5E9',label:r.type+(r.dept?' – '+r.dept:''),sub:r.addr||r.ort||'',time:tm,dur:+r.dur||60,lat:r.lat,lng:r.lng,addr:r.addr,ref:r,ds,geo:!!r.addr});
  });
  personAudits.filter(p=>p.planned&&p.date===ds&&p.auditor===aud).forEach(p=>ev.push({kind:'pa',icon:'👤',col:'#F59E0B',label:'Personen-Audit '+p.person,sub:p.addr||p.bs||'',time:null,dur:S('tg_fixed_pa'),lat:p.lat,lng:p.lng,ds,geo:!!p.addr}));
  beratPlan.filter(p=>p.date===ds&&p.auditor===aud).forEach(p=>{const e=data.find(x=>x.id===p.bsId);ev.push({kind:'bp',icon:'💬',col:'#8B5CF6',label:'Beratung '+(e?e.name:''),sub:e?e.addr||'':'',time:planTimeMin(p),dur:S('tg_fixed_berat'),lat:e&&e.lat,lng:e&&e.lng,ds,geo:!!e});});
  return ev;
}
async function tgGeocodeEvents(evs){
  for(const ev of evs){
    if(ev.kind!=='rp'||(ev.lat&&ev.lng)||!ev.addr)continue;
    try{const r=await fetch(`https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=${encodeURIComponent(ev.addr)}&type=locations&limit=1&sr=4326&lang=de`);
      const d=await r.json();const a=d.results&&d.results[0]&&d.results[0].attrs;
      if(a){ev.lat=a.lat;ev.lng=a.lon;ev.ref.lat=a.lat;ev.ref.lng=a.lon;}}catch(e){}
  }
}
// items: [{t:'bs',node}|{t:'ev',ev}] ; liefert Zeiten, Fahrzeit, Verspätung, Gesamtdauer ab Abfahrt
// Feste Uhrzeit eines Stopps: Termin mit Uhrzeit oder Baustelle mit festem Besuchstermin
function tgTm(it){return it.t==='ev'?it.ev.time:((_tgCalc&&_tgCalc.fixT&&_tgCalc.fixT.get(it.node))??null);}
function tgSim(items){
  const R=_tgCalc,D=R.D;
  // Mittagspause: keine Audits/Stopps ohne Uhrzeit darin; Fahrten werden unterbrochen. Fixe Termine (Rapporte
  // mit Uhrzeit) dürfen in der Pause liegen. Die Pause zählt nicht zur Tageslänge (Arbeitszeit).
  // Mittag der Baustellen LS..BE (z.B. 12:00–13:00): dann ist kein Audit möglich (Stopps ohne fixe Uhrzeit).
  // Die Pause des Auditors ist flexibel: Beginn im Fenster LS ± tg_lunch_flex (W0..W1), z.B. Audit endet 11:45 →
  // Pause 11:45–12:45 → Fahrt → nächstes Audit ab 13:00.
  const LS=S('tg_lunch_start')*60,LD=S('tg_lunch_dur'),BE=LS+LD,LF=S('tg_lunch_flex'),W0=LS-LF,W1=LS+LF,LAST=S('tg_last_start')*60;
  const blocked=(st,du)=>LD>0&&st<BE&&st+du>LS;   // Stopp würde in den Baustellen-Mittag fallen
  // Znüni-Pause der Baustellen (z.B. 09:00–09:15): ebenfalls kein Audit; Fahrten gehen weiter
  const ZS=S('tg_znueni_start')*60,ZD=S('tg_znueni_dur'),ZE=ZS+ZD;
  // Ein laufendes Audit darf durchs Znüni laufen (Besprechung mit dem Bauleiter), nur nicht darin beginnen.
  // Baustellen-Audits dürfen um bis zu tg_audit_flex Minuten kürzer sein, wenn sie sonst in eine Pause liefen.
  const ZT=S('tg_znueni_through')>0,AF=S('tg_audit_flex');
  // Ankommen pro Baustelle (Parkieren, Bauleiter suchen): kommt vor jedem Audit dazu, nicht bei der nächsten Einheit am gleichen Ort
  const ARR=S('tg_arrive_min'),MAXAM=S('tg_max_am');
  const run=start=>{
    let t=start,pos=0,drive=0,wait=0,late=0,aud=0,evt=0,lunch=0,lunchAt=-1,lunchStart=null,lateStart=0,lunchSkipped=false;const sched=[];
    // gemeinsamer Rundgang: folgt eine Einheit am gleichen Ort direkt auf die vorherige, dauert der Rundgang so lange
    // wie für die Personen ALLER Einheiten dort zusammen (nur die Differenz kommt dazu); Nachbearbeitung bleibt pro Einheit
    let gKey=null,gPers=0,gDur=0,amN=0;   // amN: Audits (Besuche), die vor dem Baustellen-Mittag beginnen
    const need=()=>LD>0&&lunch===0;
    const takeLunch=(i,at)=>{if(need()){lunch=LD;lunchAt=i;lunchStart=at;}};
    items.forEach((it,ii)=>{
      const node=it.t==='bs'?it.node:it.ev.node;
      const lk=it.t==='bs'&&R.loc?R.loc.get(it.node):null,sameLoc=!!lk&&lk===gKey;
      const arrive=it.t==='bs'&&!sameLoc?ARR:0;
      const dr=node!=null?D[pos][node]/60:0;drive+=dr;const tr=dr+arrive;
      const tm=tgTm(it);
      // Schon tg_max_am Audits vor dem Mittag: das nächste (ohne Uhrzeit) erst nach dem Baustellen-Mittag –
      // vorher eigene Pause (frühestens ab Fensterbeginn), Wartezeit zählt für die Nachbearbeitung
      if(it.t==='bs'&&!sameLoc&&tm==null&&amN>=MAXAM&&t+tr<LS){
        if(need()){const ls=Math.max(t,W0);wait+=ls-t;takeLunch(ii,ls);t=ls+LD;}
        if(t+tr<BE){wait+=BE-(t+tr);t=BE-tr;}
      }
      let du0=it.t==='bs'?R.dur.get(it.node):it.ev.dur,joint=false;const af=it.t==='bs'?AF:0;   // auch fest erfasste Dauer (zeitbedarf) darf um tg_audit_flex gekürzt werden (Nutzer-Entscheid 2026-12-07)
      {const k=it.t==='bs'&&R.loc?R.loc.get(it.node):null;
       if(k&&k===gKey){const p=R.persN.get(it.node);du0=Math.max(0,tgMinForCount(gPers+p)-gDur);gPers+=p;gDur+=du0;joint=true;}
       else if(k){gKey=k;gPers=R.persN.get(it.node);gDur=du0;}else gKey=null;}
      let du=du0;
      if(need()&&tr>0&&t<=W1){
        if(tm==null){
          const clash=blocked(t+tr,du-af);
          // nächster Stopp fiele in den Baustellen-Mittag (oder wäre nicht bis Fensterende fertig) -> Pause jetzt
          // (frühestens ab Fensterbeginn), dann losfahren
          if(clash||(t>=W0&&t+tr+du-af>W1)){const ls=Math.max(t,W0);wait+=ls-t;takeLunch(ii,ls);t=ls+LD;}
          // lange Fahrt über das ganze Fenster -> Pause unterwegs
          else if(t<W0&&t+tr>W1){takeLunch(ii,W0);t+=LD;}
        }else{
          // Fixtermin: die eigene Mittagspause nur davor einschieben, wenn der Termin dadurch nicht später beginnt.
          // Sonst losfahren (pünktlich sein geht vor); fällt die Pause dadurch ganz aus, wird das gemeldet (lunchConflict).
          if(t>=W0&&t+tr>W1){const ls=Math.max(t,W0);
            if(ls+LD+tr<=tm+0.01){wait+=ls-t;takeLunch(ii,ls);t=ls+LD;}else lunchSkipped=true;}
          else if(t<W0&&t+tr>W1){
            if(t+tr+LD<=tm+0.01){takeLunch(ii,W0);t+=LD;}else lunchSkipped=true;}
        }
      }
      // Termin mit Uhrzeit (Rapport, Beratung), der über das Pausenfenster hinaus dauert – auch ohne Fahrt (gleicher Ort)
      // oder mit kurzer Fahrt vor dem Fenster: Pause davor nur, wenn der Termin pünktlich bleibt; sonst entfällt sie (lunchConflict)
      if(need()&&tm!=null&&it.t!=='bs'&&t<=W1&&Math.max(t+tr,tm)+du>W1){
        const ls=Math.max(t,W0);
        if(ls+LD+tr<=tm+0.01){wait+=ls-t;takeLunch(ii,ls);t=ls+LD;}else lunchSkipped=true;
      }
      let arr=t+tr,st=arr;
      if(tm!=null){if(arr>tm){st=arr;}else{wait+=tm-arr;st=tm;}}
      // Baustellen-Pausen gelten für alle Baustellen-Audits – auch mit fester Uhrzeit. Termine mit Uhrzeit (Rapporte,
      // Beratungen) dürfen in der Pause liegen.
      const siteRules=tm==null||it.t==='bs';
      // Znüni: nie darin beginnen (-> ab Ende, Wartezeit); hineinlaufen nur, wenn erlaubt – sonst kürzen (bis af) oder danach
      if(siteRules&&ZD>0){
        if(st>=ZS&&st<ZE){wait+=ZE-st;st=ZE;}
        else if(!ZT&&st<ZS&&st+du>ZS){if(st+du-ZS<=af+0.01)du=ZS-st;else{wait+=ZE-st;st=ZE;}}
      }
      // Baustellen-Mittag: nur wenige Minuten hinein -> Audit entsprechend kürzer (bis af)
      if(siteRules&&blocked(st,du)&&st<LS&&st+du-LS<=af+0.01)du=LS-st;
      // Stopp ohne Uhrzeit nie im Baustellen-Mittag: erst ab dessen Ende (vorher Pause, falls noch nicht gemacht)
      if(siteRules&&blocked(st,du)){du=du0;
        if(need()){const ls=Math.max(st,W0);wait+=ls-st;takeLunch(ii,ls);st=ls+LD;}
        if(st<BE){wait+=BE-st;st=BE;}
      }
      // Verspätung gegenüber der Uhrzeit nach ALLEN Verschiebungen (Fahrzeit und Baustellen-Pausen)
      const itemLate=tm!=null?Math.max(0,st-tm):0;
      late+=itemLate;
      if(it.t==='bs'){aud+=du;if(st>LAST+0.5)lateStart+=st-LAST;if(!sameLoc&&st<LS-0.01)amN++;}else evt+=du;
      sched.push({arr,start:st,end:st+du,short:du0-du,joint,late:itemLate});
      t=st+du;if(node!=null)pos=node;
    });
    const back=items.length?D[pos][0]/60:0;drive+=back;
    // Heimkehr erst nach dem normalen Mittag: Pause vor der Heimfahrt bzw. unterwegs; sonst entfällt sie
    if(need()&&items.length&&t+back>LS){if(t>=W0&&t<=W1){takeLunch(items.length,t);t+=LD;}else if(t<W0&&t+back>W1){takeLunch(items.length,W0);t+=LD;}}
    t+=back;
    // Nachbearbeitung der Audits am Ende des Tages (pro Baustelle) – zählt zur Arbeitszeit
    // Wartezeiten (z.B. vor einem Termin) werden für die Nachbearbeitung genutzt – nur der Rest kommt am Ende dazu
    const post=items.filter(it=>it.t==='bs').length*S('tg_post_min'),postInWait=Math.min(post,Math.max(0,wait));
    return{start,end:t,total:t-start-lunch+post-postInWait,post,postInWait,drive,wait:Math.max(0,wait),late,lateStart,aud,evt,lunch,lunchAt,lunchStart,lunchConflict:lunchSkipped&&lunch===0,amN,amOver:Math.max(0,amN-S('tg_max_am')),sched};
  };
  // Tagesbeginn = Beginn des ersten Audits/Stopps: so früh losfahren, dass man um diese Zeit beim ersten Stopp ist
  const firstNode=items.length?(items[0].t==='bs'?items[0].node:items[0].ev.node):null;
  // (ist der erste Stopp ein Termin mit späterer Uhrzeit: pünktlich dort sein statt früh hinfahren und warten)
  // (gilt nur, wenn ALLE Stopps des Tages fixe Uhrzeiten haben – sonst beginnt der Tag zum Tagesbeginn und der Morgen
  //  wird mit Baustellen gefüllt, statt bis zum ersten Termin frei zu bleiben)
  const tm0=items.length&&items.every(it=>tgTm(it)!=null)?tgTm(items[0]):null;
  const day0=Math.max(S('tg_day_start')*60,tm0??0)-(firstNode!=null?D[0][firstNode]/60:0)-(items.length&&items[0].t==='bs'?ARR:0);let r=run(day0);
  // Nur wenn der ERSTE Stopp des Tages ein Termin mit Uhrzeit ist und ab Tagesbeginn nicht erreichbar:
  // entsprechend früher losfahren. Liegt etwas davor, gilt der Termin als verpasst (keine Mitternachts-Touren).
  if(items.length&&tgTm(items[0])!=null&&r.sched[0].late>0){const r2=run(day0-r.sched[0].late);if(r2.late<r.late)r=r2;}
  return r;
}
// Reihenfolge: zuerst pünktlich, dann nicht mehr Audits vor dem Mittag als erlaubt (tg_max_am), dann späte Audit-Beginne, dann kürzester Tag
const _tgBetter=(a,b)=>a.late<b.late-0.5||(Math.abs(a.late-b.late)<=0.5&&(a.amOver<b.amOver||(a.amOver===b.amOver&&(a.lateStart<b.lateStart-0.5||(Math.abs(a.lateStart-b.lateStart)<=0.5&&a.total<b.total)))));
// Reihenfolge für einen Tag: Termine mit Uhrzeit nach Zeit, alles andere per günstigster Einfügung + Verbesserung
function tgPlanDay(d,bsNodes){
  const R=_tgCalc;const key=d+':'+bsNodes.slice().sort((a,b)=>a-b).join(',');
  if(R.cache.has(key))return R.cache.get(key);
  const evs=R.days[d].events;
  let items=[...evs.filter(e=>e.time!=null).map(ev=>({t:'ev',ev})),...bsNodes.filter(n=>R.fixT&&R.fixT.has(n)).map(node=>({t:'bs',node}))].sort((a,b)=>tgTm(a)-tgTm(b));
  const flex=[...evs.filter(e=>e.time==null).map(ev=>({t:'ev',ev})),...bsNodes.filter(n=>!(R.fixT&&R.fixT.has(n))).map(node=>({t:'bs',node}))];
  const insertBest=(arr,it)=>{let best=null;for(let p=0;p<=arr.length;p++){const cand=arr.slice(0,p).concat(it,arr.slice(p));const s=tgSim(cand);if(!best||_tgBetter(s,best.s))best={cand,s};}return best;};
  flex.forEach(it=>{items=insertBest(items,it).cand;});
  // Verbesserung: flexible Stopps einzeln herausnehmen und bestmöglich wieder einfügen
  let cur=tgSim(items),imp=true,guard=0;
  while(imp&&guard++<6){imp=false;
    for(let i=0;i<items.length;i++){const it=items[i];if(tgTm(it)!=null)continue;
      const rest=items.slice(0,i).concat(items.slice(i+1));const b=insertBest(rest,it);
      if(_tgBetter(b.s,cur)&&(cur.total-b.s.total>0.5||cur.late-b.s.late>0.5||b.s.amOver<cur.amOver)){items=b.cand;cur=b.s;imp=true;}}
  }
  const res={items,sim:cur};R.cache.set(key,res);return res;
}
let _tg=null,_tgCalc=null,_tgRun=0;   // _tgRun: Zähler der Berechnungen – nur die jüngste darf ihr Ergebnis zeigen
// Auswahl im Tourguide-Fenster als Text (Auditor|KW|Tage) – ein Vorschlag gilt nur für genau diese Auswahl
// Fingerabdruck der Tage (H5/M5): eigene Planungen inkl. Uhrzeit (auch verwaiste), Termine (Zeit, Dauer, Ort) – vor und nach der Berechnung gleich gelesen
// Review v3.65 H8: bei geplanten Baustellen auch die wirksame Dauer, den Kartenpunkt und den gemeinsamen Rundgang (Ort, Personen) vergleichen.
// M4: Termine mit Adresse über die Adresse (der Tourguide setzt ihren Kartenpunkt während der Berechnung selbst), sonst über den Kartenpunkt.
function tgDaysSig(aud,dayDates){
  return dayDates.map(ds=>{const k=dateToKW(ds),y=isoYear(ds);return JSON.stringify([
    plans.filter(p=>p.date===ds&&p.auditor===aud).map(p=>{const e=data.find(x=>x.id===p.bsId);
      return[String(p.id),p.bsId,p.time||'',e?[tgAuditMin(e,k,y),e.lat??null,e.lng??null,tgLocKey(e),tgPersCount(e,k,y),fvTime(e)]:null];}).sort((a,b)=>a[0].localeCompare(b[0])),
    tgDayEvents(aud,ds).map(ev=>[ev.kind,ev.label,ev.time??null,ev.dur,ev.kind==='rp'&&ev.addr?['a',ev.addr]:[ev.lat??null,ev.lng??null]])]);});
}
// Fingerabdruck der vorgeschlagenen Baustellen: Personal der geplanten Woche (Zustand und Zahl), wirksame Dauer, Besuchsfenster,
// Kartenpunkt, Ampel an den gewählten Tagen (M4: nicht die heutige Ampel und nicht der letzte Personalwert irgendeiner Woche)
function tgCandSig(ids,kw,dayDates){
  const k=kwNum(kw),y=kwYear(kw);
  return new Map(ids.map(id=>{const e=data.find(x=>x.id===id);if(!e)return[id,'-'];
    return[id,JSON.stringify([tgPersonalState(e,k,y),tgPersCount(e,k,y),tgAuditMin(e,k,y),e.fixVisit||null,e.lat,e.lng,tgLocKey(e),(dayDates||[]).map(ds=>tgUrgency(e,ds)??null)])];}));
}
function tgSelSig(){return[document.getElementById('tg-aud').value,document.getElementById('tg-kw').value,[...document.querySelectorAll('#tg-days input:checked')].map(x=>x.value).join(',')].join('|');}
async function tgCompute(){
  const aud=document.getElementById('tg-aud').value;
  const kw=+document.getElementById('tg-kw').value;
  const days=[...document.querySelectorAll('#tg-days input:checked')].map(x=>+x.value);
  if(!aud){showToast('Auditor wählen');return;}
  if(!days.length){showToast('Mindestens einen Tag wählen');return;}
  // Alter Vorschlag gilt ab jetzt nicht mehr (auch wenn diese Berechnung scheitert); überholte Berechnungen brechen ab
  const run=++_tgRun,sig=tgSelSig(),stale=()=>run!==_tgRun;
  _tg=null;document.getElementById('tg-apply').style.display='none';
  const box=document.getElementById('tg-result');
  box.innerHTML='<div style="padding:20px;text-align:center;color:var(--tx2);font-size:13px">🧭 Tourguide rechnet Fahrzeiten und Tagesabläufe…</div>';
  const home=await tgHomeFor(aud);if(stale())return;
  if(!home){box.innerHTML='<div style="padding:14px;color:#B45309;font-size:12px">⚠ Keine Startadresse für '+escH(aud)+'. Bitte in «Auditoren verwalten» hinterlegen.</div>';return;}
  const ks=kwToDate(kw);const dayDates=days.map(di=>rpAddDays(ks,di));
  const daysSig=tgDaysSig(aud,dayDates);
  const ownPlans=dayDates.map(ds=>plans.filter(p=>p.date===ds&&p.auditor===aud));
  const geoOK=o=>!!o&&Number.isFinite(+o.lat)&&Number.isFinite(+o.lng)&&!!+o.lat&&!!+o.lng;
  // Planungen, deren Baustelle gelöscht wurde, gibt es nicht mehr als Besuch: sie werden gemeldet, aber nicht gerechnet
  const orphans=ownPlans.flat().filter(p=>!data.some(x=>x.id===p.bsId));
  // Geplante Baustellen niemals stillschweigend aus der Zeitrechnung entfernen: ohne Kartenpunkt keine Berechnung
  const missingFixed=ownPlans.flat().map(p=>({p,e:data.find(x=>x.id===p.bsId)})).filter(o=>o.e&&!geoOK(o.e));
  if(missingFixed.length){
    box.innerHTML='<div style="padding:14px;color:#B45309;font-size:12px">⚠ Tourguide nicht berechnet: Bereits geplante Baustellen ohne Kartenpunkt: '+
      missingFixed.map(o=>escH(o.e.name)+' ('+fd(o.p.date)+')').join(', ')+'. Die Fahrzeit des Tages wäre sonst zu kurz gerechnet. Bitte beim Bearbeiten der Baustelle Adresse oder Marker setzen.</div>';
    return;
  }
  const fixedPlans=ownPlans.map(list=>list.map(p=>data.find(x=>x.id===p.bsId)).filter(Boolean));
  const events=dayDates.map(ds=>tgDayEvents(aud,ds));
  await tgGeocodeEvents(events.flat());if(stale())return;
  // Termine mit ausdrücklichem Ort (Adresse, Baustelle) müssen einen Kartenpunkt haben; reine Zeit-Termine (ohne Ort) sind erlaubt
  const missingEvents=events.flat().filter(ev=>ev.geo&&!geoOK(ev));
  if(missingEvents.length){
    box.innerHTML='<div style="padding:14px;color:#B45309;font-size:12px">⚠ Tourguide nicht berechnet: Termin(e) mit Ortsangabe, aber ohne Kartenpunkt: '+
      missingEvents.map(ev=>escH(ev.label)+(ev.ds?' ('+fd(ev.ds)+')':'')).join(', ')+'. Bitte Adresse prüfen/ergänzen (oder bei Beratungen den Kartenpunkt der Baustelle setzen).</div>';
    return;
  }
  const noPers=[];
  const noGeo=[],bfList=[],provIds=new Set();
  const cands=tgCandidates(aud,kw,noPers,dayDates,noGeo,bfList,provIds);
  const candSig=tgCandSig(cands.map(x=>x.e.id),kw,dayDates);
  const fixedAll=[...new Set(fixedPlans.flat())];
  const evPts=events.flat().filter(ev=>ev.lat&&ev.lng);
  // Die gehostete ORS-Vollmatrix ist auf 3500 Quell-/Ziel-Paare begrenzt (max. 59 Punkte).
  const cap=Math.max(0,59-1-fixedAll.length-evPts.length);
  const pool=cands.slice(0,cap),unprocessed=cands.slice(cap);
  const pts=[home,...fixedAll.map(e=>({lat:e.lat,lng:e.lng})),...pool.map(x=>({lat:x.e.lat,lng:x.e.lng})),...evPts.map(ev=>({lat:ev.lat,lng:ev.lng}))];
  let mx;try{mx=await getDurationMatrix(pts);}catch(ex){if(stale())return;console.error(ex);box.innerHTML='<div style="padding:14px;color:#B45309;font-size:12px">⚠ Fahrzeiten konnten nicht berechnet werden: '+escH(ex.message||'Unbekannter Fehler')+'. Bitte Kartenpunkte der Baustellen prüfen.</div>';return;}
  if(stale())return;
  const{D,src,why}=mx;
  const idxFixed=new Map(fixedAll.map((e,i)=>[e.id,i+1]));
  const idxPool=pool.map((_,i)=>i+1+fixedAll.length);
  evPts.forEach((ev,i)=>{ev.node=1+fixedAll.length+pool.length+i;});
  events.flat().forEach(ev=>{if(ev.node===undefined)ev.node=null;});
  const pkw=kwNum(kw),pyr=kwYear(kw);   // Personal der geplanten Woche für Dauer und gemeinsamen Rundgang
  const dur=new Map();fixedAll.forEach(e=>dur.set(idxFixed.get(e.id),tgAuditMin(e,pkw,pyr)));pool.forEach((x,i)=>dur.set(idxPool[i],x.min));
  // gleicher Ort: Schlüssel und Personen pro Knoten (für den gemeinsamen Rundgang in tgSim)
  const loc=new Map(),persN=new Map();
  fixedAll.forEach(e=>{const j=idxFixed.get(e.id),k=tgLocKey(e);if(k){loc.set(j,k);persN.set(j,tgPersCount(e,pkw,pyr));}});
  pool.forEach((x,i)=>{const k=tgLocKey(x.e);if(k){loc.set(idxPool[i],k);persN.set(idxPool[i],tgPersCount(x.e,pkw,pyr));}});
  const fixT=new Map();fixedAll.forEach(e=>{if(fvTime(e)!=null)fixT.set(idxFixed.get(e.id),fvTime(e));});
  // einmaliger Termin: Planung dieser Woche mit Uhrzeit (geht dem festen Besuchstermin vor)
  plans.filter(p=>p.auditor===aud&&dayDates.includes(p.date)&&planTimeMin(p)!=null&&idxFixed.has(p.bsId)).forEach(p=>fixT.set(idxFixed.get(p.bsId),planTimeMin(p)));pool.forEach((x,i)=>{if(fvTime(x.e)!=null)fixT.set(idxPool[i],fvTime(x.e));});
  // Baustellen mit fest erfasster Audit-Dauer (nur Info; seit v3.62 dürfen auch sie um tg_audit_flex gekürzt werden)
  const fixDur=new Set([...fixedAll.filter(e=>e.zeitbedarf).map(e=>idxFixed.get(e.id)),...pool.map((x,i)=>x.e.zeitbedarf?idxPool[i]:null).filter(j=>j!=null)]);
  _tgCalc={D,dur,fixT,fixDur,loc,persN,cache:new Map(),days:dayDates.map((ds,d)=>({ds,events:events[d]}))};
  const dayLen=S('tg_day_hours')*60,maxN=S('tg_max_per_day');
  const fixedNodes=fixedPlans.map(list=>list.map(e=>idxFixed.get(e.id)));
  const base=fixedNodes.map((n,d)=>tgPlanDay(d,n).sim);
  // Arbeitszeit: pro Tag bis tg_day_tol Minuten über dayLen erlaubt, über die ganze Woche (gewählte Tage) aber höchstens
  // tg_week_tol Minuten Überzeit zusammen – damit nicht eine Baustelle wegen 3 min wegfällt, aber auch nicht jeder Tag länger wird.
  const tolD=S('tg_day_tol'),tolW=S('tg_week_tol'),over=t=>Math.max(0,t-dayLen);
  const weekOver=(d,total,ss)=>ss.reduce((a,s2,d2)=>a+(d2===d?over(total):over(tgPlanDay(d2,s2).sim.total)),0);
  const ok=(d,p,ss=sets)=>p.sim.total<=dayLen+tolD+0.5&&(p.sim.total<=dayLen+0.5||weekOver(d,p.sim.total,ss)<=tolW+0.5)
    &&p.sim.late<=base[d].late+0.5&&p.sim.lateStart<=base[d].lateStart+0.5&&p.sim.amOver<=base[d].amOver;   // nie mehr Audits vor dem Mittag als erlaubt (bzw. als schon geplant)
  // Auswahl:
  // 1. Ort ausschöpfen: Rund um alles, was an einem Tag schon feststeht (geplante Baustellen, Termine), werden
  //    zuerst alle roten und orangen Baustellen im Umkreis von tg_harvest_min Minuten Fahrzeit mitgenommen.
  // 2. Danach Ampel-Stufe für Stufe (rot vor orange) die Baustelle mit dem kleinsten Umweg (eine neue Gegend nur,
  //    wenn sie an dem Tag ganz Platz hat, siehe mayOpen); liegen zwei innerhalb
  //    von tg_tie_min Minuten gleichauf, entscheiden Personal-Grösse, bevorzugte Abteilung, Fälligkeit.
  //    Nach jeder neuen Baustelle wird deren Umgebung sofort wieder ausgeschöpft (Schritt 1).
  // So muss man nicht wegen einer einzelnen Baustelle nochmals in dieselbe Gegend fahren.
  let sets=fixedNodes.map(n=>n.slice());
  const remaining=new Set(pool.map((_,i)=>i));
  const near=S('tg_harvest_min'),tie=S('tg_tie_min');
  const dayNodes=d=>[...sets[d],..._tgCalc.days[d].events.filter(ev=>ev.node!=null).map(ev=>ev.node)];
  const minDist=(j,nodes)=>nodes.reduce((m,n)=>Math.min(m,D[j][n]/60,D[n][j]/60),Infinity);
  // Gelbe (bald fällige) nur mitnehmen, wenn der Tag dadurch NICHT über die Arbeitszeit kommt (keine Überzeit für Gelbe)
  const tryDay=(i,d)=>{const x=pool[i],j=idxPool[i];if(x.urgDay[d]===null||sets[d].length>=maxN)return null;
    const cur=tgPlanDay(d,sets[d]).sim,p=tgPlanDay(d,sets[d].concat(j));if(!ok(d,p))return null;if(x.urgDay[d]>1&&p.sim.total>dayLen+0.5)return null;
    return{i,d,x,score:p.sim.total-cur.total-x.min-S('tg_post_min')-sizeBonus(x)};};   // Umweg = zusätzliche Fahr-/Wartezeit ohne Audit- und Nachbearbeitungszeit
  // grosse Baustellen dürfen mehr Umweg haben: 20+ Personen = voller Bonus, 10–19 = 2/3, 4–9 = 1/3, 1–3 = 0
  const sizeBonus=x=>S('tg_size_bonus')*([1,2/3,1/3,0,0][x.pers]||0);
  const better=(a,b)=>{
    if(!b)return true;
    if(a.score<b.score-tie)return true;
    if(b.score<a.score-tie)return false;
    // Nicht die Differenz als Boolean zurückgeben: beide Vorzeichen sind truthy.
    if(a.x.pers!==b.x.pers)return a.x.pers<b.x.pers;
    if(!!a.x.isPref!==!!b.x.isPref)return !!a.x.isPref;
    const da=dl(a.x.e),db=dl(b.x.e);
    if(da!==db)return da<db;
    if(Math.abs(a.score-b.score)>0.001)return a.score<b.score;
    // Stabile Gleichstandsregel unabhängig von Iterations-/Datenreihenfolge.
    return String(a.x.e.id)<String(b.x.e.id);
  };
  const harvest=(d,yellow)=>{
    for(;;){let best=null;const nodes=dayNodes(d);if(!nodes.length)return;
      remaining.forEach(i=>{if(minDist(idxPool[i],nodes)>near)return;if(!yellow&&pool[i].urgDay[d]>1)return;const c=tryDay(i,d);if(c&&better(c,best))best=c;});
      if(!best)return;sets[d].push(idxPool[best.i]);remaining.delete(best.i);}
  };
  // Neue Gegend nur anfangen, wenn ihre roten/orangen Baustellen an diesem Tag ganz Platz haben – ausser die
  // Gegend liegt beim Startort, ist ohnehin zu gross für einen Tag, oder die Baustelle ist schon lange
  // überfällig (tg_force_days, damit nichts ewig liegen bleibt). Sonst später/an einem anderen Tag.
  const eligibleOn=(nodes,d)=>nodes.every(n=>{const k=idxPool.indexOf(n);return k>=0&&pool[k].urgDay[d]!=null&&pool[k].urgDay[d]<=1;});
  const mayOpen=(i,d)=>{
    const j=idxPool[i];if(minDist(j,[0,...dayNodes(d)])<=near)return true;
    if(sets.some((_,d2)=>d2!==d&&minDist(j,dayNodes(d2))<=near&&tryDay(i,d2)))return false; // Gegend wird an einem anderen Tag besucht und hat dort noch Platz – keine 2. Fahrt
    if(-dl(pool[i].e,parseDate(_tgCalc.days[d].ds).getTime())>=dueOverDays(pool[i].e)+S('tg_force_days'))return true; // lange überfällig: immer
    const all=[j,...[...remaining].filter(k=>k!==i&&pool[k].urgDay[d]!=null&&pool[k].urgDay[d]<=1&&minDist(idxPool[k],[j])<=near).map(k=>idxPool[k])];
    if(all.length===1)return true;
    if(sets[d].length+all.length<=maxN&&ok(d,tgPlanDay(d,sets[d].concat(all))))return true;
    // Gegend passt heute nicht ganz:
    //  - ein anderer gewählter Tag ist noch leer und nimmt sie ganz auf -> dort (warten)
    //  - ein anderer gewählter Tag dieser Woche nimmt den Rest auf -> heute anfangen, Rest dort (statt Tage leer zu lassen)
    //  - sonst wie früher: nur anfangen, wenn sie ohnehin nicht an einen Tag passt (keine 2. Fahrt in der nächsten Woche)
    if(sets.some((s2,d2)=>d2!==d&&!dayNodes(d2).length&&all.length<=maxN&&eligibleOn(all,d2)&&ok(d2,tgPlanDay(d2,all))))return false;
    const rest=all.slice(1);
    if(sets.some((s2,d2)=>d2!==d&&eligibleOn(rest,d2)&&s2.length+rest.length<=maxN&&ok(d2,tgPlanDay(d2,s2.concat(rest)))))return true;
    return!(all.length<=maxN&&ok(d,tgPlanDay(d,all)));
  };
  sets.forEach((_,d)=>harvest(d));
  // Hauptregion (Umkreis um die Startadresse) zuerst: pro Farbe erst Baustellen in der Region, dann die übrigen
  const hasReg=pool.some(x=>x.inReg);
  // ganz zuerst: Baustellen, die schon länger als tg_force_days rot sind (dürfen nicht von anderen verdrängt werden)
  const isForce=(i,d)=>-dl(pool[i].e,parseDate(_tgCalc.days[d].ds).getTime())>=dueOverDays(pool[i].e)+S('tg_force_days');
  [0,1].forEach(cls=>['force',true,false].forEach(regOnly=>{if(regOnly===true&&!hasReg)return;if(regOnly==='force'&&cls!==0)return;
    for(;;){
      let best=null;
      remaining.forEach(i=>{if(regOnly===true&&!pool[i].inReg)return;sets.forEach((_,d)=>{if(pool[i].urgDay[d]!==cls)return;if(regOnly==='force'&&!isForce(i,d))return;const c=tryDay(i,d);if(c&&better(c,best)&&mayOpen(i,d))best=c;});});
      if(!best)break;
      sets[best.d].push(idxPool[best.i]);remaining.delete(best.i);
      harvest(best.d);
    }
  }));
  // zum Schluss: gelbe (bald fällige) Baustellen im Umkreis mitnehmen, wo der Tag noch Platz hat (spart eine 2. Fahrt)
  if(S('tg_yellow_harvest')>0)sets.forEach((_,d)=>harvest(d,true));
  const skipped=pool.filter((x,i)=>remaining.has(i)&&x.urg<=1);   // gelbe, nicht mitgenommene sind kein «fehlt»
  // Ausgleich zwischen den Tagen (neue Baustellen verschieben/tauschen), bereits geplante bleiben.
  // Eine Baustelle wird nicht von ihren Nachbarn (Umkreis) weg auf einen anderen Tag verschoben.
  const fixedSet=new Set(fixedNodes.flat());
  const cost=ss=>{let mx=0,sum=0;for(let d=0;d<ss.length;d++){if(ss[d].length>maxN)return Infinity;const p=tgPlanDay(d,ss[d]);if(!ok(d,p,ss))return Infinity;mx=Math.max(mx,p.sim.total);sum+=p.sim.total;}return mx*3+sum;};
  const evNodes=_tgCalc.days.map(dd=>dd.events.filter(ev=>ev.node!=null).map(ev=>ev.node));
  const hasNb=(j,list,d)=>minDist(j,[...list.filter(x=>x!==j),...evNodes[d]])<=near;
  const urgOfNode=new Map(pool.map((x,i)=>[idxPool[i],x.urgDay]));
  // nur auf Tage, an denen die Baustelle infrage kommt – und nicht auf einen Tag, an dem sie nur gelb ist (wenn sie anderswo rot/orange ist)
  const mayMove=(j,a,b)=>{const u=urgOfNode.get(j)||[];return u[b]!=null&&(u[b]<=1||u[a]>1)&&(!hasNb(j,sets[a],a)||hasNb(j,sets[b],b));};
  // Begrenzung über eine feste Zahl an Verbesserungsschritten und Bewertungen (nicht über die Uhr): gleiche Daten → gleiches
  // Ergebnis auf jedem Gerät, und das Handy wird nicht blockiert.
  let cur=cost(sets),imp=true,steps=0,evals=0;const MAX_STEPS=40,MAX_EVALS=3000;
  const costE=ss=>{evals++;return cost(ss);};
  while(imp&&steps++<MAX_STEPS&&evals<MAX_EVALS){imp=false;
    for(let a=0;a<sets.length&&!imp;a++)for(let b=0;b<sets.length&&!imp;b++){if(a===b)continue;
      for(const j of sets[a]){if(evals>=MAX_EVALS)break;if(fixedSet.has(j)||!mayMove(j,a,b))continue;const s2=sets.slice();s2[a]=sets[a].filter(x=>x!==j);s2[b]=sets[b].concat(j);const v=costE(s2);if(v<cur-1){sets=s2;cur=v;imp=true;break;}}
      if(!imp)for(const j of sets[a]){if(fixedSet.has(j)||imp||!mayMove(j,a,b))continue;for(const k of sets[b]){if(evals>=MAX_EVALS)break;if(fixedSet.has(k)||!mayMove(k,b,a))continue;
        const s2=sets.slice();s2[a]=sets[a].map(x=>x===j?k:x);s2[b]=sets[b].map(x=>x===k?j:x);const v=costE(s2);if(v<cur-1){sets=s2;cur=v;imp=true;break;}}}}}
  _tg={sig,daysSig,candSig,aud,kw,days,dayDates,src,why,sets,fixedIds:fixedSet,removed:new Set(),remaining:skipped,noPers,noGeo,bfList,provIds,home,
    leftPool:pool.map((x,i)=>({x,j:idxPool[i]})).filter(o=>remaining.has(pool.indexOf(o.x))),
    unprocessed,orphans,urgOf:new Map(pool.map((x,i)=>[idxPool[i],x.urgDay])),
    nodeEntry:new Map([...fixedAll.map(e=>[idxFixed.get(e.id),e]),...pool.map((x,i)=>[idxPool[i],x.e])]),prefOf:new Map(pool.map((x,i)=>[idxPool[i],x.isPref]))};
  tgRender();
  if(unprocessed.length)showToast(unprocessed.length+' weitere Kandidaten wegen Routen-Matrix-Limit nicht geprüft – Hinweis unter der Planung',5500);
}
function tgRender(){
  const R=_tg,C=_tgCalc;const names=['Mo','Di','Mi','Do','Fr'];
  const fmt=m=>{m=Math.round(m);return Math.floor(m/60)+':'+String(m%60).padStart(2,'0')+' h';};
  const stCol={overdue:'#EF4444',due:'#F59E0B',soon:'#EAB308',new:'#7C3AED'};
  const dayLen=S('tg_day_hours')*60;
  let newCount=0;const decide=[],dayNew=[];
  let h=`<details style="margin-bottom:8px"><summary style="cursor:pointer;font-size:10px;color:${R.src==='ors'?'#10B981':'#F59E0B'}">${R.src==='ors'?'✓ Fahrzeiten über Strassennetz':'⚠ Fahrzeiten geschätzt (Luftlinie)'} · Regeln anzeigen</summary><div style="font-size:10px;color:${R.src==='ors'?'#10B981':'#F59E0B'};margin:4px 0 0">${R.src==='ors'?'✓ Fahrzeiten über Strassennetz':'⚠ Fahrzeiten geschätzt (Luftlinie)'} · Rundtour ab/bis Startadresse · Arbeitstag ${String(S('tg_day_hours')).replace('.',',')} h · 1. Audit ab ${tgHM(S('tg_day_start')*60)}${S('tg_lunch_dur')>0?` · kein Audit ${S('tg_znueni_dur')?`${tgHM(S('tg_znueni_start')*60)}–${tgHM(S('tg_znueni_start')*60+S('tg_znueni_dur'))} und `:''}${tgHM(S('tg_lunch_start')*60)}–${tgHM(S('tg_lunch_start')*60+S('tg_lunch_dur'))}${S('tg_lunch_flex')?` (eigene Pause ± ${S('tg_lunch_flex')} min)`:''}`:''}</div></details>`;
  R.sets.forEach((set,d)=>{
    const active=set.filter(j=>!R.removed.has(j));
    const P=tgPlanDay(d,active),sim=P.sim;
    const leftHtml=tgLeftNearHTML(d,active)+tgOthersNearHTML(d,active);
    const workMin=sim.aud+sim.evt;
    const econHtml=active.length&&sim.drive>workMin+0.5?`<div style="font-size:11px;color:#B45309;margin-bottom:6px">⚠ Wenig wirtschaftlich: ${fmt(sim.drive)} Fahrt für ${fmt(workMin)} Audits/Termine – Tag evtl. frei lassen oder anders kombinieren.</div>`:'';
    newCount+=active.filter(j=>!R.fixedIds.has(j)).length;dayNew[d]=active.filter(j=>!R.fixedIds.has(j)).length;
    {const dn=names[R.days[d]]+' '+fd(C.days[d].ds);
     if(sim.late>0.5)decide.push(dn+': Termin '+Math.round(sim.late)+' min zu spät');
     if(sim.lunchConflict)decide.push(dn+': eigene Mittagspause entfällt (Fixtermin)');
     if(sim.lateStart>0.5)decide.push(dn+': Audit beginnt nach '+tgHM(S('tg_last_start')*60));
     if(sim.amOver>0)decide.push(dn+': '+sim.amN+' Audits vor dem Mittag (erlaubt '+S('tg_max_am')+')');
     if(sim.total>dayLen+S('tg_day_tol')+0.5)decide.push(dn+': '+Math.round(sim.total-dayLen)+' min Überzeit (mehr als die Toleranz)');}
    const bsN=active.length;
    h+=`<div style="margin-bottom:10px;padding:10px 12px;background:var(--sf2);border-radius:10px;border-left:3px solid var(--blue)">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:4px;gap:8px;flex-wrap:wrap">
        <span style="font-size:13px;font-weight:700;color:var(--blue)">${names[R.days[d]]} ${fd(C.days[d].ds)} · ${bsN} Baustellen</span>
        <span style="font-size:12px;font-weight:700;color:${sim.total>dayLen+S('tg_day_tol')+0.5?'#EF4444':sim.total>dayLen+0.5?'#D97706':'var(--tx)'}" title="${sim.total>dayLen+0.5?`${Math.round(sim.total-dayLen)} min über ${fmt(dayLen)}`+(sim.total<=dayLen+S('tg_day_tol')+0.5?' – innerhalb der Toleranz':' – mehr als die Toleranz'):''}">${P.items.length?`🏠 ${tgHM(sim.start)} → 🏠 ${tgHM(sim.end)}${sim.post-(sim.postInWait||0)>0.5?` <span title="Nachbearbeitung der Audits am Ende des Tages">+ 📝 ${fmt(sim.post-(sim.postInWait||0))}</span>`:''} · `:''}≈ ${fmt(sim.total)} / ${fmt(dayLen)}</span>
      </div>
      <div style="height:6px;background:var(--bd);border-radius:3px;overflow:hidden;display:flex;margin-bottom:3px">
        <div style="width:${sim.drive/dayLen*100}%;background:#F59E0B" title="Fahrzeit"></div><div style="width:${sim.aud/dayLen*100}%;background:#3B82F6" title="Audits"></div><div style="width:${sim.evt/dayLen*100}%;background:#0EA5E9" title="Termine"></div><div style="width:${((sim.post||0)-(sim.postInWait||0))/dayLen*100}%;background:#8B5CF6" title="Nachbearbeitung (ohne den Teil in Wartezeiten)"></div><div style="width:${sim.wait/dayLen*100}%;background:repeating-linear-gradient(45deg,#CBD5E1,#CBD5E1 3px,transparent 3px,transparent 6px)" title="Wartezeit"></div>
      </div>
      <div style="font-size:10px;color:var(--tx3);margin-bottom:6px" class="tg-dtl">🚗 ${fmt(sim.drive)} · 🏗️ ${fmt(sim.aud)}${sim.evt?` · 📋 ${fmt(sim.evt)} Termine`:''}${sim.post?` · 📝 ${fmt(sim.post)} Nachbearbeitung (${bsN} × ${S('tg_post_min')} min${sim.postInWait>0.5?`, davon ${fmt(sim.postInWait)} in Wartezeiten`:''})`:''}${sim.wait>1?` · ⏳ ${fmt(sim.wait)} Wartezeit`:''}${sim.lunch?` · 🍽 ${fmt(sim.lunch)} Mittag (nicht in der Arbeitszeit)`:''}</div>
      ${econHtml}
      ${sim.lateStart>0.5?`<div style="font-size:11px;color:#B45309;margin-bottom:6px">⚠ Ein Audit beginnt nach ${tgHM(S('tg_last_start')*60)} – viele Baustellen haben dann schon Feierabend.</div>`:''}
      ${sim.late>0.5?`<div style="font-size:11px;color:#DC2626;margin-bottom:6px">⚠ Ein Termin ist so nicht rechtzeitig einzuhalten (${Math.round(sim.late)} min zu spät – Fahrzeit oder Baustellen-Pause) – bitte Termin oder Tag prüfen.</div>`:''}
      ${sim.lunchConflict?`<div style="font-size:11px;color:#DC2626;margin-bottom:6px">⚠ Mittagspause (um ${tgHM(S('tg_lunch_start')*60)}) wegen eines Fixtermins nicht möglich – bitte Termin, Pause oder Tag prüfen.</div>`:''}
      ${P.items.map((it,ii)=>{const sc=sim.sched[ii];const lunchRow=sim.lunch>0&&sim.lunchAt===ii?tgLunchRow(sim.lunchStart):'';const time=`<span style="font-size:10px;color:var(--tx3);width:74px;flex-shrink:0;font-variant-numeric:tabular-nums">${tgHM(sc.start)}–${tgHM(sc.end)}</span>`;
        if(it.t==='ev'){const ev=it.ev;return lunchRow+`<div style="display:flex;align-items:center;gap:6px;padding:4px 0;font-size:12px;border-top:1px solid var(--bd)">${time}
          <span style="flex:1;min-width:0">${ev.icon} <b>${escH(ev.label)}</b>${ev.time!=null?` <span style="font-size:10px;color:${sc.late>0.5?'#DC2626':'#0369A1'}">(fix ${tgHM(ev.time)}${sc.late>0.5?', '+Math.round(sc.late)+' min zu spät':''})</span>`:''}${ev.sub?` <span style="font-size:10px;color:var(--tx3)">· ${escH(ev.sub)}</span>`:''}${ev.node==null&&ev.kind==='rp'?' <span style="font-size:10px;color:#B45309">(ohne Adresse – keine Fahrzeit)</span>':''}</span>
          <span style="font-size:10px;color:var(--tx3);white-space:nowrap">${ev.dur} min</span></div>`;}
        const j=it.node,e=R.nodeEntry.get(j),fixed=R.fixedIds.has(j),ud=(R.urgOf.get(j)||[])[d],s=ud===0?'overdue':ud===1?(status(e)==='new'?'new':'due'):ud===2?'soon':status(e);
        return lunchRow+`<div style="display:flex;align-items:center;gap:6px;padding:4px 0;font-size:12px;border-top:1px solid var(--bd)">${time}
          <span style="width:8px;height:8px;border-radius:50%;flex-shrink:0;background:${fixed?'#6366F1':stCol[s]||'#10B981'}"></span>
          <span style="flex:1;min-width:0">${bsLabel(e)}${R.prefOf.get(j)?' <span style="color:#10B981" title="Bevorzugt (Abteilung oder Hauptregion)">★</span>':''}${fixed?' <span style="font-size:10px;color:#6366F1">(bereits geplant)</span>':''}${s==='new'?' <span style="font-size:10px;color:#7C3AED" title="Noch nie auditiert – wird vorgeschlagen, sobald Personal da ist">(neu)</span>':''}${ud===2&&!fixed?' <span style="font-size:10px;color:#A16207" title="Bald fällig – mitgenommen, weil du ohnehin in der Gegend bist (spart eine 2. Fahrt)">(gelb, liegt am Weg)</span>':''}${C.fixT&&C.fixT.has(j)&&fvTime(e)!==C.fixT.get(j)?` <span style="font-size:10px;color:${sc.late>0.5?'#DC2626':'#0369A1'}" title="Geplanter Termin mit Uhrzeit">(Termin ${tgHM(C.fixT.get(j))}${sc.late>0.5?', '+Math.round(sc.late)+' min zu spät':''})</span>`:''}${fvTime(e)!=null&&!(C.fixT&&C.fixT.has(j)&&fvTime(e)!==C.fixT.get(j))?` <span style="font-size:10px;color:${sc.late>0.5?'#DC2626':'#0369A1'}" title="Fester Besuchstermin ${fvLabel(e)}">(fix ${tgHM(fvTime(e))}${sc.late>0.5?', '+Math.round(sc.late)+' min zu spät':''}${fvDayOK(e,C.days[d].ds)?'':', falscher Tag'})</span>`:''}</span>
          ${tgPersTag(e)}
          ${sc.joint?`<span style="font-size:10px;color:#0369A1;white-space:nowrap" title="Gleicher Ort wie die Einheit davor: ein gemeinsamer Rundgang, Dauer nach den Personen aller Einheiten zusammen. Nachbearbeitung zählt pro Einheit.">🔗 ${Math.round(sc.end-sc.start)>0?'+'+Math.round(sc.end-sc.start)+' min':'im selben Rundgang'}</span>`:''}<span style="font-size:10px;color:var(--tx3);white-space:nowrap;${sc.joint?'display:none':''}"${sc.short>0.5?` title="${Math.round(sc.short)} min kürzer, damit es vor der Pause fertig ist"`:''}>${sc.short>0.5?`${Math.round(C.dur.get(j)-sc.short)} <span style="color:#B45309">(−${Math.round(sc.short)})</span>`:C.dur.get(j)} min${e.zeitbedarf?' fix':''}</span>
          ${fixed?'':`<select onchange="tgMove(${j},+this.value)" style="font-size:10px;padding:1px 3px;border:1px solid var(--bd);border-radius:4px;background:var(--sf);color:var(--tx2)">${R.days.map((di,dd)=>dd===d||tgMayDay(j,dd)?`<option value="${dd}"${dd===d?' selected':''}>${names[di]}</option>`:'').join('')}</select>
          <button onclick="tgToggle(${j})" title="Entfernen" style="background:none;border:none;cursor:pointer;font-size:12px;color:#EF4444">✕</button>`}
        </div>`;}).join('')+(sim.lunch>0&&sim.lunchAt===P.items.length&&P.items.length?tgLunchRow(sim.lunchStart):'')||`<div style="font-size:11px;color:var(--tx3);padding:4px 0">${R.remaining.length?'Nichts eingeplant – die übrigen Baustellen passen zeitlich besser auf andere Tage.':'Tag bleibt frei – keine weiteren fälligen Baustellen. Die übrigen Tage sind so effizienter (weniger Anfahrten).'}</div>`}
      ${leftHtml}
      ${set.filter(j=>R.removed.has(j)).map(j=>`<div style="display:flex;align-items:center;gap:6px;padding:4px 0;font-size:12px;border-top:1px solid var(--bd);opacity:.45"><span style="width:74px"></span><span style="flex:1;text-decoration:line-through">${bsLabel(R.nodeEntry.get(j))}</span><button onclick="tgToggle(${j})" title="Wieder aufnehmen" style="background:none;border:none;cursor:pointer;font-size:12px;color:#10B981">↺</button></div>`).join('')}
    </div>`;
  });
  {const ov=R.sets.reduce((a,set,d)=>a+Math.max(0,tgPlanDay(d,set.filter(j=>!R.removed.has(j))).sim.total-dayLen),0);
   if(ov>0.5)h+=`<div style="font-size:11px;color:${ov>S('tg_week_tol')+0.5?'#DC2626':'#B45309'};margin:2px 0 8px">⏱ Überzeit diese Woche: ${Math.round(ov)} min (erlaubt: bis ${S('tg_day_tol')} min pro Tag, ${S('tg_week_tol')} min pro Woche)</div>`;}
  if(R.remaining.length)h+=`<details style="margin-top:4px;font-size:11px;color:var(--tx2)"><summary style="cursor:pointer">Weitere rote/orange Baustellen, nicht eingeplant (${R.remaining.length}) – kein Platz mehr, oder ihre Gegend passt an keinem gewählten Tag ganz hinein</summary>
    ${R.remaining.slice(0,25).map(x=>`<div style="padding:3px 0;border-top:1px solid var(--bd)">${bsLabel(x.e)} · ${x.min} min · ${tgPersTag(x.e)}</div>`).join('')}</details>`;
  if(R.unprocessed&&R.unprocessed.length)h+=`<div style="margin-top:8px;padding:8px 10px;background:#FFFBEB;border:1px solid #FCD34D;border-radius:8px;font-size:11px;color:#92400E">⚠ <b>Nicht vollständig geprüft:</b> ${R.unprocessed.length} weitere fällige Baustelle(n) wurden wegen der Grösse der Routen-Matrix (max. 59 Punkte) nicht berücksichtigt – die Auswahl oben ist nicht abschliessend. Woche auf weniger Tage oder einen kleineren Auditor-Bereich eingrenzen und nochmals rechnen.</div>`;
  if(R.orphans&&R.orphans.length)h+=`<div style="margin-top:8px;font-size:11px;color:var(--tx3)">ℹ ${R.orphans.length} Planung(en) zeigen auf eine gelöschte Baustelle und wurden nicht gerechnet (in der KW-Planung bereinigen).</div>`;
  if(R.noPers&&R.noPers.length){
    const rows=R.noPers.sort((a,b)=>tgUrgency(a.e)-tgUrgency(b.e)||dl(a.e)-dl(b.e));
    h+=`<details style="margin-top:8px;padding:8px 10px;background:#FFFBEB;border:1px solid #FCD34D;border-radius:8px;font-size:11px;color:#92400E"><summary style="cursor:pointer;font-weight:600">⚠ ${rows.length} fällige Baustelle(n) nicht berücksichtigt – kein aktuelles Personal bekannt</summary>
      <div style="margin:6px 0;color:var(--tx2)">Tourguide plant nur Baustellen, für die eine Einsatzliste (oder manuelle Angabe) <b>genau für ${kwLabel(R.kw)}</b> mit Personal vorliegt. Personal-Import für diese KW durchführen oder im Detail-Panel (✏️ bei «Personal») bzw. unter Admin → «Personal manuell erfassen» eintragen.</div>
      ${rows.slice(0,40).map(x=>`<div style="padding:3px 0;border-top:1px solid #FDE68A;display:flex;justify-content:space-between;gap:8px"><span>${bsLabel(x.e)}</span><span style="white-space:nowrap;color:var(--tx3)">${x.state==='stale'?'keine Angabe für '+kwLabel(R.kw)+' (zuletzt KW '+x.e.lastPersonalKW+': '+x.e.lastPersonalCount+')':'noch nie eine Angabe'}</span></div>`).join('')}</details>`;
  }
  if(R.noGeo&&R.noGeo.length){
    h+=`<details style="margin-top:8px;padding:8px 10px;background:#FEF2F2;border:1px solid #FCA5A5;border-radius:8px;font-size:11px;color:#991B1B"><summary style="cursor:pointer;font-weight:600">⚠ ${R.noGeo.length} fällige Baustelle(n) ohne Kartenpunkt – nicht berücksichtigt</summary>
      <div style="margin:6px 0;color:var(--tx2)">Ohne Koordinaten kann der Tourguide keine Fahrzeit rechnen. Baustelle in der Liste anklicken → «Bearbeiten» → Adresse wählen oder Marker setzen.</div>
      ${R.noGeo.slice(0,40).map(e=>`<div style="padding:3px 0;border-top:1px solid #FECACA">${bsLabel(e)}${e.addr?` · <span style="color:var(--tx3)">${escH(e.addr)}</span>`:' · <span style="color:var(--tx3)">keine Adresse</span>'}</div>`).join('')}</details>`;
  }
  if(R.bfList&&R.bfList.length){
    h+=`<details style="margin-top:8px;padding:8px 10px;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;font-size:11px;color:#1E40AF"><summary style="cursor:pointer;font-weight:600">🏖 ${R.bfList.length} fällige Baustelle(n) in Bauferien – nicht berücksichtigt</summary>
      ${R.bfList.slice(0,40).map(o=>`<div style="padding:3px 0;border-top:1px solid #DBEAFE">${bsLabel(o.e)} · ${escH(o.bf.dept)}: ${escH(o.bf.label||'Bauferien')} ${fd(o.bf.von)}–${fd(o.bf.bis)}</div>`).join('')}</details>`;
  }
  // Kurzfassung oben: Was ist eingeplant? Was Dringendes bleibt offen und warum? Was muss ich entscheiden?
  {const ovW=R.sets.reduce((a,set,d)=>a+Math.max(0,tgPlanDay(d,set.filter(j=>!R.removed.has(j))).sim.total-dayLen),0);
   if(ovW>S('tg_week_tol')+0.5)decide.push('Woche: '+Math.round(ovW)+' min Überzeit (erlaubt '+S('tg_week_tol')+' min)');
   const open=[[R.remaining.length,'kein Platz an den gewählten Tagen'],[(R.noPers||[]).length,'keine Einsatzliste mit Personal'],[(R.noGeo||[]).length,'kein Kartenpunkt'],[(R.bfList||[]).length,'Bauferien'],[(R.unprocessed||[]).length,'nicht geprüft (Matrix-Limit)']].filter(x=>x[0]);
   const sum=`<div style="margin-bottom:10px;padding:10px 12px;border:1px solid var(--bd);border-radius:10px;background:var(--sf);font-size:12px;color:var(--tx);line-height:1.5">
     <div>✅ <b>Eingeplant:</b> ${newCount} neue Baustelle(n)${newCount?' – '+R.days.map((di,d)=>dayNew[d]?names[di]+' '+dayNew[d]:'').filter(Boolean).join(', '):''}</div>
     <div>${open.length?'⏳':'✓'} <b>Offen (rot/orange):</b> ${open.length?open.map(x=>x[0]+' × '+x[1]).join(' · ')+' <span style="color:var(--tx3)">(Details unten)</span>':'nichts'}</div>
     <div style="color:${decide.length?'#B45309':'inherit'}">${decide.length?'⚠':'✓'} <b>Zu entscheiden:</b> ${decide.length?decide.map(escH).join(' · '):'nichts'}</div></div>`;
   h=sum+h;}
  const provPlanned=R.sets.flat().filter(j=>!R.removed.has(j)&&!R.fixedIds.has(j)&&R.provIds&&R.provIds.has((R.nodeEntry.get(j)||{}).id)).length;
  if(provPlanned)h=`<div style="margin-bottom:8px;padding:6px 8px;background:#FFFBEB;border:1px solid #FCD34D;border-radius:6px;font-size:11px;color:#92400E">⏳ ${provPlanned} Baustelle(n) <b>vorläufig</b> – die Einsatzliste für ${kwLabel(R.kw)} fehlt noch, verwendet wird die letzte Liste. Nach dem Personal-Import für ${kwLabel(R.kw)} prüft der Planer die Planung automatisch und meldet Baustellen ohne Personal.</div>`+h;
  document.getElementById('tg-result').innerHTML=h;
  const btn=document.getElementById('tg-apply');btn.style.display=newCount?'':'none';btn.textContent=`✓ ${newCount} Baustellen einplanen`;
}
// Hinweis unter einem Tag: Baustellen im Umkreis, die (noch) nicht eingeplant sind
function tgLeftNearHTML(d,active){
  const R=_tg,C=_tgCalc,near=S('tg_harvest_min');
  const nodes=[...active,...C.days[d].events.filter(ev=>ev.node!=null).map(ev=>ev.node)];
  if(!nodes.length)return'';
  const planned=new Set(R.sets.flat().filter(j=>!R.removed.has(j)));
  const dist=j=>nodes.reduce((m,n)=>Math.min(m,C.D[j][n]/60,C.D[n][j]/60),Infinity);
  const rows=[];
  (R.leftPool||[]).forEach(o=>{if(planned.has(o.j)||o.x.urgDay[d]==null||o.x.urgDay[d]>1)return;const m=dist(o.j);if(m<=near)rows.push({e:o.x.e,m,j:o.j});});
  // Ohne aktuelles Personal: nur zur Info (kein Audit ohne Personal) – Distanz geschätzt (Luftlinie)
  const pts=nodes.map(n=>n===0?R.home:(R.nodeEntry.get(n)||C.days[d].events.find(ev=>ev.node===n)||{})).filter(p=>p&&p.lat);
  const est=e=>pts.reduce((m,p)=>Math.min(m,haversine(p.lat,p.lng,e.lat,e.lng)*1.35/50*60),Infinity);
  const info=(R.noPers||[]).filter(o=>tgUrgency(o.e,C.days[d].ds)<=1&&o.e.lat&&est(o.e)<=near);
  if(!rows.length&&!info.length)return'';
  return`<div style="margin-top:6px;padding:6px 8px;background:#FFFBEB;border:1px solid #FCD34D;border-radius:6px;font-size:11px;color:#92400E">
    <b>⚠ Ort nicht ausgeschöpft</b> – im Umkreis von ${near} min bleiben offen:
    ${rows.map(r=>`<div style="display:flex;align-items:center;gap:6px;padding:3px 0;border-top:1px solid #FDE68A"><span style="flex:1">${bsLabel(r.e)} · ${tgPersTag(r.e)} · ${Math.round(r.m)} min entfernt · kein Platz mehr</span><button type="button" onclick="tgAddLeft(${r.j},${d})" style="font-size:10px;padding:2px 6px;border:1px solid #F59E0B;border-radius:4px;background:#fff;color:#92400E;cursor:pointer">+ trotzdem hinzufügen</button></div>`).join('')}
    ${info.map(o=>`<div style="padding:3px 0;border-top:1px solid #FDE68A">${bsLabel(o.e)} · keine Einsatzliste für ${kwLabel(R.kw)}${o.state==='stale'?' (zuletzt KW '+o.e.lastPersonalKW+')':''} – kein Audit ohne Personal</div>`).join('')}
  </div>`;
}
// Hinweis: andere Auditoren sind an diesem Tag in der Nähe (geschätzt per Luftlinie)
function tgOthersNearHTML(d,active){
  const R=_tg,C=_tgCalc,near=S('tg_harvest_min'),ds=C.days[d].ds;
  const mine=active.map(j=>R.nodeEntry.get(j)).filter(e=>e&&e.lat);
  if(!mine.length)return'';
  const est=(a,b)=>haversine(a.lat,a.lng,b.lat,b.lng)*1.35/50*60;
  const hits=new Map();
  plans.filter(p=>p.date===ds&&p.auditor!==R.aud).forEach(p=>{
    const o=data.find(x=>x.id===p.bsId);if(!o||!o.lat)return;
    let best=null;mine.forEach(e=>{const m=est(e,o);if(m<=near&&(!best||m<best.m))best={m,e};});
    if(best){const l=hits.get(p.auditor)||[];l.push({o,...best});hits.set(p.auditor,l);}
  });
  if(!hits.size)return'';
  return`<div style="margin-top:6px;padding:6px 8px;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:6px;font-size:11px;color:#1E40AF">
    ${[...hits].map(([a,l])=>`👥 <b>${escH(a)}</b> ist an diesem Tag auch in der Nähe: ${l.slice(0,3).map(h=>`${escH(h.o.name)} (ca. ${Math.round(h.m)} min von ${escH(h.e.name)})`).join(', ')}${l.length>3?` +${l.length-3}`:''}`).join('<br>')}
    <div style="color:var(--tx3);margin-top:2px">Evtl. absprechen, wer die Gegend übernimmt.</div></div>`;
}
function tgAddLeft(j,d){const R=_tg;R.sets=R.sets.map(s=>s.filter(x=>x!==j));R.sets[d].push(j);R.removed.delete(j);R.remaining=R.remaining.filter(x=>x.e!==R.nodeEntry.get(j));tgRender();}
// Letzte bekannte Personenzahl einer Baustelle (für den Tourguide-Vorschlag)
function tgPersTag(e){
  if(!e)return'';
  const R=_tg,k=R?kwNum(R.kw):null,h=R?persForKW(e,k,kwYear(R.kw)):null;
  const n=h?h.count:e.lastPersonalCount,kwShow=h?k:e.lastPersonalKW;
  if(n===undefined||n===null)return'';
  const prov=!h&&R&&R.provIds&&R.provIds.has(e.id);
  const few=(h||prov)&&n>0&&n<=S('pi_review_max');
  if(prov)return`<span title="Einsatzliste für ${kwLabel(R.kw)} fehlt noch – letzte Liste KW ${kwShow} (Baustelle hat in der aktuellen und der Vorwoche Personal). Nach dem Import prüft der Planer automatisch nach." style="font-size:10px;color:#B45309;white-space:nowrap;font-weight:600">👷 ${n} <span style="font-weight:400">(KW ${kwShow}) · vorläufig</span></span>${few?` <span style="font-size:10px;color:#B45309;white-space:nowrap;font-weight:600">📞 wenig Personal – vorher anrufen</span>`:''}`;
  return`<span title="Personal laut Einsatzliste KW ${kwShow}" style="font-size:10px;color:var(--tx2);white-space:nowrap;font-weight:600">👷 ${n} <span style="font-weight:400;color:var(--tx3)">(KW ${kwShow})</span></span>${few?` <span title="Nur ${n} Person(en) eingeteilt – kleine Trupps sind öfter nicht vor Ort" style="font-size:10px;color:#B45309;white-space:nowrap;font-weight:600">📞 wenig Personal – vorher anrufen</span>`:''}`;
}
function tgLunchRow(at){const ls=at??S('tg_lunch_start')*60;return`<div style="display:flex;align-items:center;gap:6px;padding:4px 0;font-size:12px;border-top:1px solid var(--bd);color:var(--tx3)"><span style="font-size:10px;width:74px;flex-shrink:0;font-variant-numeric:tabular-nums">${tgHM(ls)}–${tgHM(ls+S('tg_lunch_dur'))}</span><span style="flex:1">🍽 Mittagspause</span></div>`;}
// Darf der Vorschlags-Stopp j auf Tag d? (Ampel/Besuchstag/Bauferien laut Berechnung und aktuelle Prüfung)
function tgMayDay(j,d){const R=_tg;if(!R)return false;const u=(R.urgOf.get(j)||[])[d];if(u==null)return false;const e=R.nodeEntry.get(j);return!tgStopProblem(R,e,R.dayDates[d]);}
// Grund, warum Baustelle e am Tag ds (jetzt) nicht neu eingeplant werden darf – '' = in Ordnung. Liest die aktuellen Daten.
function tgStopProblem(R,e0,ds){
  const e=e0&&data.find(x=>x.id===e0.id);
  if(!e)return'Baustelle gelöscht';
  if(!e.active)return'inaktiv';
  if(e.noAudit)return'«Kein Audit»';
  if(e.paused&&!pauseOverAt(e,ds))return'pausiert';
  if(!fvDayOK(e,ds))return'fester Besuchstag: '+fvLabel(e);
  const bf=bauferienAt(e,ds);if(bf)return'Bauferien '+bf.dept;
  if(distIsFerien(R.aud,ds))return R.aud+' hat Ferien';
  // Review v3.65 H8: Abteilung inzwischen für diesen Auditor ausgeschlossen?
  {const ex=tgDeptList(R.aud,'exclDepts');const d=deptParts(e.dept).find(x=>ex.includes(x));if(d)return'Abteilung «'+d+'» für '+R.aud+' ausgeschlossen';}
  const ks=kwToDate(R.kw),ke=kwToDate(R.kw+1);
  const other=plans.find(p=>p.bsId===e.id&&p.date>=ks&&p.date<ke);
  if(other)return'diese Woche schon geplant ('+(other.auditor||'?')+', '+fd(other.date)+')';
  return'';
}
function tgMove(j,toD){const R=_tg;if(!tgMayDay(j,toD)){showToast('⚠ An diesem Tag nicht möglich: '+(tgStopProblem(R,R.nodeEntry.get(j),R.dayDates[toD])||'Baustelle ist dort nicht fällig'),4000);tgRender();return;}R.sets=R.sets.map(s=>s.filter(x=>x!==j));R.sets[toD].push(j);tgRender();}
function tgToggle(j){const R=_tg;if(R.removed.has(j))R.removed.delete(j);else R.removed.add(j);tgRender();}
// Ganzer Vorschlag noch gültig? Liste der Probleme (leer = alles in Ordnung). Prüft mit den AKTUELLEN Daten:
// Auswahl im Fenster, bereits geplante Baustellen der Tage, Besuchstage, Bauferien, Ferien, Doppelplanung.
function tgApplyProblems(R){
  if(R.sig!==tgSelSig())return['Auswahl (Auditor, Woche oder Tage) wurde seit der Berechnung geändert'];
  const out=[];
  // Planungen (inkl. Uhrzeit) und Termine der Tage: gleich gelesen wie bei der Berechnung (auch verwaiste Planungen)
  const nowDays=tgDaysSig(R.aud,R.dayDates);
  R.dayDates.forEach((ds,d)=>{if(R.daysSig&&nowDays[d]!==R.daysSig[d])out.push(fd(ds)+': Planungen oder Termine haben sich seit der Berechnung geändert');});
  // Vorgeschlagene Baustellen: Personal, Dauer, Besuchsfenster, Kartenpunkt, Ampel noch wie berechnet?
  const newIds=[];R.sets.forEach(set=>set.forEach(j=>{if(!R.fixedIds.has(j)&&!R.removed.has(j)){const e=R.nodeEntry.get(j);if(e)newIds.push(e.id);}}));
  if(R.candSig){const nowC=tgCandSig(newIds,R.kw,R.dayDates);newIds.forEach(id=>{if(nowC.get(id)!==R.candSig.get(id)){const e=data.find(x=>x.id===id);out.push((e?e.name:'Baustelle')+': Personal, Dauer oder Ort hat sich seit der Berechnung geändert');}});}
  R.sets.forEach((set,d)=>set.forEach(j=>{
    if(R.fixedIds.has(j)||R.removed.has(j))return;
    const e=R.nodeEntry.get(j),ds=R.dayDates[d];
    if((R.urgOf.get(j)||[])[d]==null){out.push((e?e.name:'?')+' ('+fd(ds)+'): an diesem Tag nicht vorgesehen');return;}
    const pr=tgStopProblem(R,e,ds);if(pr)out.push((e?e.name:'?')+' ('+fd(ds)+'): '+pr);
  }));
  return out;
}
async function tgApply(){
  const R=_tg;if(!R)return;let n=0;
  const probs=tgApplyProblems(R);
  if(probs.length){
    // Nichts übernehmen (keine halbe Tour): neu berechnen lassen
    const NL='\n';
    if(await uiDialog({msg:'⚠ Der Vorschlag ist nicht mehr gültig und wurde nicht übernommen:'+NL+NL+'• '+probs.slice(0,8).join(NL+'• ')+(probs.length>8?NL+'• … und '+(probs.length-8)+' weitere':'')+NL+NL+'Bitte neu berechnen.',ok:'Neu berechnen',cancel:'Schliessen'}))tgCompute();
    return;
  }
  const newIds=[],snap={};
  R.sets.forEach((set,d)=>set.forEach(j=>{
    if(R.fixedIds.has(j)||R.removed.has(j))return;
    const e=R.nodeEntry.get(j),ds=R.dayDates[d],id=Date.now()+Math.random(),p={bsId:e.id,auditor:R.aud,date:ds,id};
    plans.push(p);newIds.push(id);snap[id]=tgPlanSnap(p);n++;usageWF('plan:tg','',ds);
  }));
  _tg=null;
  // Merken, was GENAU diese Übernahme erzeugt hat (für «Rückgängig»: nur diese Planungen, nichts anderes)
  tgLastApply={ids:newIds,snap,aud:R.aud,kw:R.kw,n,at:Date.now(),by:(_authUser&&_authUser.email)||currentUser||''};try{sessionStorage.setItem('ap_tg_last',JSON.stringify(tgLastApply));}catch(e){}
  plans.sort((a,b)=>a.date.localeCompare(b.date));
  saveNow();renderAll();if(curView==='cal')renderKW();
  document.getElementById('tg-bg').style.display='none';
  log('🧭 Tourguide: '+n+' Baustellen eingeplant',kwLabel(R.kw),'#3B82F6','');
  if(n)showUndo(`${n} Baustellen in ${kwLabel(R.kw)} eingeplant (Tourguide)`,tgUndoApply,'🧭');
  else showToast(`🧭 ${n} Baustellen in ${kwLabel(R.kw)} eingeplant`,3000);
}
// Letzte Tourguide-Übernahme rückgängig: entfernt NUR die damals neu erzeugten Planungen (sofern noch vorhanden).
// Fixtermine, ältere Planungen und Planungen anderer Personen bleiben unberührt.
let tgLastApply=(()=>{try{return JSON.parse(sessionStorage.getItem('ap_tg_last')||'null');}catch(e){return null;}})();
function tgPlanSnap(p){return JSON.stringify([p.bsId,p.auditor,p.date,p.time||''])}
// Gehört die gemerkte Übernahme dem angemeldeten Benutzer? (sonst nicht anzeigen und nicht ausführen)
function tgLastMine(){const L=tgLastApply;if(!L||!L.ids||!L.ids.length)return null;const me=(_authUser&&_authUser.email)||currentUser||'';return L.by!==undefined&&L.by===me?L:null;}
function tgUndoApply(){
  const L=tgLastMine();if(!L){showToast('Keine Tourguide-Übernahme zum Rückgängigmachen');return;}
  // Nur Planungen, die seit der Übernahme UNVERÄNDERT sind (Nutzer-Entscheid 2026-12-07): umgeplante bleiben
  const ids=new Set(L.ids.map(String)),snap=L.snap||{},before=plans.length;let changed=0;
  plans=plans.filter(p=>{if(!ids.has(String(p.id)))return true;if(snap[p.id]!==undefined&&snap[p.id]!==tgPlanSnap(p)){changed++;return true;}return false;});
  const n=before-plans.length;
  tgLastApply=null;try{sessionStorage.removeItem('ap_tg_last');}catch(e){}
  saveNow();renderAll();if(curView==='cal')renderKW();tgUndoBtn();
  log('↩ Tourguide-Übernahme rückgängig: '+n+' Planungen entfernt',kwLabel(L.kw)+' · '+L.aud,'#6B7280','');
  showToast((n?`↩ ${n} Planung(en) aus der Tourguide-Übernahme entfernt`:'Keine unveränderten Planungen dieser Übernahme mehr vorhanden')+(changed?` · ${changed} inzwischen umgeplante bleiben`:''),4500);
}
function tgUndoBtn(){const b=document.getElementById('tg-undo');if(!b)return;const L=tgLastMine();b.style.display=L?'':'none';
  if(L)b.textContent=`↩ Letzte Übernahme rückgängig (${L.n} in ${kwLabel(L.kw)}, ${L.aud})`;}
function tgUpdateDays(){
  const aud=document.getElementById('tg-aud').value,kw=+document.getElementById('tg-kw').value;
  const names=['Mo','Di','Mi','Do','Fr'];
  document.querySelectorAll('#tg-days input').forEach(cb=>{
    const ds=rpAddDays(kwToDate(kw),+cb.value);const fer=distIsFerien(aud,ds);
    if(fer){cb.checked=false;cb.disabled=true;}else cb.disabled=false;
    cb.parentElement.style.opacity=fer?'.45':'1';
    cb.parentElement.querySelector('.dd-lbl').textContent=names[+cb.value]+(fer?' 🌴':'');
  });
  const m=auditorMeta[aud]||{};
  const _inf=document.getElementById('tg-info');
  _inf.title=[`Startadresse: ${(aud===currentUser&&startAddr())||m.home||'–'}`,(m.prefDepts||[]).length?'★ Bevorzugt: '+m.prefDepts.join(', '):'',(m.exclDepts||[]).length?'⛔ Ausgeschlossen: '+m.exclDepts.join(', '):''].filter(Boolean).join('\n');
  _inf.innerHTML=`Startadresse: <b>${escH((aud===currentUser&&startAddr())||m.home||'– nicht hinterlegt –')}</b>${m.regionKm>0?` · ◎ Hauptregion ${m.regionKm} km um ${escH(m.regionPlace||'Startadresse')}${tgRegionCenter(m)?'':' (Ort nicht gefunden)'}`:''}${(m.prefDepts||[]).length?` · ★ ${m.prefDepts.map(escH).join(', ')}`:''}${(m.exclDepts||[]).length?` · ⛔ ${m.exclDepts.map(escH).join(', ')}`:''}`;
  document.getElementById('tg-result').innerHTML='';document.getElementById('tg-apply').style.display='none';
}
function openTourguide(){
  const isAdmin=document.body.classList.contains('admin-mode');
  const sel=document.getElementById('tg-aud');
  const list=isAdmin?auditors:[currentUser].filter(Boolean);
  sel.innerHTML=list.map(a=>`<option value="${escH(a)}"${a===currentUser?' selected':''}>${escH(a)}</option>`).join('');
  sel.disabled=!isAdmin;
  const kwSel=document.getElementById('tg-kw');const cur=dateToKW(today());
  kwSel.innerHTML=[0,1,2,3,4].map(i=>`<option value="${cur+i}">${kwLabel(cur+i)}${i===1?' (nächste)':''}</option>`).join('');
  kwSel.value=String(typeof getStickyPlanKW==='function'?getStickyPlanKW():cur+1);
  document.getElementById('tg-desc').textContent=`Sag mir, an welchen Tagen du Zeit hast – ich stelle dir pro Tag bis zu ${S('tg_max_per_day')} rote und orange Baustellen zusammen: Wo du schon hinfährst, nehme ich alle fälligen Baustellen im Umkreis von ${S('tg_harvest_min')} min mit. Eine neue Gegend fange ich nur an, wenn sie an dem Tag ganz Platz hat. Max. ${String(S('tg_day_hours')).replace('.',',')} h inkl. Fahrzeit${S('tg_post_min')?` und ${S('tg_post_min')} min Nachbearbeitung pro Baustelle`:''}. Bereits Geplantes bleibt und wird aufgefüllt.`;
  document.getElementById('tg-bg').style.display='flex';
  tgUpdateDays();tgUndoBtn();initStickyFooters();
}
// ═══ TOURGUIDE: Hilfsfunktionen Auditor-Einstellungen ═══
function tgChipStyle(st){
  const base='display:inline-flex;align-items:center;gap:3px;padding:3px 8px;border-radius:12px;font-size:11px;cursor:pointer;user-select:none;';
  return base+(st==='pref'?'background:#D1FAE5;border:1px solid #10B981;color:#065F46;font-weight:600':st==='excl'?'background:#FEE2E2;border:1px solid #EF4444;color:#991B1B;text-decoration:line-through':'background:var(--sf2);border:1px solid var(--bd);color:var(--tx2)');
}
function tgChipLbl(st){return st==='pref'?'★ ':st==='excl'?'⛔ ':'';}
function tgCycleDept(el){
  const nx={'':'pref',pref:'excl',excl:''}[el.dataset.st||''];
  el.dataset.st=nx;el.setAttribute('style',tgChipStyle(nx));
  el.textContent=tgChipLbl(nx)+el.dataset.d;
}
// Mittelpunkt der Hauptregion (Ort statt Startadresse)
async function tgGeocodeRegion(aud,addr){
  try{
    const r=await fetch(`https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=${encodeURIComponent(addr)}&type=locations&limit=1&sr=4326&lang=de`);
    const d=await r.json();const a=d.results&&d.results[0]&&d.results[0].attrs;
    if(a&&auditorMeta[aud]){auditorMeta[aud].regionLat=a.lat;auditorMeta[aud].regionLng=a.lon;saveAudMeta();renderAuditors();}
    else showToast('⚠ Ort der Hauptregion von '+aud+' nicht gefunden',3000);
  }catch(e){}
}
async function tgGeocodeHome(aud,addr){
  try{
    const r=await fetch(`https://api3.geo.admin.ch/rest/services/api/SearchServer?searchText=${encodeURIComponent(addr)}&type=locations&limit=1&sr=4326&lang=de`);
    const d=await r.json();const a=d.results&&d.results[0]&&d.results[0].attrs;
    if(a&&auditorMeta[aud]){auditorMeta[aud].homeLat=a.lat;auditorMeta[aud].homeLng=a.lon;saveAudMeta();}
    else showToast('⚠ Startadresse von '+aud+' nicht gefunden',3000);
  }catch(e){}
}
// Startadresse für die Planung: eigenes Gerät (falls gesetzt) hat Vorrang, sonst Einstellung beim Auditor
async function tgHomeFor(aud){
  if(aud===currentUser){const h=await getHomeCoords();if(h)return h;}
  const m=auditorMeta[aud]||{};
  if(m.homeLat&&m.homeLng)return{lat:m.homeLat,lng:m.homeLng};
  if(m.home){await tgGeocodeHome(aud,m.home);const m2=auditorMeta[aud]||{};if(m2.homeLat)return{lat:m2.homeLat,lng:m2.homeLng};}
  return null;
}
