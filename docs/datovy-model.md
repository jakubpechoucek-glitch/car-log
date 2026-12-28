# Datový model a výpočty

Tabulky jsou ve stávajícím rodinném Supabase projektu s předponou `auto_`, založila je
migrace `carlog_tabulky`, její přesné znění je v [`supabase.sql`](supabase.sql).
Vychází z rozhodnutí v [`zadani.md`](zadani.md).

## Tabulky

Všechny mají `id uuid` (klíč) a `vytvoreno timestamptz`.

### `auto_vozidla`

| Sloupec | Typ | Poznámka |
|---|---|---|
| `nazev` | text | |
| `spz` | text, null | nepovinné, jen v databázi |
| `palivo` | text | `benzin` / `nafta` / `e85` / `lpg` / `cng` / `elektro` |
| `palivo2` | text, null | připraveno na druhé palivo |
| `objem_nadrze` | numeric, null | l, kg nebo kWh podle paliva; slouží ke kontrole překlepů |
| `pocatecni_km` | integer | stav při založení |
| `mena` | text | předvyplní se do záznamů, výchozí `CZK` |
| `aktivni` | boolean | `false` = archiv |

### `auto_tankovani`

| Sloupec | Typ | Poznámka |
|---|---|---|
| `vozidlo_id` | uuid → `auto_vozidla` | |
| `datum` | date | |
| `km` | integer | stav tachometru |
| `palivo` | text | určuje i jednotku (l / kg / kWh) |
| `mnozstvi` | numeric, > 0 | |
| `cena_celkem` | numeric, ≥ 0 | cena za jednotku se dopočítá, neukládá se |
| `mena`, `kurz` | text, numeric | kolik Kč stojí 1 jednotka měny v den záznamu; u CZK 1 |
| `plna` | boolean | natankováno doplna |
| `vynechane` | boolean | předchozí tankování v evidenci chybí |
| `stanice`, `poznamka` | text, null | |
| `zadal` | text | doplní databáze z přihlášení |
| `zdroj`, `externi_id` | text | `rucne` / `import`; druhý import nevytvoří duplicity |

### `auto_kategorie`

`nazev`, `ikona`, `poradi`, `aktivni`. Použitá kategorie se nemaže, jen skryje.

### `auto_naklady`

`vozidlo_id`, `datum`, `km` (null), `kategorie_id`, `nazev`, `castka`, `mena`, `kurz`,
`poznamka`, `zadal`, `zdroj`, `externi_id`.

### `auto_pripominky`

| Sloupec | Typ | Poznámka |
|---|---|---|
| `vozidlo_id` | uuid → `auto_vozidla` | |
| `nazev` | text | |
| `termin_datum` | date, null | aspoň jeden z termínů musí být vyplněný |
| `termin_km` | integer, null | |
| `opakovat_mesicu`, `opakovat_km` | integer, null | po „Hotovo“ se termín posune |
| `predstih_dni`, `predstih_km` | integer | výchozí 30 dní a 1 000 km |
| `hotovo` | boolean | splněná jednorázová připomínka |

## Oprávnění (Row Level Security)

- Na všech tabulkách zapnuté. Číst a zapisovat smí jen přihlášený člen rodiny
  (`je_clen()`, stejně jako u ostatních rodinných aplikací).
- Nepřihlášený nemá k tabulkám žádná práva.
- Kdo záznam zadal, zapisuje databáze, z prohlížeče to nejde podvrhnout a pozdější úprava to nezmění.
- Vozidlo se záznamy nejde smazat, jen archivovat.
- Použitá kategorie nejde smazat, dvě stejného názvu nejdou založit.
- Test: `tests/test-opravneni.sql` (člen, cizí účet, nepřihlášený, nesmyslné hodnoty). Po sobě vše vrátí zpět.
- Indexy na `vozidlo_id` + `datum` u tankování a nákladů, na `kategorie_id` u nákladů.

## Výpočty (`vypocty.js`)

**Spotřeba** se počítá jen mezi dvěma tankováními doplna:

> součet množství po předchozí plné nádrži až po tuto včetně ÷ ujeté km × 100

Příklad pro test: plná při 10 000 km, 20 l bez dotankování doplna při 10 300 km,
plná s 29 l při 10 700 km → 49 l na 700 km = **7,0 l/100 km**.

- Částečné tankování vlastní spotřebu nemá, přičte se k další plné nádrži.
- `vynechane = true` úsek přeruší: spotřeba se za něj nepočítá, náklady ano.
- Průměr = všechno palivo ÷ všechny km uzavřených úseků, ne průměr z průměrů.
- Úsek patří do měsíce, ve kterém skončil.

**Cena za km** = náklady ÷ ujeté km za stejné období; zvlášť palivo a zvlášť všechno.
**Souhrny v Kč** používají kurz uložený u záznamu, takže se zpětně nemění.
**Připomínka podle km** se porovnává s nejvyšším známým stavem km ze všech záznamů auta.

## Kurzy

Kurz se předvyplní z tabulky `akc_kurzy` (denní kurzy ČNB, plní ji Akcie a ETF),
použije se poslední kurz k datu záznamu, nejvýš 14 dní starý. Měna, která v ní není
(třeba HUF), se zatím zapíše ručně. Automatické doplnění se dořeší, pokud bude potřeba.

## Import

Zdrojový soubor zůstane jen lokálně ve složce `import/`, která je v `.gitignore`.
Po importu se porovná počet záznamů, součet litrů, součet částek a poslední stav km.

Formát ověřený na skutečné záloze: jeden soubor CSV na vozidlo, uvnitř čtyři oddíly
uvozené řádkem `## …`, každý s vlastní hlavičkou.

| Oddíl | Co se převezme | Kam |
|---|---|---|
| `Vehicle` | název, jednotky, typ paliva, aktivní | `auto_vozidla` |
| `Log` | datum, km, litry, plná nádrž, celková cena, chybějící předchozí tankování, číslo záznamu | `auto_tankovani` |
| `CostCategories` | název | `auto_kategorie` |
| `Costs` | název, datum, km, kategorie, částka, číslo záznamu | `auto_naklady` |

- `Price` je celková cena, cena za litr je `VolumePrice` (neukládá se, dopočítá se).
- Číslo záznamu (`UniqueId`) je jedinečné jen v rámci oddílu, do `externi_id` proto patří
  i vozidlo a druh záznamu.
- Km `0` u nákladu a datum připomínky `2011-01-01` znamenají „nevyplněno“.
- Spotřeba uložená v záloze slouží jen ke kontrole. Výpočet popsaný výše dává
  u všech porovnatelných záznamů stejný výsledek.
- Novější zálohy mají u data i čas (bere se jen den), u každého řádku `guid` (ten se použije
  jako `externi_id`), palivo v kódu (stovky určují druh: 1 benzin, 2 nafta, 4 LPG, 5 CNG,
  6 elektřina; na skutečné záloze ověřena jen nafta) a navíc oddíl `Category`, který se nepřevádí.
- Stejný záznam má ve starší a novější záloze jiné číslo. Shoda se proto pozná podle dne
  a km (u nákladu podle dne a částky). Díky tomu jde převést víc záloh téhož auta najednou
  a opakovaný převod nic nezdvojí.
- Příjmy a šablony z oddílu `Costs` se přeskočí a jejich počet se ukáže.

**K ověření:** úsek pod 65 % nebo nad 140 % mediánu auta se nepočítá do průměrů a nabídne se
k opravě. Nízký hned následovaný vysokým = nádrž mezi nimi nebyla plná; samotný nízký = chybí
tankování; samotný vysoký = překlep. Cena za jednotku nad dvojnásobkem nebo pod polovinou
mediánu = překlep v ceně. Aplikace nic nemění sama.
