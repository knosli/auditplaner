-- ═══════════════════════════════════════════════════════════════════════════
-- Selbsttest für supabase/admin-schutz.sql – in einer EIGENEN Abfrage ausführen (nicht zusammen mit admin-schutz.sql,
-- sonst würde die Einrichtung mit zurückgenommen).
-- Erwartet: Meldung «SELBSTTEST OK: …». Sie erscheint als Fehler (rot) – das ist gewollt: so wird alles zurückgenommen.
-- ═══════════════════════════════════════════════════════════════════════════
do $$
declare r public.audit_state%rowtype; before_ferien text; before_dm text; ok_f boolean; ok_dm boolean; ok_u boolean;
begin
  select * into r from public.audit_state where id = 1;
  if not found then raise exception 'SELBSTTEST: keine Zeile id=1 gefunden'; end if;
  before_ferien := r."ferien"; before_dm := r."deptMeta";
  perform set_config('request.jwt.claims', '{"email":"kein.admin@selbsttest.invalid","role":"authenticated"}', true);
  update public.audit_state
     set "ferien" = '["SELBSTTEST"]',
         "deptMeta" = jsonb_set(jsonb_set(coalesce("deptMeta",'{"deptMeta":{}}')::jsonb, '{deptMeta,_settings}', '{"selbsttest":1}', true),
                                '{deptMeta,_usage}', '{"selbsttest":1}', true)::text
   where id = 1;
  select * into r from public.audit_state where id = 1;
  ok_f  := r."ferien" is not distinct from before_ferien;
  ok_dm := coalesce(r."deptMeta"::jsonb #> '{deptMeta,_settings,selbsttest}', 'null'::jsonb) = 'null'::jsonb;
  ok_u  := coalesce(r."deptMeta"::jsonb #> '{deptMeta,_usage,selbsttest}', 'null'::jsonb) = '1'::jsonb
           or not (coalesce(before_dm,'{}')::jsonb ? 'deptMeta');
  raise exception 'SELBSTTEST %: Ferien geschützt=%, Einstellungen geschützt=%, Nutzungsstatistik erlaubt=% (alles zurückgenommen)',
    case when ok_f and ok_dm and ok_u then 'OK' else 'FEHLER' end, ok_f, ok_dm, ok_u;
end $$;
