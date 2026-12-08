# Hinweise für KI-Werkzeuge (Codex u.a.) – Anliker Audit Planer

Ausführliche Funktionslandkarte: `CLAUDE.md`. Einrichtung und Ablauf: `README.md`. Diese Datei fasst die verbindlichen Regeln zusammen.

## Projekt
Web-App (PWA) für Baustellen-Audits. Reines HTML/CSS/JavaScript, **kein Build, kein npm, keine Frameworks**. `js/app/01-…18-*.js` (bis v3.46 eine einzige Datei `js/app.js`) sind klassische Scripts
(kein Modul), alle Funktionen sind global, das HTML ruft sie über `onclick="…"` auf. Oberfläche: **Deutsch (Schweiz)** (Rappen, «ss» statt «ß»).
Daten: Browser-localStorage + Supabase (eine Zeile `audit_state`, 3-Wege-Merge in `js/merge.js`).

## Regeln (verbindlich)
- **`main` ist live.** Nie direkt auf `main` arbeiten; Branch + Pull Request.
- **Version erhöhen** bei jeder App-Änderung, überall in `index.html`: Header (`title="Version"`) und `?v=` an `css/style.css`, `js/merge.js` und allen `js/app/*.js`.
- **Datenformat nicht brechen:** bestehende Daten in localStorage/Supabase müssen weiter laden; Felder nicht umbenennen oder entfernen. Neue Felder in `SB_FIELDS` (`opt:1`) und in `supabase/setup.sql` (`add column if not exists`).
- **Keine Browser-Dialoge** (`alert`/`confirm`/`prompt`): `askConfirm()`, `askText()`, `uiDialog()`; beim Löschen einzelner Einträge `undoPoint()`.
- **HTML-Ausgabe schützen:** dynamische Texte mit `escH()`; Texte aus Datenbank/Dateien/Login/Adress-Suche durch `mgSafe()` (js/merge.js).
- **KW-Nummern** sind fortlaufend (53 = KW 1 des Folgejahres): `kwNum`, `kwYear`, `kwLabel`, `kwIdx`, `kwToDate` nutzen; nie auf 1–52 begrenzen.
- **Zeit-/Datumsrechnung** mit Kalendertagen (`setDate`), nicht mit `86400000` ms (Sommer-/Winterzeit).
- `vendor/` nicht ändern (feste Kopien). Keine CDN-Bibliotheken ergänzen (nur Tabler Icons/Inter-Schrift kommen von aussen).
- Keine echten Daten (Personal, Kunden, Backups, Einsatzlisten, Schlüssel) ins Repository oder in Logs/Tests.
- Änderungen klein halten; **keine Formatierungs- oder Umbenennungsrunden** über ganze Dateien (die App-Dateien haben sehr lange Zeilen; Diffs müssen lesbar bleiben).
- Die App muss auf Desktop **und** auf dem Handy (Mobile-Ansicht) funktionieren.

## Prüfen
- `node tests/merge.test.js` muss grün sein; `node tools/check-syntax.js`. Code auf oberster Ebene (läuft beim Laden) darf nur Funktionen/Variablen aus derselben oder einer früheren Datei in `js/app/` benutzen (Reihenfolge in `index.html`).
- Lokal starten: `node tools/dev-server.js` → http://localhost:8080/ ; Konsole darf keine JavaScript-Fehler zeigen (Desktop- und Handy-Breite).
- Bei Tourguide/Handy-Route: Browser-Tests `tests/tourguide/*.test.js` (Playwright, optional).
- Die lokale App ist mit der **echten Datenbank** verbunden: beim Testen nichts Wichtiges schreiben.

## Review-Schwerpunkte (bitte aktiv prüfen)
1. **Datenverlust/Datenformat:** Wird ein gespeichertes Feld umbenannt, entfernt oder anders interpretiert? Laden alte Daten noch?
2. **Sync/Merge:** Neue Datenfelder in `SB_FIELDS`? Verhalten bei gleichzeitiger Änderung (3-Wege-Merge)? Löschungen wirken auf alle Nutzer.
3. **Sicherheit:** unescapte Daten in `innerHTML`/`onclick`-Strings, neue Datenquellen ohne `mgSafe()`, Rollenprüfung (Admin nur über `ADMIN_EMAILS`/`app_admins`).
4. **Zeit und Kalender:** KW-Wechsel am Jahresende, Sommerzeit, Zeitzonen, `parseDate` statt `new Date(string)`.
5. **Tourguide/Route:** Fixtermine, Pausenregeln, Fehlerfälle (kein Netz, ORS-Limit, fehlende Koordinaten), Stabilität (gleiche Daten → gleiches Ergebnis).
6. **Handy:** Layout unter 1024 px darf nicht breiter als der Bildschirm sein; Bedienung per Touch.
7. **Regeln oben** (Version erhöht? Dialoge? Texte auf Deutsch (Schweiz)?).

Befunde bitte mit Datei und Funktionsname, einem konkreten Beispiel (Eingabe → falsches Ergebnis) und einem Vorschlag für die Korrektur melden; Vermutungen als solche kennzeichnen.

## Arbeitsablauf: Test vor Live

- Entwickelt wird in Visual Studio Code auf einem eigenen Branch, nie direkt auf `main`.
- Zum Ausprobieren: Branch auf `test` zusammenführen und pushen. Der Workflow `.github/workflows/deploy-test.yml`
  legt dann eine Test-Kopie nach https://knosli.github.io/auditplaner-test/ (Repository `knosli/auditplaner-test`; eigene Test-Datenbank,
  Titel «TEST», eigener Browser-Speicher `deploy/test-head.html`, weil Live und Test dieselbe Adresse knosli.github.io teilen).
  Die Live-Datenbank darf in der Test-Kopie nie vorkommen.
- Erst nach erfolgreichem Test Pull Request nach `main` (= live). Nie ohne ausdrückliche Zustimmung des Nutzers mergen.
- Einrichtung und Anleitung für Nicht-Fachleute: `TESTUMGEBUNG.md` (Infomaniak = optional, nicht eingerichtet: `DEPLOY_INFOMANIAK.md`). Der Nutzer ist kein Entwickler: Schritte einfach und genau erklären.
- Der Einsatzlisten-Konverter liegt **nur lokal** in `Einsatzlisten/Einsatzlisten_Konverter/` (Entscheid Nutzer 2026-12-08: nie ins Repository/GitHub, per `.gitignore` ausgeschlossen; keine Verbindung zum Planer). Anleitung, Regeln und Tests dort im `README.md`, Test `node Einsatzlisten/Einsatzlisten_Konverter/tests/vergleich.js`. Die Bezeichnungen der Einheiten sind im Planer die «Quelle» → nicht umbenennen.
