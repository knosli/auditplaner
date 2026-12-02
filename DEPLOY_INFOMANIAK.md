# Auslieferung auf Infomaniak (Subdomain)

Die App besteht nur aus Dateien (HTML, JavaScript, CSS). Infomaniak liefert sie aus, die **Daten bleiben in Supabase**.
Ablauf: Merge auf `main` → GitHub-Workflow `.github/workflows/deploy-infomaniak.yml` baut einen Ordner mit nur den App-Dateien
und lädt ihn per SFTP hoch. GitHub Pages (`…/auditplaner/`) läuft parallel weiter, solange du es nicht abschaltest.

## Einmalig einrichten

**1. Subdomain und Zertifikat (Infomaniak Manager)**
- Webhosting → deine Site → «Domains» → Subdomain hinzufügen, z.B. `audit.deinefirma.ch`, mit **eigenem Zielordner** (z.B. `/sites/audit.deinefirma.ch`).
- Unter «SSL-Zertifikate» das kostenlose Let's-Encrypt-Zertifikat für diese Subdomain aktivieren (HTTPS ist für die PWA Pflicht).

**2. SFTP-Zugang**
- Webhosting → «FTP/SSH-Benutzer» → Benutzer anlegen (oder den Hauptbenutzer verwenden). Notiere **Server** (z.B. `xyz.ftp.infomaniak.com`), **Benutzer**, **Passwort** und den **Pfad** des Zielordners.
- Am besten einen eigenen Benutzer, der nur auf den Zielordner der Subdomain zugreifen darf.

**3. Fingerabdruck des Servers (verhindert, dass jemand den Upload umleitet)**
- In PowerShell auf deinem PC: `ssh-keyscan -t ed25519 DEIN-SERVER` (Server wie oben). Die ausgegebene Zeile, die mit dem Servernamen beginnt und `ssh-ed25519 …` enthält, kopieren.

**4. Geheimnisse in GitHub eintragen** (Repository → Settings → Secrets and variables → Actions → «New repository secret»)

| Name | Inhalt |
|---|---|
| `INFOMANIAK_HOST` | Server, z.B. `xyz.ftp.infomaniak.com` |
| `INFOMANIAK_USER` | Benutzername |
| `INFOMANIAK_PASSWORD` | Passwort |
| `INFOMANIAK_PATH` | Zielordner auf dem Server, z.B. `/sites/audit.deinefirma.ch` (nicht `/`) |
| `INFOMANIAK_KNOWN_HOSTS` | die Zeile aus Schritt 3 |

**5. Erster Lauf:** GitHub → Reiter «Actions» → «Deploy nach Infomaniak» → «Run workflow». Danach `https://audit.deinefirma.ch/` öffnen.

## Prüfen nach dem ersten Upload
- App lädt, Version oben im Header stimmt, keine Fehler in der Konsole (F12).
- Anmelden geht; Admin → «Anleitung & SQL» zeigt das Skript (lädt `supabase/setup.sql`).
- Handy: Seite zum Startbildschirm hinzufügen und neu anmelden.
- Bei **Supabase** unter Authentication → URL Configuration prüfen, ob die neue Adresse als «Site URL» bzw. «Redirect URL» erlaubt werden muss (nur nötig, wenn dort Einschränkungen eingetragen sind).

## Wichtig zu wissen
- **Neue Adresse = neue Installation:** Nutzer müssen die App auf der neuen Adresse neu zum Startbildschirm hinzufügen und sich neu anmelden. Die Daten bleiben erhalten (Supabase), lokale Browserdaten gelten aber pro Adresse.
- Der Workflow ändert in der hochgeladenen Kopie `manifest.json` (`/auditplaner/` → `/`). Im Repository bleibt `/auditplaner/` für GitHub Pages.
- Hochgeladen wird nur die App (`index.html`, `css/`, `js/`, `vendor/`, Icons, `manifest.json`, `sw.js`, `supabase/setup.sql`, `.htaccess`). Tests, Werkzeuge und Dokumentation bleiben draussen.
- **Aufräumen:** Gelöschte Dateien bleiben vorerst auf dem Server liegen (der Upload ergänzt nur). Wenn der Zielordner nur diese App enthält, kann im Workflow bei `mirror -R` die Option `--delete` ergänzt werden.
- Ohne die Geheimnisse überspringt der Workflow den Upload und bleibt grün.
- Der Upload-Schritt wurde nicht gegen einen echten Infomaniak-Server getestet. Der erste Lauf ist der Test; schlägt er fehl, steht der Grund im «Actions»-Protokoll.
