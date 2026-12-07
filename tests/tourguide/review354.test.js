// Browser-Test (optional, nicht Teil der App): Regressionen aus dem Review von v3.54
// (Backup-Import, Tourguide-Übernahme/-Verschieben, veralteter Vorschlag, Ferienkollisionen, Jahresübersicht).
// Voraussetzung: lokaler Webserver im Projektordner (`node tools/dev-server.js 8765`) und Playwright (`require('playwright')`).
// Aufruf: BASE=http://localhost:8765 node tests/tourguide/review354.test.js   – Ausgabe: ✓ bestanden / ✗ nicht bestanden
// Nur künstliche Daten; Sync und externe Dienste sind abgeschaltet.
const {chromium}=require('playwright');
(async()=>{
const b=await chromium.launch();
const ctx=await b.newContext({timezoneId:'Europe/Zurich',locale:'de-CH'});
const pg=await ctx.newPage();
const errs=[];pg.on('pageerror',e=>errs.push('PAGEERR '+e.message));
await pg.route(/^https?:\/\/(?!localhost)/,r=>r.abort());
await pg.goto((process.env.BASE||'http://localhost:8765')+'/index.html');await pg.waitForTimeout(1500);
const res=await pg.evaluate(async()=>{
  const R=[];const ok=(n,c,info)=>R.push([n,!!c,info===undefined?'':info]);
  const wait=ms=>new Promise(r=>setTimeout(r,ms));
  const closeDlg=lbl=>{const x=[...document.querySelectorAll('.ui-dlg button')].find(b=>b.textContent.includes(lbl));if(x)x.click();};
  window.__realPush=sbPush;sbFetch=async()=>null;sbPush=()=>{};let pushes=0;saveNow=()=>{pushes++;saveLocal();};askAdminPw=async()=>true;
  hideLoginModal();document.body.classList.add('admin-mode');currentUser='';window._orsKey='';
  // ---------- 1. Backup-Import ----------
  data=[{id:1,name:'Alt',dept:'Hochbau Luzern',active:true,rhythm:28,auditHistory:[]}];plans=[{id:5,bsId:1,auditor:'A',date:'2026-12-08'}];saveLocal();
  const lsBefore=localStorage.getItem(SK);
  const load=async obj=>{await loadJSON(new File([typeof obj==='string'?obj:JSON.stringify(obj)],'b.json'));await wait(300);};
  await load({data:[{id:2,name:'Neu'}],plans:'Text statt Liste'});
  ok('B1 ungültiges Feld: Arbeitsspeicher unverändert',data.length===1&&data[0].name==='Alt'&&plans.length===1);
  ok('B2 ungültiges Feld: lokale Kopie unverändert, kein Sync',localStorage.getItem(SK)===lsBefore&&pushes===0);
  ok('B3 Feldname in der Meldung',(document.querySelector('.toast,#toast')?.textContent||'').includes('plans'));
  await load({data:'Text'});await load({data:[{id:2}],deptMeta:{customDepts:'x'}});await load('{kaputt');
  ok('B4 weitere ungültige Dateien abgelehnt',data[0].name==='Alt'&&pushes===0);
  window._orsKey='K';await load({data:[{id:3,name:'Alt-Backup',active:true,auditHistory:[]}],plans:[],auditors:['A']});
  ok('B5 älteres Backup ohne optionale Felder lädt',data[0].name==='Alt-Backup'&&pushes===1);
  ok('B6 fehlender Schlüssel setzt Routen-Dienst nicht zurück',window._orsKey==='K');
  {const oB=window.Blob;let txt='';window.Blob=function(p,o){txt=p.join('');return new oB(p,o);};const oc=HTMLAnchorElement.prototype.click;HTMLAnchorElement.prototype.click=()=>{};
   teamExport();window.Blob=oB;HTMLAnchorElement.prototype.click=oc;ok('B7 Sicherung ohne Routen-Schlüssel',txt.length>0&&!txt.includes('"orsKey"'));}
  // ---------- 2./3. Tourguide ----------
  auditors=['Anna A'];auditorMeta={'Anna A':{homeLat:47.05,homeLng:8.30}};ferien=[];ferienWunsch=[];beratPlan=[];rapporte=[];personAudits=[];
  const KW=dateToKW(today())+1,YR=kwYear(KW),KN=kwNum(KW),mo=kwToDate(KW),di=rpAddDays(mo,1);
  const mk=(id,name,lat,extra={})=>Object.assign({id,name,dept:'Hochbau Luzern',type:'hb',active:true,rhythm:28,lastAudit:'2020-01-01',auditHistory:[{date:'2020-01-01',kw:1,auditor:'Anna A'}],addr:'x',lat,lng:lat?8.31:null,personalHistory:[{kw:KN,year:YR,count:8}],lastPersonalKW:KN,lastPersonalCount:8},extra);
  data=[mk(1,'Fix Montag',47.06,{fixVisit:{days:[0],time:'10:00'}}),mk(2,'Normal',47.07),mk(3,'Ohne Punkt',null)];plans=[];
  openTourguide();document.getElementById('tg-aud').value='Anna A';document.getElementById('tg-kw').value=String(KW);tgUpdateDays();
  document.querySelectorAll('#tg-days input').forEach(cb=>cb.checked=(+cb.value<=1));
  const btn=document.getElementById('tg-apply');
  await tgCompute();
  const j1=[..._tg.nodeEntry].find(([j,e])=>e.id===1)[0];
  ok('T1 Besuchstag Montag eingehalten',_tg.sets[0].includes(j1));
  ok('T2 Auswahl bietet nur zulässige Tage',[...document.querySelectorAll('#tg-result select')].some(s=>[...s.options].map(o=>o.textContent).join('/')==='Mo'));
  tgMove(j1,1);ok('T3 Verschieben auf unzulässigen Tag abgelehnt',_tg.sets[0].includes(j1)&&!_tg.sets[1].includes(j1));
  data[0].fixVisit.days=[1];let p=tgApply();await wait(200);
  ok('T4 geänderter Besuchstag: Meldung',(document.querySelector('.ui-dlg-msg')?.textContent||'').includes('Fix Montag'));closeDlg('Schliessen');await p;
  ok('T5 keine halbe Tour',plans.length===0);data[0].fixVisit.days=[0];
  await tgCompute();plans.push({id:99,bsId:2,auditor:'Beat B',date:di});p=tgApply();await wait(200);
  ok('T6 Doppelplanung erkannt',(document.querySelector('.ui-dlg-msg')?.textContent||'').includes('schon geplant'));closeDlg('Schliessen');await p;ok('T7 nichts übernommen',plans.length===1);
  plans=[];await tgCompute();await tgApply();ok('T8 gültiger Vorschlag übernommen',plans.length===2);
  plans=[];await tgCompute();plans.push({id:50,bsId:3,auditor:'Anna A',date:mo});await tgCompute();
  ok('T9 fehlgeschlagene Neuberechnung: Meldung',/ohne Kartenpunkt/.test(document.getElementById('tg-result').textContent));
  ok('T10 alter Vorschlag nicht mehr übernehmbar',btn.style.display==='none'&&_tg===null);await tgApply();ok('T11 tgApply ohne Vorschlag: nichts',plans.length===1);
  plans=[];const a1=tgCompute();document.querySelectorAll('#tg-days input').forEach(cb=>cb.checked=(+cb.value===1));const a2=tgCompute();await Promise.all([a1,a2]);
  ok('T12 überlappende Berechnungen: nur die jüngste gilt',_tg&&_tg.days.join()==='1'&&_tg.sig===tgSelSig());
  document.querySelectorAll('#tg-days input').forEach(cb=>cb.checked=(+cb.value<=1));p=tgApply();await wait(200);
  ok('T13 geänderte Auswahl nach Berechnung erkannt',(document.querySelector('.ui-dlg-msg')?.textContent||'').includes('Auswahl')&&plans.length===0);closeDlg('Schliessen');await p;
  document.getElementById('tg-bg').style.display='none';
  // ---------- 4. Ferien ----------
  auditors=['Anna A','Beat B','Carl C'];setView('aud',document.getElementById('tab-aud'));
  document.getElementById('fer-year').value='2027';setFerPeriod('T2');
  const segs=()=>[...document.querySelectorAll('#fer-both-chart div[title^="Überschneidung"]')].map(d=>d.title);
  ferien=[{id:1,auditor:'Anna A',von:'2027-06-01',bis:'2027-06-10',label:'Ferien'}];ferienWunsch=[{id:2,auditor:'Beat B',von:'2027-06-10',bis:'2027-06-20',label:'Wunsch'}];renderWunschChart();
  ok('F1 bewilligt + Wunsch: Kollision nur am gemeinsamen Randtag',segs().length===1&&segs()[0].includes('10.6.2027 – 10.6.2027'),JSON.stringify(segs()));
  ferien=[];ferienWunsch=[{id:3,auditor:'Anna A',von:'2027-06-01',bis:'2027-06-10'},{id:4,auditor:'Anna A',von:'2027-06-05',bis:'2027-06-15'}];renderWunschChart();
  ok('F2 zwei Wünsche derselben Person: keine Kollision',segs().length===0);
  ferien=[{id:1,auditor:'Anna A',von:'2027-06-01',bis:'2027-06-10',label:'Ferien'}];ferienWunsch=[{id:2,auditor:'Beat B',von:'2027-06-08',bis:'2027-06-20',label:'Wunsch'},{id:5,auditor:'Carl C',von:'2027-06-15',bis:'2027-06-16',label:'Wunsch'}];
  p=confirmWunsch(2);await wait(200);const fm=document.querySelector('.ui-dlg-msg')?.textContent||'';
  ok('F3 vor Bewilligung: wer fehlt und wer beantragt hat',fm.includes('Anna A: 8.6.2027 – 10.6.2027')&&fm.includes('Carl C')&&ferien.length===1);
  closeDlg('Bewilligen');await p;ok('F4 nach Bestätigung übernommen',ferien.length===2);
  ferienWunsch=[{id:9,auditor:'Anna A',von:'2027-06-01',bis:'2027-06-02',label:'<b>X</b> & "Y"'}];renderWunschList();
  ok('F5 Sonderzeichen als Text',document.getElementById('wf-list').textContent.includes('<b>X</b> & "Y"')&&!document.querySelector('#wf-list b'));
  // ---------- 5. Jahresübersicht ----------
  auditors=['Anna A'];auditorMeta={};
  data=[{id:1,name:'Eins',dept:'Hochbau Luzern',active:true,rhythm:28,auditHistory:[{date:'2025-01-08',kw:2,auditor:'Anna A'},{date:'2026-12-30',kw:53,auditor:'Anna A'},{kw:7,auditor:'Anna A'}]},
        {id:2,name:'Zwei',dept:'Hochbau Luzern',active:true,rhythm:28,auditHistory:[{date:'2026-01-07',kw:2,auditor:'Anna A'}]}];
  plans=[{id:7,bsId:2,auditor:'Anna A',date:'2027-01-06'}];
  setView('xl',document.getElementById('tab-aud'));const sel=document.getElementById('xl-year');
  const xl=y=>{sel.value=String(y);renderXL();const head=[...document.querySelectorAll('#xl-head th')].slice(4).map(t=>t.textContent);
    return{head,title:document.getElementById('xl-yr-lbl').textContent,rows:[...document.querySelectorAll('#xl-body tr')].filter(r=>r.children.length>5).map(r=>[...r.children].slice(4).map((td,i)=>td.textContent?head[i]+':'+td.textContent:'').filter(Boolean))};};
  const AA=audCode('Anna A');
  let x=xl(2025);ok('X1 2025: Titel und nur das Audit von 2025',x.title==='2025'&&JSON.stringify(x.rows)===JSON.stringify([['2:'+AA],[]]),JSON.stringify(x.rows));
  x=xl(2026);ok('X2 2026: 53 Wochen, KW 53 am Jahreswechsel, KW 2/2025 nicht in 2026',x.head.length===53&&JSON.stringify(x.rows)===JSON.stringify([['53:'+AA],['2:'+AA]]),JSON.stringify(x.rows));
  x=xl(2027);ok('X3 2027: Planung KW 1/2027',JSON.stringify(x.rows)===JSON.stringify([[],['1:'+AA+'*']]),JSON.stringify(x.rows));
  // ---------- Teil 2: Speicherbestätigung, Gerätespeicher, Startadresse, Nutzung ----------
  currentUser='Anna A';auditors=['Anna A'];data=[];plans=[];ferien=[{id:1,auditor:'Anna A',von:'2027-01-01',bis:'2027-01-02',label:'Alt'}];
  sbConnected=true;sbBase=mgClone(sbCollect());sbBaseUpdatedAt='T0';
  plans.push({id:10,bsId:1,auditor:'Anna A',date:'2027-01-05'});ferien[0].label='Neu';
  let logged=null;sbWriteLog=d=>{logged=d;};
  sbFetch=async(url,opt)=>{if(opt&&opt.method==='PATCH'){const row=JSON.parse(opt.body);plans.push({id:11,bsId:2,auditor:'Anna A',date:'2027-01-06'});
    row.ferien=JSON.stringify([{id:1,auditor:'Anna A',von:'2027-01-01',bis:'2027-01-02',label:'Alt'}]);row.updated_at='T1';return[row];}return null;};
  await window.__realPush();
  ok('S1 Basis = tatsächlicher Serverstand',sbBase.ferien[0].label==='Alt'&&sbBase.plans.length===1);
  ok('S2 abgelehntes Feld lokal zurückgenommen',ferien[0].label==='Alt');
  ok('S3 Änderung während der Anfrage bleibt offen',plans.length===2&&sbHasPending());
  ok('S4 Protokoll zeigt nur Gespeichertes',JSON.stringify(logged).includes('Planungen')&&!JSON.stringify(logged).includes('Ferien'));
  sbSync.state='error';{const oset=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k===SK){const e=new Error('voll');e.name='QuotaExceededError';throw e;}return oset.call(this,k,v);};
   saveLocal();ok('S5 Gerätespeicher voll sichtbar',document.getElementById('sb-indicator-lbl').textContent.includes('fehlgeschlagen'));
   Storage.prototype.setItem=oset;saveLocal();ok('S6 «Nur auf diesem Gerät»',document.getElementById('sb-indicator-lbl').textContent.includes('Nur auf diesem Gerät'));}
  sbConnected=false;
  askText=async()=>'Teststrasse 1, Luzern';await setStart();localStorage.setItem('audit_start_geo_for','Teststrasse 1, Luzern');localStorage.setItem('audit_start_lat','47.05');localStorage.setItem('audit_start_lng','8.3');
  ok('S7 Startadresse für A',startAddr()==='Teststrasse 1, Luzern');currentUser='Beat B';
  ok('S8 B sieht und nutzt die Startadresse von A nicht',startAddr()===''&&(await getHomeCoords())===null);
  {const b=document.createElement('button');b.setAttribute('onclick',"selEntry('Bahnhof Luzern')");b.innerText='Baustelle Meier';
   ok('S9 Nutzung: feste Ereignisnamen ohne Arbeitsdaten',usageKeyOf(b,'onclick')==='selEntry'&&usageLabelOf(b)==='');}
  ['audit_start','audit_start_owner','audit_start_geo_for','audit_start_lat','audit_start_lng'].forEach(k=>localStorage.removeItem(k));
  // ---------- Entscheide Teil 3 (B, C, D) und neue Hilfen (F) ----------
  currentUser='';
  {const mk=(n,f)=>Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?0:f*60));const ls=S('tg_lunch_start')*60;
   const base={D:mk(2,10),dur:new Map([[1,60]]),fixT:new Map([[1,ls-55]]),loc:new Map(),persN:new Map(),days:[{ds:'2026-12-08',events:[]}]};
   _tgCalc={...base,cache:new Map(),fixDur:new Set()};const a=tgSim([{t:'bs',node:1}]);
   _tgCalc={...base,cache:new Map(),fixDur:new Set([1])};const b2=tgSim([{t:'bs',node:1}]);
   ok('C1 normale Dauer wird vor dem Mittag gekürzt',a.sched[0].short>0.5);ok('C2 fest erfasste Dauer wird ebenfalls gekürzt (Entscheid 2026-12-07)',b2.sched[0].short>0.5);}
  {const cur=dateToKW(today()),cy=isoYear(today()),tk=kwNum(cur+1),ty=kwYear(cur+1),pv=kwNum(cur-1),py=kwYear(cur-1),p2=kwNum(cur-2),p2y=kwYear(cur-2);
   ok('D1 Personal aktuelle + Vorwoche → vorläufig',tgPersonalState({personalHistory:[{kw:cur,year:cy,count:5},{kw:pv,year:py,count:4}]},tk,ty)==='prov');
   ok('D2 ohne Liste der aktuellen Woche → kein Vorschlag',!['prov','ok'].includes(tgPersonalState({personalHistory:[{kw:pv,year:py,count:5},{kw:p2,year:p2y,count:4}],lastPersonalKW:pv,lastPersonalCount:5},tk,ty)));}
  {auditors=['Anna A'];auditorMeta={'Anna A':{homeLat:47.05,homeLng:8.30}};ferien=[];ferienWunsch=[];beratPlan=[];rapporte=[];personAudits=[];plans=[];
   const KW=dateToKW(today())+1,KN=kwNum(KW),YR=kwYear(KW),mo=kwToDate(KW);
   const site=(id,name,last,extra={})=>Object.assign({id,name,dept:'Hochbau Luzern',type:'hb',active:true,rhythm:28,lastAudit:last,auditHistory:[{date:last,kw:1,auditor:'Anna A'}],addr:'x',lat:47.051,lng:8.301,zeitbedarf:60,personalHistory:[{kw:KN,year:YR,count:8}],lastPersonalKW:KN,lastPersonalCount:8},extra);
   data=[site(1,'Rot',rpAddDays(mo,-60)),site(2,'Gelb',rpAddDays(mo,-24),{lat:47.052})];
   const oS=S;const cfg={tg_day_hours:2.8,tg_day_tol:60,tg_week_tol:120,tg_yellow_harvest:1};S=k=>k in cfg?cfg[k]:oS(k);
   openTourguide();document.getElementById('tg-aud').value='Anna A';document.getElementById('tg-kw').value=String(KW);tgUpdateDays();
   document.querySelectorAll('#tg-days input').forEach(cb=>cb.checked=(+cb.value===0));
   const nm=()=>_tg?_tg.sets[0].map(j=>_tg.nodeEntry.get(j).name):[];
   await tgCompute();ok('B1 Gelbe nicht mitgenommen, wenn Überzeit entstünde',nm().includes('Rot')&&!nm().includes('Gelb'),JSON.stringify(nm()));
   cfg.tg_day_hours=5;await tgCompute();ok('B2 Gelbe mitgenommen, wenn ohne Überzeit Platz',nm().includes('Gelb'));
   const tx=document.getElementById('tg-result').textContent;ok('F2 Kurzfassung: eingeplant / offen / zu entscheiden',tx.includes('Eingeplant:')&&tx.includes('Offen (rot/orange):')&&tx.includes('Zu entscheiden:'));
   plans.push({id:777,bsId:99,auditor:'Beat B',date:mo});await tgApply();plans.push({id:778,bsId:98,auditor:'Anna A',date:mo});
   tgUndoApply();ok('F1 Rückgängig entfernt nur die Planungen der Übernahme',plans.length===2&&plans.some(p=>p.id===777)&&plans.some(p=>p.id===778));
   document.getElementById('tg-bg').style.display='none';S=oS;}
  {auditors=['Anna A'];const d0=kwToDate(dateToKW(today())+1);
   data=[{id:1,name:'Rot ungeplant',dept:'Hochbau Luzern',active:true,rhythm:28,lastAudit:'2026-01-01',auditHistory:[],lat:47,lng:8},{id:2,name:'Ohne Punkt',dept:'Hochbau Luzern',active:true,rhythm:28,lastAudit:'2026-01-01',auditHistory:[],addr:'Weg 1'},
         {id:3,name:'A',dept:'x',active:true,rhythm:28,lastAudit:today(),auditHistory:[],lat:47,lng:8,zeitbedarf:90},{id:4,name:'B',dept:'x',active:true,rhythm:28,lastAudit:today(),auditHistory:[],lat:47,lng:8}];
   plans=[{id:1,bsId:3,auditor:'Anna A',date:d0,time:'08:00'},{id:2,bsId:4,auditor:'Anna A',date:d0,time:'09:00'}];
   const it=weekTodoItems();ok('F3 Arbeitsliste: rot ungeplant, ohne Kartenpunkt, Fixtermin-Konflikt',it.some(x=>x.grp==='red')&&it.some(x=>x.grp==='geo')&&it.some(x=>x.grp==='fix'));}
  {auditors=['Anna A','Beat B'];ferien=[{id:1,auditor:'Anna A',von:'2027-06-01',bis:'2027-06-10',label:'Ferien'}];ferienWunsch=[{id:2,auditor:'Beat B',von:'2027-06-08',bis:'2027-06-12',label:'Wunsch'}];
   setView('aud',document.getElementById('tab-aud'));document.getElementById('fer-year').value='2027';setFerPeriod('T2');
   const c=document.getElementById('fer-both-chart'),bars=[...c.querySelectorAll('div[title*="Tag"]')];
   ok('F6 nur noch eine Zeitleiste, Liste «Erfasste Ferien» offen',!document.getElementById('fer-chart')&&!document.getElementById('wf-chart')&&document.getElementById('fer-list-wrap').style.display!=='none'&&document.getElementById('fer-list').textContent.includes('Anna A'));
   ok('F4 gemeinsame Zeitleiste: voll + schraffiert + Überschneidung',bars.length===2&&bars.some(x=>x.style.background.includes('repeating'))&&c.querySelectorAll('div[title^="Überschneidung"]').length===1);}
  // ---------- v3.59: höchstens tg_max_am Audits vor dem Mittag, Ankommen pro Baustelle ----------
  {const mk=(n,f)=>Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?0:f(i,j)*60));
   const ARR=S('tg_arrive_min');
   _tgCalc={D:mk(3,()=>10),dur:new Map([[1,30],[2,30]]),fixT:new Map(),loc:new Map(),persN:new Map(),cache:new Map(),days:[{ds:'2026-12-08',events:[]}]};
   const a=tgSim([{t:'bs',node:1},{t:'bs',node:2}]);
   ok('A1 erstes Audit beginnt zum Tagesbeginn',Math.abs(a.sched[0].start-S('tg_day_start')*60)<0.6,JSON.stringify(a.sched[0]));
   ok('A2 Ankommen vor dem nächsten Audit (Fahrt + '+ARR+' min)',Math.abs(a.sched[1].start-a.sched[0].end-10-ARR)<0.6,JSON.stringify(a.sched[1]));
   _tgCalc={D:mk(3,(i,j)=>i&&j?0:10),dur:new Map([[1,30],[2,30]]),fixT:new Map(),loc:new Map([[1,'X'],[2,'X']]),persN:new Map([[1,2],[2,2]]),cache:new Map(),days:[{ds:'2026-12-08',events:[]}]};
   const b2=tgSim([{t:'bs',node:1},{t:'bs',node:2}]);
   ok('A3 gleicher Ort: kein zweites Ankommen, zählt als 1 Audit',Math.abs(b2.sched[1].start-b2.sched[0].end)<0.6&&b2.amN===1,JSON.stringify({s:b2.sched,amN:b2.amN}));}
  {auditors=['Anna A'];auditorMeta={'Anna A':{homeLat:47.05,homeLng:8.30}};ferien=[];ferienWunsch=[];beratPlan=[];rapporte=[];personAudits=[];plans=[];
   const KW=dateToKW(today())+1,KN=kwNum(KW),YR=kwYear(KW),mo=kwToDate(KW);
   data=Array.from({length:8},(_,i)=>({id:100+i,name:'Klein '+i,dept:'Hochbau Luzern',type:'hb',active:true,rhythm:28,lastAudit:rpAddDays(mo,-60),auditHistory:[{date:rpAddDays(mo,-60),kw:1,auditor:'Anna A'}],addr:'x',lat:47.05+i*0.004,lng:8.30+i*0.004,personalHistory:[{kw:KN,year:YR,count:2}],lastPersonalKW:KN,lastPersonalCount:2}));
   const oS=S;const cfg={tg_max_per_day:8,tg_day_hours:12,tg_day_tol:60};S=k=>k in cfg?cfg[k]:oS(k);
   openTourguide();document.getElementById('tg-aud').value='Anna A';document.getElementById('tg-kw').value=String(KW);tgUpdateDays();
   document.querySelectorAll('#tg-days input').forEach(cb=>cb.checked=(+cb.value===0));
   await tgCompute();const P=_tg?tgPlanDay(0,_tg.sets[0]):null;const am=P?P.sim.sched.filter((x,i)=>P.items[i].t==='bs'&&x.start<S('tg_lunch_start')*60).length:-1;
   ok('A4 höchstens '+S('tg_max_am')+' Audits vor dem Mittag',P&&am<=S('tg_max_am')&&am>0,JSON.stringify({am,n:P&&P.items.length}));
   ok('A5 Rest am Nachmittag statt weglassen',P&&P.items.length>am,P&&P.items.length);
   document.getElementById('tg-bg').style.display='none';S=oS;}
  return R;
});
for(const r of res)console.log((r[1]?'✓ ':'✗ ')+r[0]+(r[2]?'  '+r[2]:''));
console.log('Seitenfehler:',errs);
await b.close();})();
