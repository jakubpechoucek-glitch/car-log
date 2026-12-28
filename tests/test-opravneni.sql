-- Car-log: test tabulek a oprávnění. Pustit celé najednou. Na konci vždy schválně skončí chybou
-- „TEST PROŠEL …“, takže databáze všechno vrátí zpět a nezůstane po něm žádný záznam.
-- Člena si vezme z tabulky clenove a jeho údaje nevypisuje.
do $$
declare
  clen text; jmeno_clena text; v uuid; k uuid; t uuid; n integer; ok integer := 0; tab text; r record;
  tabulky text[] := array['auto_vozidla', 'auto_kategorie', 'auto_tankovani', 'auto_naklady', 'auto_pripominky'];
begin
  select email, jmeno into clen, jmeno_clena from public.clenove order by email limit 1;

  -- 1) člen rodiny
  perform set_config('request.jwt.claims', json_build_object('email', clen, 'role', 'authenticated')::text, true);
  perform set_config('role', 'authenticated', true);
  insert into public.auto_vozidla (nazev, palivo) values ('Zkušební auto', 'nafta') returning id into v;
  select id into strict k from public.auto_kategorie where nazev = 'Servis';
  insert into public.auto_tankovani (vozidlo_id, datum, km, palivo, mnozstvi, cena_celkem, zadal)
    values (v, current_date, 1000, 'nafta', 40, 1400, 'Podvrh') returning id into t;
  insert into public.auto_naklady (vozidlo_id, kategorie_id, datum, nazev, castka, zadal) values (v, k, current_date, 'Olej', 900, 'Podvrh');
  insert into public.auto_pripominky (vozidlo_id, nazev, termin_km) values (v, 'Olej', 15000);
  ok := ok + 1;
  select count(*) into n from (select zadal from public.auto_tankovani where vozidlo_id = v union all select zadal from public.auto_naklady where vozidlo_id = v) x
    where zadal is not distinct from jmeno_clena;
  if n <> 2 then raise exception 'CHYBA: jméno zadavatele neurčila databáze'; end if; ok := ok + 1;
  update public.auto_tankovani set zadal = 'Podvrh', km = 1001 where id = t;
  if (select zadal is distinct from jmeno_clena or km <> 1001 from public.auto_tankovani where id = t) then raise exception 'CHYBA: úprava změnila zadavatele'; end if; ok := ok + 1;

  -- 2) nesmysly databáze odmítne
  for r in select * from (values
    ('auto se záznamy nejde smazat', format('delete from public.auto_vozidla where id = %L', v)),
    ('použitá kategorie nejde smazat', format('delete from public.auto_kategorie where id = %L', k)),
    ('dvě stejné kategorie', 'insert into public.auto_kategorie (nazev) values (''  SERVIS '')'),
    ('nulové množství', format('insert into public.auto_tankovani (vozidlo_id, datum, km, palivo, mnozstvi, cena_celkem) values (%L, current_date, 1, ''nafta'', 0, 1)', v)),
    ('množství NaN', format('insert into public.auto_tankovani (vozidlo_id, datum, km, palivo, mnozstvi, cena_celkem) values (%L, current_date, 1, ''nafta'', ''NaN'', 1)', v)),
    ('záporná částka', format('insert into public.auto_naklady (vozidlo_id, kategorie_id, datum, nazev, castka) values (%L, %L, current_date, ''x'', -1)', v, k)),
    ('koruny s kurzem', format('insert into public.auto_naklady (vozidlo_id, kategorie_id, datum, nazev, castka, kurz) values (%L, %L, current_date, ''x'', 1, 25)', v, k)),
    ('připomínka bez termínu', format('insert into public.auto_pripominky (vozidlo_id, nazev) values (%L, ''x'')', v)),
    ('neznámé palivo', 'insert into public.auto_vozidla (nazev, palivo) values (''x'', ''uhlí'')'),
    ('vyprázdnění tabulky', 'truncate public.auto_pripominky')
  ) as x(co, prikaz) loop
    begin
      execute r.prikaz;
      raise exception using errcode = 'P0999', message = 'CHYBA: prošlo, co nemělo: ' || r.co;
    exception
      when sqlstate 'P0999' then raise;
      when integrity_constraint_violation or insufficient_privilege then ok := ok + 1;
    end;
  end loop;
  insert into public.auto_tankovani (vozidlo_id, datum, km, palivo, mnozstvi, cena_celkem, zdroj, externi_id) values (v, current_date, 2, 'nafta', 1, 1, 'import', 'a');
  insert into public.auto_tankovani (vozidlo_id, datum, km, palivo, mnozstvi, cena_celkem, zdroj, externi_id) values (v, current_date, 2, 'nafta', 1, 1, 'import', 'a')
    on conflict (vozidlo_id, externi_id) do nothing;
  if (select count(*) from public.auto_tankovani where vozidlo_id = v) <> 2 then raise exception 'CHYBA: druhý import zdvojil záznam'; end if; ok := ok + 1;

  -- 3) přihlášený, který do rodiny nepatří
  perform set_config('request.jwt.claims', '{"email":"cizi@example.com","role":"authenticated"}', true);
  foreach tab in array tabulky loop
    execute format('select count(*) from public.%I', tab) into n;
    if n <> 0 then raise exception 'CHYBA: cizí účet čte %', tab; end if;
    execute format('delete from public.%I', tab); get diagnostics n = row_count;
    if n <> 0 then raise exception 'CHYBA: cizí účet maže %', tab; end if;
    ok := ok + 1;
  end loop;
  update public.auto_tankovani set km = 5; get diagnostics n = row_count;
  if n <> 0 then raise exception 'CHYBA: cizí účet upravuje'; end if; ok := ok + 1;
  begin
    insert into public.auto_vozidla (nazev, palivo) values ('Cizí', 'nafta');
    raise exception using errcode = 'P0999', message = 'CHYBA: cizí účet zapsal auto';
  exception when insufficient_privilege then ok := ok + 1; end;

  -- 4) nepřihlášený se k tabulkám vůbec nedostane
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  perform set_config('role', 'anon', true);
  foreach tab in array tabulky loop
    begin
      execute format('select count(*) from public.%I', tab) into n;
      raise exception using errcode = 'P0999', message = 'CHYBA: nepřihlášený čte ' || tab;
    exception when insufficient_privilege then ok := ok + 1; end;
  end loop;

  raise exception 'TEST PROŠEL: % kontrol v pořádku, vše vráceno zpět', ok;
end $$;
