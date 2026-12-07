# Anliker Audit Planer

Web-App (PWA) zur Planung und Überwachung von Baustellen-Audits, Personen-Audits, Beratungen, Rapporten und Ferien der Auditoren.
Oberfläche: Deutsch (Schweiz). Reines HTML/CSS/JavaScript, **kein Build-Schritt, kein npm**. Daten: Browser-localStorage und Supabase (Team-Sync).

> **`main` ist live.** Alles, was auf `main` landet, sehen die Nutzer sofort (GitHub Pages unter `/auditplaner/`). Änderungen immer auf einem Branch machen und per Pull Request übernehmen.

## Lokal einrichten (Windows)

Einmalig installieren:
1. **Git für Windows** – https://git-scm.com/download/win (Standardeinstellungen genügen; `.gitattributes` sorgt für die richtigen Zeilenenden).
2. **Visual Studio Code** – https://code.visualstudio.com/
3. **Node.js (LTS)** – https://nodejs.org/ (für den lokalen Webserver und die Tests).

Ordner anlegen (in einem Terminal, z.B. PowerShell):
```
cd C:\Projekte            # Zielordner nach Wahl, muss existieren
git clone https://github.com/knosli/auditplaner.git
cd auditplaner
code .
```
Beim ersten `git clone`/`git push` fragt Git nach der GitHub-Anmeldung (Browser-Fenster). Der Ordner `auditplaner` ist danach dein Arbeitsordner.

Beim ersten Öffnen in VS Code «Empfohlene Erweiterungen installieren» bestätigen (Live Server, EditorConfig, Codex, Claude Code).

## App starten

- **Doppelklick auf `start-lokal.bat`** – startet den Webserver und öffnet http://localhost:8080/ , oder
- in VS Code: `Strg+Shift+P` → «Tasks: Run Task» → **App lokal starten (Port 8080)**, oder
- Rechtsklick auf `index.html` → «Open with Live Server».

Nach Änderungen im Browser mit `Strg+F5` neu laden.

### Wichtig: die lokale App spricht mit der echten Datenbank
Die App ist fest mit dem produktiven Supabase-Projekt verbunden (`SB_DEFAULT_URL` in `js/app/15-sync.js`). Wer sich lokal anmeldet, liest und **schreibt die echten Teamdaten**.
- Zum Ausprobieren nichts Wichtiges ändern oder löschen; Wiederherstellung über Admin → «Verlauf & Wiederherstellen».
- Für gefahrloses Testen ein **eigenes Supabase-Testprojekt** anlegen (Skript `supabase/setup.sql`) und es in der App unter Admin → «Supabase einrichten» eintragen. Die Angabe gilt nur für diesen Browser.
- Nie echte Daten (Backups `anliker_backup_*.json`, Einsatzlisten, Personal-Importe) ins Repository legen – `.gitignore` blockiert die üblichen Dateien.

## Tests

- Zusammenführung (muss grün sein): `node tests/merge.test.js` (in VS Code: Task «Tests: Zusammenführung»).
- Syntax: Task «Syntax prüfen» oder `node tools/check-syntax.js`.
- Optional, nur bei Änderungen an Tourguide/Handy-Route: Browser-Tests in `tests/tourguide/` (brauchen Playwright: einmalig `npm install --no-save playwright` und `npx playwright install chromium`; dann Webserver starten und z.B. `node tests/tourguide/sim.test.js`).
- Vor jedem Pull Request: App in Desktop- und Handy-Breite laden und in der Konsole prüfen, dass keine JavaScript-Fehler auftreten.

## Arbeitsablauf

1. Neuen Branch anlegen (VS Code: unten links Branch-Name → «Create new branch»).
2. Ändern, testen.
3. **Version erhöhen** – überall in `index.html`: Header (`title="Version"`) und alle `?v=`-Links (`css/style.css`, `js/merge.js`, `js/app/*.js`).
4. Committen, pushen, auf GitHub einen Pull Request öffnen. Erst nach Prüfung auf `main` zusammenführen.

## Mit KI-Werkzeugen arbeiten

- **Codex** (VS Code-Erweiterung oder CLI) liest `AGENTS.md` mit den Projektregeln und der Review-Checkliste.
- **Claude Code** liest `CLAUDE.md` (ausführliche Funktionslandkarte von `js/app/`).
- Beide Dateien beschreiben dieselben Regeln. Wird eine Regel geändert, bitte beide anpassen.

## Ordnerübersicht

| Pfad | Inhalt |
|---|---|
| `index.html` | HTML-Gerüst: Header, Tabs, Ansichten, Modals |
| `js/app/01-…18-*.js` | gesamte Logik, nach Themen aufgeteilt (klassische Scripts, globale Funktionen; Reihenfolge in `index.html`) |
| `js/merge.js` | Zusammenführen gleichzeitiger Änderungen (reine Funktionen, getestet) |
| `css/style.css` | Styles inkl. Dark Mode |
| `supabase/setup.sql` | einmalige Datenbank-Einrichtung |
| `vendor/` | feste Kopien der Bibliotheken (nicht ändern) |
| `tests/` | `merge.test.js` und optionale Browser-Tests (`tests/tourguide/`) |
| `tools/dev-server.js`, `start-lokal.bat` | lokaler Webserver |
| `.github/workflows/`, `deploy/`, `TESTUMGEBUNG.md`, `DEPLOY_INFOMANIAK.md` | Test-Kopie (GitHub Pages) und optionale Auslieferung auf Infomaniak |
| `TOURGUIDE_AENDERUNGEN.md` | Änderungsbericht zu Tourguide und Handy-Navigation |

Der **Einsatzlisten-Konverter** gehört nach `tools/Einsatzlisten_Konverter.html` (eigenständige HTML-Datei, läuft im Browser, keine Verbindung zum Planer, wird nicht mit der App ausgeliefert).

## Auslieferung

Live: `main` → https://knosli.github.io/auditplaner/ (GitHub Pages). Test: `test` → https://knosli.github.io/auditplaner-test/ mit eigener Test-Datenbank, siehe `TESTUMGEBUNG.md`.

Optional, nicht eingerichtet: `DEPLOY_INFOMANIAK.md`: Branch `test` → Testadresse (eigene Test-Datenbank), Branch `main` → Live-Subdomain; ein GitHub-Workflow lädt die App per SFTP hoch. GitHub Pages läuft parallel weiter.
