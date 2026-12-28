-- Zkušební náhrada toho, co v rodinné databázi už je (role, přihlášení, členové, kurzy).
-- Jen pro místní test tests/test-databaze.js, na skutečné databázi nepouštět. Lidé jsou smyšlení.
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create schema auth; grant usage on schema auth, public to anon, authenticated, service_role;
create function auth.jwt() returns jsonb language sql stable as $$ select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb $$;
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant execute on functions to anon, authenticated, service_role;
create table public.clenove (email text primary key, jmeno text, spravce boolean); alter table public.clenove enable row level security;
insert into public.clenove values ('robin@example.com','Robin',true),('alex@example.com','Alex',false);
create function public.je_clen() returns boolean language sql stable security definer set search_path to 'public' as $$ select exists (select 1 from public.clenove where lower(email)=lower(coalesce(auth.jwt()->>'email',''))) $$;
create function public.moje_jmeno() returns text language sql stable security definer set search_path to 'public' as $$ select jmeno from public.clenove where lower(email)=lower(coalesce(auth.jwt()->>'email','')) $$;
revoke execute on function public.je_clen(), public.moje_jmeno() from public, anon;
create table public.akc_kurzy (datum date, mena text, kurz numeric, primary key (datum, mena)); alter table public.akc_kurzy enable row level security;
create policy "jen rodina" on public.akc_kurzy for all to authenticated using (public.je_clen()) with check (public.je_clen());
insert into public.akc_kurzy values (current_date - 3, 'EUR', 24.47), (current_date - 4, 'EUR', 24.4), (current_date - 40, 'USD', 22.9);
