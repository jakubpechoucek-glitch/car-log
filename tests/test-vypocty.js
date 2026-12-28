// node tests/test-vypocty.js
const assert = require("assert"), V = require("../vypocty.js");
let n = 0; const test = (nazev, f) => { try { f(); n++; } catch (e) { console.error("✗ " + nazev + "\n  " + e.message); process.exitCode = 1; } };
const blizko = (a, b, tol = 0.005) => assert.ok(Math.abs(a - b) <= tol, `${a} místo ${b}`);
let id = 0; const T = (datum, km, mnozstvi, navic = {}) => ({ id: "t" + ++id, datum, km, mnozstvi, cena_celkem: mnozstvi * 40, mena: "CZK", kurz: 1, plna: true, vynechane: false, ...navic });
const N = (datum, castka, navic = {}) => ({ id: "n" + ++id, datum, castka, mena: "CZK", kurz: 1, kategorie_id: "k1", ...navic });

test("čtení čísel po česku", () => {
  assert.equal(V.cislo("1 365,30"), 1365.3); assert.equal(V.cislo("1\u00a0365,30"), 1365.3); assert.equal(V.cislo("36.9"), 36.9); assert.equal(V.cislo("1.365,30"), 1365.3);
  assert.equal(V.cislo(""), null); assert.equal(V.cislo("abc"), null); assert.equal(V.cislo("12a"), null); assert.equal(V.cislo("37,"), 37);
});
test("čtení tachometru", () => { assert.equal(V.km("48 560"), 48560); assert.equal(V.km("48.560"), 48560); assert.equal(V.km("48560,5"), null); assert.equal(V.km(""), null); });
test("posun o měsíce nepřeteče", () => { assert.equal(V.posunMesice("2026-01-31", 1), "2026-02-28"); assert.equal(V.posunMesice("2024-02-29", 12), "2025-02-28"); assert.equal(V.posunMesice("2026-01-15", -1), "2025-12-15"); assert.equal(V.konecMesice("2026-12-05"), "2026-12-31"); });
test("dny přes změnu času", () => { assert.equal(V.dnuMezi("2026-03-28", "2026-03-30"), 2); assert.equal(V.dnuMezi("2026-10-24", "2026-10-26"), 2); });

test("spotřeba mezi plnými nádržemi", () => { const u = V.useky([T("2026-01-01", 10000, 40), T("2026-01-10", 10500, 35)]); assert.equal(u.length, 1); blizko(u[0].spotreba, 7); });
test("neúplná nádrž se přičte k další plné", () => { const u = V.useky([T("2026-01-01", 10000, 40), T("2026-01-05", 10300, 20, { plna: false }), T("2026-01-10", 10700, 29)]); assert.equal(u.length, 1); blizko(u[0].spotreba, 7); assert.equal(u[0].ujeto, 700); });
test("chybějící tankování úsek zruší", () => { const u = V.useky([T("2026-01-01", 10000, 40), T("2026-01-10", 11200, 40, { vynechane: true }), T("2026-01-20", 11700, 35)]); assert.equal(u.length, 1); assert.equal(u[0].km, 11700); blizko(u[0].spotreba, 7); });
test("chybějící a zároveň neúplná: počítá se až od další plné", () => { const u = V.useky([T("2026-01-01", 10000, 40), T("2026-01-10", 11200, 20, { vynechane: true, plna: false }), T("2026-01-20", 11700, 35), T("2026-01-30", 12200, 35)]); assert.equal(u.length, 1); assert.equal(u[0].km, 12200); });
test("na pořadí zápisu nezáleží", () => { const t = [T("2026-01-10", 10500, 35), T("2026-01-01", 10000, 40)]; blizko(V.useky(t)[0].spotreba, 7); assert.equal(t[0].km, 10500); });
test("podezřelý úsek se označí a nevstupuje do průměru", () => {
  const t = [0, 1, 2, 3, 4].map((i) => T(`2026-0${i + 1}-01`, 10000 + i * 500, 35)); t.push(T("2026-06-01", 13200, 35)); const u = V.useky(t);
  assert.deepEqual(u.map((x) => x.podezrele), [false, false, false, false, true]); blizko(V.souhrnUseku(u).prumer, 7);
});
test("rada, co je nejspíš špatně", () => {
  const bezne = () => [0, 1, 2, 3, 4].map((i) => T(`2026-0${i + 1}-01`, 10000 + i * 500, 35)), druh = (dalsi) => V.useky([...bezne(), ...dalsi]).filter((u) => u.podezrele).map((u) => [u.km, u.navrh.druh, u.navrh.id]);
  const chybi = T("2026-06-01", 13200, 35), dalsi = T("2026-07-01", 13700, 35); assert.deepEqual(druh([chybi, dalsi]), [[13200, "chybi", chybi.id]]);
  const pul = T("2026-06-01", 12700, 25), zbytek = T("2026-06-02", 13000, 45); assert.deepEqual(druh([pul, zbytek]), [[12700, "neplna", pul.id], [13000, "neplna", pul.id]]);
  const moc = T("2026-06-01", 12200, 35); assert.deepEqual(druh([moc]), [[12200, "preklep", moc.id]]);
});
test("průměr je vážený kilometry", () => { const u = V.useky([T("2026-01-01", 0, 40), T("2026-01-02", 100, 10), T("2026-01-03", 1100, 60)]); blizko(V.souhrnUseku(u).prumer, 70 / 11); });
test("prázdná data nespadnou", () => { assert.deepEqual(V.useky([]), []); assert.equal(V.souhrnUseku([]), null); assert.equal(V.median([]), null); assert.equal(V.souhrn([], [], "2026-01-01", "2026-12-31").naKm, null); });

test("součet s cizí měnou a cena na km", () => {
  const s = V.souhrn([T("2026-01-01", 10000, 40), T("2026-02-01", 10500, 10, { cena_celkem: 60, mena: "EUR", kurz: 25 })], [N("2026-02-10", 500)], "2026-02-01", "2026-02-28");
  assert.equal(s.palivo, 1500); assert.equal(s.ostatni, 500); assert.equal(s.ujeto, 500); assert.equal(s.naKm, 4);
});
test("měsíce přes přelom roku", () => { const m = V.poMesicich([T("2025-12-31", 1000, 10), T("2026-01-01", 1100, 10)], [], "2025-12-15", 2); assert.deepEqual(m.map((x) => [x.od, x.palivo, x.ujeto]), [["2025-12-01", 400, 0], ["2026-01-01", 400, 100]]); });
test("roky a kategorie", () => { const n = [N("2025-05-01", 100), N("2026-05-01", 300, { kategorie_id: "k2" }), N("2026-06-01", 50)]; assert.deepEqual(V.poLetech([], n).map((r) => [r.rok, r.ostatni]), [[2025, 100], [2026, 350]]); assert.equal(V.poKategoriich(n, "2026-01-01", "2026-12-31")[0].kategorie_id, "k2"); });
test("srovnání roku ke stejnému dni", () => { assert.equal(V.obdobiRoku(2026, "2026-12-28").minuleDo, "2025-12-28"); assert.equal(V.obdobiRoku(2024, "2024-02-29").minuleDo, "2023-02-28"); assert.equal(V.obdobiRoku(2025, "2026-12-28").do, "2025-12-31"); });

test("dopočítání třetího čísla", () => {
  let v = V.dopocet({ mnozstvi: 37, cena: 36.9, celkem: null }, ["mnozstvi"], "cena"); assert.equal(v.hodnoty.celkem, 1365.3); assert.equal(v.dopoctene, "celkem");
  v = V.dopocet({ mnozstvi: 37, cena: 36.9, celkem: 1400 }, v.rucne, "celkem"); assert.equal(v.dopoctene, "cena"); blizko(v.hodnoty.cena, 37.838); assert.equal(v.hodnoty.mnozstvi, 37);
  v = V.dopocet({ mnozstvi: 40, cena: 37.838, celkem: 1400 }, v.rucne, "mnozstvi"); assert.equal(v.dopoctene, "cena"); assert.equal(v.hodnoty.cena, 35);
  v = V.dopocet({ mnozstvi: null, cena: 40, celkem: 1000 }, ["cena"], "celkem"); assert.equal(v.hodnoty.mnozstvi, 25);
  v = V.dopocet({ mnozstvi: null, cena: 40, celkem: null }, ["mnozstvi", "cena"], "mnozstvi"); assert.equal(v.dopoctene, null); assert.deepEqual(v.rucne, ["cena"]);
});
test("upozornění na překlepy", () => {
  const auto = { objem_nadrze: 55 }, t = [0, 1, 2, 3, 4, 5].map((i) => T(`2026-0${i + 1}-01`, 10000 + i * 500, 35)); const druhy = (z) => V.kontrola({ id: "nove", mena: "CZK", kurz: 1, plna: true, vynechane: false, ...z }, t, auto).map((x) => x.druh);
  assert.deepEqual(druhy({ datum: "2026-07-01", km: 13000, mnozstvi: 35, cena_celkem: 1400 }), []);
  assert.deepEqual(druhy({ datum: "2026-07-01", km: 12400, mnozstvi: 35, cena_celkem: 1400 }), ["km-nizke"]);
  assert.deepEqual(druhy({ datum: "2026-02-15", km: 13000, mnozstvi: 35, cena_celkem: 1400 }), ["km-vysoke"]);
  assert.deepEqual(druhy({ datum: "2026-07-01", km: 13500, mnozstvi: 70, cena_celkem: 2800 }), ["nadrz"]);
  assert.deepEqual(druhy({ datum: "2026-07-01", km: 13000, mnozstvi: 35, cena_celkem: 140000 }), ["cena"]);
  assert.deepEqual(druhy({ datum: "2026-07-01", km: 14000, mnozstvi: 35, cena_celkem: 1400 }), ["spotreba"]);
  assert.deepEqual(druhy({ datum: "2026-07-01", km: 14000, mnozstvi: 35, cena_celkem: 1400, vynechane: true }), []);
});

test("stav připomínky podle data i km", () => {
  const s = (p, km = 48560) => V.stavPripominky({ predstih_dni: 30, predstih_km: 1000, ...p }, "2026-12-28", km).stav;
  assert.equal(s({ termin_datum: "2026-12-27" }), "po"); assert.equal(s({ termin_datum: "2026-12-28" }), "blizi"); assert.equal(s({ termin_datum: "2027-01-27" }), "blizi"); assert.equal(s({ termin_datum: "2027-01-28" }), "ok");
  assert.equal(s({ termin_km: 50000 }), "ok"); assert.equal(s({ termin_km: 50000 }, 49000), "blizi"); assert.equal(s({ termin_km: 50000 }, 50001), "po"); assert.equal(s({ termin_datum: "2027-12-01", termin_km: 48000 }), "po"); assert.equal(s({ termin_datum: "2020-01-01", hotovo: true }), "hotovo");
});
test("další termín", () => {
  assert.deepEqual(V.dalsiTermin({ termin_datum: "2026-12-03", opakovat_mesicu: 12 }, "2026-12-28", 48560), { termin_datum: "2027-12-03", termin_km: null });
  assert.equal(V.dalsiTermin({ termin_datum: "2023-12-03", opakovat_mesicu: 12 }, "2026-12-28", 1).termin_datum, "2027-12-03");
  assert.deepEqual(V.dalsiTermin({ termin_km: 50000, opakovat_mesicu: 12, opakovat_km: 15000 }, "2026-12-28", 49800), { termin_datum: "2027-12-28", termin_km: 64800 });
  assert.equal(V.dalsiTermin({ termin_datum: "2026-12-03" }, "2026-12-28", 1), null);
  assert.equal(V.dalsiTermin({ termin_datum: "2027-01-14", opakovat_mesicu: 24 }, "2026-12-28", 1).termin_datum, "2029-01-14");
});
test("stanice podle ceny", () => { const s = V.poStanicich([T("2026-01-01", 1, 10, { stanice: "A" }), T("2026-01-02", 2, 10, { stanice: "B", cena_celkem: 300 }), T("2026-01-03", 3, 10)]); assert.deepEqual(s.map((x) => x.stanice), ["B", "A"]); });
console.log(`výpočty: ${n} testů v pořádku`);
