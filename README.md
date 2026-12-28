# Car-log

Rodinná webová aplikace na sledování provozu auta: tankování a spotřeba,
servis a ostatní náklady, připomínky termínů.

Web: <https://jakubpechoucek-glitch.github.io/car-log/> (GitHub Pages z větve `main`, nasazení = push do `main`).
Aplikace je napojená na rodinnou databázi a společné přihlášení.
Ukázka se smyšlenými daty a bez přihlášení: `index.html?demo`.

Bez `?demo` potřebuje na stejné adrese i Rozcestník (`/rozcestnik/auth.js` a `/rozcestnik/vendor/`).

| Soubor | K čemu je |
|---|---|
| `vypocty.js` | spotřeba, náklady, připomínky, kontrola překlepů (bez práce se stránkou) |
| `zaloha.js` | převod zálohy CSV a export |
| `uloziste.js` | kam se ukládá: rodinná databáze, v ukázce jen paměť |
| `demo.js` | smyšlená data ukázky |
| `grafy.js`, `app.js`, `styles.css` | grafy, obrazovky, vzhled |

Testy: `node tests/test-vypocty.js`, `node tests/test-zaloha.js`, `node tests/test-prohlizec.js` (potřebuje Playwright).
Napojení na databázi zkouší `tests/test-databaze.js` proti místnímu Postgresu a PostgRESTu, co k tomu potřebuje,
je napsané na jeho začátku. Oprávnění ve skutečné databázi ověřuje `tests/test-opravneni.sql`.

- Zadání: [`docs/zadani.md`](docs/zadani.md)
- Datový model a výpočty: [`docs/datovy-model.md`](docs/datovy-model.md)
- Průběh: [`PROGRESS.md`](PROGRESS.md)

Osobní data v repozitáři nejsou, žijí v databázi za přihlášením.
