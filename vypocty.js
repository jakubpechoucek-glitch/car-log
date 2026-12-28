// Car-log – výpočty. Žádná práce se stránkou, takže jdou testovat v Node:
//   node tests/test-vypocty.js
(function (root) {
  "use strict";

  const JEDNOTKY = { benzin: "l", nafta: "l", lpg: "l", cng: "kg", elektro: "kWh" };
  const jednotka = (palivo) => JEDNOTKY[palivo] || "l";

  // ---------- Čísla a data ----------
  // „1 365,30“, „1365.3“ i „1.365,30“ → 1365.3; nesmysl → null
  function cislo(text) {
    if (typeof text === "number") return Number.isFinite(text) ? text : null;
    let t = String(text ?? "").replace(/[\s\u00a0\u202f]/g, "");
    if (t.includes(",")) t = t.replace(/\./g, "").replace(",", ".");
    if (!/^-?\d*\.?\d+$|^-?\d+\.$/.test(t)) return null;
    const n = parseFloat(t);
    return Number.isFinite(n) ? n : null;
  }
  // Stav tachometru: jen celé km, tečka i mezera jsou oddělovač tisíců
  function km(text) {
    const t = String(text ?? "").replace(/[\s\u00a0\u202f.]/g, "");
    return /^\d+$/.test(t) ? parseInt(t, 10) : null;
  }
  const dva = (n) => String(n).padStart(2, "0");
  const naText = (d) => `${d.getFullYear()}-${dva(d.getMonth() + 1)}-${dva(d.getDate())}`;
  const zTextu = (s) => { const [r, m, d] = s.split("-").map(Number); return new Date(r, m - 1, d); };
  const dnuMezi = (a, b) => Math.round((zTextu(b) - zTextu(a)) / 86400000);
  function posunDny(den, n) { const d = zTextu(den); d.setDate(d.getDate() + n); return naText(d); }
  // 31. 1. + 1 měsíc = 28. 2. (nepřeteče do března)
  function posunMesice(den, n) {
    const [r, m, d] = den.split("-").map(Number);
    const posledni = new Date(r, m - 1 + n + 1, 0).getDate();
    return naText(new Date(r, m - 1 + n, Math.min(d, posledni)));
  }
  const zaokrouhli = (n, mist = 2) => Math.round((n + Number.EPSILON) * 10 ** mist) / 10 ** mist;
  function median(cisla) {
    if (!cisla.length) return null;
    const s = [...cisla].sort((a, b) => a - b), p = Math.floor(s.length / 2);
    return s.length % 2 ? s[p] : (s[p - 1] + s[p]) / 2;
  }

  const vKc = (z) => (z.cena_celkem ?? z.castka ?? 0) * (z.kurz || 1);
  const cenaZaJednotku = (t) => (t.mnozstvi ? t.cena_celkem / t.mnozstvi : null);
  const serad = (tankovani) => [...tankovani].sort((a, b) => a.km - b.km || (a.datum < b.datum ? -1 : a.datum > b.datum ? 1 : 0));

  // ---------- Spotřeba ----------
  // Úsek = od jedné plné nádrže k další. Částečné tankování se přičte k nejbližší další plné.
  // „Předchozí tankování chybí“ úsek zruší. Úsek hodně mimo medián auta se označí k ověření
  // a nevstupuje do průměrů ani rekordů (typicky zapomenuté tankování).
  function useky(tankovani) {
    const vysledek = [];
    let od = null, mnozstvi = 0, kc = 0;
    for (const t of serad(tankovani)) {
      if (t.vynechane) { od = t.plna ? t : null; mnozstvi = 0; kc = 0; continue; }
      mnozstvi += t.mnozstvi; kc += vKc(t);
      if (!t.plna) continue;
      if (od && t.km > od.km) {
        const ujeto = t.km - od.km;
        vysledek.push({ id: t.id, datum: t.datum, km: t.km, ujeto, mnozstvi, kc, spotreba: (mnozstvi / ujeto) * 100, podezrele: false });
      }
      od = t; mnozstvi = 0; kc = 0;
    }
    if (vysledek.length >= 5) {
      const m = median(vysledek.map((u) => u.spotreba));
      for (const u of vysledek) u.podezrele = u.spotreba < m * 0.65 || u.spotreba > m * 1.4;
      vysledek.forEach((u, i) => { if (u.podezrele && !u.navrh) navrhni(u, vysledek[i + 1], m); });
    }
    return vysledek;
  }
  // Co je nejspíš špatně. Nízká spotřeba a hned po ní vysoká, které dohromady dají běžnou, znamená,
  // že nádrž mezi nimi nebyla plná. Samotná nízká = chybí tankování, samotná vysoká = překlep.
  function navrhni(u, dalsi, m) {
    if (u.spotreba > m) { u.navrh = { druh: "preklep", id: u.id }; return; }
    if (dalsi && dalsi.km - dalsi.ujeto === u.km && dalsi.spotreba > m * 1.15) {
      const spolu = ((u.mnozstvi + dalsi.mnozstvi) / (u.ujeto + dalsi.ujeto)) * 100;
      if (spolu > m * 0.8 && spolu < m * 1.25) { u.navrh = dalsi.navrh = { druh: "neplna", id: u.id }; return; }
    }
    u.navrh = { druh: "chybi", id: u.id };
  }
  // Všechno palivo ÷ všechny km, ne průměr z průměrů
  function souhrnUseku(seznam) {
    const dobre = seznam.filter((u) => !u.podezrele);
    const ujeto = dobre.reduce((s, u) => s + u.ujeto, 0);
    if (!ujeto) return null;
    const podle = [...dobre].sort((a, b) => a.spotreba - b.spotreba);
    return {
      prumer: (dobre.reduce((s, u) => s + u.mnozstvi, 0) / ujeto) * 100,
      kcNaKm: dobre.reduce((s, u) => s + u.kc, 0) / ujeto,
      nejlepsi: podle[0], nejhorsi: podle[podle.length - 1], pocet: dobre.length, ujeto,
    };
  }

  // ---------- Kilometry ----------
  // Nejvyšší známý stav ze všech záznamů auta
  function stavKm(vozidlo, tankovani, naklady) {
    return Math.max(vozidlo.pocatecni_km || 0, ...tankovani.map((t) => t.km), ...naklady.map((n) => n.km || 0));
  }
  // Km mezi dvěma tankováními patří dni, kdy se dotankovalo
  function ujeteKm(tankovani, od, doDne) {
    const s = serad(tankovani);
    let soucet = 0;
    for (let i = 1; i < s.length; i++) if (s[i].datum >= od && s[i].datum <= doDne) soucet += s[i].km - s[i - 1].km;
    return soucet;
  }

  // ---------- Náklady ----------
  const vObdobi = (seznam, od, doDne) => seznam.filter((z) => z.datum >= od && z.datum <= doDne);
  function souhrn(tankovani, naklady, od, doDne) {
    const t = vObdobi(tankovani, od, doDne), n = vObdobi(naklady, od, doDne);
    const palivo = t.reduce((s, z) => s + vKc(z), 0), ostatni = n.reduce((s, z) => s + vKc(z), 0);
    const ujeto = ujeteKm(tankovani, od, doDne);
    return {
      palivo, ostatni, celkem: palivo + ostatni, ujeto, tankovani: t.length, zaznamu: t.length + n.length,
      mnozstvi: t.reduce((s, z) => s + z.mnozstvi, 0), naKm: ujeto ? (palivo + ostatni) / ujeto : null,
    };
  }
  const zacatekMesice = (den) => den.slice(0, 8) + "01";
  const konecMesice = (den) => posunDny(posunMesice(zacatekMesice(den), 1), -1);
  function poMesicich(tankovani, naklady, prvni, pocet) {
    return Array.from({ length: pocet }, (_, i) => {
      const od = posunMesice(zacatekMesice(prvni), i);
      return { od, ...souhrn(tankovani, naklady, od, konecMesice(od)) };
    });
  }
  function poLetech(tankovani, naklady) {
    const roky = letaZaznamu(tankovani, naklady).reverse();
    return roky.map((r) => ({ od: `${r}-01-01`, rok: r, ...souhrn(tankovani, naklady, `${r}-01-01`, `${r}-12-31`) }));
  }
  const letaZaznamu = (tankovani, naklady) =>
    [...new Set([...tankovani, ...naklady].map((z) => +z.datum.slice(0, 4)))].sort((a, b) => b - a);
  function poKategoriich(naklady, od, doDne) {
    const m = new Map();
    for (const n of vObdobi(naklady, od, doDne)) m.set(n.kategorie_id, (m.get(n.kategorie_id) || 0) + vKc(n));
    return [...m].map(([kategorie_id, kc]) => ({ kategorie_id, kc })).sort((a, b) => b.kc - a.kc);
  }
  // Rozběhnutý rok se srovnává ke stejnému dni, ukončený celý
  function obdobiRoku(rok, dnes) {
    const bezi = +dnes.slice(0, 4) === rok;
    const den = dnes.slice(5) === "02-29" ? "02-28" : dnes.slice(5);
    return {
      od: `${rok}-01-01`, do: bezi ? dnes : `${rok}-12-31`,
      minuleOd: `${rok - 1}-01-01`, minuleDo: bezi ? `${rok - 1}-${den}` : `${rok - 1}-12-31`, bezi,
    };
  }
  function poStanicich(tankovani) {
    const m = new Map();
    for (const t of serad(tankovani)) {
      if (!t.stanice) continue;
      const s = m.get(t.stanice) || { stanice: t.stanice, pocet: 0, mnozstvi: 0, kc: 0, naposledy: "" };
      s.pocet++; s.mnozstvi += t.mnozstvi; s.kc += vKc(t); if (t.datum > s.naposledy) s.naposledy = t.datum;
      m.set(t.stanice, s);
    }
    return [...m.values()].map((s) => ({ ...s, cena: s.kc / s.mnozstvi })).sort((a, b) => a.cena - b.cena);
  }

  // ---------- Zápis tankování ----------
  // rucne = pole, která člověk napsal, od nejstaršího. Ze dvou známých se dopočítá třetí;
  // napsané množství se nikdy nepřepíše.
  function dopocet(hodnoty, rucne, zmenene) {
    const h = { ...hodnoty };
    let r = rucne.filter((x) => x !== zmenene);
    if (h[zmenene] === null) return { hodnoty: h, rucne: r, dopoctene: null };
    r.push(zmenene);
    if (r.length === 3) { const pryc = r.find((x) => x !== zmenene && x !== "mnozstvi"); r = r.filter((x) => x !== pryc); }
    if (r.length < 2) return { hodnoty: h, rucne: r, dopoctene: null };
    const chybi = ["mnozstvi", "cena", "celkem"].find((x) => !r.includes(x));
    if (chybi === "celkem") h.celkem = zaokrouhli(h.mnozstvi * h.cena, 2);
    else if (chybi === "cena") h.cena = h.mnozstvi ? zaokrouhli(h.celkem / h.mnozstvi, 3) : null;
    else h.mnozstvi = h.cena ? zaokrouhli(h.celkem / h.cena, 2) : null;
    return { hodnoty: h, rucne: r, dopoctene: chybi };
  }
  // Upozornění na překlepy; uložit jde i s nimi
  function kontrola(z, ostatni, vozidlo) {
    const varovani = [];
    const pred = ostatni.filter((t) => t.datum <= z.datum && t.id !== z.id), po = ostatni.filter((t) => t.datum > z.datum && t.id !== z.id);
    const max = pred.length ? Math.max(...pred.map((t) => t.km)) : null, min = po.length ? Math.min(...po.map((t) => t.km)) : null;
    if (z.km !== null && max !== null && z.km <= max) varovani.push({ druh: "km-nizke", km: max });
    if (z.km !== null && min !== null && z.km >= min) varovani.push({ druh: "km-vysoke", km: min });
    if (z.mnozstvi && vozidlo.objem_nadrze && z.mnozstvi > vozidlo.objem_nadrze * 1.05) varovani.push({ druh: "nadrz", objem: vozidlo.objem_nadrze });
    const jednotkove = ostatni.filter((t) => t.id !== z.id && t.mnozstvi).slice(-30).map((t) => vKc(t) / t.mnozstvi);
    if (z.mnozstvi && z.cena_celkem && jednotkove.length >= 3) {
      const c = vKc(z) / z.mnozstvi, m = median(jednotkove);
      if (c > m * 2 || c < m * 0.5) varovani.push({ druh: "cena", cena: c, obvykle: m });
    }
    if (!varovani.length && z.km !== null && z.mnozstvi) {
      const moje = useky([...ostatni.filter((t) => t.id !== z.id), { ...z, id: "nove" }]).find((u) => u.id === "nove");
      if (moje && moje.podezrele) varovani.push({ druh: "spotreba", spotreba: moje.spotreba });
    }
    return varovani;
  }

  // ---------- Připomínky ----------
  function stavPripominky(p, dnes, kmAuta) {
    const dni = p.termin_datum ? dnuMezi(dnes, p.termin_datum) : null;
    const zbyvaKm = p.termin_km ? p.termin_km - kmAuta : null;
    let stav = "ok";
    if ((dni !== null && dni <= (p.predstih_dni ?? 30)) || (zbyvaKm !== null && zbyvaKm <= (p.predstih_km ?? 1000))) stav = "blizi";
    if ((dni !== null && dni < 0) || (zbyvaKm !== null && zbyvaKm < 0)) stav = "po";
    if (p.hotovo) stav = "hotovo";
    // naléhavost: 1 km ≈ 1/35 dne, ať jdou oba druhy termínů seřadit dohromady
    const nalehavost = Math.min(dni ?? Infinity, zbyvaKm === null ? Infinity : zbyvaKm / 35);
    return { stav, dni, zbyvaKm, nalehavost };
  }
  // Další termín po „Hotovo“. Jen podle data (pojištění, STK) = drží výročí; s kilometry (olej) = ode dne provedení.
  function dalsiTermin(p, provedeno, kmAuta) {
    if (!p.opakovat_mesicu && !p.opakovat_km) return null;
    let datum = null;
    if (p.opakovat_mesicu) {
      if (p.opakovat_km || !p.termin_datum) datum = posunMesice(provedeno, p.opakovat_mesicu);
      else for (let i = 1; !datum || datum <= provedeno; i++) datum = posunMesice(p.termin_datum, p.opakovat_mesicu * i);
    }
    return { termin_datum: datum, termin_km: p.opakovat_km ? kmAuta + p.opakovat_km : null };
  }

  const api = {
    jednotka, cislo, km, naText, zTextu, dnuMezi, posunDny, posunMesice, zaokrouhli, median, vKc, cenaZaJednotku, serad,
    useky, souhrnUseku, stavKm, ujeteKm, vObdobi, souhrn, zacatekMesice, konecMesice, poMesicich, poLetech, letaZaznamu,
    poKategoriich, obdobiRoku, poStanicich, dopocet, kontrola, stavPripominky, dalsiTermin,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Vypocty = api;
})(typeof self !== "undefined" ? self : this);
