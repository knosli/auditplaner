-- ═══════════════════════════════════════════════════════════════════════════
-- Anliker Audit Planer – Admin-Schutz in der Datenbank
-- Voraussetzung: supabase/setup.sql wurde schon ausgeführt (Funktion is_app_admin, Tabelle app_admins).
-- ZUERST in der TEST-Datenbank ausführen und prüfen (Selbsttest unten), erst dann in der Live-Datenbank.
-- Mehrfaches Ausführen ist gefahrlos. Ausschalten: drop trigger audit_state_guard_trg on public.audit_state;
--
-- Was es tut: Speichert jemand OHNE Admin-Rechte (nicht in app_admins), werden Änderungen an Admin-Bereichen
-- stillschweigend verworfen – alles andere aus demselben Speichervorgang wird normal gespeichert (nie blockiert):
--   • fixe Ferien, Auditoren-Liste, Auditor-Farben, Ghost-Audits, Routen-Schlüssel, Audit-Ziel
--   • Abteilungen/Einstellungen/Import-Einstellungen (deptMeta) – ausser der anonymen Nutzungsstatistik (_usage)
--   • Massenlöschung: mehr als 10 Baustellen oder mehr als 10 Personen auf einmal entfernt -> Liste bleibt
-- Erlaubt bleibt für alle: Baustellen bearbeiten, planen, Audits, Rapporte, Beratungen, Personen-Audits,
-- Wunschferien, eigene Auditor-Angaben (auditorMeta), einzelne Einträge löschen.
-- ═══════════════════════════════════════════════════════════════════════════

-- Spalten sicherstellen (wie in setup.sql), damit der Schutz nie an einer fehlenden Spalte scheitert
alter table public.audit_state add column if not exists "data" text;
alter table public.audit_state add column if not exists "ferien" text;
alter table public.audit_state add column if not exists "auditors" text;
alter table public.audit_state add column if not exists "auditorColors" text;
alter table public.audit_state add column if not exists "ghostAudits" text;
alter table public.audit_state add column if not exists "persons" text;
alter table public.audit_state add column if not exists "orsKey" text;
alter table public.audit_state add column if not exists "auditTarget" integer;
alter table public.audit_state add column if not exists "deptMeta" text;

create or replace function public.audit_state_guard() returns trigger
language plpgsql security definer set search_path = public as $$
declare
  o jsonb; n jsonb; lost integer;
begin
  if public.is_app_admin() then return new; end if;

  -- Nur für Admins: unverändert lassen
  new."ferien"        := old."ferien";
  new."auditors"      := old."auditors";
  new."auditorColors" := old."auditorColors";
  new."ghostAudits"   := old."ghostAudits";
  new."orsKey"        := old."orsKey";
  new."auditTarget"   := old."auditTarget";

  -- Abteilungen & Einstellungen: nur die anonyme Nutzungsstatistik (deptMeta._usage) darf jeder ändern
  if new."deptMeta" is distinct from old."deptMeta" then
    begin
      o := coalesce(old."deptMeta", '{}')::jsonb;
      n := coalesce(new."deptMeta", '{}')::jsonb;
      if (o ? 'deptMeta') and (n #> '{deptMeta,_usage}') is not null then
        new."deptMeta" := jsonb_set(o, '{deptMeta,_usage}', n #> '{deptMeta,_usage}', true)::text;
      else
        new."deptMeta" := old."deptMeta";
      end if;
    exception when others then
      new."deptMeta" := old."deptMeta";
    end;
  end if;

  -- Massenlöschung von Baustellen bzw. Personen (z.B. «Alles zurücksetzen», «Alle Personen löschen»)
  begin
    if old."data" is not null and jsonb_typeof(old."data"::jsonb) = 'array' then
      lost := jsonb_array_length(old."data"::jsonb)
            - case when new."data" is not null and jsonb_typeof(new."data"::jsonb) = 'array' then jsonb_array_length(new."data"::jsonb) else 0 end;
      if lost > 10 then new."data" := old."data"; end if;
    end if;
  exception when others then new."data" := old."data";
  end;
  begin
    if old."persons" is not null and jsonb_typeof(old."persons"::jsonb) = 'array' then
      lost := jsonb_array_length(old."persons"::jsonb)
            - case when new."persons" is not null and jsonb_typeof(new."persons"::jsonb) = 'array' then jsonb_array_length(new."persons"::jsonb) else 0 end;
      if lost > 10 then new."persons" := old."persons"; end if;
    end if;
  exception when others then new."persons" := old."persons";
  end;

  return new;
end;
$$;

-- Läuft vor dem Verlauf-Trigger (alphabetisch: guard < history)
drop trigger if exists audit_state_guard_trg on public.audit_state;
create trigger audit_state_guard_trg
  before update on public.audit_state
  for each row execute function public.audit_state_guard();

-- Danach prüfen: supabase/admin-schutz-selbsttest.sql in einer NEUEN Abfrage ausführen.
