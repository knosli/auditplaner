// ═══ EINSTELLUNGEN (Admin → Einstellungen & Regeln) ═══
// Alle definierten Werte an einer Stelle; gespeichert in deptMeta._settings (über Supabase synchronisiert).
const SETTINGS_DEF=[
 {grp:'Fälligkeit (Ampel)',items:[
  {k:'due_soon_pct',l:'«Bald fällig» (gelb) im letzten … % des Rhythmus vor Fälligkeit',def:35,min:0,max:100,u:'%'},
  {k:'due_soon_days',l:'… aber höchstens … Tage vor Fälligkeit',def:10,min:0,max:60,u:'Tage'},
  {k:'due_overdue_pct',l:'«Überfällig» (rot) ab … % des Rhythmus nach Fälligkeit',def:35,min:0,max:200,u:'%'},
  {k:'due_overdue_min',l:'… aber frühestens … Tage nach Fälligkeit',def:2,min:0,max:30,u:'Tage'},
  {k:'due_overdue_days',l:'… und spätestens … Tage nach Fälligkeit',def:10,min:0,max:90,u:'Tage'}]},
 {grp:'Standard-Rhythmus beim Erfassen',items:[
  {k:'rh_baustelle',l:'Baustelle',def:28,min:7,max:365,u:'Tage'},
  {k:'rh_gu',l:'Generalunternehmung (GU)',def:42,min:7,max:365,u:'Tage'},
  {k:'rh_werkhof',l:'Werkhof',def:182,min:7,max:730,u:'Tage'}]},
 {grp:'Tourguide',items:[
  {k:'tg_day_start',l:'Tagesbeginn = Beginn des ersten Audits (Abfahrt entsprechend früher)',def:7.5,min:4,max:12,step:.25,u:'Uhr'},
  {k:'tg_day_hours',l:'Arbeitstag inkl. Fahrzeit (ohne Mittagspause)',def:9,min:2,max:14,step:.5,u:'Std.'},
  {k:'tg_znueni_start',l:'Znüni der Baustellen ab (dann kein Audit)',def:9,min:7,max:11,step:.25,u:'Uhr'},
  {k:'tg_znueni_dur',l:'Znüni Dauer (0 = keine)',def:15,min:0,max:60,step:5,u:'min'},
  {k:'tg_znueni_through',l:'Znüni: laufendes Audit darf durchlaufen (Besprechung mit Bauleiter)',def:1,min:0,max:1,u:'',bool:1},
  {k:'tg_audit_flex',l:'Audit darf kürzer sein, wenn es sonst in eine Pause liefe, um bis zu',def:10,min:0,max:30,u:'min'},
  {k:'tg_lunch_start',l:'Mittag der Baustellen ab (dann kein Audit)',def:12,min:10,max:15,step:.25,u:'Uhr'},
  {k:'tg_lunch_dur',l:'Mittagspause Dauer (0 = keine)',def:60,min:0,max:120,step:15,u:'min'},
  {k:'tg_lunch_flex',l:'Eigene Mittagspause darf sich verschieben um ± …',def:30,min:0,max:90,step:5,u:'min'},
  {k:'tg_day_tol',l:'Toleranz: ein Tag darf so viel länger werden',def:30,min:0,max:60,step:5,u:'min'},
  {k:'tg_week_tol',l:'… aber alle Tage der Woche zusammen höchstens',def:60,min:0,max:120,step:5,u:'min'},
  {k:'tg_yellow_harvest',l:'Gelbe (bald fällige) Baustellen im Umkreis mitnehmen, wenn der Tag noch Platz hat (ohne Überzeit)',def:1,min:0,max:1,u:'',bool:1},
  {k:'tg_size_bonus',l:'Grosse Baustellen (20+ Personen) dürfen so viel mehr Umweg haben (10–19: 2/3, 4–9: 1/3)',def:15,min:0,max:60,step:5,u:'min'},
  {k:'tg_new_due',l:'Neue Baustellen (noch nie auditiert) vorschlagen, sobald Personal da ist (wie orange)',def:1,min:0,max:1,u:'',bool:1},
  {k:'tg_max_per_day',l:'Max. Baustellen pro Tag',def:6,min:1,max:15,u:'Stk.'},
  {k:'tg_max_am',l:'Höchstens so viele Audits vor dem Mittag (gleicher Ort = 1)',def:4,min:1,max:15,u:'Stk.'},
  {k:'tg_arrive_min',l:'Ankommen pro Baustelle (Parkieren, Bauleiter suchen) – kommt vor jedem Audit dazu',def:10,min:0,max:60,u:'min'},
  {k:'tg_last_start',l:'Letzter Audit-Beginn auf der Baustelle',def:15.5,min:12,max:19,step:.25,u:'Uhr'},
  {k:'tg_min_1_3',l:'Audit-Dauer bei 1–3 Personen',def:30,min:5,max:480,u:'min'},
  {k:'tg_min_4_9',l:'Audit-Dauer bei 4–9 Personen',def:40,min:5,max:480,u:'min'},
  {k:'tg_min_10_19',l:'Audit-Dauer bei 10–19 Personen',def:55,min:5,max:480,u:'min'},
  {k:'tg_min_20',l:'Audit-Dauer bei 20+ Personen',def:90,min:5,max:480,u:'min'},
  {k:'tg_min_unknown',l:'Audit-Dauer, Personal unbekannt',def:45,min:5,max:480,u:'min'},
  {k:'tg_harvest_min',l:'Ort ausschöpfen: alle roten/orangen Baustellen im Umkreis von … Fahrzeit mitnehmen',def:15,min:0,max:60,u:'min'},
  {k:'tg_min_gap',l:'Nie vorschlagen, wenn das letzte Audit weniger als … Tage her ist (bei kürzerem Rhythmus höchstens der Rhythmus)',def:14,min:0,max:60,u:'Tage'},
  {k:'tg_force_days',l:'Auch allein in einer neuen Gegend einplanen, wenn mehr als … Tage rot (Baustellen nahe bei festen Terminen haben Vorrang)',def:20,min:0,max:180,u:'Tage'},
  {k:'tg_tie_min',l:'Gleich weit: Umwege, die sich um höchstens … unterscheiden (dann entscheiden Grösse, ★, Fälligkeit)',def:5,min:0,max:30,u:'min'},
  {k:'tg_fixed_pa',l:'Geplantes Personen-Audit belegt',def:45,min:0,max:480,u:'min'},
  {k:'tg_fixed_berat',l:'Geplante Beratung belegt',def:90,min:0,max:480,u:'min'},
  {k:'tg_post_min',l:'Nachbearbeitung pro Baustelle (Audit-Bericht, am Ende des Tages)',def:30,min:0,max:120,u:'min'}]},
 {grp:'Personal-Import',items:[
  {k:'pause_to_inactive',l:'Pausierte Baustelle automatisch inaktiv nach … Tagen (0 = nie; nicht bei «pausiert bis»)',def:28,min:0,max:365,u:'Tage'},
  {k:'pi_review_max',l:'«Prüfen» bis … Personen (darüber: läuft)',def:2,min:0,max:20,u:'Pers.'},
  {k:'pi_react_inactive_min',l:'Inaktive Baustelle: Reaktivierung vorschlagen ab',def:2,min:1,max:50,u:'Pers.'},
  {k:'pi_history_weeks',l:'Personalverlauf aufbewahren',def:52,min:4,max:260,u:'Wochen'},
  {k:'kd_streak_weeks',l:'Kundendienst: «🔔 Audit prüfen» nach … Wochen am Stück mit Personal',def:4,min:2,max:12,u:'Wochen'},
  {k:'kd_min_pers',l:'Kundendienst: Hinweis nur ab … Personen (neueste Liste)',def:1,min:1,max:50,u:'Pers.'}]},
 {grp:'Auswertung Abteilungen',items:[
  {k:'tt_tol_pct',l:'Termintreue: Toleranz auf den Rhythmus',def:25,min:0,max:200,u:'%'},
  {k:'tt_green',l:'Termintreue grün ab',def:80,min:0,max:100,u:'%'},
  {k:'tt_orange',l:'Termintreue orange ab',def:60,min:0,max:100,u:'%'}]},
 {grp:'Ferienplanung',items:[
  {k:'wf_overlap',l:'Wunschferien: Überschneidung markieren ab',def:2,min:2,max:10,u:'Pers.'}]}
];
const SETTINGS_MAP=Object.fromEntries(SETTINGS_DEF.flatMap(g=>g.items).map(i=>[i.k,i]));
function S(k){
  const s=(typeof deptMeta!=='undefined'&&deptMeta&&deptMeta._settings)||{};
  const v=s[k];
  return(v===undefined||v===null||v==='')?SETTINGS_MAP[k].def:+v;
}
function setSetting(k,v){
  const d=SETTINGS_MAP[k];deptMeta._settings=deptMeta._settings||{};
  if(v===''||v===null||v===undefined){delete deptMeta._settings[k];}
  else{let n=+v;if(isNaN(n)){showToast('Ungültiger Wert');renderSettings();return;}
    n=Math.min(d.max,Math.max(d.min,n));
    if(n===d.def)delete deptMeta._settings[k];else deptMeta._settings[k]=n;}
  saveDepts();renderSettings();renderAll();
  if(typeof renderDeptTable==='function')renderDeptTable();
}
async function resetAllSettings(){
  if(!await askConfirm('Alle Einstellungen auf die Standardwerte zurücksetzen?',{ok:'Zurücksetzen',danger:true}))return;
  undoPoint('Einstellungen zurückgesetzt',()=>renderSettings());
  deptMeta._settings={};saveDepts();renderSettings();renderAll();showToast('↺ Standardwerte wiederhergestellt');
}
function ensureRhOpt(v){
  const sel=document.getElementById('f-rh');if(!sel)return;
  if(![...sel.options].some(o=>+o.value===+v))sel.insertAdjacentHTML('beforeend',`<option value="${v}">${v} Tage</option>`);
}
function setDefaultRhythm(type){
  const v=type==='werkhof'?S('rh_werkhof'):type==='gu'?S('rh_gu'):S('rh_baustelle');
  ensureRhOpt(v);document.getElementById('f-rh').value=String(v);
}
// Regel-Beschreibung - Zahlen kommen live aus den Einstellungen, damit Text und Verhalten übereinstimmen
function rulesHTML(){
  const v=k=>`<b style="color:var(--blue)">${String(S(k)).replace('.',',')}</b>`;
  const sec=(ic,t,items)=>`<div class="rule-sec" data-t="${t}" style="margin-bottom:14px"><div style="font-size:13px;font-weight:700;color:var(--tx);margin-bottom:6px"><i class="ti ti-${ic}" style="color:var(--blue)"></i> ${t}</div><ul style="margin:0;padding-left:18px;font-size:12px;color:var(--tx2);line-height:1.55">${items.map(i=>`<li>${i}</li>`).join('')}</ul></div>`;
  return`<div style="font-size:11px;color:var(--tx3);margin-bottom:12px">Übersicht der Regeln, nach denen der Planer arbeitet. Blaue Zahlen sind im Tab «Werte» einstellbar.</div>`+
  sec('traffic-lights','Status & Ampel',[
    `Fälligkeit = letztes Audit + Rhythmus der Baustelle.`,
    `<span style="color:#EAB308">●</span> Bald fällig im letzten ${v('due_soon_pct')} % des Rhythmus vor Fälligkeit (höchstens ${v('due_soon_days')} Tage) · <span style="color:#F59E0B">●</span> fällig ab Fälligkeitstag · <span style="color:#EF4444">●</span> überfällig ${v('due_overdue_pct')} % des Rhythmus danach (mindestens ${v('due_overdue_min')}, höchstens ${v('due_overdue_days')} Tage). Beispiele: ${[7,14,21,28].map(r=>{const e={rhythm:r};return `${r/7} Wo.: gelb ab Tag ${r-dueSoonDays(e)}, rot ab Tag ${r+dueOverDays(e)+1}`;}).join(' · ')}.`,
    `Noch nie auditierte Baustellen (★ auf der Karte): Frist läuft ab Erfassung – violett = neu, orange = fällig, rot = überfällig. Werkhöfe gelten nie als «neu» (Audit-Rhythmus dort weniger wichtig).`,
    `Geplante Baustellen (blau) und geplante Beratungen (violett) werden nicht als fällig gezählt; pausierte und inaktive gar nicht. <b>🔗 Verknüpfte Baustellen</b> (Bearbeiten → «Gemeinsam auditieren mit», z.B. Tiefbau + Hochbau am selben Ort): Eine neue, noch nie auditierte Baustelle übernimmt den Takt der Gruppe (ab deren letztem Audit) und wird so zusammen mit den anderen fällig; danach zählt pro Einheit das eigene Audit (jede wird einzeln bestätigt, ein Bericht pro Einheit). «Planen» plant die verknüpften mit und der Tourguide macht einen gemeinsamen Rundgang. <b>🛡 Kein Audit</b> (Bearbeiten → Häkchen, z.B. Sicherheit nicht bei uns im Lead): Die Baustelle läuft weiter und der Personal-Import erfasst ihr Personal, aber sie hat keine Ampel, zählt nie als fällig, kommt nie in den Tourguide, wird nie pausiert vorgeschlagen und nie automatisch inaktiv.`]) +
  sec('refresh','Rhythmus',[
    `Standard beim Erfassen: Baustelle ${v('rh_baustelle')} Tage, GU ${v('rh_gu')} Tage, Werkhof ${v('rh_werkhof')} Tage. Pro Baustelle individuell änderbar.`,
    `Feld «Zeitbedarf» (nur Spezialbaustellen): feste Audit-Dauer, übersteuert die Schätzung nach Personal.`]) +
  sec('user-pause','Personal-Import (Einsatzlisten)',[
    `0 Personen → «Pausieren» (vorausgewählt). 1–${v('pi_review_max')} Personen → «Prüfen» (nicht vorausgewählt; «Dauerhaft ausschliessen» möglich, z.B. Gefängnis-Baustellen). Mehr → läuft; war sie pausiert → «Reaktivieren».`,
    `Inaktive Baustelle mit mind. ${v('pi_react_inactive_min')} Personen → Reaktivierung wird vorgeschlagen (nicht vorausgewählt).`,
    `Zuordnung: PSP exakt inkl. Unternummer (4226280.13 ≠ 4226280.01); Etappen (3025325.1/.2) → Hauptnummer 3025325; Namens-Treffer nur innerhalb der Abteilung der Einsatzliste; mehrere Listen für dieselbe Baustelle werden zusammengezählt.`,
    `«Nicht auf der Liste»: aktive Baustellen einer Abteilung, deren Einsatzlisten <u>alle</u> importiert wurden, die aber auf keiner stehen → Pausieren vorgeschlagen (neu erfasste nicht vorausgewählt).`,
    `Gespeichert wird die Personalzahl bei allen erkannten Baustellen (auch dauerhaft ausgeschlossene), «nicht auf der Liste» erhält 0. Verlauf: ${v('pi_history_weeks')} Wochen.`,
    `<b>Kundendienst-Liste</b> (Admin → Kundendienst-Liste, oder «🔧 Kundendienst» bei unbekannten Einträgen und in der Sammelbox): Einträge ohne passende Baustelle, deren PSP-Nummer (genau oder inkl. aller Unternummern, z.B. 4225280.xx) oder Name (Stichwort, z.B. «Kundenarbeiten», «Divers») auf der Liste steht, werden übersprungen – nicht «unbekannt», nicht in der Sammelbox. Echte Baustellen sind nie betroffen. Die Sammelbox führt doppelte Einträge (gleiche PSP und Name) zusammen. In der Sammelbox als Kundendienst gemerkte Einträge erscheinen sofort unter den erkannten Kundendienst-Einträgen. Eine bereits erfasste Baustelle, die eigentlich Kundendienst ist: Bearbeiten → «🔧 Ist Kundendienst» (nur Admin) – sie kommt auf die Liste (inkl. ihrer Listen-Nummern), ihr Personalverlauf wird übernommen und die Baustelle samt offener Planungen gelöscht (Rückgängig möglich). Unter Admin → Kundendienst-Liste stehen alle erkannten Kundendienst-Einträge (PSP, Name, Einheit, Personen, zuletzt gesehen) – nachgeführt bei jedem übernommenen Import, nach ${PI_KD_KEEP_WEEKS} Wochen ohne Erscheinen entfernt. Pro Eintrag wird der Personalverlauf der letzten ${PI_KD_HIST_WEEKS} Wochen gezeigt (Einheit importiert, Eintrag fehlt = 0). Hat ein Kundendienst-Auftrag ${v('kd_streak_weeks')} Wochen am Stück Personal (in der neuesten Liste mindestens ${v('kd_min_pers')}), erscheint «🔔 Audit prüfen» und nach dem Import ein Hinweis; mit «+ Baustelle» wird er zur normalen Baustelle.`,
    `Jeder übernommene Import speichert zusätzlich eine Wochen-Zusammenfassung pro Einheit (Personen laut Einsatzlisten, davon Kundendienst, Einsatzorte, Anzahl Temporäre – die Temporären stehen auf einer separaten Liste und werden fürs Total dazugezählt): Admin → Personal-Übersicht, mit Verlauf; ältere Wochen rückwirkend aus dem Personalverlauf der Baustellen. <b>Pausiert → inaktiv:</b> Eine Baustelle, die länger als ${v('pause_to_inactive')} Tage pausiert ist (ohne festes Ende «pausiert bis»), wird automatisch inaktiv gesetzt. Alle inaktiv gesetzten Baustellen (automatisch oder von Hand) stehen unter Admin → «Inaktiv gesetzt (Audit-App)» mit PSP-Nummer zum Nachtragen in der Audit-App und Abhaken. Werkhöfe sind vom Import komplett ausgenommen. Unbekannte Einträge: zuordnen (Alias wird gemerkt), neu anlegen oder in die Sammelbox. Beim Zuordnen oder Neu-Anlegen (aus Import, Sammelbox oder Kundendienst-Liste) wird die Personalzahl der Liste gleich übernommen; aus der Kundendienst-Liste der ganze Verlauf.`,
    `KW-Planung: Jede Baustellen-Karte zeigt 👷 das Personal der KW, in der sie geplant ist (Import oder manuell). Gibt es dafür keinen Wert, steht grau kursiv der zuletzt bekannte Wert mit seiner KW, ohne Angabe «–». Eine 0 ist rot. Werkhöfe zeigen nichts.`,
    `Temporäre Mitarbeitende: nur Personal-Nummern (keine Namen), pro Einheit bei jedem Import ersetzt.`,
    `Manuelle Erfassung (für Einheiten ohne brauchbare Einsatzliste): im Detail-Panel ✏️ bei «Personal» oder Admin → «Personal manuell erfassen» (mehrere Baustellen einer Abteilung). Wirkt wie ein Import-Wert (Verlauf, Trend, Tourguide), ersetzt einen vorhandenen Wert derselben KW und ändert den Status der Baustelle nicht (kein Pausieren/Reaktivieren). Mit «Auch inaktive (alte) Baustellen anzeigen» lassen sich auch inaktive Baustellen erfassen (Status bleibt). Baustellen, die noch nicht im Planer sind, unten im Fenster mit Name (PSP optional) und Personenzahl eintragen: sie kommen mit Abteilung und KW in die Sammelbox und werden dort angelegt oder zugeordnet – das Personal wird dabei übernommen.`]) +
  sec('compass','Tourguide',[
    `Vorschläge nur für <b>rote (überfällige) und orange (fällige)</b> Baustellen mit Koordinaten <b>und bekanntem Personal vor Ort (mehr als 0)</b>. Grüne Baustellen werden nie vorgeschlagen. ${S('tg_yellow_harvest')>0?'<b>Gelbe</b> (bald fällige) nur, wenn sie im Umkreis von '+v('tg_harvest_min')+' min einer ohnehin geplanten Baustelle liegen und der Tag nach allen roten und orangen noch Platz hat, ohne dass Überzeit entsteht – das spart eine zweite Fahrt in dieselbe Gegend.':'Gelbe auch nicht – sonst lägen Audits zu nahe beieinander.'} Die Ampel gilt am geplanten Audit-Tag: Wer für in 2 Wochen plant, bekommt die Baustellen, die dann rot oder orange sind. ${S('tg_new_due')>0?'<b>Neue Baustellen</b> (noch nie auditiert, ★) werden wie orange vorgeschlagen, sobald sie Personal haben (oft mehrere Einheiten am gleichen Ort).':'Neue (noch nicht fällige) Baustellen werden nicht vorgeschlagen.'} Die Personalangabe (Einsatzliste oder manuell) soll für <b>genau die geplante KW</b> vorliegen. Fehlt sie noch, gilt die letzte Liste <b>vorläufig</b> – aber nur, wenn sie aus der aktuellen Woche stammt (Beispiel: heute KW 49, Planung für KW 50 → Liste KW 49) und die Baustelle in ihr und in der Woche davor Personal hatte. Ohne Personal in der aktuellen Woche wird nicht vorgeschlagen. Nach dem Personal-Import prüft der Planer alle Planungen der importierten KW und meldet Baustellen ohne Personal oder in Bauferien. Solche Baustellen werden nie vorgeschlagen, aber unter dem Vorschlag aufgelistet.`,
    `Nie: Baustellen, deren letztes Audit am Audit-Tag weniger als ${v('tg_min_gap')} Tage zurückliegt (bei kürzerem Rhythmus höchstens der Rhythmus), Werkhöfe (nur manuell planen), pausiert, inaktiv, ausgeschlossene Abteilungen, diese KW bereits (von irgendwem) eingeplant, 0 Personal oder keine Einsatzliste für die geplante KW, ohne Kartenpunkt (wird aufgelistet).`,
    `<b>Bauferien</b> pro Einheit (Admin → Abteilungen verwalten → 🏖): In diesen Zeiträumen plant der Tourguide dort nichts; die KW-Planung markiert betroffene Planungen («🏖 Bauferien – umplanen») und warnt beim Planen.`,
    `«Pausiert bis KW …»: Ist das Datum erreicht, wird die Baustelle automatisch reaktiviert. Der Tourguide berücksichtigt sie schon für Tage ab diesem Datum.`,
    `Kein Audit beginnt nach ${tgHM(S('tg_last_start')*60)} (viele Baustellen haben dann Feierabend). Bei 1–${v('pi_review_max')} Personen erscheint «📞 wenig Personal – vorher anrufen».`,
    `<b>Ort ausschöpfen:</b> Ist an einem Tag eine Baustelle oder ein Termin in einer Gegend, werden zuerst alle roten und orangen Baustellen im Umkreis von ${v('tg_harvest_min')} min Fahrzeit mitgenommen (soweit der Tag Platz hat) – damit man nicht wegen einer einzelnen Baustelle nochmals hinfahren muss. Das gilt für bereits geplante Baustellen, Termine und jede neu gewählte Baustelle.`,
    `<b>Hauptregion</b> (Auditoren verwalten → «Hauptregion»: Umkreis in km um einen Ort, leer = Startadresse – z.B. «30 km um Zürich»): Pro Farbe füllt der Tourguide die Tage zuerst mit Baustellen aus der Hauptregion; Baustellen ausserhalb kommen nur dazu, wenn noch Platz ist. Bei Gleichstand zählen sie wie eine bevorzugte Abteilung ★.`,
    `Auswahl: zuerst rot, dann orange. Innerhalb derselben Farbe entscheidet der kleinste Umweg zur bestehenden Tagesroute – <b>grosse Baustellen dürfen dabei mehr Umweg haben</b>: 20+ Personen ${v('tg_size_bonus')} min, 10–19 Personen 2/3 davon, 4–9 Personen 1/3, 1–3 Personen keinen Bonus. Liegen Umwege höchstens ${v('tg_tie_min')} min auseinander, gelten sie als gleich weit – dann entscheiden Personal-Grösse, bevorzugte Abteilung ★ und wie lange die Baustelle schon fällig ist.`,
    `Die Ampel gilt am <b>Audit-Tag</b>, nicht heute: Eine Baustelle, die heute gelb ist, aber am geplanten Tag orange, wird für diesen Tag berücksichtigt – für frühere Tage der Woche nicht.`,
    `Keine zweite Fahrt in dieselbe Gegend in derselben Woche: Wird eine Gegend an einem Tag schon besucht, kommen ihre Baustellen an diesen Tag. Nur was dort keinen Platz mehr hat, darf an einen weiteren gewählten Tag (sonst Hinweis «Ort nicht ausgeschöpft»).`,
    `Eine neue Gegend wird bevorzugt an einem Tag angefangen, an dem alle ihre roten und orangen Baustellen Platz haben. Gibt es keinen solchen freien Tag mehr, wird sie trotzdem angefangen, wenn der Rest an einem anderen gewählten Tag derselben Woche Platz hat – damit keine Tage leer bleiben, ohne nächste Woche nochmals hinzufahren. Baustellen, die schon mehr als ${v('tg_force_days')} Tage rot sind, dürfen auch allein eine neue Gegend eröffnen – Vorrang haben aber die Baustellen in der Nähe fester Termine (keine weite Fahrt für eine einzelne Baustelle, wenn nahe fällige warten).`,
    `Hinweise im Vorschlag: «Wenig wirtschaftlich», wenn ein Tag mehr Fahrzeit als Audit-/Terminzeit hat; «👥 … ist auch in der Nähe», wenn andere Auditoren am selben Tag Baustellen im Umkreis geplant haben.`,
    `Bleiben im Umkreis eines Tages Baustellen offen (Tag voll oder Personal unbekannt), zeigt der Vorschlag unter dem Tag «⚠ Ort nicht ausgeschöpft» – mit «+ trotzdem hinzufügen». Beim Ausgleich zwischen den Tagen wird keine Baustelle von ihren Nachbarn getrennt.`,
    `Audit-Dauer: 1–3 Pers. ${v('tg_min_1_3')} · 4–9 ${v('tg_min_4_9')} · 10–19 ${v('tg_min_10_19')} · 20+ ${v('tg_min_20')} · unbekannt ${v('tg_min_unknown')} min (inkl. Schreiben/Rapportieren; Fahrzeit separat).`,
    `Tag: <b>Das erste Audit beginnt um ${tgHM(S('tg_day_start')*60)}</b> – losgefahren wird entsprechend früher (Fahrzeit ab Startadresse). Max. ${v('tg_day_hours')} h Arbeitszeit (inkl. aller Fahrten und Wartezeiten, ohne Mittagspause) plus <b>${v('tg_post_min')} min Nachbearbeitung pro Baustelle</b> am Ende des Tages (Audit-Bericht; bei 4 Baustellen also 4 × ${v('tg_post_min')} min) – Wartezeiten im Tag (z.B. vor einem Termin) werden dafür angerechnet – beides zusammen muss in den Arbeitstag passen. <b>Toleranz:</b> Ein Tag darf bis ${v('tg_day_tol')} min länger werden, alle Tage der Woche zusammen aber höchstens ${v('tg_week_tol')} min – damit keine Baustelle wegen ein paar Minuten wegfällt, aber auch nicht jeder Tag länger wird. Max. ${v('tg_max_per_day')} Baustellen, davon <b>höchstens ${v('tg_max_am')} vor dem Mittag</b> (mehrere Einheiten am gleichen Ort zählen als ein Audit). <b>Ankommen:</b> Vor jedem Audit rechnet der Tourguide ${v('tg_arrive_min')} min für Parkieren und Bauleiter suchen (nicht bei der nächsten Einheit am gleichen Ort; auch in der Handy-Route).`,
    `<b>Mehrere Einheiten am gleichen Ort</b> (gleiche Adresse/Koordinaten): ein gemeinsamer Rundgang – die Audit-Dauer richtet sich nach den Personen <u>aller</u> Einheiten zusammen (z.B. 3 + 4 + 2 = 9 Personen → Dauer für 4–9 Personen), die Nachbearbeitung zählt aber pro Einheit. Im Vorschlag mit «🔗 +x min» markiert.`,
    `<b>Einmaliger Termin</b> (z.B. Begehung 13:30): beim Planen einer Baustelle (Detail-Panel → Planen, oder Klick auf die Planung in der KW-Planung) eine Uhrzeit angeben. Der Tourguide behandelt diese Planung als fixen Termin und plant die übrigen Baustellen des Tages darum herum.`,
    `<b>Fester Besuchstermin</b> (Bearbeiten → «Fester Besuchstermin», z.B. Do 07:30, Dauer = Zeitbedarf): Die Baustelle wird nur an diesen Wochentagen vorgeschlagen und beginnt genau zu dieser Zeit – wie ein Termin mit fixer Uhrzeit (gilt auch über Znüni/Mittag). Beim Planen in der KW-Planung wird der feste Wochentag übernommen.`,
    `<b>Znüni der Baustellen ${tgHM(S('tg_znueni_start')*60)}–${tgHM(S('tg_znueni_start')*60+S('tg_znueni_dur'))} (${v('tg_znueni_dur')} min):</b> In dieser Zeit beginnt kein Audit (auch kein Personen-Audit oder Beratung) – wer im Znüni ankommt, beginnt danach. ${S('tg_znueni_through')>0?'Ein <b>laufendes Audit darf durchs Znüni laufen</b> (Besprechung mit dem Bauleiter), z.B. Beginn 08:30.':'Ein Audit, das nicht vor dem Znüni fertig ist, beginnt erst danach.'} Fahren ist in dieser Zeit möglich; Warten zählt zur Arbeitszeit. Dauer 0 = kein Znüni.`,
    `<b>Audit-Dauer flexibel:</b> Würde ein Baustellen-Audit nur wenige Minuten ins Znüni oder in den Baustellen-Mittag laufen, wird es um bis zu ${v('tg_audit_flex')} min kürzer geplant (im Vorschlag «(−x)»), statt ganz nach hinten zu rutschen. Fest erfasste Audit-Dauern werden nie gekürzt.`,
    `<b>Mittag der Baustellen ${tgHM(S('tg_lunch_start')*60)}–${tgHM(S('tg_lunch_start')*60+S('tg_lunch_dur'))}: kein Audit</b> (auch keine Personen-Audits oder Beratungen) – ein Audit, das nicht vorher fertig ist, beginnt erst um ${tgHM(S('tg_lunch_start')*60+S('tg_lunch_dur'))}. Die eigene Mittagspause (${v('tg_lunch_dur')} min) ist <b>flexibel ± ${v('tg_lunch_flex')} min</b>: Beginn zwischen ${tgHM(S('tg_lunch_start')*60-S('tg_lunch_flex'))} und ${tgHM(S('tg_lunch_start')*60+S('tg_lunch_flex'))}, dort wo sie passt. Beispiel: Audit endet 11:45 → Pause 11:45–12:45 → Fahrt zur nächsten Baustelle → nächstes Audit ab ${tgHM(S('tg_lunch_start')*60+S('tg_lunch_dur'))}. Bei einer langen Fahrt über Mittag wird die Pause unterwegs gemacht. Rapporte mit fixer Uhrzeit dürfen über Mittag liegen. Ist man vor ${tgHM(S('tg_lunch_start')*60)} wieder zu Hause, entfällt die Pause.`,
    `Tagesablauf wird echt simuliert: Fahrt zu jedem Stopp (Baustellen <u>und</u> Termine an ihrer Adresse), Auditzeit, Fahrt zum nächsten, Rückfahrt.`,
    `Rapporte mit Uhrzeit sind fix: rechtzeitig dort sein (früher ankommen = Wartezeit). Ist ein Rapport der erste Termin des Tages und ab Tagesbeginn nicht erreichbar, wird entsprechend früher losgefahren. Baustellen werden nur so eingeplant, dass kein Termin verpasst wird.`,
    `Rapporte ohne Uhrzeit, geplante Personen-Audits (${v('tg_fixed_pa')} min) und Beratungen (${v('tg_fixed_berat')} min) sind Stopps an ihrem Ort, Reihenfolge frei optimiert. Rapporte ohne Adresse zählen nur als Zeit (keine Fahrt).`,
    `Füllt nur auf – bereits Geplantes bleibt. Reicht die Arbeit nicht für alle Tage, bleibt ein Tag frei statt überall halbe Tage.`,
    `Startadresse: auf dem eigenen Gerät gesetzte hat Vorrang, sonst die in «Auditoren verwalten».`]) +
  sec('route','Routen (Handy)',[
    `Der Tagesplan ist immer sortiert: automatisch beim Öffnen eines Tages und sobald sich die offenen Stopps ändern (erledigt, neu geplant, verschoben, abgesagt).`,
    `Start: nach einem erledigten Stopp ab dieser Baustelle, sonst ab aktuellem GPS-Standort (wenn höchstens 15 min alt) bzw. ab Startadresse; Ende an der Startadresse. «📍 Sortieren» berechnet neu ab dem aktuellen Standort.`,
    `Reihenfolge nach echter Fahrzeit (openrouteservice), bis 12 Stopps exakt optimal. Ohne Schlüssel/Netz: Schätzung nach Luftlinie. Navigation pro Stopp über 🗺️ auf der Karte.`]) +
  sec('clipboard-list','Rapporte',[
    `Ein Termin, Status pro Person: Absagen/Bestätigen betrifft nur die jeweilige Person; Verschieben verschiebt den Termin für alle.`,
    `Zählung: Termine (1 Rapport mit 3 Personen = 1 Termin) und Teilnahmen (= 3). Rapporte zählen nie als Audit.`]) +
  sec('chart-donut','Zählung & Auswertung',[
    `Soll/Jahr gesamt = Summe der Soll-Werte der Auditoren. Aufs Soll zählen Baustellen- und Personen-Audits; Beratungen und Rapporte separat.`,
    `Termintreue: Audit-Abstände innerhalb Rhythmus + ${v('tt_tol_pct')} % zählen als rechtzeitig; aktuell überfällige als verspätet. Grün ab ${v('tt_green')} %, orange ab ${v('tt_orange')} %.`,
    `Pro 100 MA: Audits im Zeitraum ÷ Mitarbeitende der Abteilung (Abteilungen verwalten) × 100.`,
    `Personen-Audits zählen bei der Abteilung der Person laut Personen-Register (sonst bei der Abteilung der Baustelle).`]) +
  sec('user-check','Personen-Audits & Personen-Register',[
    `Abteilung, Arbeitsort und Firma sind Auswahllisten (Admin → Personen-Listen verwalten). Neue Werte über «＋ Neuer Eintrag…» im Formular – gleiche Schreibweisen (auch anders gross/klein) werden erkannt und nicht doppelt angelegt.`,
    `Personen im Register sind bearbeitbar (✏️). Ändert man Nummer, Name, Abteilung oder Firma, ziehen bestehende Personen-Audits mit.`,
    `Mehrere Personen in einem Audit: zählt als <b>1 Audit</b> (Soll, Auswertungen); in der Jahresmatrix erhält jede genannte Person den Eintrag (Tooltip zeigt, mit wem). Die erstgenannte Person bestimmt die Abteilung in der Abteilungs-Auswertung.`,
    `Jahresmatrix: Name, Nummer und Abteilung werden hellgrün (✓), sobald die Person im gewählten Jahr <u>durchgeführt</u> auditiert wurde – geplante Audits zählen nicht (blau, 📅). Oben steht «X von Y Personen auditiert».`]) +
  sec('layout-columns','Wochenansicht (KW-Planung)',[
    `Geplante und erledigte Einträge zeigen dieselben Infos: PSP, Name, BC-Chef und Personal. Erledigte sind grün mit ✓ (Namensfeld der Auditor bleibt in seiner Farbe), ohne Verschieben-Knöpfe.`,
    `Rapporte: ein Termin mit allen Teilnehmenden – Umrandung = geplant, gefüllt mit ✓ = teilgenommen.`]) +
  sec('beach','Ferien',[
    `Wunschferien: jeder trägt eigene ein, alle sehen alle; Admins bestätigen → werden fixe Ferien.`,
    `Überschneidung wird ab ${v('wf_overlap')} Personen gleichzeitig rot markiert. Fixe Ferien sperren Tage im Tourguide.`]);
}
let _setTab='werte';
function openSettings(){_setTab='werte';renderSettings();document.getElementById('set-bg').style.display='flex';}
function setSettingsTab(t){_setTab=t;renderSettings();}
// Regeln ausdrucken (z.B. zur Kontrolle durch eine Drittperson). Inhalt = aktuelle Regeln mit den
// aktuell eingestellten Werten. onlyTg: nur Ampel + Tourguide (inkl. Personal-Import als Grundlage).
function printRules(onlyTg){
  const tmp=document.createElement('div');tmp.innerHTML=rulesHTML();
  const keep=['Status & Ampel','Personal-Import (Einsatzlisten)','Tourguide'];
  const secs=[...tmp.querySelectorAll('.rule-sec')].filter(x=>!onlyTg||keep.includes(x.dataset.t));
  secs.forEach(x=>x.querySelectorAll('i.ti').forEach(i=>i.remove()));
  const groups=SETTINGS_DEF.filter(g=>!onlyTg||['Fälligkeit (Ampel)','Tourguide','Personal-Import'].includes(g.grp));
  const st=deptMeta._settings||{};
  const fmtV=i=>i.u==='Uhr'?tgHM(S(i.k)*60)+' Uhr':String(S(i.k)).replace('.',',')+' '+i.u;
  const ver=(document.querySelector('[title="Version"]')||{}).textContent||'';
  const html=`<!doctype html><html lang="de"><head><meta charset="utf-8"><title>${onlyTg?'Tourguide-Regeln':'Regeln'} – Audit Planer</title>
<style>:root{--blue:#1D4ED8;--tx:#111;--tx2:#333;--tx3:#666;--bd:#ccc;--sf:#fff;--sf2:#f5f5f5}
body{font-family:Inter,Arial,sans-serif;color:#111;margin:24px;font-size:12px}h1{font-size:18px;margin:0 0 4px}.meta{color:#555;margin-bottom:16px}
table{border-collapse:collapse;width:100%;margin:6px 0 18px}td,th{border:1px solid #ccc;padding:4px 6px;text-align:left;font-size:11px}th{background:#f2f2f2}
.rule-sec{page-break-inside:avoid}.sign{margin-top:28px;display:grid;grid-template-columns:1fr 1fr 1fr;gap:24px}.sign div{border-top:1px solid #333;padding-top:4px;font-size:11px;color:#333}
@media print{body{margin:12mm}button{display:none}}</style></head><body>
<button onclick="print()" style="float:right;padding:6px 12px">🖨 Drucken</button>
<h1>${onlyTg?'Tourguide-Regeln':'Regeln'} – Anliker Audit Planer</h1>
<div class="meta">Stand: ${new Date().toLocaleDateString('de-CH')} · ${escH(ver)} · ausgedruckt von ${escH(currentUser||'–')}</div>
<h2 style="font-size:14px">Regeln</h2>${secs.map(x=>x.outerHTML).join('')}
<h2 style="font-size:14px">Eingestellte Werte</h2>
${groups.map(g=>`<table><tr><th colspan="3">${escH(g.grp)}</th></tr><tr><th>Einstellung</th><th style="width:110px">Aktueller Wert</th><th style="width:90px">Standard</th></tr>${g.items.map(i=>`<tr><td>${escH(i.l)}</td><td><b>${fmtV(i)}</b>${st[i.k]!==undefined?' (geändert)':''}</td><td>${i.u==='Uhr'?tgHM(i.def*60)+' Uhr':String(i.def).replace('.',',')+' '+i.u}</td></tr>`).join('')}</table>`).join('')}
<div class="sign"><div>Geprüft von (Name)</div><div>Datum</div><div>Unterschrift</div></div>
<div style="margin-top:14px;font-size:11px;color:#333">Bemerkungen:<br><br><br><br></div>
</body></html>`;
  const w=window.open('','_blank');
  if(!w){showToast('Pop-up wurde blockiert – bitte Pop-ups für diese Seite erlauben',4000);return;}
  w.document.open();w.document.write(html);w.document.close();
  setTimeout(()=>{try{w.focus();w.print();}catch(e){}},400);
}
// Selten nötige Feineinstellungen: unter «Erweitert» (eingeklappt)
const SETTINGS_ADV=new Set(['due_soon_days','due_overdue_min','due_overdue_days','tg_znueni_through','tg_audit_flex','tg_lunch_flex','tg_day_tol','tg_week_tol','tg_size_bonus','tg_last_start','tg_force_days','tg_tie_min','tg_fixed_pa','tg_fixed_berat','pi_react_inactive_min','pi_history_weeks','kd_streak_weeks','kd_min_pers','tt_tol_pct','tt_green','tt_orange']);
function renderSettings(){
  const box=document.getElementById('set-body');if(!box)return;
  ['werte','regeln'].forEach(t=>{const b=document.getElementById('set-tab-'+t);if(b){b.style.borderBottomColor=t===_setTab?'var(--blue)':'transparent';b.style.color=t===_setTab?'var(--blue)':'var(--tx2)';}});
  if(_setTab==='regeln'){box.innerHTML=`<div style="display:flex;gap:6px;justify-content:flex-end;margin-bottom:10px"><button type="button" class="ui-btn" onclick="printRules(true)">🖨 Tourguide-Regeln drucken</button><button type="button" class="ui-btn" onclick="printRules(false)">🖨 Alle Regeln drucken</button></div>`+rulesHTML();return;}
  const s=deptMeta._settings||{};
  const part=adv=>SETTINGS_DEF.map(g=>({...g,items:g.items.filter(i=>!!SETTINGS_ADV.has(i.k)===adv)})).filter(g=>g.items.length);
  const nAdvChanged=SETTINGS_DEF.flatMap(g=>g.items).filter(i=>SETTINGS_ADV.has(i.k)&&s[i.k]!==undefined).length;
  const grp=G=>G.map(g=>`<div style="margin-bottom:16px">
    <div style="font-size:12px;font-weight:700;color:var(--tx);margin-bottom:6px">${escH(g.grp)}</div>
    <div style="border:1px solid var(--bd);border-radius:8px">${g.items.map(i=>{const changed=s[i.k]!==undefined;return`<div style="display:flex;align-items:center;gap:10px;padding:7px 10px;border-bottom:1px solid var(--bd)">
      <span style="flex:1;font-size:12px;color:var(--tx)">${escH(i.l)}${changed?` <span style="font-size:10px;color:#F59E0B">(geändert, Standard ${i.bool?(i.def?'ja':'nein'):i.def})</span>`:''}</span>
      ${i.bool?`<input type="checkbox" ${S(i.k)>0?'checked':''} onchange="setSetting('${i.k}',this.checked?1:0)" style="width:18px;height:18px;margin:0 31px">`:`<input type="number" value="${S(i.k)}" min="${i.min}" max="${i.max}" step="${i.step||1}" onchange="setSetting('${i.k}',this.value)" style="width:80px;padding:5px 7px;border:1px solid ${changed?'#F59E0B':'var(--bd)'};border-radius:5px;background:var(--sf);color:var(--tx);font-size:12px;text-align:right">`}
      <span style="width:46px;font-size:11px;color:var(--tx3)">${i.bool?(S(i.k)>0?'ja':'nein'):i.u==='Uhr'?tgHM(S(i.k)*60):i.u}</span>
      <button onclick="setSetting('${i.k}','')" title="Auf Standard (${i.def}) zurücksetzen" style="background:none;border:none;cursor:pointer;color:${changed?'var(--blue)':'var(--bd)'};font-size:14px" ${changed?'':'disabled'}>↺</button>
    </div>`;}).join('')}</div></div>`).join('');
  box.innerHTML=grp(part(false))+
    `<details style="margin:4px 0 14px"${nAdvChanged?' open':''}><summary style="cursor:pointer;font-size:12px;font-weight:700;color:var(--tx2);padding:6px 0">⚙ Erweitert – Feineinstellungen, selten nötig${nAdvChanged?` <span style="color:#F59E0B">(${nAdvChanged} geändert)</span>`:''}</summary><div style="margin-top:8px">${grp(part(true))}</div></details>`+
    `<div style="text-align:right"><button onclick="resetAllSettings()" style="padding:6px 12px;border:1px solid var(--bd);border-radius:var(--rs);background:var(--sf2);font-size:11px;cursor:pointer;color:var(--tx2)">↺ Alle auf Standard</button></div>`;
}
