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
- **Další krok:** databázová podoba `uloziste.js` a přihlášení přes `auth.js`, pak import historie.
