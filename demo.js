// Car-log – smyšlená data pro ukázku (?demo). Auta, jména, stanice i částky jsou vymyšlené.
// Všechno se počítá ode dneška, aby ukázka nestárla.
window.demoData = function (dnes) {
  "use strict";
  const V = window.Vypocty;
  const pred = (n) => V.posunDny(dnes, -n);

  const vozidla = [
    { id: "v1", nazev: "Modré kombi", spz: "", palivo: "benzin", objem_nadrze: 55, pocatecni_km: 27900, mena: "CZK", aktivni: true },
    { id: "v2", nazev: "Městský elektromobil", spz: "", palivo: "elektro", objem_nadrze: 52, pocatecni_km: 8200, mena: "CZK", aktivni: true },
  ];
  const kategorie = [
    ["k1", "Servis", "servis"], ["k2", "Pneumatiky", "pneu"], ["k3", "Pojištění", "stit"], ["k4", "Dálnice a mýto", "silnice"],
    ["k5", "Parkování", "parkovani"], ["k6", "Mytí", "kapka"], ["k7", "Ostatní", "stitek"],
  ].map(([id, nazev, ikona], i) => ({ id, nazev, ikona, poradi: i + 1, aktivni: true }));

  const PUMPY = ["Pumpa U Lesa", "Pumpa Na Kopci", "Dálniční pumpa"], LIDE = ["Robin", "Alex"];
  const tankovani = [];
  const tank = (vozidlo_id, palivo, dni, km, mnozstvi, cena, navic = {}) => tankovani.push({
    id: "t" + (tankovani.length + 1), vozidlo_id, datum: pred(dni), km, palivo, mnozstvi, cena_celkem: V.zaokrouhli(mnozstvi * cena, 0),
    mena: "CZK", kurz: 1, plna: true, vynechane: false, stanice: PUMPY[tankovani.length % 7 < 4 ? 0 : tankovani.length % 7 < 6 ? 1 : 2],
    poznamka: null, zadal: LIDE[tankovani.length % 3 ? 0 : 1], ...navic,
  });
  // [dní zpět, km, litry, Kč/l, odchylky] – starší rok a půl
  [
    [742, 27900, 41.0, 35.9], [721, 28510, 40.9, 36.2], [700, 29090, 39.4, 36.4], [679, 29730, 42.2, 35.8], [657, 30310, 37.7, 35.5],
    [636, 30940, 39.7, 35.1], [614, 31520, 35.4, 34.9], [593, 32170, 39.0, 34.7], [572, 32760, 34.8, 34.9], [551, 33400, 37.1, 35.3],
    [538, 34060, 39.6, 41.5, { stanice: "Dálniční pumpa", poznamka: "cesta na dovolenou" }],
    [531, 34690, 38.4, 1.62, { mena: "EUR", kurz: 24.6, cena_celkem: 62.21, stanice: "Pumpa u moře" }],
    [517, 35330, 38.9, 35.6], [489, 35690, 20.0, 35.4, { plna: false }], [478, 36010, 21.8, 35.4], [450, 37290, 39.9, 35.2],
    [428, 37880, 37.8, 34.9], [407, 38490, 40.3, 34.6], [385, 39060, 39.0, 34.4], [362, 39620, 39.2, 34.5], [334, 40190, 39.3, 34.8],
    [301, 40750, 36.9, 35.2], [268, 41340, 37.2, 35.6], [231, 41980, 39.0, 35.9], [203, 42590, 36.6, 36.1], [172, 43260, 39.6, 36.4],
    [136, 43900, 38.7, 36.7], [117, 44520, 40.3, 36.9], [98, 45110, 36.6, 36.8], [79, 45740, 37.8, 36.6], [61, 46330, 37.2, 36.4],
    [44, 46900, 37.6, 36.5], [28, 47450, 38.0, 36.3], [15, 47990, 37.3, 36.5], [1, 48560, 38.2, 36.9],
  ].forEach(([d, km, l, c, navic]) => tank("v1", "benzin", d, km, l, c, navic));
  [[190, 8200, 38, 7.2], [168, 8420, 35.6, 7.2], [141, 8655, 37.4, 7.2], [112, 8880, 36.2, 11.9], [84, 9090, 35.9, 7.4], [57, 9290, 36.8, 7.4], [33, 9480, 37.6, 12.4], [6, 9665, 38.3, 7.4]]
    .forEach(([d, km, kwh, c], i) => tank("v2", "elektro", d, km, kwh, c, { stanice: c > 10 ? "Rychlonabíječka" : "Doma", zadal: LIDE[i % 2] }));

  const naklady = [];
  const nak = (vozidlo_id, dni, kategorie_id, nazev, castka, km = null, poznamka = null) =>
    naklady.push({ id: "n" + (naklady.length + 1), vozidlo_id, datum: pred(dni), km, kategorie_id, nazev, castka, mena: "CZK", kurz: 1, poznamka, zadal: LIDE[naklady.length % 2] });
  nak("v1", 706, "k3", "Povinné ručení a havarijní pojištění", 8900);
  nak("v1", 690, "k4", "Dálniční známka na rok", 2300);
  nak("v1", 620, "k2", "Přezutí na letní", 1100);
  nak("v1", 540, "k4", "Mýto cestou k moři", 1240);
  nak("v1", 512, "k1", "Servisní prohlídka", 6400, 35300, "olej, filtry, brzdová kapalina");
  nak("v1", 410, "k2", "Přezutí na zimní", 1150);
  nak("v1", 390, "k3", "Povinné ručení a havarijní pojištění", 9200);
  nak("v1", 340, "k4", "Dálniční známka na rok", 2440);
  nak("v1", 255, "k2", "Přezutí na letní", 1150);
  nak("v1", 214, "k5", "Parkování v centru", 180);
  nak("v1", 130, "k6", "Mytí a vysávání", 650);
  nak("v1", 104, "k1", "Výměna brzdových destiček", 4850, 44950, "přední náprava");
  nak("v1", 72, "k5", "Parkování u nádraží", 320);
  nak("v1", 41, "k1", "Nová baterie", 1990, 46980);
  nak("v1", 21, "k2", "Přezutí na zimní", 1200, 47700);
  nak("v1", 12, "k6", "Mytí", 180);
  nak("v1", 5, "k5", "Parkování v centru", 140);
  nak("v2", 160, "k3", "Povinné ručení", 3900);
  nak("v2", 48, "k7", "Koberečky do auta", 890);

  const pripominky = [
    { nazev: "Povinné ručení", termin_datum: pred(25), termin_km: null, opakovat_mesicu: 12, opakovat_km: null },
    { nazev: "STK", termin_datum: V.posunDny(dnes, 17), termin_km: null, opakovat_mesicu: 24, opakovat_km: null },
    { nazev: "Výměna oleje", termin_datum: null, termin_km: 50000, opakovat_mesicu: 12, opakovat_km: 15000 },
    { nazev: "Přezutí na letní", termin_datum: V.posunDny(dnes, 104), termin_km: null, opakovat_mesicu: 12, opakovat_km: null },
    { vozidlo_id: "v2", nazev: "Servisní prohlídka", termin_datum: V.posunDny(dnes, 150), termin_km: 20000, opakovat_mesicu: 24, opakovat_km: 30000 },
  ].map((p, i) => ({ id: "p" + (i + 1), vozidlo_id: "v1", predstih_dni: 30, predstih_km: 1000, hotovo: false, ...p }));

  return { ja: "Robin", vozidla, kategorie, tankovani, naklady, pripominky, kurzy: { EUR: 24.3, PLN: 5.7, USD: 20.9, GBP: 28.1, HUF: 0.063, CHF: 26.1 } };
};
