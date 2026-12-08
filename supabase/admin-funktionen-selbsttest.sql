-- ═══════════════════════════════════════════════════════════════════════════
-- Selbsttest für supabase/admin-funktionen.sql – in einer EIGENEN Abfrage ausführen (nicht zusammen mit dem Skript,
-- sonst würde die Einrichtung mit zurückgenommen).
-- Erwartet: Meldung «SELBSTTEST OK: …». Sie erscheint als Fehler (rot) – das ist gewollt: so wird alles zurückgenommen,
-- an den echten Daten ändert sich nichts.
-- ═══════════════════════════════════════════════════════════════════════════
do $$
declare r public.audit_state%rowtype; adm text; res jsonb; msg text;
  ok_noadm boolean := false; ok_restore boolean; ok_appr boolean; ok_changed boolean := false; ok_gone boolean := false;
begin
  select * into r from public.audit_state where id = 1;
  if not found then raise exception 'SELBSTTEST: keine Zeile id=1 gefunden'; end if;
  select email into adm from public.app_admins order by email limit 1;
  if adm is null then raise exception 'SELBSTTEST: kein Admin in app_admins eingetragen'; end if;

  -- 1) Ohne Admin-Recht: wird abgewiesen
  perform set_config('request.jwt.claims', '{"email":"kein.admin@selbsttest.invalid","role":"authenticated"}', true);
  begin perform public.app_restore_backup('{"auditTarget":1}'::jsonb);
  exception when others then ok_noadm := sqlerrm = 'AP_NOT_ADMIN'; end;

  -- 2) Als Admin: Backup (nur Audit-Ziel) wird übernommen
  perform set_config('request.jwt.claims', json_build_object('email', adm, 'role', 'authenticated')::text, true);
  res := public.app_restore_backup('{"auditTarget":4321,"updated_by":"Selbsttest"}'::jsonb);
  ok_restore := (res->>'auditTarget')::int = 4321 and res->>'updated_by' = 'Selbsttest';

  -- 3) Wunsch bewilligen: Testwunsch anlegen, bewilligen → Ferien da, Wunsch weg
  update public.audit_state set "ferienWunsch" =
    (coalesce(nullif("ferienWunsch", '')::jsonb, '[]'::jsonb) || '[{"id":-777,"auditor":"Selbsttest","von":"2099-01-05","bis":"2099-01-09","label":"Wunsch"}]'::jsonb)::text
   where id = 1;
  begin perform public.app_approve_wish('{"id":-777,"auditor":"Selbsttest","von":"2099-01-05","bis":"2099-01-10","label":"Wunsch"}'::jsonb,
                                        '{"id":-778,"auditor":"Selbsttest","von":"2099-01-05","bis":"2099-01-10","label":"Ferien"}'::jsonb, 'Selbsttest');
  exception when others then ok_changed := sqlerrm = 'AP_WISH_CHANGED'; end;
  res := public.app_approve_wish('{"id":-777,"auditor":"Selbsttest","von":"2099-01-05","bis":"2099-01-09","label":"Wunsch"}'::jsonb,
                                 '{"id":-778,"auditor":"Selbsttest","von":"2099-01-05","bis":"2099-01-09","label":"Ferien"}'::jsonb, 'Selbsttest');
  ok_appr := exists (select 1 from jsonb_array_elements((res->>'ferien')::jsonb) e where e->>'id' = '-778')
         and not exists (select 1 from jsonb_array_elements((res->>'ferienWunsch')::jsonb) e where e->>'id' = '-777');
  begin perform public.app_approve_wish('{"id":-777,"auditor":"Selbsttest","von":"2099-01-05","bis":"2099-01-09","label":"Wunsch"}'::jsonb,
                                        '{"id":-779}'::jsonb, 'Selbsttest');
  exception when others then ok_gone := sqlerrm = 'AP_WISH_GONE'; end;

  raise exception 'SELBSTTEST %: ohne Admin abgewiesen=%, Backup übernommen=%, geänderter Wunsch abgewiesen=%, Bewilligung ganz=%, zweite Bewilligung abgewiesen=% (alles zurückgenommen)',
    case when ok_noadm and ok_restore and ok_changed and ok_appr and ok_gone then 'OK' else 'FEHLER' end,
    ok_noadm, ok_restore, ok_changed, ok_appr, ok_gone;
end $$;
