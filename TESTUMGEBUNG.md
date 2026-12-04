# Testumgebung (zuerst testen, dann live)

**Sicherheitsregel:** Die laufende App (`main`, https://knosli.github.io/auditplaner/) wird durch die Testumgebung nicht verändert.
Live geht etwas erst, wenn ein Pull Request nach `main` gemergt wird.

## Das Prinzip

| | Branch | Adresse | Datenbank |
|---|---|---|---|
| **Live** | `main` | https://knosli.github.io/auditplaner/ | Live-Supabase |
| **Test** | `test` | https://knosli.github.io/auditplaner-test/ | Test-Supabase `auditplaner-test` (eigene, leere Datenbank) |

Arbeitsweise: in VS Code auf einem Branch ändern → auf `test` hochladen → auf der Testadresse ausprobieren
→ erst wenn alles gut ist per Pull Request nach `main` (= live).

Beim Hochladen auf `test` baut der Workflow `.github/workflows/deploy-test.yml` eine Test-Kopie und legt sie ins
Repository **knosli/auditplaner-test** (GitHub Pages). Die Test-Kopie bekommt dabei automatisch:
- die **Test-Datenbank** (Secrets `TEST_SUPABASE_URL`, `TEST_SUPABASE_KEY`); der Lauf bricht ab, falls die Live-Datenbank noch drinsteckt,
- den Titel **«TEST»** und ein rotes **TEST**-Schild unten links,
- **eigenen Browser-Speicher** (`deploy/test-head.html`): Live und Test liegen beide auf `knosli.github.io` und würden sich sonst
  den Speicher teilen (gespeicherte Datenbank-Adresse, lokale Kopie der Daten). In der Test-Kopie beginnt jeder Schlüssel mit `aptest:`,
- `robots.txt` (nicht in Suchmaschinen).

Im Code der App ändert sich dafür nichts.

## Einrichtung (erledigt am 4.12.2026)

- Supabase-Projekt `auditplaner-test`: `supabase/test-grundtabellen.sql` und `supabase/setup.sql` ausgeführt,
  Selbst-Registrierung aus, Test-Benutzer unter Authentication → Users (mit «Auto Confirm User»).
- GitHub-Secrets im Repository `knosli/auditplaner`: `TEST_SUPABASE_URL`, `TEST_SUPABASE_KEY`, `TEST_DEPLOY_KEY`
  (privater Schlüssel; der passende öffentliche Schlüssel ist im Repository `knosli/auditplaner-test`
  unter Settings → Deploy keys mit Schreibrecht eingetragen).
- Weitere Test-Benutzer: Supabase → Projekt `auditplaner-test` → Authentication → Users → Add user → Create new user,
  «Auto Confirm User» anhaken. Admin im Test = Adresse aus `ADMIN_EMAILS` im Code.

## Test hochladen (VS Code)

Menü **Terminal → New Terminal**, dann (DEIN-BRANCH = der Branch, auf dem du gearbeitet hast):

```
git checkout test
git pull
git merge DEIN-BRANCH
git push
git checkout DEIN-BRANCH
```

Beim allerersten Mal gibt es `test` noch nicht. Dann stattdessen auf DEIN-BRANCH:

```
git checkout -b test
git push -u origin test
git checkout DEIN-BRANCH
```

Danach auf GitHub → Reiter **Actions** → «Test-Kopie veröffentlichen»: grüner Haken = fertig.
Nach ca. 1 Minute https://knosli.github.io/auditplaner-test/ öffnen (eventuell Seite neu laden), mit dem Test-Benutzer anmelden.
Rot = auf den Lauf klicken und die Fehlermeldung lesen.

## Hinweise

- Die Testadresse ist öffentlich erreichbar (nur nicht auffindbar). Wer sie kennt, braucht trotzdem einen Test-Benutzer.
- Auf dem Handy kann die Test-App wie die Live-App zum Startbildschirm hinzugefügt werden; sie heisst dort «TEST Planer».
- Eine eigene Adresse (z.B. bei Infomaniak) ist möglich, aber nicht nötig: siehe `DEPLOY_INFOMANIAK.md` (nicht eingerichtet).
