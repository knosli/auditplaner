// Browser-Test (optional, nicht Teil der App): Regressionen aus dem Review von v3.65 (REVIEW-V365, Codex)
// Voraussetzung: lokaler Webserver im Projektordner (`node tools/dev-server.js 8765`) und Playwright (`require('playwright')`).
// Aufruf: BASE=http://localhost:8765 node tests/tourguide/review365.test.js   – Ausgabe: ✓ bestanden / ✗ nicht bestanden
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
  hideLoginModal();document.body.classList.add('admin-mode');
  const ME='a@test.invalid';
  const rowOf=over=>{const v={...sbCollect(),...over};const row=sbRowFrom(v);row.updated_at='T2';row.updated_by='';return row;};
  const savedPlans=()=>{try{return(JSON.parse(localStorage.getItem(SK)).plans||[]).map(p=>p.id);}catch(e){return null;}};
  // H1: Rettungskopie passt nicht mehr in den Speicher → alte lokale Kopie + Merker bleiben, bis entschieden
  {_authUser={email:ME};sbBase=null;sbMissingCols.clear();plans=[{id:41,bsId:1,auditor:'X',date:'2030-01-07'}];saveLocal();
   localStorage.setItem('anliker_sb_sync',JSON.stringify({at:'T1',url:sbUrl,user:ME,pending:true}));
   const oSet=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='anliker_lost_copy')throw new DOMException('voll','QuotaExceededError');return oSet.call(this,k,v);};
   try{sbMergeRemote(rowOf({plans:[{id:42,bsId:1,auditor:'X',date:'2030-01-08'}]}));}finally{Storage.prototype.setItem=oSet;}
   ok('H1 im Arbeitsspeicher gilt der Server-Stand',plans.length===1&&plans[0].id===42);
   ok('H1 lokale Kopie im Browser unverändert (Planung 41)',JSON.stringify(savedPlans())==='[41]',JSON.stringify(savedPlans()));
   ok('H1 Merker bleibt offen',(sbSyncInfo()||{}).pending===true&&(sbSyncInfo()||{}).at==='T1');
   const rec=sbLostCopy();ok('H1 Kopie wird angeboten (nur Arbeitsspeicher)',rec&&rec.saved===false&&rec.vals.plans[0].id===41);
   sbDropLostCopy(rec.id);
   ok('H1 nach Entscheid: lokale Kopie = Server-Stand',JSON.stringify(savedPlans())==='[42]'&&!_sbHoldLocal);}
  // H2: erste Änderung ohne bekannten Server-Stand (at=null) → Rettungskopie statt still verwerfen
  {sbBase=null;plans=[{id:51,bsId:1,auditor:'X',date:'2030-01-07'}];saveLocal();
   localStorage.setItem('anliker_sb_sync',JSON.stringify({at:null,url:sbUrl,user:ME,pending:true}));
   sbMergeRemote(rowOf({plans:[{id:52,bsId:1,auditor:'X',date:'2030-01-08'}]}));
   const rec=sbLostCopy();ok('H2 Kopie mit Planung 51 vorhanden',rec&&rec.saved===true&&rec.vals.plans.some(p=>p.id===51));
   if(rec)sbDropLostCopy(rec.id);}
  // H3: mehrere Kopien nebeneinander, jede nur für ihr Konto, nur die gewählte wird entfernt
  {localStorage.removeItem('anliker_lost_copy');_sbLostMem=[];
   const a=sbKeepLostCopy({plans:[{id:1}]},ME),b2=sbKeepLostCopy({plans:[{id:2}]},'b@test.invalid'),a2=sbKeepLostCopy({plans:[{id:3}]},ME);
   _sbLostMem=[];   // wie nach Neuladen
   _authUser={email:ME};ok('H3 Konto A sieht seine zwei Kopien',sbLostCopies().length===2);
   _authUser={email:'b@test.invalid'};ok('H3 Konto B sieht nur seine',sbLostCopies().length===1&&sbLostCopies()[0].id===b2.id);
   _authUser=null;document.body.classList.remove('admin-mode');ok('H3 ohne Anmeldung: keine',sbLostCopies().length===0);document.body.classList.add('admin-mode');
   _authUser={email:ME};sbDropLostCopy(a.id);ok('H3 Entfernen nur der gewählten',sbLostStored().length===2&&sbLostCopies().length===1&&sbLostCopies()[0].id===a2.id);
   localStorage.removeItem('anliker_lost_copy');}
  // H4: Fehlformat in den Auditor-Angaben wird vor der Übernahme erkannt
  {const err=backupCheck({data:[{id:1,name:'Ersatz'}],auditorMeta:{X:{exclDepts:42}}});
   ok('H4 exclDepts als Zahl abgewiesen (mit Feldname)',/exclDepts/.test(err),err);
   ok('H4 gültige Angaben erlaubt',backupCheck({data:[],auditorMeta:{X:{exclDepts:['A'],homeLat:'47.1',home:'Bern'}}})==='');
   auditorMeta={X:{exclDepts:42}};let crash='';try{tgCandidates('X',dateToKW(today())+1,[],[today()],[],[]);}catch(e){crash=e.message;}
   ok('H4 Tourguide stürzt bei Fehlformat nicht ab',!crash,crash);auditorMeta={};}
  // H6/H7: Bewilligung in zwei Schritten; geänderter Wunsch wird nicht bewilligt
  {const oD=uiDialog,oC=sbConnected,oB=sbBase;
   ferien=[];ferienWunsch=[{id:7,auditor:'X',von:'2030-03-02',bis:'2030-03-06',label:'Wunsch'}];
   uiDialog=async()=>{ferienWunsch=[{...ferienWunsch[0],von:'2030-04-06',bis:'2030-04-10'}];return true;};
   sbConnected=false;sbBase=null;await confirmWunsch(7);
   ok('H7 verschobener Wunsch: keine Ferien, Wunsch (April) bleibt',!ferien.length&&ferienWunsch.length===1&&ferienWunsch[0].von==='2030-04-06');
   uiDialog=async()=>true;sbBase={ferien:[],ferienWunsch:mgClone(ferienWunsch)};sbConnected=false;await confirmWunsch(7);
   ok('H6 Ferien nicht bestätigt → Wunsch bleibt bestehen',ferien.length===1&&ferienWunsch.length===1);
   ferien=[];sbBase=null;await confirmWunsch(7);
   ok('H6 ohne Team-Sync: Ferien angelegt, Wunsch entfernt',ferien.length===1&&ferien[0].von==='2030-04-06'&&!ferienWunsch.length);
   uiDialog=oD;sbConnected=oC;sbBase=oB;ferien=[];ferienWunsch=[];}
  // H8 / M4: Fingerabdrücke der Tourguide-Übernahme
  {const ds='2030-01-08',k=dateToKW(ds),y=isoYear(ds);auditorMeta={};
   data=[{id:1,name:'Geplant',dept:'D1',lat:47,lng:8,active:true,rhythm:28,personalHistory:[{kw:k,year:y,count:5}],lastPersonalKW:k,lastPersonalCount:5}];
   plans=[{id:9,bsId:1,auditor:'X',date:ds}];rapporte=[{id:3,date:ds,auditor:'X',type:'Rapport',addr:'Musterweg 1, Bern',time:'10:00',dur:30}];beratPlan=[];personAudits=[];
   const s0=tgDaysSig('X',[ds]);data[0].zeitbedarf=420;
   ok('H8 Dauer eines geplanten Audits geändert → erkannt',tgDaysSig('X',[ds])[0]!==s0[0]);delete data[0].zeitbedarf;
   rapporte[0].lat=46.9;rapporte[0].lng=7.4;
   ok('M4 eigene Geokodierung des Rapports ändert den Fingerabdruck nicht',tgDaysSig('X',[ds])[0]===s0[0]);
   const kw=kwIdx(ds);const c0=tgCandSig([1],kw,[ds]).get(1);data[0].lastPersonalCount=6;
   ok('M4 letzter Personalwert ohne Einfluss auf die Zielwoche → gleich',tgCandSig([1],kw,[ds]).get(1)===c0);
   auditorMeta={X:{exclDepts:['D1']}};
   ok('H8 inzwischen ausgeschlossene Abteilung → Problem',/ausgeschlossen/.test(tgStopProblem({aud:'X',kw},data[0],ds)));
   auditorMeta={};data=[];plans=[];rapporte=[];}
  // H9: gemeinsamer Rundgang auf dem Handy wie im Wochenvorschlag
  {const oS=S;const cfg={tg_max_am:4,tg_arrive_min:10,tg_day_start:7.5,tg_min_1_3:40,tg_min_4_9:55,tg_znueni_dur:0,tg_lunch_dur:60,tg_lunch_start:12};S=k=>k in cfg?cfg[k]:oS(k);
   const D=[[0,300,300,300],[300,0,0,0],[300,0,0,0],[300,0,0,0]];
   const st=[{key:'P1',type:'P',time:450,dur:40,loc:'L',pers:2},{key:'P2',type:'P',time:490,dur:40,loc:'L',pers:2},{key:'B3',type:'B',time:510,dur:90}];
   const r=solveMobTimedRoute(D,0,[1,2,3],0,st,'2030-01-07',null);
   ok('H9 zwei Einheiten am gleichen Ort, dann Beratung: pünktlich',r.late<0.5,JSON.stringify(r));
   const st2=[{key:'P1',type:'P',time:450,dur:40,loc:'L',pers:2},{key:'B2',type:'B',time:490,dur:20},{key:'P3',type:'P',time:510,dur:40,loc:'L',pers:2}];
   const r2=solveMobTimedRoute(D,0,[1,2,3],0,st2,'2030-01-07',null);
   ok('H9 Beratung dazwischen: neuer Besuch mit Ankommen (10 min zu spät)',Math.abs(r2.late-10)<0.5,JSON.stringify(r2));
   S=oS;}
  // M1: SQL-NULL = Leerwert, beim Abruf wie beim Schreiben
  {const o=sbParseRow({ferien:null,deptMeta:null,auditTarget:null});
   ok('M1 NULL → leere Liste / leere Abteilungen / 0',Array.isArray(o.ferien)&&!o.ferien.length&&o.deptMeta&&Array.isArray(o.deptMeta.customDepts)&&o.auditTarget===0&&!('plans' in o));}
  // M2/M3: Rettungsabfrage
  {ok('M2 fremde zusätzliche Planung allein → keine Rettung',!sbLostWorth({},{plans:[{id:1,x:1}]},{plans:[{id:1,x:1},{id:2}]}));
   ok('M2 eigene Planung fehlt auf dem Server → Rettung',sbLostWorth({},{plans:[{id:1},{id:3}]},{plans:[{id:1}]}));
   ok('M3 Feldliste einer anderen lokalen Version wird nicht verwendet',sbLostWorth({fields:['ferien'],rev:'alt'},{plans:[{id:1},{id:3}],ferien:[]},{plans:[{id:1}],ferien:[]}));}
  // v3.67: Merker bleibt genau, auch wenn ein Abgleich die lokale Kopie neu schreibt (sonst Frage «lokale Kopie» nach fremden Änderungen)
  {const oB=sbBase,oT=sbBaseUpdatedAt,oP=sbPendingMem,oSync=localStorage.getItem(SB_SYNC_KEY),oPl=plans;
   sbBase=mgClone(sbCollect());sbBaseUpdatedAt='T1';sbSyncMark(false);
   save();clearTimeout(saveT);saveT=null;   // nur Nutzungszähler o.ä.: offen, aber keine eigene Liste geändert
   let i=sbSyncInfo();ok('v3.67 save() ohne Änderung an Listen: Merker genau (keine Liste)',i.pending&&Array.isArray(i.fields)&&!i.fields.length&&i.rev===sbStoredRev(),JSON.stringify(i));
   // Abgleich bringt fremde Änderung; lokale Kopie wird neu geschrieben (neue rev)
   const rem=mgClone(sbBase);rem.plans=[...(rem.plans||[]),{id:'fremd1',kw:1}];sbBase=rem;sbBaseUpdatedAt='T2';plans=mgClone(rem.plans);saveLocal();sbSyncMark(true);
   i=sbSyncInfo();ok('v3.67 nach Abgleich: Merker passt zur neuen Kopie',Array.isArray(i.fields)&&!i.fields.length&&i.rev===sbStoredRev(),JSON.stringify(i));
   // Neustart: Server inzwischen weiter (T3), jemand hat eine Planung geändert → keine Rettungsfrage
   const loc=mgClone(sbCollect()),srv=mgClone(loc);srv.plans=(srv.plans||[]).map(p=>p.id==='fremd1'?{...p,kw:2}:p);
   ok('v3.67 nur fremde Änderung → keine Rettung',!sbLostWorth(i,loc,srv));
   ok('v3.67 Zeitpunkt der lokalen Änderung im Merker',typeof i.t==='number');
   sbBase=oB;sbBaseUpdatedAt=oT;sbPendingMem=oP;plans=oPl;if(oSync===null)localStorage.removeItem(SB_SYNC_KEY);else localStorage.setItem(SB_SYNC_KEY,oSync);}
  // M5: geänderter gemeinsamer Rundgang macht die Handy-Route ungültig
  {_mobDate='2030-01-07';const st=[{key:'P1',lat:47,lng:8,time:null,dur:40,loc:'a',pers:2}];
   _mobRoute={date:_mobDate,keys:['P1'],coords:{P1:{lat:47,lng:8}},times:{P1:null},durations:{P1:40},locs:{P1:'a'},pers:{P1:2},rules:mobRulesSig(),homeAddr:startAddr()||''};
   ok('M5 unverändert gültig',mobRouteValid(st));
   ok('M5 Ortsschlüssel geändert → ungültig',!mobRouteValid([{...st[0],loc:'L:g1'}]));_mobRoute=null;}
  // Datenbank-Funktionen (supabase/admin-funktionen.sql) mit simuliertem Server: ganz oder gar nicht, Rückfall ohne Skript
  {const oF=window.fetch,oC=sbConnected,oD=uiDialog;let mode='ok',srv=null,calls=[];
   const J=(b,st=200)=>new Response(typeof b==='string'?b:JSON.stringify(b),{status:st,headers:{'Content-Type':'application/json'}});
   window.fetch=async(url,o={})=>{const u=String(url),m=(o.method||'GET');calls.push(m+' '+u.replace(/^.*rest\/v1\//,''));
     if(/rpc\/is_app_admin/.test(u))return J(true);
     if(/rpc\/app_approve_wish/.test(u)){if(mode==='missing')return J({code:'PGRST202',message:'Could not find the function'},404);
       if(mode==='changed')return J({code:'P0001',message:'AP_WISH_CHANGED'},400);
       const a=JSON.parse(o.body);const f=JSON.parse(srv.ferien),w=JSON.parse(srv.ferienWunsch);
       srv={...srv,ferien:JSON.stringify([...f,a.fer]),ferienWunsch:JSON.stringify(w.filter(x=>String(x.id)!==String(a.wish.id))),updated_at:'T'+calls.length,updated_by:a.who};return J(srv);}
     if(/rpc\/app_restore_backup/.test(u)){if(mode==='noadmin')return J({code:'P0001',message:'AP_NOT_ADMIN'},400);
       const a=JSON.parse(o.body).p;srv={...srv,...a,updated_at:'T'+calls.length};return J(srv);}
     if(/audit_log/.test(u))return new Response('',{status:201});
     if(/audit_state/.test(u)&&m==='PATCH'){srv={...srv,...JSON.parse(o.body)};return J([srv]);}
     if(/audit_state/.test(u))return J([srv]);
     return J({},404);};
   const reset=()=>{ferien=[];ferienWunsch=[{id:7,auditor:'X',von:'2030-03-02',bis:'2030-03-06',label:'Wunsch'}];plans=[];data=[{id:1,name:'Alt'}];
     srv={...sbRowFrom(sbCollect()),id:1,updated_at:'T0',updated_by:''};sbBase=null;sbMergeRemote(srv);sbConnected=true;sbBusy=false;};
   uiDialog=async()=>true;
   reset();mode='ok';await confirmWunsch(7);await new Promise(r=>setTimeout(r,300));
   ok('DB Bewilligung in einem Vorgang: Ferien da, Wunsch weg, keine zwei Schreibvorgänge',ferien.length===1&&!ferienWunsch.length&&JSON.parse(srv.ferien).length===1&&!calls.some(c=>/^PATCH/.test(c)),calls.join(' | '));
   reset();mode='changed';calls=[];await confirmWunsch(7);
   ok('DB geänderter Wunsch auf dem Server → nichts geändert',calls.some(c=>/app_approve_wish/.test(c))&&!ferien.length&&ferienWunsch.length===1&&JSON.parse(srv.ferien).length===0);
   reset();mode='missing';calls=[];await confirmWunsch(7);await new Promise(r=>setTimeout(r,500));
   ok('DB ohne Skript: Rückfall in zwei Schritten funktioniert',ferien.length===1&&!ferienWunsch.length&&JSON.parse(srv.ferien).length===1&&JSON.parse(srv.ferienWunsch).length===0,calls.join(' | '));
   reset();mode='noadmin';calls=[];const st=document.createElement('div');
   await loadJSONApply({data:[{id:2,name:'Ersatz'}],plans:[{id:5,bsId:2,auditor:'X',date:'2030-01-07'}]},st,false);
   ok('DB Backup ohne Admin-Recht: lokal alter Stand, Server unverändert',data[0].name==='Alt'&&!plans.length&&JSON.parse(srv.data)[0].name==='Alt'&&!calls.some(c=>/^PATCH/.test(c)),st.textContent);
   reset();mode='ok';calls=[];await loadJSONApply({data:[{id:2,name:'Ersatz'}],plans:[{id:5,bsId:2,auditor:'X',date:'2030-01-07'}]},st,false);await new Promise(r=>setTimeout(r,300));
   ok('DB Backup als Admin: ganz übernommen, nichts offen',data[0].name==='Ersatz'&&plans.length===1&&JSON.parse(srv.data)[0].name==='Ersatz'&&!sbHasPending()&&!calls.some(c=>/^PATCH/.test(c)),calls.join(' | '));
   window.fetch=oF;sbConnected=oC;uiDialog=oD;sbBase=null;data=[];plans=[];ferien=[];ferienWunsch=[];}
  return R;
});
for(const r of res)console.log((r[1]?'✓ ':'✗ ')+r[0]+(r[2]?'  '+r[2]:''));
console.log('Seitenfehler:',errs);
await b.close();})();
