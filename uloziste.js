// Car-log – kam se ukládá. Aplikace volá jen tyhle funkce, takže je jedno, jestli za nimi
// je paměť (ukázka) nebo databáze. Databázová podoba přibude v kroku 4 (docs/zadani.md).
//   nacti()                 → { ja, vozidla, kategorie, tankovani, naklady, pripominky }
//   uloz(tabulka, zaznam)   → uložený záznam (bez id založí nový)
//   ulozVse(tabulka, pole)  → uložené záznamy, buď všechny, nebo žádný
//   smaz(tabulka, id)
//   kurz(mena, datum)       → Kč za jednotku měny, nebo null
window.Uloziste = {
  pamet(data) {
    "use strict";
    let dalsi = 1;
    const kopie = (x) => JSON.parse(JSON.stringify(x));
    const TABULKY = ["vozidla", "kategorie", "tankovani", "naklady", "pripominky"];
    const over = (t) => { if (!TABULKY.includes(t)) throw new Error("Neznámá tabulka " + t); };
    const vloz = (t, z) => {
      const i = data[t].findIndex((x) => x.id === z.id);
      if (i >= 0) return (data[t][i] = { ...data[t][i], ...kopie(z) });
      const novy = { ...kopie(z), id: z.id || "x" + dalsi++ };
      if ((t === "tankovani" || t === "naklady") && !novy.zadal) novy.zadal = data.ja;
      data[t].push(novy);
      return novy;
    };
    return {
      async nacti() { return kopie(data); },
      async uloz(t, z) { over(t); return kopie(vloz(t, z)); },
      async ulozVse(t, pole) { over(t); return pole.map((z) => kopie(vloz(t, z))); },
      async smaz(t, id) { over(t); data[t] = data[t].filter((x) => x.id !== id); },
      async kurz(mena) { return mena === "CZK" ? 1 : data.kurzy[mena] ?? null; },
    };
  },
};
