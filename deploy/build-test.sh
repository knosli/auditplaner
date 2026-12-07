#!/usr/bin/env bash
# Baut die TEST-Kopie der App in den Ordner dist/ (aufgerufen von den Workflows; lokal: bash deploy/build-test.sh).
# Eingaben (Umgebung):
#   TEST_SB_URL, TEST_SB_KEY  Test-Datenbank (Supabase-Projekt auditplaner-test)  – Pflicht
#   BASE                      Pfad der Test-Seite, z.B. /auditplaner-test/ oder / (eigene Adresse)  – Pflicht
#   TEST_DOMAIN               optional: eigene Adresse (z.B. test.example.ch) -> Datei CNAME für GitHub Pages
# Bricht ab (Exit 1), wenn die Konfiguration fehlt, nicht eindeutig eingesetzt werden kann oder auf Live zeigt.
set -euo pipefail
LIVE_REF='hepaappbedytamgdrzoo'
LIVE_KEY='sb_publishable_IOlsz5OGeF8HUzF0yE1kpQ_x6lM_Jd9'
fail(){ echo "::error::$*"; exit 1; }

# 1) Eingaben prüfen
[ -n "${TEST_SB_URL:-}" ] && [ -n "${TEST_SB_KEY:-}" ] && [ -n "${BASE:-}" ] || fail "TEST_SB_URL, TEST_SB_KEY oder BASE fehlen"
TEST_SB_URL="${TEST_SB_URL%/}"
[[ "$TEST_SB_URL" =~ ^https://[a-z0-9]+\.supabase\.co$ ]] || fail "TEST_SUPABASE_URL hat nicht die Form https://<projekt>.supabase.co"
[[ "$TEST_SB_URL" != *"$LIVE_REF"* ]] || fail "TEST_SUPABASE_URL zeigt auf die LIVE-Datenbank"
[[ "$TEST_SB_KEY" != "$LIVE_KEY" ]] || fail "TEST_SUPABASE_KEY ist der LIVE-Schlüssel"
[[ "$TEST_SB_KEY" =~ ^(sb_publishable_[A-Za-z0-9_-]+|eyJ[A-Za-z0-9._-]+)$ ]] || fail "TEST_SUPABASE_KEY ist kein öffentlicher Schlüssel (sb_publishable_… oder anon); niemals den secret/service_role-Schlüssel verwenden"
[[ "$BASE" =~ ^/([a-z0-9-]+/)?$ ]] || fail "BASE muss / oder /name/ sein"
if [ -n "${TEST_DOMAIN:-}" ]; then
  [[ "$TEST_DOMAIN" =~ ^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$ ]] || fail "TEST_DOMAIN ist keine gültige Adresse"
fi

# 2) Nur die App kopieren
rm -rf dist
mkdir dist
cp -r index.html manifest.json sw.js css js vendor icon-192.png icon-512.png apple-touch-icon.png dist/
mkdir dist/supabase && cp supabase/setup.sql dist/supabase/

# 3) Datenbank einsetzen und festnageln (SB_LOCK=true: gespeicherte/eingegebene andere Datenbanken werden ignoriert)
SBF=$(grep -rl "^const SB_DEFAULT_URL=" dist/js || true)
[ "$(echo "$SBF" | wc -w)" = 1 ] || fail "Datei mit SB_DEFAULT_URL nicht eindeutig gefunden"
for c in 'SB_DEFAULT_URL=' 'SB_DEFAULT_KEY=' 'SB_LOCK=false;'; do
  [ "$(grep -c "^const $c" "$SBF")" = 1 ] || fail "«const $c» nicht genau einmal in $SBF"
done
sed -i "s#^const SB_DEFAULT_URL=.*#const SB_DEFAULT_URL='$TEST_SB_URL';#; s#^const SB_DEFAULT_KEY=.*#const SB_DEFAULT_KEY='$TEST_SB_KEY';#; s#^const SB_LOCK=false;#const SB_LOCK=true;#" "$SBF"
[ "$(grep -c "^const SB_DEFAULT_URL='$TEST_SB_URL';$" "$SBF")" = 1 ] || fail "Test-Datenbank konnte nicht eingesetzt werden"
[ "$(grep -c "^const SB_DEFAULT_KEY='$TEST_SB_KEY';$" "$SBF")" = 1 ] || fail "Test-Schlüssel konnte nicht eingesetzt werden"
[ "$(grep -c "^const SB_LOCK=true;$" "$SBF")" = 1 ] || fail "Datenbank-Sperre (SB_LOCK) konnte nicht gesetzt werden"
if grep -rqF "$LIVE_REF" dist || grep -rqF "$LIVE_KEY" dist; then fail "Live-Datenbank steckt noch in der Test-Kopie – Abbruch"; fi

# 4) Kennzeichnung TEST, eigener Browser-Speicher (nur wichtig, solange Test und Live dieselbe Adresse teilen), Pfad
sed -i '/<head>/r deploy/test-head.html' dist/index.html
grep -q "aptest:" dist/index.html || fail "Speicher-Trennung fehlt"
sed -i 's#<title>Anliker Audit Planer</title>#<title>TEST – Anliker Audit Planer</title>#' dist/index.html
sed -i "s#\"/auditplaner/\"#\"$BASE\"#g" dist/manifest.json
sed -i 's#"name": "Anliker Audit Planer"#"name": "TEST Audit Planer"#; s#"short_name": "Audit Planer"#"short_name": "TEST Planer"#' dist/manifest.json
grep -q "\"start_url\": \"$BASE\"" dist/manifest.json || fail "start_url im Manifest nicht gesetzt"
printf 'User-agent: *\nDisallow: /\n' > dist/robots.txt
touch dist/.nojekyll
if [ -n "${TEST_DOMAIN:-}" ]; then printf '%s\n' "$TEST_DOMAIN" > dist/CNAME; fi
echo "Test-Kopie gebaut: $(find dist -type f | wc -l) Dateien, Datenbank $TEST_SB_URL, Pfad $BASE${TEST_DOMAIN:+, Adresse $TEST_DOMAIN}"
