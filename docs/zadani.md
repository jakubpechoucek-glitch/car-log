# Car-log – zadání

Verze 1, 28. 12. 2026. Rozhodnutí 1–6 odsouhlasena 28. 12. 2026.
Globální pravidla: `CLAUDE-global.md` v repozitáři `rozcestnik`.
Datový model a výpočty: [`datovy-model.md`](datovy-model.md).

## K čemu to je

Mít na jednom místě, kolik stojí provoz auta: tankování a spotřeba, servis,
pojištění a další náklady, a včas vědět, co se blíží (STK, olej, pojištění).
Je to další aplikace v rodině webů na Rozcestníku. Má vlastní název a vzhled;
známými aplikacemi na sledování paliva se inspiruje jen tím, co umí.

## Co umí první verze

1. **Vozidla** – víc aut, u každého palivo, objem nádrže, výchozí stav km a měna.
   Prodané auto se archivuje, historie zůstane.
2. **Tankování** – zápis na mobilu do půl minuty: km, množství, cena. Datum, auto
   a palivo jsou předvyplněné. Ze tří údajů (množství, cena za litr, celkem)
   stačí zadat dva, třetí se dopočítá. Přepínače „plná nádrž“ a „předchozí
   tankování chybí“. Stanice a poznámka jsou nepovinné.
3. **Kontrola překlepů** – upozornění, když km klesly, když je množství větší
   než nádrž nebo když spotřeba vychází výrazně mimo běžné hodnoty. Uložit jde i tak.
4. **Ostatní náklady** – servis, pneumatiky, pojištění, dálniční známka, parkování,
   mýto, mytí, pokuty a vlastní kategorie.
5. **Připomínky** – podle data, podle km, nebo co nastane dřív; jednorázové
   i opakované. Stav barvou: v pořádku / blíží se / po termínu.
6. **Přehled a grafy** – spotřeba (poslední, průměr, nejlepší, nejhorší), cena za km,
   ujeté km, vývoj spotřeby a ceny paliva, náklady po měsících a podle kategorií,
   srovnání s předchozím rokem ke stejnému dni.
7. **Import a export CSV** – jednorázový import historie, export kdykoli.
8. **Režim `?demo`** – smyšlená auta a záznamy, bez přihlášení, nic se neukládá.

## Obrazovky

| Obrazovka | Adresa | Obsah |
|---|---|---|
| Přehled | `#prehled` | vybrané auto, spotřeba, náklady měsíce, nejbližší připomínky, velké tlačítko „+ Tankování“ |
| Záznamy | `#zaznamy` | tankování a náklady v jedné časové ose, hledání, filtry, roky jdou sbalit |
| Statistiky | `#statistiky` | grafy a srovnání období |
| Připomínky | `#pripominky` | seznam podle naléhavosti, tlačítko „Hotovo“ rovnou nabídne zapsat náklad |
| Nastavení | `#nastaveni` | vozidla, kategorie, import a export |

Formuláře se otevírají v okně a mají vlastní adresu, takže je na mobilu zavře
tlačítko Zpět. V záhlaví je vždy „← Rozcestník“, i v ukázce.

## Napojení na ostatní weby

- **Rozcestník:** dlaždice se zámkem, společné přihlášení přes `rozcestnik/auth.js`.
  Vstupy se započítají do přehledu pro správce samy.
- **Dokumentace projektů:** nová karta včetně „Jak je to postavené“, počet projektů 17 → 18.
- **Akcie a ETF:** odtud se čtou denní kurzy ČNB pro přepočet na koruny (tabulka už existuje).
- **Rodinné finance:** v první verzi se nepropojují. Tankování placené kartou je už
  v pohybech z výpisů, takže by se počítalo dvakrát. Propojení se navrhne zvlášť.

## Technologie

Statická stránka bez buildu na GitHub Pages, data v rodinném Supabase projektu
s pravidly přístupu v databázi.

| Soubor | K čemu je |
|---|---|
| `index.html`, `styles.css` | stránka a vzhled |
| `app.js` | ovládání a vykreslování |
| `vypocty.js` | spotřeba, náklady, připomínky; bez práce se stránkou, s testy |
| `uloziste.js` | Supabase, nebo paměť v režimu `?demo` |
| `demo.js` | smyšlená data |
| `manifest.webmanifest`, ikony | instalace na plochu telefonu |
| `docs/supabase.sql` | tabulky a oprávnění |

## Co webová aplikace neumí stejně dobře jako nativní

- **Záznam trasy přes GPS na pozadí.** Podle dohledaných hlášení ho prohlížeče při
  zamčeném displeji zastavují. Na vlastních telefonech to zatím není vyzkoušené.
- **Připomínka, když je aplikace zavřená.** Potřebovala by server, který ji odešle.
  Náhrada: připomínka v aplikaci a export termínu do kalendáře.
- **Ceny paliv od ostatních řidičů.** Chybí komunita, která by je zapisovala.
  Zůstane vlastní historie cen podle stanic.

## Rozhodnuto

| # | Otázka | Rozhodnutí |
|---|---|---|
| 1 | Kdo záznamy vidí a zapisuje? | Celá rodina společně, u záznamu je vidět, kdo ho zadal. |
| 2 | Existuje historie k importu? | Převede se ze zálohy CSV, její formát je ověřený (viz datový model). |
| 3 | Jedna měna, nebo víc? | Víc měn, souhrny v Kč. Kurz se uloží k záznamu a jde přepsat. |
| 4 | Je potřeba auto na dvě paliva? | V první verzi jedno palivo na auto (i elektřina v kWh). Databáze bude na druhé připravená. |
| 5 | Mají být trasy přes GPS? | Vynechat. Případně později ruční kniha jízd (odkud, kam, km, účel). |
| 6 | Má jít zapisovat bez signálu? | V první verzi ne, ale rozepsaný formulář se při výpadku neztratí. Plné offline vyžaduje i úpravu společného `auth.js`, který dnes bez spojení ohlásí „Nemáte přístup“. |

## Postup

1. ~~Odsouhlasit otázky výše.~~ Hotovo 28. 12. 2026.
2. ~~Návrh vzhledu: Přehled a formulář tankování, mobil i počítač.~~ Schváleno 28. 12. 2026.
3. ~~Výpočty s testy, aplikace v režimu `?demo`.~~ Hotovo 28. 12. 2026.
4. ~~Tabulky a oprávnění v Supabase, test přístupu člena a nečlena.~~ Hotovo 28. 12. 2026.
   Aplikace je na ně napojená včetně přihlášení (28. 12. 2026).
5. Import historie, kontrola proti původním číslům.
6. ~~Nasazení, dlaždice na Rozcestníku, karta v Dokumentaci, kontrola odkazů oběma směry.~~ Hotovo 28. 12. 2026.

## Později

Druhé palivo, zápis bez signálu, mapa stanic, fotky účtenek, kniha jízd,
propojení s Rodinnými financemi.
