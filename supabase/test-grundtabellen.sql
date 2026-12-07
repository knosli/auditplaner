-- ═══════════════════════════════════════════════════════════════════════════
-- NUR FÜR EIN NEUES, LEERES TEST-PROJEKT in Supabase (nicht für die Live-Datenbank nötig).
-- Reihenfolge im SQL Editor: 1) diese Datei ausführen, 2) danach supabase/setup.sql ausführen.
-- Erstellt die zwei Basistabellen, die setup.sql voraussetzt. Mehrfaches Ausführen ist gefahrlos.
-- ═══════════════════════════════════════════════════════════════════════════

create table if not exists public.audit_state (
  id integer primary key,
  updated_at timestamptz
);
alter table public.audit_state enable row level security;
drop policy if exists "Angemeldete lesen" on public.audit_state;
create policy "Angemeldete lesen" on public.audit_state for select to authenticated using (true);
drop policy if exists "Angemeldete aendern" on public.audit_state;
create policy "Angemeldete aendern" on public.audit_state for update to authenticated using (true) with check (true);
drop policy if exists "Angemeldete anlegen" on public.audit_state;
create policy "Angemeldete anlegen" on public.audit_state for insert to authenticated with check (id = 1);
-- Löschen ist nicht erlaubt (keine delete-Policy)
insert into public.audit_state (id) values (1) on conflict do nothing;

create table if not exists public."presence" (
  id text primary key,
  "user" text,
  seen_at timestamptz
);
alter table public."presence" enable row level security;
drop policy if exists "Angemeldete Praesenz" on public."presence";
create policy "Angemeldete Praesenz" on public."presence" for all to authenticated using (true) with check (true);
