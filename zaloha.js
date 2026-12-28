// Car-log – převod zálohy CSV na naše záznamy a export do CSV. Bez práce se stránkou:
//   node tests/test-zaloha.js
// Formát zálohy: jeden soubor na auto, oddíly uvozené řádkem „## …“, viz docs/datovy-model.md.
(function (root) {
  "use strict";
  const V = typeof module !== "undefined" && module.exports ? require("./vypocty.js") : root.Vypocty;

  // CSV podle RFC 4180: uvozovky, zdvojené uvozovky i konec řádku uvnitř hodnoty
  function radky(text, oddelovac = ",") {
    const vse = []; let r = [], h = "", uv = false;
    const t = text.replace(/^\ufeff/, "");
    for (let i = 0; i < t.length; i++) {
      const c = t[i];
      if (uv) { if (c === '"') { if (t[i + 1] === '"') { h += '"'; i++; } else uv = false; } else h += c; }
      else if (c === '"') uv = true;
      else if (c === oddelovac) { r.push(h); h = ""; }
      else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; r.push(h); h = ""; if (r.length > 1 || r[0] !== "") vse.push(r); r = []; }
      else h += c;
    }
    r.push(h); if (r.length > 1 || r[0] !== "") vse.push(r);
    return vse;
  }
  function oddily(text) {
    const o = {}; let nazev = null, hlavicka = null;
    for (const r of radky(text)) {
      if (r.length === 1 && r[0].startsWith("## ")) { nazev = r[0].slice(3).trim(); o[nazev] = []; hlavicka = null; continue; }
      if (!nazev) continue;
      if (!hlavicka) { hlavicka = r.map((x) => x.replace(/\s*\(.*\)$/, "")); continue; }
      o[nazev].push(Object.fromEntries(hlavicka.map((k, i) => [k, r[i] ?? ""])));
    }
    return o;
  }

  const PALIVA = { 100: "benzin", 200: "nafta", 300: "e85", 400: "lpg", 500: "cng", 600: "elektro" };
  const den = (s) => (/^\d{4}-\d{2}-\d{2}/.test(s) ? s.slice(0, 10) : null);

  // Vrátí { vozidlo, kategorie, tankovani, naklady, preskoceno, neznamePalivo }. Nic neopravuje.
  function prevod(text) {
    const o = oddily(text), v = (o.Vehicle || [])[0];
    if (!v || !o.Log) throw new Error("Tohle nevypadá jako záloha auta: chybí oddíl Vehicle nebo Log.");
    if (v.DistUnit !== "0" || v.FuelUnit !== "0") throw new Error("Záloha není v kilometrech a litrech, tu zatím převést neumím.");
    const kod = +v.Tank1Type, palivo = PALIVA[kod - (kod % 100)] || "benzin";
    const nazev = [v.Name, v.Description].filter(Boolean).join(" ").trim() || "Auto ze zálohy";
    let preskoceno = 0;
    const tankovani = [], naklady = [];
    for (const r of o.Log) {
      const datum = den(r.Data), km = V.cislo(r.Odo), mnozstvi = V.cislo(r.Fuel), cena = V.cislo(r.Price);
      if (!datum || km === null || !mnozstvi || mnozstvi <= 0) { preskoceno++; continue; }
      tankovani.push({
        datum, km: Math.round(km), palivo, mnozstvi, cena_celkem: cena ?? 0, mena: "CZK", kurz: 1, plna: r.Full === "1", vynechane: r.Missed === "1",
        stanice: r.City || null, poznamka: r.Notes || null, zdroj: "import", externi_id: r.guid || `${nazev}/tankovani/${r.UniqueId}`,
        spotrebaVZaloze: V.cislo(r["l/100km"]) || null,
      });
    }
    const kategorie = (o.CostCategories || []).map((k) => ({ kod: k.CostTypeID, nazev: k.Name }));
    for (const r of o.Costs || []) {
      const datum = den(r.Date), castka = V.cislo(r.Cost);
      if (!datum || castka === null || r.isIncome === "1" || r.isTemplate === "1") { preskoceno++; continue; }
      naklady.push({
        datum, km: +r.Odo || null, kodKategorie: r.CostTypeID, nazev: r.CostTitle || "Náklad", castka, mena: "CZK", kurz: 1,
        poznamka: r.Notes || null, zdroj: "import", externi_id: r.guid || `${nazev}/naklad/${r.UniqueId}`,
      });
    }
    tankovani.sort((a, b) => a.km - b.km);
    return {
      vozidlo: { nazev, palivo, objem_nadrze: V.cislo(v.Tank1Capacity) || null, pocatecni_km: tankovani.length ? tankovani[0].km : 0, mena: "CZK", aktivni: v.Active !== "0" },
      kategorie, tankovani, naklady, preskoceno, neznamePalivo: !PALIVA[kod - (kod % 100)],
    };
  }

  // Stejný záznam ve dvou zálohách má jiné číslo, proto se pozná podle dne a km (náklad podle dne, částky a názvu)
  const klicT = (t) => `${t.datum}|${t.km}`;
  const klicN = (n) => `${n.datum}|${n.castka}`;
  function slouceni(prevedene, stavajici) {
    const jeT = new Set(stavajici.tankovani.map(klicT)), jeN = new Set(stavajici.naklady.map(klicN));
    const tankovani = prevedene.tankovani.filter((t) => !jeT.has(klicT(t))), naklady = prevedene.naklady.filter((n) => !jeN.has(klicN(n)));
    return { tankovani, naklady, duplicit: prevedene.tankovani.length - tankovani.length + prevedene.naklady.length - naklady.length };
  }

  // Co si zaslouží pohled člověka: úseky mimo běžnou spotřebu a ceny za litr mimo běžnou cenu
  function kOvereni(tankovani) {
    const s = tankovani.map((t, i) => ({ id: "z" + i, ...t }));
    const spotreba = V.useky(s).filter((u) => u.podezrele && u.navrh.id === u.id);     // dvojice „nebyla plná“ jen jednou
    const ceny = s.map((t) => (t.mnozstvi ? V.vKc(t) / t.mnozstvi : null)), m = V.median(ceny.filter(Boolean));
    const cena = s.filter((t, i) => m && ceny[i] && (ceny[i] > m * 2 || ceny[i] < m * 0.5));
    return { spotreba, cena };
  }

  // ---------- Export ----------
  const pole = (h) => { const t = h === null || h === undefined ? "" : typeof h === "number" ? String(h).replace(".", ",") : typeof h === "boolean" ? (h ? "ano" : "ne") : String(h);
    const bezpecne = typeof h === "string" && /^[=+\-@\t]/.test(t) ? "'" + t : t;          // text se v Excelu nesmí spustit jako vzorec
    return /[";\n\r]/.test(bezpecne) ? '"' + bezpecne.replace(/"/g, '""') + '"' : bezpecne; };
  // Středník a desetinná čárka, ať to český Excel otevře rovnou
  function export_(data) {
    const auto = new Map(data.vozidla.map((v) => [v.id, v.nazev])), kat = new Map(data.kategorie.map((k) => [k.id, k.nazev]));
    const hl = ["Druh", "Vozidlo", "Datum", "Km", "Palivo / kategorie", "Název", "Množství", "Jednotka", "Částka", "Měna", "Kurz", "Plná nádrž", "Předchozí chybí", "Stanice", "Poznámka", "Zadal"];
    const r = [
      ...data.tankovani.map((t) => ["tankování", auto.get(t.vozidlo_id), t.datum, t.km, t.palivo, "", t.mnozstvi, V.jednotka(t.palivo), t.cena_celkem, t.mena, t.kurz, t.plna, t.vynechane, t.stanice, t.poznamka, t.zadal]),
      ...data.naklady.map((n) => ["náklad", auto.get(n.vozidlo_id), n.datum, n.km, kat.get(n.kategorie_id), n.nazev, null, "", n.castka, n.mena, n.kurz, "", "", "", n.poznamka, n.zadal]),
    ].sort((a, b) => (a[2] < b[2] ? 1 : a[2] > b[2] ? -1 : 0));
    return "\ufeff" + [hl, ...r].map((x) => x.map(pole).join(";")).join("\r\n") + "\r\n";
  }

  const api = { radky, oddily, prevod, slouceni, kOvereni, export: export_ };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Zaloha = api;
})(typeof self !== "undefined" ? self : this);
