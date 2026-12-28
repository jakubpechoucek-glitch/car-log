-- Car-log: tabulky, oprávnění a výchozí kategorie v rodinné databázi Supabase.
-- Popis sloupců a výpočtů: docs/datovy-model.md. Nesahá na nic, co patří jiným aplikacím;
-- z databáze jen používá společné funkce je_clen() a moje_jmeno().
-- Horní meze u čísel zároveň vylučují hodnoty NaN a Infinity. Test: tests/test-opravneni.sql

create table public.auto_vozidla (
  id uuid primary key default gen_random_uuid(),
  nazev text not null check (length(btrim(nazev)) between 1 and 80),
  spz text check (length(spz) <= 20),
  palivo text not null check (palivo in ('benzin', 'nafta', 'e85', 'lpg', 'cng', 'elektro')),
  palivo2 text check (palivo2 in ('benzin', 'nafta', 'e85', 'lpg', 'cng', 'elektro')),
  objem_nadrze numeric check (objem_nadrze > 0 and objem_nadrze < 10000),
  pocatecni_km integer not null default 0 check (pocatecni_km between 0 and 9999999),
  mena text not null default 'CZK' check (mena ~ '^[A-Z]{3}$'),
  aktivni boolean not null default true,
  vytvoreno timestamptz not null default now()
);

create table public.auto_kategorie (
  id uuid primary key default gen_random_uuid(),
  nazev text not null check (length(btrim(nazev)) between 1 and 60),
  ikona text not null default 'stitek' check (length(ikona) <= 30),
  poradi integer not null default 0,
  aktivni boolean not null default true,
  vytvoreno timestamptz not null default now()
);
create unique index auto_kategorie_nazev on public.auto_kategorie (lower(btrim(nazev)));

create table public.auto_tankovani (
  id uuid primary key default gen_random_uuid(),
  vozidlo_id uuid not null references public.auto_vozidla (id) on delete restrict,
  datum date not null check (datum >= date '1980-01-01'),
  km integer not null check (km between 0 and 9999999),
  palivo text not null check (palivo in ('benzin', 'nafta', 'e85', 'lpg', 'cng', 'elektro')),
  mnozstvi numeric not null check (mnozstvi > 0 and mnozstvi < 10000),
  cena_celkem numeric not null check (cena_celkem >= 0 and cena_celkem < 100000000),
  mena text not null default 'CZK' check (mena ~ '^[A-Z]{3}$'),
  kurz numeric not null default 1 check (kurz > 0 and kurz < 100000),
  plna boolean not null default true,
  vynechane boolean not null default false,
  stanice text check (length(stanice) <= 120),
  poznamka text check (length(poznamka) <= 1000),
  zadal text,
  zdroj text not null default 'rucne' check (zdroj in ('rucne', 'import')),
  externi_id text,
  vytvoreno timestamptz not null default now(),
  constraint auto_tankovani_kurz_czk check (mena <> 'CZK' or kurz = 1),
  constraint auto_tankovani_externi unique (vozidlo_id, externi_id)
);
create index auto_tankovani_vozidlo_datum on public.auto_tankovani (vozidlo_id, datum);

create table public.auto_naklady (
  id uuid primary key default gen_random_uuid(),
  vozidlo_id uuid not null references public.auto_vozidla (id) on delete restrict,
  kategorie_id uuid not null references public.auto_kategorie (id) on delete restrict,
  datum date not null check (datum >= date '1980-01-01'),
  km integer check (km between 0 and 9999999),
  nazev text not null check (length(btrim(nazev)) between 1 and 200),
  castka numeric not null check (castka >= 0 and castka < 100000000),
  mena text not null default 'CZK' check (mena ~ '^[A-Z]{3}$'),
  kurz numeric not null default 1 check (kurz > 0 and kurz < 100000),
  poznamka text check (length(poznamka) <= 1000),
  zadal text,
  zdroj text not null default 'rucne' check (zdroj in ('rucne', 'import')),
  externi_id text,
  vytvoreno timestamptz not null default now(),
  constraint auto_naklady_kurz_czk check (mena <> 'CZK' or kurz = 1),
  constraint auto_naklady_externi unique (vozidlo_id, externi_id)
);
create index auto_naklady_vozidlo_datum on public.auto_naklady (vozidlo_id, datum);
create index auto_naklady_kategorie on public.auto_naklady (kategorie_id);

create table public.auto_pripominky (
  id uuid primary key default gen_random_uuid(),
  vozidlo_id uuid not null references public.auto_vozidla (id) on delete restrict,
  nazev text not null check (length(btrim(nazev)) between 1 and 120),
  termin_datum date,
  termin_km integer check (termin_km between 0 and 9999999),
  opakovat_mesicu integer check (opakovat_mesicu between 1 and 600),
  opakovat_km integer check (opakovat_km between 1 and 9999999),
  predstih_dni integer not null default 30 check (predstih_dni between 0 and 3650),
  predstih_km integer not null default 1000 check (predstih_km between 0 and 9999999),
  hotovo boolean not null default false,
  vytvoreno timestamptz not null default now(),
  constraint auto_pripominky_termin check (termin_datum is not null or termin_km is not null)
);
create index auto_pripominky_vozidlo on public.auto_pripominky (vozidlo_id);

-- Kdo záznam zadal, určuje databáze z přihlášení a pozdější úprava to nezmění.
-- Bez přihlášení (správa přímo v databázi) platí, co je v záznamu.
create function public.auto_zadal() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' then
    new.zadal := old.zadal;
    new.vytvoreno := old.vytvoreno;
  elsif auth.jwt() ->> 'email' is not null then
    new.zadal := public.moje_jmeno();
    new.vytvoreno := now();
  end if;
  return new;
end $$;
revoke execute on function public.auto_zadal() from public, anon, authenticated;

create trigger auto_tankovani_zadal before insert or update on public.auto_tankovani
  for each row execute function public.auto_zadal();
create trigger auto_naklady_zadal before insert or update on public.auto_naklady
  for each row execute function public.auto_zadal();

-- Oprávnění: nepřihlášený nic, přihlášený jen přes pravidlo „jen rodina“
do $$
declare t text;
begin
  foreach t in array array['auto_vozidla', 'auto_kategorie', 'auto_tankovani', 'auto_naklady', 'auto_pripominky'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "jen rodina" on public.%I for all to authenticated using ((select public.je_clen())) with check ((select public.je_clen()))', t);
  end loop;
end $$;

insert into public.auto_kategorie (nazev, ikona, poradi) values
  ('Servis', 'servis', 1), ('Pneumatiky', 'pneu', 2), ('Pojištění', 'stit', 3), ('Dálnice a mýto', 'silnice', 4),
  ('Parkování', 'parkovani', 5), ('Mytí', 'kapka', 6), ('Ostatní', 'stitek', 7);
