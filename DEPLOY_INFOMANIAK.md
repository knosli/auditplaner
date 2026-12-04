# Infomaniak: Test- und Live-Umgebung (Schritt für Schritt)

> **Stand 4.12.2026: nicht eingerichtet, optional.** Das Gratis-Hosting (Starter, 1 Website, 10 MB) reicht dafür nicht.
> Die Testumgebung läuft stattdessen auf GitHub Pages: siehe `TESTUMGEBUNG.md`. Teil A (Test-Datenbank) ist erledigt und wird dort weiterverwendet.

**Sicherheitsregel:** Die laufende App (GitHub Pages, `main`) wird durch nichts hier verändert, solange du den Pull Request
nicht mergst. Alles unten läuft zuerst über die **Testumgebung** mit einer **eigenen Test-Datenbank**. Echte Daten werden nie berührt.

## Das Prinzip

| | Branch | Adresse (Beispiel) | Datenbank |
|---|---|---|---|
| **Live heute** | `main` | GitHub Pages `…/auditplaner/` | Live-Supabase |
| **Test** (neu) | `test` | `test.deinefirma.ch` | **eigenes Test-Supabase** (leer / Testdaten) |
| **Live später** (neu) | `main` | `audit.deinefirma.ch` | Live-Supabase |

Arbeitsweise künftig: in VS Code auf einem Branch ändern → auf `test` hochladen → auf der Testadresse ausprobieren
→ erst wenn alles gut ist per Pull Request nach `main` (= live).
Die Test-Kopie bekommt beim Hochladen automatisch die Test-Datenbank, den Titel «TEST» und `robots.txt` (nicht in Suchmaschinen).
Im Code der App ändert sich dafür nichts.

---

## Teil A – Test-Datenbank bei Supabase (ca. 15 Min.)

1. Auf **supabase.com** einloggen (gleiches Konto wie für die Live-App) → **New project**.
   Name z.B. `auditplaner-test`, Passwort frei wählen (notieren), Region wie beim Live-Projekt. Warten, bis das Projekt bereit ist.
2. Links **SQL Editor** → **New query**. Den **ganzen Inhalt** der Datei `supabase/test-grundtabellen.sql` einfügen → **Run**. («Success» erscheint.)
3. Wieder **New query**: den ganzen Inhalt von `supabase/setup.sql` einfügen → **Run**.
4. **Authentication → Sign In / Providers**: «Allow new users to sign up» **ausschalten**.
5. **Authentication → Users → Add user → Create new user**: E-Mail und Passwort eingeben, **«Auto Confirm User» anhaken**.
   Für Admin-Funktionen im Test die Admin-Adresse aus der App verwenden (steht im Code unter `ADMIN_EMAILS`) – es ist ein Test-Projekt, die Adresse muss dafür nicht echt erreichbar sein.
   Weitere Test-Benutzer genauso anlegen.
6. **Project Settings → API** (oder «API Keys»): zwei Werte notieren:
   - **Project URL** (`https://xxxx.supabase.co`)
   - **Publishable key** (beginnt mit `sb_publishable_…`; alternativ der «anon public»-Key). Niemals den «secret»/«service_role»-Key verwenden!

## Teil B – Infomaniak (ca. 20 Min.)

(Die Menünamen im Infomaniak-Manager ändern sich gelegentlich; sinngemäss suchen.)

1. **Subdomain für den Test**: Manager → dein **Web-Hosting** → **Domains / Sites** → Subdomain hinzufügen, z.B. `test.deinefirma.ch`.
   Sie bekommt einen **eigenen Ordner** (z.B. `/sites/test.deinefirma.ch`) – Pfad notieren.
2. **SSL-Zertifikat** für diese Subdomain aktivieren (kostenloses «Let's Encrypt»). Ohne HTTPS funktioniert die App nicht als Handy-App.
3. **SFTP-Zugang**: Web-Hosting → **FTP/SSH-Benutzer** → Benutzer erstellen (SSH/SFTP aktiv). Notieren: **Server** (z.B. `abc123.ftp.infomaniak.com`),
   **Benutzername**, **Passwort**. Falls nur der Haupt-Benutzer geht, diesen nehmen.
4. **Fingerabdruck des Servers holen** (Schutz gegen Umleitung):
   - Windows-Taste → «PowerShell» eintippen → öffnen.
   - Befehl (SERVER durch deinen Server ersetzen): `ssh-keyscan -t ed25519 SERVER`
   - Es erscheint eine Zeile wie `SERVER ssh-ed25519 AAAA…`. Diese **ganze Zeile** kopieren (Zeilen mit `#` am Anfang weglassen).
   - Kommt nichts oder ein Fehler: Infomaniak-Support/FAQ fragen, ob SSH/SFTP für dein Paket aktiv ist.

## Teil C – GitHub-Geheimnisse eintragen (ca. 10 Min.)

Auf github.com → Repository **knosli/auditplaner** → **Settings → Secrets and variables → Actions → New repository secret**. Pro Zeile ein Secret (Name genau so schreiben):

| Name | Inhalt |
|---|---|
| `INFOMANIAK_HOST` | Server aus B3 |
| `INFOMANIAK_USER` | Benutzername aus B3 |
| `INFOMANIAK_PASSWORD` | Passwort aus B3 |
| `INFOMANIAK_KNOWN_HOSTS` | die Zeile aus B4 |
| `INFOMANIAK_TEST_PATH` | Ordner der Test-Subdomain aus B1, z.B. `/sites/test.deinefirma.ch` |
| `TEST_SUPABASE_URL` | Project URL aus A6 |
| `TEST_SUPABASE_KEY` | Publishable key aus A6 |

Für später (Live) kommt noch `INFOMANIAK_PATH` dazu (Ordner der Live-Subdomain). **Erst eintragen, wenn die Live-Subdomain bereit ist** – ohne dieses Secret lädt `main` nie etwas hoch.

## Teil D – Test hochladen (VS Code)

1. In VS Code unten links steht der Branch `claude/friendly-gates-kq33xp`. Menü **Terminal → New Terminal**, dann:
   ```
   git checkout claude/friendly-gates-kq33xp
   git pull
   git checkout -b test
   git push -u origin test
   ```
   (`test` ist damit eine Kopie dieses Branches; `main` bleibt unberührt.)
2. Auf GitHub → Reiter **Actions** → «Deploy nach Infomaniak» → grüner Haken = hochgeladen. Rot = auf den Lauf klicken, die Fehlermeldung lesen (Foto/Text an mich).
3. `https://test.deinefirma.ch/` öffnen: Titel «TEST – Anliker Audit Planer», Anmeldung mit dem Test-Benutzer aus A5.
   Es sind keine echten Daten sichtbar – das ist richtig so. Zum Üben im Planer Test-Baustellen anlegen.
4. Spätere Änderungen: auf deinem Arbeits-Branch committen, dann `git checkout test`, `git merge DEIN-BRANCH`, `git push` → Test aktualisiert sich nach ca. 1 Minute.

## Teil E – Live-Betrieb auf Infomaniak (erst nach erfolgreichem Test)

1. Zweite Subdomain (z.B. `audit.deinefirma.ch`) mit eigenem Ordner und SSL wie in B1–B2 anlegen; Secret `INFOMANIAK_PATH` setzen.
2. Pull Request #51 mergen = **jetzt wird die neue Version live** (GitHub Pages **und** Infomaniak). Deshalb zuerst im Test gründlich prüfen, vor allem Tourguide und Handy-Navigation.
3. Nutzer auf die neue Adresse umziehen: Die App muss dort neu zum Startbildschirm hinzugefügt und neu angemeldet werden. Die Daten bleiben (Live-Supabase).
4. In Supabase (Live) unter Authentication → URL Configuration prüfen, ob die neue Adresse erlaubt werden muss (nur nötig, wenn dort Einschränkungen stehen).
5. GitHub Pages erst abschalten, wenn alle umgezogen sind.

## Wichtig zu wissen
- Hochgeladen wird nur die App (`index.html`, `css/`, `js/`, `vendor/`, Icons, `manifest.json`, `sw.js`, `supabase/setup.sql`, `.htaccess`), keine Tests oder Werkzeuge.
- Gelöschte Dateien bleiben auf dem Server liegen (der Upload ergänzt nur) – harmlos.
- Fehlen Secrets, überspringt der Workflow den Upload und bleibt grün. Der Workflow verweigert zusätzlich, die Live-Datenbank in die Test-Kopie zu übernehmen.
- **Ungetestet:** Der Upload auf einen echten Infomaniak-Server wurde noch nie ausgeführt; der erste Lauf auf `test` ist der Praxistest.
- Die Testadresse ist öffentlich erreichbar (nur nicht auffindbar). Wer sie kennt, braucht trotzdem einen Test-Benutzer zum Anmelden. Zusätzlich lässt sich der Ordner im Infomaniak-Manager mit einem Passwortschutz versehen.
