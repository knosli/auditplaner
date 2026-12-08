// Browser-Test (optional, nicht Teil der App): Regressionen aus dem Review von v3.61 (REVIEW-V361, Codex)
// Voraussetzung: lokaler Webserver im Projektordner (`node tools/dev-server.js 8765`) und Playwright (`require('playwright')`).
// Aufruf: BASE=http://localhost:8765 node tests/tourguide/review361.test.js   – Ausgabe: ✓ bestanden / ✗ nicht bestanden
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
  // H1: verschachtelter Fehler im Backup wird vor der Übernahme erkannt
  {const site={id:1,name:'Ersatz',dept:'Hochbau Luzern',auditHistory:'Text'};
   const err=backupCheck({data:[site]});ok('H1 auditHistory als Text wird mit Feldnamen abgewiesen',/auditHistory/.test(err),err);
   ok('H1 gültige ältere Baustelle ohne optionale Felder bleibt erlaubt',backupCheck({data:[{id:2,name:'Alt'}]})==='');}
  // H2: Merker im Arbeitsspeicher, auch wenn der Browser-Speicher voll ist
  {sbSyncMark(true);ok('H2 offene Änderungen im Arbeitsspeicher gemerkt',sbPendingMem===true);sbSyncMark(false);}
  // H3: ersetzte lokale Kopie bleibt bis zur Entscheidung erhalten
  {_authUser={email:'a@test.invalid'};sbKeepLostCopy({data:[{id:5,name:'Meine Planung'}],plans:[]},'a@test.invalid');_sbLostMem=[];
   const r=sbLostCopy();ok('H3 Kopie übersteht Neuladen (localStorage)',r&&r.vals&&r.vals.data[0].name==='Meine Planung');
   _authUser={email:'b@test.invalid'};ok('H3 anderer Benutzer bekommt sie nicht angeboten',sbLostCopy()===null);
   _authUser=null;sbDropLostCopy(r.id);ok('H3 nach Verwerfen weg',!localStorage.getItem('anliker_lost_copy'));}
  // H3b: Rettungsabfrage nur, wenn eine lokal geänderte Liste wirklich vom Server abweicht (nicht für Nutzungszähler)
  {const loc={plans:[{id:1}],deptMeta:{customDepts:[],deptMeta:{x:1,_usage:{all:{a:{n:5}}}}}},rem={plans:[{id:1}],deptMeta:{customDepts:[],deptMeta:{x:1,_usage:{all:{a:{n:2}}}}}};
   ok('H3b nur Nutzungszähler verschieden → keine Abfrage',!sbLostWorth({fields:['deptMeta']},loc,rem)&&!sbLostWorth({},loc,rem));
   ok('H3b eigene Planung fehlt auf dem Server → Abfrage',sbLostWorth({fields:['plans']},{plans:[{id:1},{id:2}]},{plans:[{id:1}]}));
   ok('H3b Feldliste: fremde Änderung in nicht geänderter Liste → keine Abfrage',!sbLostWorth({fields:['plans']},{plans:[{id:1}],ferien:[]},{plans:[{id:1}],ferien:[{id:9}]}));}
  // H6: Spalte vorhanden aber NULL → leerer Wert, Änderung als verworfen erkannt
  {const oF=ferien,oB=sbBase;ferien=[{id:1,auditor:'X',von:'2030-01-01',bis:'2030-01-02'}];sbBase={ferien:[]};
   const vals={ferien:mgClone(ferien)};const act=sbAcceptWritten(vals,{ferien:null});
   ok('H6 NULL vom Server = leer, nicht «Gesendetes gilt»',Array.isArray(act.ferien)&&act.ferien.length===0&&ferien.length===0);ferien=oF;sbBase=oB;}
  // H7: Bewilligung verworfen → Wunsch kommt zurück
  {const oF=ferien,oW=ferienWunsch,oB=sbBase;const w={id:9,auditor:'X',von:'2030-03-02',bis:'2030-03-06',label:'Wunsch'};
   sbBase={ferien:[],ferienWunsch:[w]};ferien=[{id:10,auditor:'X',von:w.von,bis:w.bis,label:'Ferien'}];ferienWunsch=[];
   sbAcceptWritten({ferien:mgClone(ferien),ferienWunsch:[]},{ferien:'[]',ferienWunsch:'[]'});
   ok('H7 Wunsch bleibt erhalten, wenn die Bewilligung verworfen wird',ferienWunsch.some(x=>x.id===9)&&!ferien.length);
   ferien=oF;ferienWunsch=oW;sbBase=oB;sbPushAgain=false;}
  // M1: Schlüssel-Reihenfolge egal
  ok('M1 gleicher Inhalt, andere Reihenfolge = gleich',mgEq({a:1,b:{c:2,d:3}},{b:{d:3,c:2},a:1}));
  // M4: Altadresse ohne Eigentümer wird niemandem gegeben
  {localStorage.setItem('audit_start','Alte Strasse 1');localStorage.removeItem('audit_start_owner');currentUser='Beat B';
   ok('M4 Altadresse ohne Eigentümer bleibt verborgen',startAddr()===''&&localStorage.getItem('audit_start_owner')===null);
   localStorage.removeItem('audit_start');currentUser='';}
  // M7: «vorläufig» nur mit Personal in der aktuellen Woche
  {const cur=dateToKW(today()),k=n=>({kw:kwNum(cur+n),year:kwYear(cur+n)});
   const st=tgPersonalState({personalHistory:[{...k(1),count:5},{...k(2),count:5}],lastPersonalKW:kwNum(cur+2),lastPersonalCount:5},kwNum(cur+3),kwYear(cur+3));
   ok('M7 zwei künftige Listen ohne aktuelle Woche → nicht vorläufig',st!=='prov',st);
   const st2=tgPersonalState({personalHistory:[{...k(0),count:5},{...k(1),count:5}]},kwNum(cur+2),kwYear(cur+2));
   ok('M7 aktuelle + nächste Woche mit Personal → vorläufig',st2==='prov',st2);}
  // M8: keine Arbeitsdaten im Ereignisnamen
  {const btn=document.createElement('button');btn.setAttribute('onclick',"mobOpenMaps('musterweg')");
   ok('M8 Navi-Knopf: nur Funktionsname',usageKeyOf(btn,'onclick')==='mobOpenMaps');
   btn.setAttribute('onclick',"setView('cal')");ok('M8 fester Code bleibt erhalten',usageKeyOf(btn,'onclick')==='setView:cal');}
  // M10: alle Termine, die einen langen Termin überschneiden
  {auditors=['Anna A'];const ds=today();data=[{id:1,name:'A',lat:47,lng:8,active:true,zeitbedarf:180},{id:2,name:'B',lat:47,lng:8,active:true,zeitbedarf:15},{id:3,name:'C',lat:47,lng:8,active:true,zeitbedarf:15}];
   plans=[{id:11,bsId:1,auditor:'Anna A',date:ds,time:'08:00'},{id:12,bsId:2,auditor:'Anna A',date:ds,time:'09:00'},{id:13,bsId:3,auditor:'Anna A',date:ds,time:'10:00'}];
   beratPlan=[];rapporte=[];
   const fx=weekTodoItems().filter(x=>x.grp==='fix').map(x=>x.txt).join(' | ');
   ok('M10 A überschneidet B UND C',/<b>A<\/b>.*<b>B<\/b>/.test(fx)&&/<b>A<\/b>[^|]*<b>C<\/b>/.test(fx),fx.replace(/<[^>]+>/g,''));
   data=[];plans=[];}
  // H4: Handy-Route mit Vormittagslimit und Ankommen wie der Wochenvorschlag
  {const oS=S;const cfg={tg_max_am:1,tg_arrive_min:10,tg_day_start:7.5};S=k=>k in cfg?cfg[k]:oS(k);
   const n=4,D=Array.from({length:n},(_,i)=>Array.from({length:n},(_,j)=>i===j?0:300));   // 5 min Fahrt
   const stops=[{key:'P1',type:'P',time:450,dur:60,loc:'x1'},{key:'P2',type:'P',time:null,dur:60,loc:'x2'},{key:'B3',type:'B',time:570,dur:90}];
   const r=solveMobTimedRoute(D,0,[1,2,3],0,stops,'2030-01-07',null);
   ok('H4 Limit 1: B erst nach dem Mittag, Beratung pünktlich',r.order.join(',')==='1,3,2'&&r.late<1,JSON.stringify(r));
   const D2=[[0,300,300],[300,0,0],[300,0,0]];cfg.tg_max_am=4;
   const st2=[{key:'B1',type:'B',time:450,dur:30},{key:'P2',type:'P',time:480,dur:60,loc:'x9'}];
   const r2=solveMobTimedRoute(D2,0,[1,2],0,st2,'2030-01-07',null);
   ok('H4 Beratung, dann Audit am selben Punkt: 10 min Ankommen = 10 min zu spät',Math.abs(r2.late-10)<0.5,JSON.stringify(r2));
   S=oS;}
  // N1: 1.1.2027 → Wochenjahr 2026 wählbar
  ok('N1 aktuelles ISO-Wochenjahr in der Auswahl',getAvailableYears().includes(isoYear(today())));
  return R;
});
for(const r of res)console.log((r[1]?'✓ ':'✗ ')+r[0]+(r[2]?'  '+r[2]:''));
console.log('Seitenfehler:',errs);
await b.close();})();
