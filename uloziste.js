// Car-log – kam se ukládá. Aplikace volá jen tyhle funkce, takže je jedno, jestli za nimi
// je paměť (ukázka) nebo rodinná databáze.
//   nacti()                 → { ja, vozidla, kategorie, tankovani, naklady, pripominky }
//   pridej(tabulka, zaznam) → uložený záznam; id dává aplikace, takže opakování po výpadku nic nezdvojí
//   uprav(tabulka, zaznam)  → uložený záznam; stačí id a změněná pole
//   pridejVse(tabulka, pole)→ nově uložené záznamy, buď všechny, nebo žádný (co už v databázi je, přeskočí)
//   smaz(tabulka, id)
//   kurz(mena, datum)       → Kč za jednotku měny, nebo null
// Chyba z databáze má navíc e.duvod: prihlaseni | spojeni | pristup | smazano | odmitnuto
window.Uloziste = (function () {
  "use strict";
  const TABULKY = ["vozidla", "kategorie", "tankovani", "naklady", "pripominky"];
  const over = (t) => { if (!TABULKY.includes(t)) throw new Error("Neznámá tabulka " + t); };
  const chyba = (duvod, text) => Object.assign(new Error(text), { duvod });

  function pamet(data) {
    let dalsi = 1;
    const kopie = (x) => JSON.parse(JSON.stringify(x));
    const vloz = (t, z) => {
      const novy = { ...kopie(z), id: z.id || "x" + dalsi++ };
      if ((t === "tankovani" || t === "naklady") && !novy.zadal) novy.zadal = data.ja;
      data[t] = [...data[t].filter((x) => x.id !== novy.id), novy];
      return kopie(novy);
    };
    return {
      async nacti() { return kopie(data); },
      async pridej(t, z) { over(t); return vloz(t, z); },
      async uprav(t, z) {
        over(t); const r = data[t].find((x) => x.id === z.id); if (!r) throw chyba("smazano", "Záznam neexistuje");
        return kopie(Object.assign(r, kopie(z)));
      },
      async pridejVse(t, pole) { over(t); return pole.map((z) => vloz(t, z)); },
      async smaz(t, id) { over(t); data[t] = data[t].filter((x) => x.id !== id); },
      async kurz(mena) { return mena === "CZK" ? 1 : data.kurzy[mena] ?? null; },
    };
  }

  // client = přihlášený klient z /rozcestnik/auth.js, ja = jméno přihlášeného
  function databaze(client, ja) {
    const LIMIT = 20000, STRANKA = 1000, KURZ_STARI = 14;                            // ms, řádky, dny
    const tab = (t) => { over(t); return client.from("auto_" + t); };
    // Kdo a kdy záznam zadal, určuje databáze, proto se to neposílá
    const cisty = ({ zadal, vytvoreno, ...z }) => z;
    async function dotaz(q) {
      const r = await q.abortSignal(AbortSignal.timeout ? AbortSignal.timeout(LIMIT) : undefined);
      if (!r.error) return r;
      const s = r.status, kod = r.error.code || "";
      const duvod = s === 401 || /^PGRST30/.test(kod) ? "prihlaseni" : !s || s >= 500 || s === 429 ? "spojeni" : s === 403 ? "pristup" : "odmitnuto";
      throw Object.assign(chyba(duvod, `${r.error.message} (${s} ${kod})`), { kod });
    }
    // Databáze vydá najednou jen omezený počet řádků, proto po stránkách
    async function vse(t) {
      const radky = [];
      for (;;) {
        const { data, count } = await dotaz(tab(t).select("*", { count: "exact" }).order("id").range(radky.length, radky.length + STRANKA - 1));
        radky.push(...data);
        if (!data.length || radky.length >= count) return radky;
      }
    }
    return {
      async nacti() {
        const vysledky = await Promise.all(TABULKY.map(vse));
        return { ja, ...Object.fromEntries(TABULKY.map((t, i) => [t, vysledky[i]])) };
      },
      async pridej(t, z) { return (await dotaz(tab(t).upsert(cisty(z), { onConflict: "id" }).select())).data[0]; },
      async uprav(t, z) {
        const { id, ...zmeny } = cisty(z), { data } = await dotaz(tab(t).update(zmeny).eq("id", id).select());
        if (!data.length) throw chyba("smazano", "Záznam v databázi už není");
        return data[0];
      },
      async pridejVse(t, pole) {
        if (!pole.length) return [];
        return (await dotaz(tab(t).upsert(pole.map(cisty), { onConflict: "vozidlo_id,externi_id", ignoreDuplicates: true }).select())).data;
      },
      async smaz(t, id) { await dotaz(tab(t).delete().eq("id", id)); },
      // Poslední kurz ČNB k danému dni; o víkendu a svátcích platí ten předchozí, moc starý se nenabídne
      async kurz(mena, datum) {
        if (mena === "CZK") return 1;
        if (!/^\d{4}-\d{2}-\d{2}$/.test(datum || "")) return null;
        const { data } = await dotaz(client.from("akc_kurzy").select("kurz").eq("mena", mena).lte("datum", datum).gte("datum", window.Vypocty.posunDny(datum, -KURZ_STARI)).order("datum", { ascending: false }).limit(1));
        return data.length ? Number(data[0].kurz) : null;
      },
    };
  }

  return { pamet, databaze };
})();
