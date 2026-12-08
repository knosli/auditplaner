# Anliker Audit Planer

Web-App (PWA) zur Planung und Überwachung von Baustellen-Audits, Personen-Audits,
Beratungen, Rapporten und Ferien der Auditoren. Sprache der Oberfläche: Deutsch (Schweiz).

## Wichtig: `main` ist live

- Die App wird aus `main` unter `/auditplaner/` ausgeliefert (siehe `manifest.json`),
  vermutlich via GitHub Pages. Alles, was auf `main` landet, sehen die Nutzer sofort.
- Änderungen immer auf einem Branch machen und per Pull Request übernehmen.
- Vor jedem PR: App im Browser laden (Desktop- und Mobile-Breite) und in der Konsole
  prüfen, dass keine JavaScript-Fehler auftreten.
- Bei jeder Änderung an der App die Versionsnummer erhöhen, und zwar überall in
  `index.html`: im Header (`<span ... title="Version">v3.51</span>`) und in den Links
  `css/style.css?v=3.51`, `js/merge.js?v=3.51` und allen `js/app/*.js?v=3.51`. Der `?v=`-Zusatz
  sorgt dafür, dass Browser nach einem Update keine alte Datei aus dem Cache verwenden.
- Tests für die Zusammenführung: `node tests/merge.test.js` (muss grün sein).
- Keine Browser-Dialoge (`confirm`, `prompt`, `alert`): `askConfirm()`, `askText()`,
  `uiDialog()` verwenden. Beim Löschen einzelner Einträge statt Rückfrage `undoPoint()`
  aufrufen (zeigt «Rückgängig»).

## Arbeitsablauf: Test vor Live

- Entwickelt wird in Visual Studio Code auf einem eigenen Branch, nie direkt auf `main`.
- Zum Ausprobieren: Branch auf `test` zusammenführen und pushen. Der Workflow `.github/workflows/deploy-test.yml`
  legt dann eine Test-Kopie nach https://knosli.github.io/auditplaner-test/ (Repository `knosli/auditplaner-test`; eigene Test-Datenbank,
  Titel «TEST», eigener Browser-Speicher `deploy/test-head.html`, weil Live und Test dieselbe Adresse knosli.github.io teilen).
  Die Live-Datenbank darf in der Test-Kopie nie vorkommen: Bau und Prüfungen in `deploy/build-test.sh` (Abbruch bei Live-URL/-Schlüssel,
  secret-Schlüssel oder nicht eindeutig eingesetzter Konfiguration); die Kopie setzt `SB_LOCK=true` (`15-sync`): `sbCfg()`/`sbUrlAllowed()`
  ignorieren gespeicherte `sb_url`/`sb_key` und lehnen andere Datenbanken in Anmeldung, Verbindungstest und Sync ab.
  Eigene Adresse (eigene Origin, volle Trennung von Live): Repository-Variable `TEST_DOMAIN` (siehe `TESTUMGEBUNG.md`).
- Erst nach erfolgreichem Test Pull Request nach `main` (= live). Nie ohne ausdrückliche Zustimmung des Nutzers mergen.
- Einrichtung und Anleitung für Nicht-Fachleute: `TESTUMGEBUNG.md` (Infomaniak = optional, nicht eingerichtet: `DEPLOY_INFOMANIAK.md`). Der Nutzer ist kein Entwickler: Schritte einfach und genau erklären.
- Der Einsatzlisten-Konverter liegt **nur lokal** in `Einsatzlisten/Einsatzlisten_Konverter/` (Entscheid Nutzer 2026-12-08: nie ins Repository/GitHub, per `.gitignore` ausgeschlossen; keine Verbindung zum Planer). Anleitung, Regeln und Tests dort im `README.md`, Test `node Einsatzlisten/Einsatzlisten_Konverter/tests/vergleich.js`. Die Bezeichnungen der Einheiten sind im Planer die «Quelle» → nicht umbenennen.

## Dateien

| Datei | Inhalt |
|---|---|
| `index.html` | HTML-Gerüst: Header, Tabs, Ansichten, Modals (~1'500 Zeilen) |
| `css/style.css` | Alle Styles inkl. Dark Mode (~300 Zeilen) |
| `js/merge.js` | Zusammenführen gleichzeitiger Änderungen (reine Funktionen, getestet) |
| `js/app/01-…18-*.js` | Die ganze übrige Logik (~8'300 Zeilen), nach Themen auf 18 Dateien verteilt (siehe unten) |
| `tools/check-syntax.js` | Syntax aller Scripts prüfen: `node tools/check-syntax.js` |
| `supabase/setup.sql` | Einmalige Datenbank-Einrichtung (Admins, Verlauf, Protokoll); wird in der App unter Admin → Anleitung & SQL angezeigt |
| `tests/merge.test.js` | Tests für `js/merge.js` |
| `vendor/` | Bibliotheken (Leaflet, MarkerCluster, Supabase JS, SheetJS) als feste Kopien, siehe `vendor/README.md` |
| `sw.js` | Service Worker: kein Caching, lädt immer frisch vom Netz |
| `manifest.json` | PWA-Manifest (Name, Icons, `start_url`) |
| `icon-*.png`, `apple-touch-icon.png` | App-Icons |

Kein Build-Schritt, kein npm. Bibliotheken liegen in `vendor/` (nicht per CDN laden);
nur Tabler Icons und die Schrift Inter kommen noch von aussen (nur CSS/Schriften).

## Aufbau

`index.html`:
- `<head>`: Mobile-Erkennung und Service-Worker-Registrierung (kleine Inline-Scripts,
  müssen früh laufen), CDN-Styles, dann `css/style.css`
- `<body>`: HTML-Markup, dann Bibliotheken aus `vendor/`, dann `js/merge.js` und
  die Dateien `js/app/01-…18-*.js` (in dieser Reihenfolge), danach weiteres HTML
  (u.a. Anleitungs-Modal)

Die Dateien in `js/app/` sind normale (klassische) Scripts, keine Module. Bis v3.46 waren sie eine einzige Datei `js/app.js`;
v3.47 hat sie ohne Code-Änderung aufgeteilt (aneinandergehängt ergeben sie Byte für Byte die alte Datei). Alle Funktionen und
`let`/`const` oben in den Dateien sind global und in allen Dateien sichtbar; das HTML ruft sie direkt über `onclick="..."` auf.
**Reihenfolge beachten:** Code, der schon beim Laden läuft (oberste Ebene, nicht in einer Funktion, z.B. `const X=f()`), darf nur
Funktionen/Variablen aus derselben oder einer FRÜHEREN Datei benutzen. Innerhalb von Funktionen ist alles erlaubt.
Neue Funktionen in die thematisch passende Datei; neue Datei = neuer `<script>`-Eintrag in `index.html` (mit `?v=`).

### Wichtige Bereiche (Datei in `js/app/`)

- `01-basis` Konstanten: Abteilungen (`DEPT_MAP`, `ALL_DEPTS`, `DC`), Auditor-Kürzel,
  PLZ-Koordinaten (`PLZ`, `CFB`) für die Geokodierung
- `01-basis` `status(e)`: berechnet den Status einer Baustelle
  (inactive, paused, planned, beratung, new, overdue, due, soon, ok); Werkhöfe sind nie `new`
  Tourguide-Riegel `tg_min_gap` (Standard 14 Tage, höchstens der Rhythmus): nie vorschlagen, wenn das letzte Audit kürzer zurückliegt (`tgCandidates`)
  Verknüpfte Baustellen `e.linkGroup` (Bearbeiten «Gemeinsam auditieren mit», `linkSites`/`unlinkSite`/`linkMembers`):
  noch nie auditierte rechnen ab dem letzten Audit der Gruppe (`linkRef` in `dl`/`status`; zählt auch inaktive/pausierte Partner, die Frist läuft weiter), danach eigenes Audit (Bericht pro Einheit), Planen plant verknüpfte mit, `tgLocKey` = 'L:'+Gruppe (≤~300 m);
  neue Baustelle am selben Ort → Verknüpfen anbieten (`saveEntry`)
  Fristen in ganzen Kalendertagen (`dl()` mit `dueDate(e,ref)`, nie Millisekunden × Tage).
  Fristen relativ zum Rhythmus: `dueSoonDays(e)`/`dueOverDays(e)` (`due_soon_pct`/`due_overdue_pct`, begrenzt durch
  `due_soon_days`/`due_overdue_min`/`due_overdue_days`) – nie feste 10 Tage annehmen
- `01-basis` `save()` (verzögert) / `saveNow()` / `load()`
  Backup laden `loadJSON`: ganze Datei zuerst prüfen (`backupCheck`, nennt das ungültige Feld, auch Unterlisten der Baustellen wie `auditHistory`),
  Übernahme mit Rückfall + Probe-Anzeige vor dem Speichern (scheitert sie → alter Stand, kein Sync), ohne `orsKey` bleibt der Schlüssel;
  prüft auch `auditorMeta` pro Auditor (Textlisten `prefDepts`/`exclDepts`/`loginAliases`, Zahlen, Texte) und vorher frisch die Admin-Rolle
  (`sbAdminNow` = `rpc/is_app_admin`; verwirft der Server trotzdem Teile → deutlicher Dialog `_sbRestoring`);
  Downloads (Sicherung, Rettungskopie) ohne Routen-Schlüssel (`backupVals`)
- `01-basis` Dialoge (`uiDialog`, `askConfirm`, `askText`) und Rückgängig (`undoPoint`)
- `02-karte` Karte (Leaflet): `initMap`, `renderMarkers`, `renderList`, `selEntry` (Detail-Panel)
  Liste links: Tag «👷 N · KW x» = letzter Personal-Eintrag (`listPersTag`/`listPersLast`); «Personal da» + «▶ Aktivieren» nur mit
  Personal in der AKTUELLEN KW (`listPersCur`/`persForKW`), sonst letzter Wert grau «(alt)»; Import hält 0 auch für pausierte geprüfter Abteilungen fest
  (`quickResume` → `resumeSite`, mit Rückgängig); Filter «Pausiert» sortiert mit Personal zuerst
  Detail-Panel-Knöpfe: Planen | Beratung (gross), Bearbeiten | Pausieren, Inaktiv | Löschen (kein «Auditiert»/«Notiz» mehr).
  Planen und Beratung = dasselbe Formular `#plan-form` (`showF('plan'|'berat')`, `_planKind`, `planKindUI`);
  Beratung immer Datum + Uhrzeit (`confirmPlanBerat`, `beratPlan[].time`, Tourguide-Fixzeit); Uhrzeit beim Audit → Datum nötig (`planTimeInput`)
  Outlook-Export (KW-Planung): ganzer Tag (Audits, Beratungen, Personen-Audits, Rapporte), ein Termin pro Auditor und Tag «Audit Di 20.10., 3 Baustellen» (`icsSiteEvents`, `makeICS`, Aufzählung auch als HTML `X-ALT-DESC`, lange Zeilen gefaltet `icsFold`), keine Route
  «Meine Tagesplanung» auf der Karte (`toggleDayPlanMode`): Audits, Beratungen und Personen-Audits (Pins `renderPAPins` via
  `updatePAPanelBadge`) des Tages; Admin wählt Auditor oder «alle» (`#dayplan-aud`, `dayPlanWho`/`dayPlanFillAud`;
  bei «alle» Marker in Auditor-Farbe mit Kürzel `dayPlanIcon`). Entfernt: Rechtsklick-Schnellaudit, Personen-Audit-Knopf auf der
  Karte, altes Beratungs-Fenster, Rapport-Outlook-Export (Outlook nur noch in der KW-Planung)
- `js/merge.js`: Nutzungsstatistik `_usage` wird bei Konflikten ADDIERT (`mgMergeCount`, Listen positionsweise); Listen ohne id nach Inhalt (`mgCanon`)
- `02-karte` `setView`: Tabs Karte / KW-Planung / Auditoren / Übersicht / Personen-Audits (Übersicht = Jahresübersicht `xl`, eigener Reiter `#tab-xl`; v3.53 hatte sie unter Auditoren verschoben, auf Wunsch zurück)
- `04-auditoren-ferien` Ferien und Wunschferien (Gantt). Überschneidung (rot, ab `wf_overlap`) = verschiedene Personen pro Tag aus bewilligten Ferien + Wünschen,
  nur an Tagen mit Wunsch; vor «Bestätigen» zeigt `confirmWunsch` (via `ferAbsencesIn`), wer schon fehlt und wer beantragt hat.
  Gemeinsame Zeitleiste `#fer-both-chart` (`renderFerBoth`, `ferGanttHTML(...,'both')`): voll = bewilligt, schraffiert = Wunsch – seit v3.60
  die EINZIGE Ferien-Zeitleiste (`#fer-chart`/`#wf-chart` entfernt; `renderFerChart`/`renderWunschChart` zeichnen sie). Darunter «Ferien erfassen (Admin)» (ganze Karte `admin-only`, normale Benutzer sehen gleich die Wunschferien)
  mit Liste (standardmässig offen) und «Wunschferien» mit Liste. Fixe Ferien: nur Admin erfassen/bearbeiten/löschen;
  Wünsche: eigene oder Admin. Bearbeiten über `uiForm()` (Formular-Dialog) oder Klick auf den Balken.
  Bewilligen (`confirmWunsch`, v3.66) in zwei Schritten: erst Ferien speichern und auf die Bestätigung des Servers warten
  (`sbWaitSaved`), dann den Wunsch entfernen – nur wenn er noch gleich ist (`ferWishSig`), sonst neu bestätigen lassen
- `05-personen-audits` Personen-Audits und Personenregister
- `06-rapporte` Rapporte (inkl. ICS-Export)
- `07-kw-planung` KW-Planung / Kalender (`renderKW`, Wochenansicht)
- `09-handy` Mobile-Ansicht (`toggleMobileView`, `renderMobPlan`, Routen via OpenRouteService)
  Handy startet in der Mobile-Ansicht (Inline-Script `#mob-hide` + CSS `body:not(.full-view)`); «🖥 Vollansicht»
  setzt `body.full-view` + `sessionStorage.ap_full` (gilt für die Sitzung), zurück über «📱 Handy» (`#mob-back`)
  Unter 1024 px darf nichts breiter als der Bildschirm sein (Tabs/Statistik scrollen seitlich), sonst zoomt
  das Handy heraus. `manifest.json`: `orientation: any` (Querformat erlaubt)
  Audit am Handy (`mobQuickAuditFor`/`mobAuditMode`/`confirmMobAudit`): eigener geplanter Stopp (heute/früher) → nur Zusammenfassung +
  «Audit bestätigen» («Datum oder Auditor ändern» klappt die Felder auf), danach Rückgängig (`undoPoint(...,'✓')`) und Sprung zum nächsten Stopp (`[data-stop]`);
  Stopp-Knöpfe ≥ 44 px («🗺️ Navi», «⋯» = Stopp-Optionen); ohne GPS/Startadresse zeigt der Routen-Kasten «Kein Startpunkt» (`_mobNoStart`, `mobSetStart`)
  Handy-Route (`computeMobRoute`): ohne Fixzeiten `solveRoute` (reine Fahrzeit, bis 12 Stopps exakt); mit Fixzeiten (`p.time`, `fixVisit`, Beratungen)
  `solveMobTimedRoute` (Verspätung → Fahrzeit → Ende; bis 8 freie Stopps alle Reihenfolgen, sonst Heuristik; kein exakter Zeitfenster-Solver).
  Start: zuletzt ERLEDIGTER Stopp (Beleg `mobStopDone`, nie ein gelöschter) > frischer GPS (< 15 min, `_mobGPSTime`) > Startadresse;
  läuft der GPS-Start ab, wird die Route neu ab Ersatzstart gerechnet (`gpsExpired` in `mobAutoRoute`, ohne Ersatz Meldung `warnNoStart`);
  Znüni in `solveMobTimedRoute` wie in `tgSim` (`tg_znueni_through`, Kürzung bis `tg_audit_flex`); `mobRouteValid` prüft
  Stoppmenge, Kartenpunkte, Uhrzeiten, Dauer. Fahrzeit-Matrix `getDurationMatrix` (`api.heigit.org/openrouteservice/v2/matrix`, die alte Adresse api.openrouteservice.org ist seit 24.11.2026 abgeschaltet) → `{D,src,why}` (Luftlinie mit Grund; 429-Pause `_orsRetryAfter`, gleiche
  Anfragen zusammengefasst `_orsMatrixPending`, Matrix voll validiert). Google Maps: `mobOpenMaps` (Einzelziel, ab aktuellem Standort), `mobOpenTourMaps`
  (Mehrstopp in Etappen à `MAPS_STOPS_PER_LINK`, letzte Etappe mit Heimfahrt). Details: `TOURGUIDE_AENDERUNGEN.md`
  Volle Ansicht < 768 px: KW-Wochenansicht Tage untereinander, Detail-Panel `#dp` fixed über der Liste (CSS am Anfang von style.css);
  Admin-Menü `toggleMore` prüft `getComputedStyle` (erster Klick öffnet) und scrollt bei wenig Höhe
- `10-login-benutzer` Login/Auth (Supabase Auth), Präsenz-Anzeige
- `11-einstellungen` Einstellungen & Regeln (`S(k)` liest eine Einstellung; Regeltexte `rulesHTML()`, Druck `printRules()`)
  Standardwerte Tourguide seit v3.58 = die im Live eingestellten Werte (Tagesbeginn 7:30, Audit 40/55/90 min, Beratung 90, Nachbearbeitung 30, Kürzung 10, Toleranz 30/60)
  v3.59: `tg_max_am` (Standard 4) = höchstens so viele Audits (Besuche, gleicher Ort = 1) beginnen vor `tg_lunch_start`; das nächste
  ohne Uhrzeit wartet in `tgSim` bis nach dem Baustellen-Mittag (eigene Pause vorher, Wartezeit = Nachbearbeitung), `sim.amN`/`amOver`,
  `_tgBetter` und `ok` beachten es. `tg_arrive_min` (Standard 10) = Ankommen vor jedem Baustellen-Audit (nicht nächste Einheit am
  gleichen Ort), Tagesbeginn bleibt = Beginn des ersten Audits; ebenso in der Handy-Route (`solveMobTimedRoute`: gleiche Regeln wie `tgSim` – Ankommen ausser bei
  gleichem Ort `stop.loc`=`tgLocKey`, Vormittagslimit `tg_max_am`; seit v3.64; gemeinsamer Rundgang nur Zusatzdauer `stop.pers`, jeder andere Stopp beendet den Besuch, seit v3.66).
  Gespeicherte Handy-Route gilt nur bei gleichen Orten/Personen/Zeitregeln (`mobRouteValid`, `mobRulesSig`)
- `12-tourguide` Tourguide / Tagesablauf-Simulation (`tg*`). Übernahme `tgApply` prüft den ganzen Vorschlag mit aktuellen Daten (`tgApplyProblems`/`tgStopProblem`: Auswahl `tgSelSig`,
  Planungen der Tage, Besuchstag, Bauferien, Ferien, Doppelplanung in der KW) – bei Problemen nichts übernehmen; Verschieben nur auf zulässige Tage (`tgMayDay`);
  neue Berechnung macht den alten Vorschlag sofort ungültig, überholte Berechnungen brechen ab (`_tgRun`).
  Nutzer-Entscheide 2026-12: nahe Baustellen um feste Termine haben Vorrang vor lange roten (`tg_force_days` = darf allein eine
  neue Gegend eröffnen); Gelbe nur ohne Überzeit (`tryDay`); fest erfasste Dauer `e.zeitbedarf` darf wie jede andere um `tg_audit_flex` gekürzt werden
  (Entscheid 2026-12-07; `_tgCalc.fixDur`/`stop.fixDur` bleiben nur als Info); «vorläufig» nur mit Personal in der AKTUELLEN Woche (`tgPersonalState`).
  Übernahme vergleicht zusätzlich Fingerabdrücke von der Berechnung: Planungen inkl. Uhrzeit, wirksamer Dauer, Kartenpunkt, Rundgang-Ort und Termine der Tage
  (`tgDaysSig`, auch verwaiste Planungen; Rapporte mit Adresse über die Adresse, weil der Tourguide sie selbst geokodiert) und Personal der Zielwoche/Dauer/Ort/
  Ampel an den gewählten Tagen der neuen Stopps (`tgCandSig`); `tgStopProblem` prüft auch ausgeschlossene Abteilungen (`tgDeptList`).
  Tourvorschau oben mit Kurzfassung (eingeplant / offen / zu entscheiden); «Letzte Übernahme rückgängig» (`tgLastApply`,
  `tgUndoApply`, `#tg-undo`) entfernt nur die damals erzeugten Planungen, nur für den Benutzer, der übernommen hat (`tgLastMine`,
  beim Abmelden gelöscht), und nur unveränderte (`tgPlanSnap`, Nutzer-Entscheid 2026-12-07: umgeplante bleiben). Arbeitsliste «Diese Woche klären» (`openWeekTodo`/
  `weekTodoItems` in 08-menue-dialoge: rot ungeplant, ohne Kartenpunkt, fehlende Einsatzlisten, Fixtermin-Konflikte). Auswahl in `tgCompute`: nur rot/orange,
  «Ort ausschöpfen» (`harvest`, Umkreis `tg_harvest_min`), neue Gegend nur wenn sie ganz
  Platz hat (`mayOpen`), Gleichstand ±`tg_tie_min` → Grösse/★/Fälligkeit
  Ampel gilt am Audit-Tag (`status(e,now)`, `x.urgDay[d]`), keine 2. Fahrt in dieselbe Gegend pro
  Woche, lange rot (`tg_force_days`) immer; Nachbearbeitung `tg_post_min` pro Baustelle zählt zur Tageslänge (`tgSim` → `post`), Wartezeiten
  werden angerechnet (`postInWait`); Tag mit flexiblen Stopps beginnt immer zum Tagesbeginn;
  Toleranz: Tag ≤ `tg_day_tol` über `tg_day_hours`, Überzeit aller Tage zusammen ≤ `tg_week_tol` (`ok`/`weekOver` in `tgCompute`);
  `tg_day_start` = Beginn des ersten Audits (Abfahrt um die Fahrzeit früher, `tgSim`);
  Neue Baustellen (Status `new`) wie orange, sobald Personal (`tg_new_due`, bool, `urgRaw` in `tgCandidates`);
  Gleicher Ort (`tgLocKey`, Koordinaten 4 Stellen): gemeinsamer Rundgang, Dauer = `tgMinForCount`(Personen aller
  Einheiten), nur die Differenz pro weiterer Einheit (`sched[].joint`); Nachbearbeitung pro Einheit;
  Gelbe (Stufe 2, `tg_yellow_harvest`) nur zum Schluss im Umkreis (`harvest(d,true)`); Umweg-Bonus für grosse Baustellen
  (`tg_size_bonus`, `sizeBonus`); neue Gegend auch teilweise, wenn kein anderer freier Tag sie ganz aufnimmt (`mayOpen`);
  Reihenfolge `tgCompute`: harvest um Fixes → «über tg_force_days rot» (`isForce`) → pro Farbe Region, dann Rest → gelbe am Weg;
  Ausgleich verschiebt nur auf Tage, an denen die Baustelle rot/orange ist (`mayMove`). Einstellungen: `SETTINGS_ADV` = «Erweitert»;
  Hauptregion pro Auditor `auditorMeta[a].regionKm` + `regionPlace` (Umkreis um Ort, leer = Startadresse; `tgInRegion`/`tgRegionCenter`/`tgGeocodeRegion`): pro Farbe erst Region, dann Rest;
  Einmaliger Termin: Planung mit `p.time` 'HH:MM' (`planTimeMin`/`planTimeTag`, Planen-Formular `plan-time`, Popup `pop-time`)
  → fixe Uhrzeit im Tourguide (`fixT`, geht `fixVisit` vor);
  Fester Besuchstermin pro Baustelle `e.fixVisit={days:[0..4],time:'HH:MM'}` (`fvTime`/`fvDayOK`/`fvLabel`): nur an diesen
  Tagen vorgeschlagen, im Tag als fixe Uhrzeit (`_tgCalc.fixT`, `tgTm`); KW-Planung übernimmt den Wochentag;
  Baustellen-Znüni/-Mittag gelten auch für Baustellen-Audits MIT fixer Uhrzeit (`siteRules` in `tgSim`; Verschiebung zählt als «zu spät»);
  Termine (Rapporte, Beratungen) dürfen in der Pause liegen. Die eigene Mittagspause wird vor einem Fixtermin nur eingeschoben, wenn der Termin
  pünktlich bleibt, sonst entfällt sie und `sim.lunchConflict` zeigt es an (auch bei Terminen ohne Fahrt bzw. mit Fahrt vor dem Pausenfenster). Geplante Baustellen und Termine mit Ort (`ev.geo`) OHNE Kartenpunkt
  blockieren die Berechnung mit Meldung (verwaiste Planungen: nur Hinweis, `_tg.orphans`). Kandidaten: höchstens 59 Matrix-Punkte (`ORS_MAX_PAIRS`),
  Rest sichtbar als `_tg.unprocessed`. Ausgleich zwischen Tagen: feste Grenzen `MAX_STEPS`/`MAX_EVALS` statt Uhr (gleiche Daten → gleiche Planung).
  Znüni der Baustellen `tg_znueni_start`+`tg_znueni_dur`: kein Audit-Beginn; laufendes darf durch (`tg_znueni_through`, bool);
  Audit-Dauer bis `tg_audit_flex` kürzer statt in eine Pause zu laufen (`sched[].short`); Einstellung mit `bool:1` = Häkchen;
  Baustellen-Mittag `tg_lunch_start`…+`tg_lunch_dur` = nie ein Audit (`blocked` in `tgSim`); eigene Pause flexibel
  ± `tg_lunch_flex` (z.B. 11:45–12:45, dann Fahrt, Audit ab 13:00); Routen-Schlüssel: `setOrsKey`/`orsTestKey`
  Personal für GENAU die geplante KW (`tgPersonalState`/`persForKW`); fehlt die Liste noch: «vorläufig»
  ('prov', letzte Liste ≤2 Wochen alt + Woche davor auch Personal), Nachkontrolle nach dem Import
  (`checkPlansAfterImport`). Bauferien pro Abteilung in `deptMeta[d].bauferien` (`bauferienAt`,
  Admin → Abteilungen verwalten → 🏖) sperren Tourguide-Tage und markieren Planungen. Nie Werkhöfe,
  ohne Kartenpunkt → Liste `noGeo`, kein Audit-Beginn nach `tg_last_start`, «📞 wenig Personal»
  bis `pi_review_max`. «Pausiert bis» endet automatisch (`autoResumeExpired`, `pauseOverAt`)
- `13-personal` (manuell, Verlauf, Bauferien) und `14-personal-import` Personal-Import (JSON), Sammelbox, temporäre Mitarbeitende
  Kundendienst-Liste `deptMeta._piIgnore` (PSP exakt, `pspall` = PSP inkl. aller Unternummern, oder
  Stichwort, optional pro Einheit;
  `piIgnoreMatch`, Admin → Kundendienst-Liste): greift nur bei Einträgen OHNE passende Baustelle →
  Bucket `kundendienst` statt `unknown`. Sammelbox: `sammelboxClean()` (Doppelte zusammenführen)
  Erkannte Kundendienst-Einträge: `deptMeta._piKdSeen` (`piKdRecord` bei «Übernehmen», 8 Wochen)
  mit Verlauf `hist` (12 Wochen, `piKdHist`); «🔔 Audit prüfen» ab `kd_streak_weeks` Wochen am Stück
  mit Personal (`piKdStreak`/`piKdFlag`), Hinweis nach dem Import; aus der Sammelbox gemerkte sofort
  (`piKdFromBox` in `sammelboxClean`)
  Bestehende Baustelle → Kundendienst: Bearbeiten → «🔧 Ist Kundendienst» (`siteToKundendienst`, Admin)
  Personal-Übersicht (Admin): `deptMeta._piWeeks` [{kw,year,u:{quelle:[total,kd,temp,orte]},t,tempN}] pro Import
  (`piWeekRecord`, Teil-Importe ersetzen nur ihre Einheiten), Anzeige `openPersonalWeeks`/`piWeekRows`
  (ältere Wochen rückwirkend aus `personalHistory`). Temporäre = separate Liste, nicht in den
  Personenzahlen der Einträge → im Total dazugezählt (`total` = `own` + `tempN`)
  «Kein Audit» `e.noAudit` (Status `noaudit`, Bearbeiten-Häkchen `f-noaudit`; NICHT dasselbe wie «dauerhaft ausgeschlossen» im Import =
  `excludeFromPersonalReview` + pausiert; v3.25 hatte das fälschlich umgewandelt, `pauseTrack` macht es rückgängig): läuft, Personal wird erfasst (Import-Bucket `excluded`), keine Ampel, nie Tourguide/auto-inaktiv
  Pause → inaktiv: `e.pausedAt` (automatisch in `pauseTrack` beim Speichern), nach `pause_to_inactive` Tagen ohne
  «pausiert bis» inaktiv (`autoInactivateLongPaused` in `autoResumeExpired`); `markInactive` setzt `inactiveAt`/`inactiveReason`/
  `extDone`; Admin → «Inaktiv gesetzt (Audit-App)» (`openInactList`, PSP kopieren, abhaken)
  Gleiche Baustelle auf mehreren Listen in getrennten Importen (z.B. Olten TB + EB): `personalHistory[].src={quelle:anzahl}`,
  Import ersetzt nur seine Listen, count = Summe (`recordPersonal`, `piOtherSrc`); stand sie in der KW/Vorwoche auf einer
  fehlenden Liste → nicht pausieren/nicht «fehlt» (`piWaitOther`, `item.waitOther`)
  Import-Vorschau: ausklappbare Übersicht aller erkannten Baustellen (Personal Vorwoche → Import-KW, ±, «Was passiert»;
  folgt den Häkchen; zeigt auch, aus welchen Listen eine Zahl kommt: `piSourcesHTML`) `piRenderOverview`/`piOverviewRows`/`piPrevKW`, oben in `#pi-groups`
  Doppelte Zeilen werden nur innerhalb EINER Liste zusammengefasst (gleiche Baustelle auf zwei Listen = addieren)
  Einsatzliste (Quelle) → Abteilung: `piQuelleDept` = Zuordnung von Hand (`deptMeta._quelleMap`), sonst `autoMapQuelle` (Name gleich/enthalten,
  seit v3.68 auch tolerant bei Schreibweise: nur Buchstaben, doppelte wie einfache – «Läderach» ↔ Abteilung «Läderrach Weibel AG»)
  Zuordnung Listenzeile → Baustelle `piMatchBaustelle`: PSP, dann Alias, dann ähnlicher Name – Namens-Treffer nie bei anderer PSP (`pspConflict`)
  Einordnung in Eimer: `piClassify` (auch nach manuellem «Zuordnen» in `piResolveUnknown`: Zeile wird mit einer schon vorhandenen
  Zeile derselben Baustelle zusammengefasst, sonst landet sie in zwei Eimern); Häkchen der Vorschau bleiben beim Neuzeichnen
  erhalten (`_piPending.ticks`)
  Temporäre: «Nur offene anzeigen» (`ap_tw_open`), «📋 Nächste offene kopieren» (`twCopyNext`); Admin-Menü oben Gruppe «Häufig» (Import, Temporäre, Sammelbox)
  Temporäre Mitarbeitende: «kopiert»-Haken pro Personal-Nr für den laufenden Monat (`deptMeta._twCopied`, `twCopied`/`copyTempPnr`),
  bleibt über Importe erhalten, im neuen Monat wieder offen
  «+ Neue Baustelle» aus Import/Sammelbox/Kundendienst: Personal wird beim Speichern übernommen
  (`piNewSitePending` → `window._newSitePersonal` → `piApplyNewSite` in `saveEntry`); `sbAssign` ebenfalls
- Admin-Menü (`#more-m`) in Gruppen (Stammdaten, Einsatzlisten & Personal, Auswertung & Protokoll, System, Sicherung, Gefahrenzone).
  Löschen/Ersetzen für alle (Alles zurücksetzen, Alle Personen, Backup laden, Stand wiederherstellen) verlangt
  das Anmelde-Passwort nochmals: `askAdminPw(was)` (prüft mit eigenem Supabase-Client, Sitzung bleibt)
  Änderungsprotokoll: `mgDescribe` (js/merge.js) liefert pro Änderung Zeilen mit alt → neu und Eintragsnamen (`  + / ~ / −`);
  Anzeige `openAuditLog` mit Filter (Person, Datum, Text)
  Einsatzlisten-Kontrolle (`ekState`, `openEinsatzCheck`): pro Einheit (Quelle in `deptMeta._piWeeks`) Import ja/nein für KW-3…+1 (von Hand erfasstes Personal der Abteilung zählt als «manuell» geliefert);
  Badge am Admin-Knopf + Hinweis beim Start (`ekRemind`), wenn die aktuelle KW fehlt
  Personen-Audit: `paInfoHTML(p,{edit,compact})` zeigt Name, Abteilung, Baustelle, Adresse, PSP, Notiz und Spezialität; fehlt die
  Spezialität, direkt wählbar (`setPersonSpez`, `PERSON_SPEZ`) – Handy-Karten, KW-Planung, Popups, Liste
- Nutzung & Arbeitsablauf (anonym, Admin → «Nutzung & Arbeitsablauf», `openUsage`): Klick-Zähler über `onclick`/`onchange`
  (feste Ereignisnamen: Text-Argument nur bei Funktionen in `USAGE_ARG_FN` und nur als kurzer Code, keine Bildschirm-Beschriftung als Label;
  Tageszeit `h` seit v3.57 nicht mehr erfasst; seit v3.64 keine Gerätekennung mehr: nur Gesamtzahlen `deptMeta._usage.all`, alte `dev`-Werte zählen mit)
  (`usageKeyOf`, Schlüssel = Funktionsname[:erstes Text-Argument]) + Arbeitsschritte `usageWF('plan:panel'|…, label, planDatum)`
  mit Wochentag/Vorlauf, gespeichert alle 5 min (`usageFlush`)
- `15-sync` Supabase-Verbindung (`sbFetch`, `sbInit`)
- `15-sync` Sync (`SB_FIELDS`, `sbPush`, `sbPull`, `sbMergeRemote`, Speicher-Status)
- `16-admin-protokoll` Admin: Anleitung & SQL, Änderungsprotokoll, Verlauf & Wiederherstellen
- `17-export-hilfen` Excel-Export, Jahresübersicht `renderXL` (Jahr aus `#xl-year` als ISO-Wochenjahr, 52/53 Wochen; massgebend ist das Datum, alte
  Audit-Einträge ohne Datum bleiben gespeichert, werden aber keinem Jahr zugeordnet und in der Kopfzeile gezählt), Übersichtstabelle, ICS-Export, Adress-Suche (swisstopo), Formular-Hilfen
- `18-nutzung-start` Nutzung & Arbeitsablauf, `renderAll()`, Initialisierung (`DOMContentLoaded`)
- Weitere: `03-planen` (Planen-Modus, Mehrfachplanung, Auswahllisten), `08-menue-dialoge` (Admin-Menü, Druck, Bearbeiten-Fenster `saveEntry`, Anleitung)

## Kalenderwochen

KW-Nummern sind in der App **fortlaufend**, bezogen auf das aktuelle ISO-Jahr (53/54 = KW 1/2 des
nächsten Jahres, 0 = letzte KW des Vorjahres). `kwToDate(kw)` rechnet das richtig um. Für Anzeige
und Speichern: `kwNum(kw)` (echte KW), `kwYear(kw)`, `kwLabel(kw)` (mit Jahr, wenn nicht das
aktuelle), `kwIdx(datum)` (Datum → fortlaufende KW), `kwFromInput(n)` (eingetippte KW). Nie
KW-Nummern auf 1–52 begrenzen oder mit `dateToKW()` vergleichen, ohne das Jahr zu beachten.

## Daten und Speicherung

- Zentrale Variablen: `data` (Baustellen), `plans`, `auditors`, `ferien`,
  `ferienWunsch`, `personAudits`, `persons`, `beratPlan`, `rapporte`, `tlog` (Verlauf),
  `auditorMeta`, `auditorColors`, `customDepts`/`deptMeta`.
- Lokal: localStorage als Kopie für den schnellen Start (`saveLocal()`), Hauptschlüssel
  `anliker_v4` (`SK`) plus weitere `anliker_*`-Keys (`LOCAL_DATA_KEYS`). Beim Abmelden
  werden sie gelöscht; nach dem Login gilt immer der Server-Stand.
- Team-Sync: Supabase-Tabelle `audit_state`, **eine einzige Zeile `id=1`**, jede
  Datenliste als JSON-Text in einer eigenen Spalte (Liste der Felder: `SB_FIELDS`).
- Unbestätigte lokale Änderungen: `anliker_sb_sync` = {at (Server-Stand), url, user, pending} (`sbSyncMark` in `save()`/`saveNow()`,
  nach erfolgreichem Speichern/Abgleich). Beim ersten Abgleich nach einem Neustart bleiben sie erhalten, wenn der Server noch auf
  demselben Stand ist; sonst gilt der Server-Stand und die lokale Kopie kann als Datei gesichert werden (`sbMergeRemote`).
  `sbPush` sendet einen Schnappschuss (`mgClone`) – was während der Anfrage dazukommt, bleibt offen.
  Nach dem Schreiben gilt die ANTWORT des Servers als Basis (`sbAcceptWritten`): vom Admin-Schutz verworfene Felder werden lokal
  zurückgenommen (3-Wege, Hinweis), Protokoll nur mit Gespeichertem. `saveLocal`-Fehler (Speicher voll) → `sbLocalErr`; Anzeige trennt
  «Im Team gespeichert ✓» / «💾 Nur auf diesem Gerät» / «⚠ Speichern fehlgeschlagen» (antippen = Sicherungsdatei `sbRescueDownload`);
  Abmelden mit offenen Änderungen (auch offline, auch bei vollem Speicher: `sbPendingMem`) bietet die Sicherungsdatei an.
  Ersetzt der Server-Stand eine lokale Kopie, bleibt sie in `anliker_lost_copy` (`sbKeepLostCopy`/`sbOfferLostCopy`), bis sie
  heruntergeladen oder ausdrücklich verworfen wurde – auch nach Neuladen. Seit v3.66 eine LISTE von Kopien (je id, Datenbank, Konto;
  `sbLostCopies` nur bei positiv passendem Konto, `sbDropLostCopy(id)` nur die gewählte; Abmelden bietet sie an). Wird sie VOR dem
  Überschreiben gesichert; passt sie nicht in den Speicher, bleibt die alte lokale Kopie samt Merker (`_sbHoldLocal`: `saveLocal`/`sbSyncMark`
  schreiben nicht) bis Download/Verwerfen. Offene Arbeit ohne bekannten Server-Stand (`at=null`) gilt nie als verwerfbar.
  Rettungsabfrage `sbLostWorth`: Merker enthält `fields`, `ids` (geänderte Einträge pro Liste) und `rev` (Version der lokalen Kopie,
  `anliker_local_rev`); passt `rev` nicht, werden alle Listen verglichen; bei id-Listen zählen nur eigene Einträge, nicht fremde Zusätze.
  Seit v3.67 bleibt der Merker immer genau: `saveLocal` trägt bei offenen Änderungen `fields`/`ids`/`rev` sofort nach, `sbSyncMark(true)` ohne Angabe
  behält die passende Angabe oder bestimmt sie neu (sonst sahen fremde Server-Änderungen nach einem Neustart wie verlorene eigene Arbeit aus);
  `t` = Zeit der ältesten offenen Änderung (Anzeige «Stand …»).
  Verzögertes `save()` wird beim Verlassen/Hintergrund sofort lokal gesichert (`sbFlushLocal`).
  Spalte mit SQL-NULL = feldgerechter Leerwert (`sbEmptyOf`, in `sbParseRow` für Abruf UND Schreibantwort); Ausnahme: Spalte fehlte beim
  letzten Mal (Merker `miss`) → lokale Daten werden weitergeführt. `mgEq` vergleicht nach Inhalt (`mgCanon`, Schlüssel-Reihenfolge
  egal), weil der Admin-Schutz `deptMeta` über jsonb umsortiert. Spalte mit NULL ≠ fehlende Spalte (`sbAcceptWritten`); verworfene
  Ferien-Bewilligung holt den Wunsch zurück; `confirmWunsch` prüft die Admin-Rolle frisch (`rpc/is_app_admin`). Startadresse `audit_start` gehört `audit_start_owner`
  (`startAddr()`), andere Benutzer auf demselben Gerät sehen/nutzen sie nicht.
- Speichern mit Konflikterkennung: Geschrieben wird nur, wenn `updated_at` noch dem
  zuletzt gelesenen Stand (`sbBase`) entspricht. Sonst wird der Server-Stand geholt, mit
  den eigenen Änderungen zusammengeführt (`js/merge.js`, 3-Wege-Merge nach `id`) und
  erneut gespeichert. Abgleich alle 30 s (zuerst nur `updated_at`).
- Neue Datenfelder: Eintrag in `SB_FIELDS` (mit `opt:1`) + neue Spalte in Supabase
  (in `supabase/setup.sql` als `add column if not exists` ergänzen). Fehlende Spalten erkennt die
  App beim Lesen (`sbMissingCols`), schreibt ohne sie und warnt (Admin-Toast, Anleitung, Sammelbox,
  Abmelden) – diese Daten liegen dann nur lokal.
- Weitere Tabellen (aus `supabase/setup.sql`): `app_admins` + Funktion `is_app_admin()`,
  `audit_state_history` (automatischer Verlauf per Trigger), `audit_log`
  (Änderungsprotokoll, von der App nach jedem Speichern geschrieben), `presence`.
- Admin-Schutz in der Datenbank (optional, `supabase/admin-schutz.sql` + Selbsttest `admin-schutz-selbsttest.sql`): Trigger
  `audit_state_guard_trg` verwirft bei Nicht-Admins Änderungen an ferien, auditors, auditorColors, ghostAudits, orsKey, auditTarget,
  deptMeta (ausser `_usage`) und Massenlöschungen (>10 Baustellen/Personen) – blockiert nie, verwirft nur. Neue Admin-Bereiche dort ergänzen.
- Admin-Vorgänge «ganz oder gar nicht» (optional, `supabase/admin-funktionen.sql` + Selbsttest `admin-funktionen-selbsttest.sql`, ab v3.66):
  `app_restore_backup(p)` (Backup laden) und `app_approve_wish(wish,fer,who)` (Wunschferien bewilligen) prüfen `is_app_admin()` und
  schreiben in EINER Transaktion; Fehlercodes `AP_NOT_ADMIN`/`AP_WISH_GONE`/`AP_WISH_CHANGED`. App: `sbLock`/`sbRpcRow`/`sbUnlock`
  (Sync angehalten, Antwortzeile via `sbMergeRemote`); fehlt die Funktion (404/PGRST202) → bisheriger Weg (Rückfall).
  Neue Spalten auch dort in der Funktion `app_restore_backup` ergänzen.
- RLS ist auf allen Tabellen aktiv; Zugriff nur für angemeldete Benutzer, Verlauf und
  Protokoll nur für Admins. Löschen der Zeile `audit_state` ist nicht erlaubt.

## Sicherheit

- Rollen: Voll-Admin = `ADMIN_EMAILS` im Code oder Tabelle `app_admins` (Funktion
  `is_app_admin()`). Nur diese Prüfung zählt; `auditorMeta[..].fullAdmin` wird ignoriert,
  weil alle angemeldeten Benutzer die Auditor-Angaben ändern können.
  Sekundär-Admin (`secondaryAdmin`, nur Statistik-Anzeige) wird im Planer vergeben.
- Texte aus Datenbank, Dateien, Login-Namen, Präsenz und Adress-Suche laufen durch
  `mgSafe()` (js/merge.js): spitze Klammern, Anführungszeichen, Apostroph, Backtick und
  Backslash werden durch harmlose, ähnlich aussehende Zeichen ersetzt. Grund: Die App baut HTML mit Template-Strings und `innerHTML`.
  Neue Datenquellen ebenfalls durch `mgSafe()` schicken (bei HTML-Ausgabe sonst `escH()`).
- Selbst-Registrierung in Supabase muss ausgeschaltet bleiben (Authentication →
  Sign In / Providers).

## Vorsicht

- Datenformat nicht brechen: Bestehende Daten in localStorage und Supabase müssen nach
  einer Änderung weiterhin geladen werden können. Felder nicht umbenennen oder entfernen.
- Admin-Funktionen wie «Alles zurücksetzen» oder «Alle Personen löschen» wirken über
  den Sync auf alle Nutzer (Wiederherstellung über Admin → Verlauf & Wiederherstellen).
- Excel wird nur noch exportiert, nicht mehr importiert (Import wurde entfernt).
- Die App muss auf Desktop und auf dem Handy (Mobile-Ansicht) funktionieren.
