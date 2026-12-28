# Stav projektu

- 28. 12. 2026 – Sepsán návrh zadání (`docs/zadani.md`) a datového modelu
  (`docs/datovy-model.md`). Rozhodnuto: webová aplikace (PWA) napojená na Rozcestník.
  Aplikace ani tabulky v databázi zatím neexistují.
- 28. 12. 2026 – Rozhodnutí 1–6 odsouhlasena (viz `docs/zadani.md`).
- 28. 12. 2026 – Prohlédnuta záloha historie, formát popsán v `docs/datovy-model.md`,
  výpočet spotřeby sedí s hodnotami v záloze. Zatím se nic neimportovalo.
- 28. 12. 2026 – Připraven návrh vzhledu (Přehled a Tankování, mobil i počítač, tmavý režim).
- 28. 12. 2026 – Vzhled schválen. Hotová ukázka `?demo` se smyšlenými daty: všechny obrazovky,
  formuláře, statistiky, připomínky, převod zálohy a export. Testy výpočtů, převodu
  a proklikání v prohlížeči (mobil i počítač) prošly.
- 28. 12. 2026 – Prohlédnut novější a úplný export historie. Převod na něm vyzkoušen jen lokálně,
  spotřeba sedí u všech porovnatelných záznamů. Starší záloha obsahuje pár záznamů, které v nové
  chybí, proto se převádějí obě dohromady.
- Bez `?demo` aplikace zatím jen řekne, že databáze není zapojená.
- 28. 12. 2026 – V Supabase založeny tabulky `auto_*` s oprávněními a výchozími kategoriemi
  (`docs/supabase.sql`). Test oprávnění prošel na zkušební i skutečné databázi, tabulky aut
  a záznamů jsou zatím prázdné.
- 28. 12. 2026 – Aplikace napojená na databázi (`uloziste.js`) a společné přihlášení. Nový záznam dostává
  číslo už v prohlížeči, takže opakované uložení po výpadku nic nezdvojí. Vyzkoušeno proti místnímu Postgresu
  a PostgRESTu (`tests/test-databaze.js`), na skutečném Supabase s přihlášením až po zveřejnění.
- Známá věc mimo tento repozitář: když při startu vypadne signál, `rozcestnik/auth.js` ukáže „Nemáte přístup“
  místo „nejde se připojit“. Týká se všech rodinných webů.
- 28. 12. 2026 – Rozhodnuto aplikaci zatím nezveřejňovat. Dlaždice „Připravuje se“ a karta v Dokumentaci
  jsou připravené v repozitáři `rozcestnik`, větev `vyvoj/dlazdice-car-log`.
- 28. 12. 2026 – Rozhodnuto: GitHub Pages z větve `main`, protože společné přihlášení funguje jen
  na stejné adrese jako Rozcestník. Aplikace převedena do `main`.
- 28. 12. 2026 – Zveřejněno na <https://jakubpechoucek-glitch.github.io/car-log/>, dlaždice na Rozcestníku
  a karta v Dokumentaci vedou na aplikaci. Živá ukázka a přesměrování nepřihlášeného ověřeny.
- 28. 12. 2026 – Historie obou aut nahraná do databáze stejným převodem, jaký dělá aplikace; všechny záznamy
  zkontrolované proti zkoušce nanečisto. K autům doplněné údaje z dokladů, pro které má aplikace pole.
- 28. 12. 2026 – Přihlášení skutečným účtem na telefonu funguje, obě auta se načetla. Překlep v ceně
  z léta 2024 je opravený.
- **Další krok:** zapsat na telefonu první skutečné tankování (ukládání pod skutečným účtem zatím
  nevyzkoušené), přidat aplikaci na plochu a projít záznamy ve Statistiky → K ověření.
- **Známá chyba mimo tento repozitář:** při výpadku signálu při startu hlásí společné přihlášení
  (`rozcestnik/auth.js`) „Nemáte přístup“ místo „nejde se připojit“. Týká se všech rodinných webů.
