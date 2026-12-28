# Car-log

Rodinná webová aplikace na sledování provozu auta: tankování a spotřeba,
servis a ostatní náklady, připomínky termínů.

Stav: hotová ukázka se smyšlenými daty (`index.html?demo`). Tabulky v databázi existují, aplikace na ně zatím není napojená.

| Soubor | K čemu je |
|---|---|
| `vypocty.js` | spotřeba, náklady, připomínky, kontrola překlepů (bez práce se stránkou) |
| `zaloha.js` | převod zálohy CSV a export |
| `uloziste.js` | kam se ukládá: teď paměť, v dalším kroku databáze |
| `demo.js` | smyšlená data ukázky |
| `grafy.js`, `app.js`, `styles.css` | grafy, obrazovky, vzhled |

Testy: `node tests/test-vypocty.js`, `node tests/test-zaloha.js`, `node tests/test-prohlizec.js` (potřebuje Playwright).

- Zadání: [`docs/zadani.md`](docs/zadani.md)
- Datový model a výpočty: [`docs/datovy-model.md`](docs/datovy-model.md)
- Průběh: [`PROGRESS.md`](PROGRESS.md)

Osobní data v repozitáři nejsou, žijí v databázi za přihlášením.
