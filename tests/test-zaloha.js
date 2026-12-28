// node tests/test-zaloha.js   (smyšlená záloha je v tests/zaloha-smyslena.csv.txt)
const assert = require("assert"), fs = require("fs"), path = require("path"), V = require("../vypocty.js"), Z = require("../zaloha.js");
let n = 0; const test = (nazev, f) => { try { f(); n++; } catch (e) { console.error("✗ " + nazev + "\n  " + e.message); process.exitCode = 1; } };
const text = fs.readFileSync(path.join(__dirname, "zaloha-smyslena.csv.txt"), "utf8"), p = Z.prevod(text);

test("auto", () => { assert.equal(p.vozidlo.nazev, "Zkušební auto"); assert.equal(p.vozidlo.palivo, "nafta"); assert.equal(p.vozidlo.objem_nadrze, 55); assert.equal(p.vozidlo.pocatecni_km, 10000); });
test("tankování včetně času v datu a uvozovek v poznámce", () => {
  assert.equal(p.tankovani.length, 4); const t = p.tankovani[3]; assert.equal(t.datum, "2026-03-01"); assert.equal(t.poznamka, 'řekl "plnou", prosím'); assert.equal(t.externi_id, "g4");
  assert.equal(p.tankovani[0].vynechane, true); assert.equal(p.tankovani[1].plna, false); assert.equal(p.tankovani[1].stanice, "Pumpa U Lesa");
});
test("bez data a příjem se přeskočí a spočítá", () => { assert.equal(p.preskoceno, 2); assert.equal(p.naklady.length, 1); assert.equal(p.naklady[0].datum, "2026-02-10"); assert.equal(p.naklady[0].km, null); });
test("naše spotřeba sedí se zálohou", () => { const t = p.tankovani.map((x, i) => ({ ...x, id: i })); for (const u of V.useky(t)) assert.ok(Math.abs(u.spotreba - t[u.id].spotrebaVZaloze) < 0.01); });
test("překlep v ceně jde k ověření", () => { const o = Z.kOvereni(p.tankovani); assert.deepEqual(o.cena.map((t) => t.km), [10300]); assert.equal(o.spotreba.length, 0); });
test("cizí měna není překlep", () => { const t = p.tankovani.map((x, i) => (i === 1 ? { ...x, cena_celkem: 32, mena: "EUR", kurz: 25 } : x)); assert.equal(Z.kOvereni(t).cena.length, 0); });
test("druhý převod nic nezdvojí", () => { const s = Z.slouceni(p, p); assert.equal(s.tankovani.length + s.naklady.length, 0); assert.equal(s.duplicit, 5); });
test("cizí soubor a míle se odmítnou", () => { assert.throws(() => Z.prevod("a,b\n1,2")); assert.throws(() => Z.prevod(text.replace('"Zkušební auto","","0"', '"Zkušební auto","","1"'))); });
test("konce řádků z Windows a značka na začátku", () => assert.equal(Z.prevod("\ufeff" + text.replace(/\n/g, "\r\n")).tankovani.length, 4));
test("export: čárky, středníky a vzorce", () => {
  const t = Z.export({ vozidla: [{ id: "v", nazev: "Auto; malé" }], kategorie: [{ id: "k", nazev: "Servis" }], tankovani: [{ vozidlo_id: "v", datum: "2026-01-01", km: 10, palivo: "nafta", mnozstvi: 40.5, cena_celkem: 1600, mena: "CZK", kurz: 1, plna: true, vynechane: false, stanice: "=1+1", poznamka: null, zadal: "Robin" }], naklady: [{ vozidlo_id: "v", datum: "2026-02-01", km: null, kategorie_id: "k", nazev: "Olej", castka: 900, mena: "CZK", kurz: 1 }] });
  const r = Z.radky(t, ";"); assert.equal(r.length, 3); assert.equal(r[1][5], "Olej"); assert.equal(r[2][1], "Auto; malé"); assert.equal(r[2][6], "40,5"); assert.equal(r[2][13], "'=1+1"); assert.equal(r[2][11], "ano");
});
console.log(`záloha: ${n} testů v pořádku`);
