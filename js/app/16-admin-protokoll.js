// ═══ ADMIN: Anleitung & SQL, Änderungsprotokoll, Verlauf ═══
function admModal(title,html,wide){
  document.getElementById('adm-bg')?.remove();
  const bg=document.createElement('div');bg.id='adm-bg';bg.className='ui-dlg-bg';
  bg.innerHTML=`<div class="ui-dlg adm-guide" style="width:${wide?860:640}px;max-height:90vh;display:flex;flex-direction:column;padding:0">
    <div style="display:flex;align-items:center;justify-content:space-between;padding:16px 20px;border-bottom:1px solid var(--bd)"><b style="font-size:16px"></b><button type="button" class="ui-btn" onclick="document.getElementById('adm-bg').remove()">Schliessen</button></div>
    <div id="adm-body" style="overflow:auto;padding:4px 20px 20px">${html}</div></div>`;
  bg.querySelector('b').textContent=title;
  bg.addEventListener('click',e=>{if(e.target===bg)bg.remove();});
  document.body.appendChild(bg);
  return bg.querySelector('#adm-body');
}
function sqlStr(v){return "'"+String(v||'').replace(/'/g,"''")+"'";}
function admSqlBox(id,sql){return`<div class="adm-sql"><pre id="${id}">${escH(sql)}</pre><button type="button" class="ui-btn" onclick="admCopy('${id}',this)">Kopieren</button></div>`;}
async function admCopy(id,btn){
  const txt=document.getElementById(id).textContent;
  try{await navigator.clipboard.writeText(txt);}
  catch(e){const r=document.createRange();r.selectNodeContents(document.getElementById(id));const s=getSelection();s.removeAllRanges();s.addRange(r);document.execCommand('copy');}
  const o=btn.textContent;btn.textContent='✓ Kopiert';setTimeout(()=>btn.textContent=o,1500);
}
function admSnippets(){
  const v=k=>(document.getElementById('adm-'+k)?.value||'').trim();
  const E=sqlStr(v('email')||'vorname.nachname@anliker.ch'),N=sqlStr(v('name')||'Vorname Nachname'),P=sqlStr(v('pw')||'Start-Passwort-2026');
  return{
    create:`update auth.users\nset raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)\n  || jsonb_build_object('display_name', ${N}, 'must_change_password', true)\nwhere email = ${E};`,
    reset:`update auth.users\nset encrypted_password = extensions.crypt(${P}, extensions.gen_salt('bf')),\n    raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)\n      || '{"must_change_password": true}'::jsonb\nwhere email = ${E};`,
    rename:`update auth.users\nset raw_user_meta_data = coalesce(raw_user_meta_data, '{}'::jsonb)\n  || jsonb_build_object('display_name', ${N})\nwhere email = ${E};`,
    ban:`update auth.users set banned_until = 'infinity' where email = ${E};`,
    unban:`update auth.users set banned_until = null where email = ${E};`,
    list:`select email,\n       raw_user_meta_data ->> 'display_name' as name,\n       last_sign_in_at as letzter_login,\n       banned_until as gesperrt_bis\nfrom auth.users\norder by email;`,
    addAdmin:`insert into public.app_admins (email) values (${E}) on conflict do nothing;`,
    removeAdmin:`delete from public.app_admins where email = ${E};`,
    listAdmins:`select email from public.app_admins order by email;`,
    size:`select pg_size_pretty(pg_total_relation_size('public.audit_state')) as daten,\n       pg_size_pretty(pg_total_relation_size('public.audit_state_history')) as verlauf,\n       pg_size_pretty(pg_total_relation_size('public.audit_log')) as protokoll;`
  };
}
function admUpdateSnippets(){const s=admSnippets();for(const k in s){const el=document.getElementById('adm-sql-'+k);if(el)el.textContent=s[k];}}
async function openAdminGuide(){
  const s=admSnippets();
  const body=admModal('Anleitung & SQL (Admin)',`
    <p>Die SQL-Befehle werden in Supabase ausgeführt: Projekt öffnen → links <b>SQL Editor</b> → <b>New query</b> → Befehl einfügen → <b>Run</b>.</p>
    <h3>1. Einmalige Einrichtung <span id="adm-setup-st" style="font-weight:400;font-size:12px"></span></h3>
    <ol>
      <li><b>Registrierung abschalten</b> (wichtig): Supabase → <b>Authentication</b> → <b>Sign In / Providers</b> → «Allow new users to sign up» <b>ausschalten</b> → Save. Sonst könnte sich jede Person selbst ein Konto anlegen und hätte damit Zugriff auf alle Daten.</li>
      <li><b>Datenbank einrichten</b>: folgendes Skript einmal ausführen (Admins, automatischer Verlauf, Änderungsprotokoll). Bestehende Daten bleiben unverändert; mehrmaliges Ausführen schadet nicht.</li>
    </ol>
    <div id="adm-setup-sql"><p>Lade Skript…</p></div>
    <h3>Angaben für die Befehle unten</h3>
    <p>Hier ausfüllen – die Befehle passen sich automatisch an.</p>
    <div class="adm-fields">
      <input id="adm-email" placeholder="E-Mail, z.B. vorname.nachname@anliker.ch" oninput="admUpdateSnippets()">
      <input id="adm-name" placeholder="Name genau wie im Planer, z.B. Niklaus Meier" oninput="admUpdateSnippets()">
      <input id="adm-pw" placeholder="Start-Passwort (mind. 8 Zeichen)" oninput="admUpdateSnippets()">
    </div>
    <h3>2. Neuen Benutzer anlegen</h3>
    <ol>
      <li>Im Planer: Admin → <b>Auditoren verwalten</b> → Person mit vollem Namen erfassen (falls noch nicht vorhanden).</li>
      <li>Supabase → <b>Authentication</b> → <b>Users</b> → <b>Add user</b> → <b>Create new user</b> → E-Mail und Start-Passwort eingeben, «Auto Confirm User» anhaken → Create user.</li>
      <li>Dann diesen Befehl ausführen. Er setzt den Namen (muss genau dem Namen im Planer entsprechen) und verlangt beim ersten Login ein neues Passwort:</li>
    </ol>
    ${admSqlBox('adm-sql-create',s.create)}
    <h3>3. Passwort zurücksetzen</h3>
    <p>Setzt ein neues Start-Passwort. Beim nächsten Login muss die Person ein eigenes Passwort wählen. Das Start-Passwort persönlich oder per Telefon mitteilen, nicht per E-Mail.</p>
    ${admSqlBox('adm-sql-reset',s.reset)}
    <h3>4. Namen ändern</h3>
    ${admSqlBox('adm-sql-rename',s.rename)}
    <h3>5. Benutzer sperren / entsperren / löschen</h3>
    <p>Sperren (z.B. bei Austritt). Eine bereits angemeldete Person wird spätestens nach einer Stunde abgemeldet.</p>
    ${admSqlBox('adm-sql-ban',s.ban)}
    <p>Wieder entsperren:</p>
    ${admSqlBox('adm-sql-unban',s.unban)}
    <p>Endgültig löschen: Supabase → <b>Authentication</b> → <b>Users</b> → bei der Person auf <b>…</b> → <b>Delete user</b>. Die Planungsdaten bleiben erhalten.</p>
    <h3>6. Alle Benutzer anzeigen</h3>
    ${admSqlBox('adm-sql-list',s.list)}
    <h3>7. Admins verwalten</h3>
    <p>Admins sehen das Admin-Menü, das Änderungsprotokoll und den Verlauf. Admin hinzufügen (E-Mail oben ausfüllen):</p>
    ${admSqlBox('adm-sql-addAdmin',s.addAdmin)}
    <p>Admin entfernen:</p>
    ${admSqlBox('adm-sql-removeAdmin',s.removeAdmin)}
    <p>Alle Admins anzeigen:</p>
    ${admSqlBox('adm-sql-listAdmins',s.listAdmins)}
    <h3>8. Speicherplatz prüfen</h3>
    <p>Im kostenlosen Supabase-Plan stehen 500 MB zur Verfügung.</p>
    ${admSqlBox('adm-sql-size',s.size)}
    <h3>9. Routen-Schlüssel (echte Fahrzeiten im Tourguide)</h3>
    <p>Ohne Schlüssel schätzt der Tourguide Fahrzeiten aus der Luftlinie – über Seen und Berge oft ungenau. Mit Schlüssel rechnet er über das Strassennetz. Einrichten: Admin → <b>Routen-Schlüssel (Fahrzeit)</b> – dort steht die Schritt-für-Schritt-Anleitung, der Schlüssel wird beim Speichern automatisch geprüft. Kostenlos (Tageslimit 500 Abfragen, eine Abfrage pro Tourguide-Vorschlag). Status: <span id="adm-ors-st"></span></p>
    <h3>Sicherung & Wiederherstellung</h3>
    <p>Der Planer sichert frühere Stände automatisch (stündlich und vor grösseren Löschungen, 30 Tage lang). Zurückholen: Admin → <b>Verlauf & Wiederherstellen</b>. Zusätzlich kann jederzeit unter Admin → <b>Notfall-Backup</b> eine Sicherungsdatei heruntergeladen werden.</p>
  `);
  // Setup-Skript aus dem Repository laden und Status prüfen
  try{
    const r=await fetch('supabase/setup.sql',{cache:'no-store'});
    if(!r.ok)throw new Error(r.status);
    const sql=await r.text();
    document.getElementById('adm-setup-sql').innerHTML=admSqlBox('adm-sql-setup',sql);
  }catch(e){document.getElementById('adm-setup-sql').innerHTML='<p class="adm-note">Skript konnte nicht geladen werden. Es liegt im Repository unter supabase/setup.sql.</p>';}
  const os=document.getElementById('adm-ors-st');if(os)os.innerHTML=window._orsKey?'<span style="color:#10B981">✓ hinterlegt</span>':'<span style="color:#D97706">– noch keiner hinterlegt</span>';
  const ok=sbConnected?await sbFetch('rpc/is_app_admin',{method:'POST',body:'{}'}):null;
  const st=document.getElementById('adm-setup-st');
  const miss=sbMissingText();
  if(st)st.innerHTML=ok===null?'<span style="color:#D97706">– noch nicht eingerichtet</span>':miss?`<span style="color:#DC2626">⚠ Spalten fehlen (nur lokal gespeichert: ${escH(miss)}) – Skript nochmals ausführen</span>`:'<span style="color:#10B981">✓ Datenbank eingerichtet</span>';
}

async function openAuditLog(){
  const body=admModal('Änderungsprotokoll','<p>Lade…</p>',true);
  const rows=await sbFetch('audit_log?select=ts,user_name,user_email,summary&order=ts.desc&limit=1000');
  if(!Array.isArray(rows)){body.innerHTML='<p class="adm-note">Das Protokoll ist noch nicht verfügbar. Bitte zuerst die einmalige Einrichtung ausführen (Admin → Anleitung & SQL).</p>';return;}
  window._admLog=rows;
  const who=[...new Set(rows.map(r=>r.user_name||r.user_email||'?'))].sort((a,b)=>a.localeCompare(b));
  body.innerHTML=`<p>Wer hat wann was geändert (letzte ${rows.length} Einträge). Jede Zeile unter einem Eintrag ist eine einzelne Änderung: <b>+</b> neu, <b>~</b> geändert (alt → neu), <b>−</b> entfernt.</p>
    <div class="adm-fields" style="grid-template-columns:repeat(auto-fit,minmax(150px,1fr))">
      <select id="adm-log-who" class="ui-dlg-inp" style="margin:0" onchange="admRenderLog()"><option value="">Alle Personen</option>${who.map(w=>`<option>${escH(w)}</option>`).join('')}</select>
      <input id="adm-log-from" type="date" class="ui-dlg-inp" style="margin:0" title="Von" onchange="admRenderLog()">
      <input id="adm-log-to" type="date" class="ui-dlg-inp" style="margin:0" title="Bis" onchange="admRenderLog()">
      <input id="adm-log-q" class="ui-dlg-inp" style="margin:0" placeholder="Suchen (Baustelle, Person …)" oninput="admRenderLog()">
    </div><div id="adm-log-list"></div>`;
  admRenderLog();
}
function admRenderLog(){
  const q=(document.getElementById('adm-log-q')?.value||'').toLowerCase();
  const w=document.getElementById('adm-log-who')?.value||'';
  const from=document.getElementById('adm-log-from')?.value||'',to=document.getElementById('adm-log-to')?.value||'';
  const day=r=>{const d=new Date(r.ts);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');};
  const rows=(window._admLog||[]).filter(r=>(!w||(r.user_name||r.user_email||'?')===w)&&(!from||day(r)>=from)&&(!to||day(r)<=to)&&(!q||((r.user_name||'')+' '+(r.user_email||'')+' '+r.summary).toLowerCase().includes(q)));
  const cell=r=>{
    const ls=String(r.summary||'').split('\n');
    return ls.map(l=>{const sub=/^\s/.test(l);return`<div style="${sub?'padding-left:14px;color:var(--tx2);font-size:12px':'font-weight:600;margin-top:3px'}">${escH(l.trim())}</div>`;}).join('');
  };
  document.getElementById('adm-log-list').innerHTML=rows.length?`<div style="overflow-x:auto"><table class="adm-tbl"><tr><th>Zeit</th><th>Wer</th><th>Was</th></tr>${rows.map(r=>`<tr><td style="white-space:nowrap;vertical-align:top">${escH(new Date(r.ts).toLocaleString('de-CH'))}</td><td style="vertical-align:top"><b>${escH(r.user_name||'?')}</b>${r.user_email?`<br><span style="font-size:11px;color:var(--tx3)">${escH(r.user_email)}</span>`:''}</td><td class="sum">${cell(r)}</td></tr>`).join('')}</table></div>`:'<p>Keine Einträge.</p>';
}

async function openHistory(){
  const body=admModal('Verlauf & Wiederherstellen','<p>Lade…</p>',true);
  const rows=await sbFetch('audit_state_history?select=hid,changed_at,changed_by&order=changed_at.desc&limit=300');
  if(!Array.isArray(rows)){body.innerHTML='<p class="adm-note">Der Verlauf ist noch nicht verfügbar. Bitte zuerst die einmalige Einrichtung ausführen (Admin → Anleitung & SQL).</p>';return;}
  body.innerHTML=`<p>Frühere Stände der Daten (automatisch gespeichert: stündlich und vor grösseren Löschungen, 30 Tage lang). Jeder Eintrag ist der Stand <b>vor</b> einer Änderung.</p>
    ${rows.length?`<table class="adm-tbl"><tr><th>Stand vom</th><th>Danach geändert von</th><th></th></tr>${rows.map(r=>`<tr><td>${escH(new Date(r.changed_at).toLocaleString('de-CH'))}</td><td>${escH(r.changed_by||'?')}</td><td style="text-align:right"><button type="button" class="ui-btn" onclick="admShowSnapshot(${+r.hid})">Ansehen</button></td></tr>`).join('')}</table>`:'<p>Noch keine gespeicherten Stände – der erste entsteht bei der nächsten Änderung.</p>'}
    <div id="adm-snap"></div>`;
}
async function admShowSnapshot(hid){
  const box=document.getElementById('adm-snap');box.innerHTML='<p>Lade…</p>';
  const rows=await sbFetch('audit_state_history?select=hid,changed_at,snapshot&hid=eq.'+hid);
  if(!Array.isArray(rows)||!rows.length){box.innerHTML='<p class="adm-note">Konnte nicht geladen werden.</p>';return;}
  const vals=sbParseRow(rows[0].snapshot||{}),cur=sbCollect();
  const cnt=v=>Array.isArray(v)?v.length:(v&&typeof v==='object'?Object.keys(v).length:'–');
  const lines=Object.keys(vals).filter(f=>Array.isArray(vals[f])).map(f=>`<tr><td>${f==='data'?'Baustellen':(MG_LABELS[f]||f)}</td><td>${cnt(vals[f])}</td><td>${cnt(cur[f])}</td></tr>`).join('');
  const diff=mgDescribe(vals,cur);
  window._admSnap={vals,at:rows[0].changed_at};
  box.innerHTML=`<h3>Stand vom ${escH(new Date(rows[0].changed_at).toLocaleString('de-CH'))}</h3>
    <table class="adm-tbl"><tr><th></th><th>Damals</th><th>Heute</th></tr>${lines}</table>
    <p style="margin-top:10px"><b>Seither geändert:</b></p><div class="adm-tbl"><div class="sum" style="white-space:pre-line;font-size:12px;color:var(--tx2);max-height:160px;overflow:auto">${escH(diff.slice(0,60).join('\n')||'keine Unterschiede')}${diff.length>60?`\n… und ${diff.length-60} weitere`:''}</div></div>
    <p style="margin-top:12px"><button type="button" class="ui-btn ui-btn-pri ui-btn-danger" onclick="admRestoreSnapshot()">Diesen Stand wiederherstellen</button></p>`;
  box.scrollIntoView({behavior:'smooth'});
}
async function admRestoreSnapshot(){
  const s=window._admSnap;if(!s)return;
  if(!await askConfirm(`Stand vom ${new Date(s.at).toLocaleString('de-CH')} wiederherstellen?\n\nAlle Änderungen seither werden für alle Benutzer zurückgenommen. Vorher wird automatisch eine Sicherung des aktuellen Stands heruntergeladen.`,{ok:'Wiederherstellen',danger:true}))return;
  if(!await askAdminPw('Alten Stand wiederherstellen'))return;
  teamExport();
  undoPoint('Stand vom '+new Date(s.at).toLocaleString('de-CH')+' wiederhergestellt');
  sbApply(s.vals);saveNow();sbRefreshUI();
  document.getElementById('adm-bg')?.remove();
}

function startSBPoll(){
  if(sbPollTimer)clearInterval(sbPollTimer);
  sbPollTimer=setInterval(()=>sbPull(),30000); // poll every 30s
}

function openSupabaseConfig(){
  document.getElementById('sb-url').value=sbUrl;
  document.getElementById('sb-key').value=sbKey;
  document.getElementById('sb-test-result').style.display='none';
  document.getElementById('sb-bg').style.display='flex';
}

async function testSupabase(){
  const url=document.getElementById('sb-url').value.trim();
  const key=document.getElementById('sb-key').value.trim();
  const res=document.getElementById('sb-test-result');
  res.style.display='block';res.style.background='#FEF3C7';res.textContent='Verbindung wird getestet...';
  if(!sbUrlAllowed(url)){res.style.background='#FEE2E2';res.textContent='✗ In dieser Kopie ist nur die eingebaute Datenbank erlaubt';return;}
  try{
    const r=await fetch(url+'/rest/v1/audit_state?select=id&limit=1',
      {headers:{'apikey':key,'Authorization':'Bearer '+key}});
    if(r.ok||r.status===406){
      res.style.background='#D1FAE5';res.textContent='✓ Verbindung erfolgreich!';
    } else if(r.status===401){
      res.style.background='#FEE2E2';res.textContent='✗ Ungültiger API-Key';
    } else {
      res.style.background='#FEE2E2';res.textContent='✗ Fehler: '+r.status+' – Tabelle "audit_state" existiert noch nicht (wird beim Verbinden erstellt)';
    }
  }catch(ex){res.style.background='#FEE2E2';res.textContent='✗ Keine Verbindung: '+ex.message;}
}

async function saveSupabaseConfig(){
  if(!sbUrlAllowed(document.getElementById('sb-url').value)){showToast('⚠ In dieser Kopie ist nur die eingebaute Datenbank erlaubt',4000);return;}
  sbUrl=document.getElementById('sb-url').value.trim().replace(/\/$/,'');
  sbKey=document.getElementById('sb-key').value.trim();
  localStorage.setItem(SB_URL_KEY,sbUrl);
  localStorage.setItem(SB_KEY_KEY,sbKey);
  document.getElementById('sb-bg').style.display='none';
  sbBase=null;sbBaseUpdatedAt=null; // neue Verbindung: Server-Stand neu übernehmen
  await sbInit();
  if(sbConnected){
    showToast('☁ Supabase verbunden – Live-Sync aktiv!',3000);
    await sbPush(); // push current data to Supabase
  } else {
    showToast('⚠ Verbindung fehlgeschlagen – prüfe URL und Key',4000);
  }
}

