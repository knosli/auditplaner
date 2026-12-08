-- ═══════════════════════════════════════════════════════════════════════════
-- Anliker Audit Planer – Sichere Admin-Vorgänge in der Datenbank (ab App v3.66)
-- Voraussetzung: supabase/setup.sql wurde schon ausgeführt (Funktion is_app_admin, Tabelle audit_state).
-- ZUERST in der TEST-Datenbank ausführen und prüfen (Selbsttest: admin-funktionen-selbsttest.sql), erst dann in der Live-Datenbank.
-- Mehrfaches Ausführen ist gefahrlos. Bestehende Daten bleiben unverändert.
--
-- Was es tut (Review v3.65 H5/H6): zwei Vorgänge laufen als EIN Datenbank-Vorgang – ganz oder gar nicht:
--   • app_restore_backup  – «Backup laden»: alle Listen der Sicherung auf einmal ersetzen. Nur Admins.
--   • app_approve_wish    – Wunschferien bewilligen: Ferien anlegen UND Wunsch entfernen. Nur Admins, und nur wenn
--                           der Wunsch auf dem Server noch genau so aussieht wie bewilligt.
-- Die Admin-Rolle wird dabei in derselben Transaktion geprüft (is_app_admin). Ohne dieses Skript arbeitet die App
-- wie bisher (Rückfall), nur eben nicht «ganz oder gar nicht».
-- Ausschalten: drop function public.app_restore_backup(jsonb); drop function public.app_approve_wish(jsonb, jsonb, text);
-- ═══════════════════════════════════════════════════════════════════════════

-- Spalten sicherstellen (wie in setup.sql), damit die Funktionen nie an einer fehlenden Spalte scheitern
alter table public.audit_state add column if not exists updated_by text;
alter table public.audit_state add column if not exists "data" text;
alter table public.audit_state add column if not exists "plans" text;
alter table public.audit_state add column if not exists "auditors" text;
alter table public.audit_state add column if not exists "ferien" text;
alter table public.audit_state add column if not exists "ghostAudits" text;
alter table public.audit_state add column if not exists "personAudits" text;
alter table public.audit_state add column if not exists "beratPlan" text;
alter table public.audit_state add column if not exists "persons" text;
alter table public.audit_state add column if not exists "auditorMeta" text;
alter table public.audit_state add column if not exists "auditorColors" text;
alter table public.audit_state add column if not exists "piCollectBox" text;
alter table public.audit_state add column if not exists "auditTarget" integer;
alter table public.audit_state add column if not exists "tempWorkers" text;
alter table public.audit_state add column if not exists "ferienWunsch" text;
alter table public.audit_state add column if not exists "orsKey" text;
alter table public.audit_state add column if not exists "deptMeta" text;
alter table public.audit_state add column if not exists "rapporte" text;

-- ─── Backup laden ───────────────────────────────────────────────────────────
-- p = {"data":"[…]", "plans":"[…]", …, "auditTarget":5, "updated_by":"Name"} – Werte wie in der Tabelle (JSON als Text).
-- Nur die mitgeschickten Spalten werden ersetzt. Rückgabe: die ganze neue Zeile.
create or replace function public.app_restore_backup(p jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.audit_state%rowtype;
begin
  if not public.is_app_admin() then raise exception 'AP_NOT_ADMIN'; end if;
  if p is null or jsonb_typeof(p) <> 'object' then raise exception 'AP_BAD_INPUT'; end if;
  update public.audit_state set
    "data"          = case when p ? 'data'          then p->>'data'          else "data" end,
    "plans"         = case when p ? 'plans'         then p->>'plans'         else "plans" end,
    "auditors"      = case when p ? 'auditors'      then p->>'auditors'      else "auditors" end,
    "ferien"        = case when p ? 'ferien'        then p->>'ferien'        else "ferien" end,
    "ghostAudits"   = case when p ? 'ghostAudits'   then p->>'ghostAudits'   else "ghostAudits" end,
    "personAudits"  = case when p ? 'personAudits'  then p->>'personAudits'  else "personAudits" end,
    "beratPlan"     = case when p ? 'beratPlan'     then p->>'beratPlan'     else "beratPlan" end,
    "persons"       = case when p ? 'persons'       then p->>'persons'       else "persons" end,
    "auditorMeta"   = case when p ? 'auditorMeta'   then p->>'auditorMeta'   else "auditorMeta" end,
    "auditorColors" = case when p ? 'auditorColors' then p->>'auditorColors' else "auditorColors" end,
    "piCollectBox"  = case when p ? 'piCollectBox'  then p->>'piCollectBox'  else "piCollectBox" end,
    "auditTarget"   = case when p ? 'auditTarget'   then round(coalesce(nullif(p->>'auditTarget','')::numeric, 0))::integer else "auditTarget" end,
    "tempWorkers"   = case when p ? 'tempWorkers'   then p->>'tempWorkers'   else "tempWorkers" end,
    "ferienWunsch"  = case when p ? 'ferienWunsch'  then p->>'ferienWunsch'  else "ferienWunsch" end,
    "orsKey"        = case when p ? 'orsKey'        then p->>'orsKey'        else "orsKey" end,
    "deptMeta"      = case when p ? 'deptMeta'      then p->>'deptMeta'      else "deptMeta" end,
    "rapporte"      = case when p ? 'rapporte'      then p->>'rapporte'      else "rapporte" end,
    updated_at      = now(),
    updated_by      = coalesce(p->>'updated_by', updated_by)
  where id = 1
  returning * into r;
  if not found then raise exception 'AP_NO_ROW'; end if;
  return to_jsonb(r);
end;
$$;
revoke all on function public.app_restore_backup(jsonb) from public, anon;
grant execute on function public.app_restore_backup(jsonb) to authenticated;

-- ─── Wunschferien bewilligen ────────────────────────────────────────────────
-- wish = der bewilligte Wunsch {"id","auditor","von","bis","label"}, fer = neuer Ferien-Eintrag, who = Name für «zuletzt geändert von».
-- Fehler: AP_WISH_GONE (Wunsch nicht mehr da), AP_WISH_CHANGED (Wunsch inzwischen geändert). Rückgabe: die ganze neue Zeile.
create or replace function public.app_approve_wish(wish jsonb, fer jsonb, who text default null) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r public.audit_state%rowtype; wl jsonb; fl jsonb; cur jsonb;
begin
  if not public.is_app_admin() then raise exception 'AP_NOT_ADMIN'; end if;
  if wish is null or fer is null or jsonb_typeof(fer) <> 'object' or (wish->>'id') is null then raise exception 'AP_BAD_INPUT'; end if;
  select * into r from public.audit_state where id = 1 for update;   -- Zeile sperren: niemand schreibt dazwischen
  if not found then raise exception 'AP_NO_ROW'; end if;
  wl := coalesce(nullif(r."ferienWunsch", '')::jsonb, '[]'::jsonb);
  fl := coalesce(nullif(r."ferien", '')::jsonb, '[]'::jsonb);
  select e into cur from jsonb_array_elements(wl) e where e->>'id' = wish->>'id' limit 1;
  if cur is null then raise exception 'AP_WISH_GONE'; end if;
  if cur->>'auditor' is distinct from wish->>'auditor' or cur->>'von' is distinct from wish->>'von'
     or cur->>'bis' is distinct from wish->>'bis' or coalesce(cur->>'label', '') <> coalesce(wish->>'label', '') then
    raise exception 'AP_WISH_CHANGED';
  end if;
  select coalesce(jsonb_agg(e), '[]'::jsonb) into wl from jsonb_array_elements(wl) e where e->>'id' is distinct from wish->>'id';
  fl := fl || jsonb_build_array(fer);
  update public.audit_state
     set "ferien" = fl::text, "ferienWunsch" = wl::text, updated_at = now(), updated_by = coalesce(who, updated_by)
   where id = 1
  returning * into r;
  return to_jsonb(r);
end;
$$;
revoke all on function public.app_approve_wish(jsonb, jsonb, text) from public, anon;
grant execute on function public.app_approve_wish(jsonb, jsonb, text) to authenticated;

-- Supabase (PostgREST) die neuen Funktionen sofort bekannt machen
notify pgrst, 'reload schema';

-- Danach prüfen: supabase/admin-funktionen-selbsttest.sql in einer NEUEN Abfrage ausführen.
