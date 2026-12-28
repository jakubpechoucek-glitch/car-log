// Car-log – obrazovky, okna a ovládání. Výpočty jsou ve vypocty.js, ukládání v uloziste.js.
(function () {
  "use strict";
  const V = window.Vypocty, Z = window.Zaloha, G = window.Grafy;
  const NAHLED = document.documentElement.hasAttribute("data-nahled");           // ukázka mimo GitHub Pages
  const DEMO = NAHLED || new URLSearchParams(location.search).has("demo");
  const OBRAZOVKY = { prehled: "Přehled", zaznamy: "Záznamy", statistiky: "Statistiky", pripominky: "Připomínky", nastaveni: "Nastavení" };
  const PALIVA = { benzin: "Benzin", nafta: "Nafta", e85: "E85", lpg: "LPG", cng: "CNG", elektro: "Elektřina" };
  const MENY = ["CZK", "EUR", "PLN", "HUF", "USD", "GBP", "CHF"], ZNAK = { CZK: "Kč", EUR: "€", PLN: "zł", HUF: "Ft", USD: "$", GBP: "£", CHF: "CHF" };
  const MES = ["leden", "únor", "březen", "duben", "květen", "červen", "červenec", "srpen", "září", "říjen", "listopad", "prosinec"];
  const MES_V = ["lednu", "únoru", "březnu", "dubnu", "květnu", "červnu", "červenci", "srpnu", "září", "říjnu", "listopadu", "prosinci"];
  const MES_KR = ["led", "úno", "bře", "dub", "kvě", "čvn", "čvc", "srp", "zář", "říj", "lis", "pro"];

  const NAPOVEDA_GRAFU = "Ťukni na sloupec pro podrobnosti.";
  const $ = (s, k = document) => k.querySelector(s);
  const esc = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
  const dnes = () => V.naText(new Date());
  const c = (n, mist = 0) => n.toLocaleString("cs-CZ", { minimumFractionDigits: mist, maximumFractionDigits: mist });
  const kc = (n) => c(Math.round(n)) + "\u00a0Kč";
  const penize = (n, mena) => (mena === "CZK" ? kc(n) : c(n, 2) + "\u00a0" + (ZNAK[mena] || mena));
  const den = (d, rok) => { const [r, m, x] = d.split("-").map(Number); return `${x}.\u00a0${m}.` + (!rok && r === +dnes().slice(0, 4) ? "" : `\u00a0${r}`); };
  const mes = (d) => +d.slice(5, 7) - 1;
  const velke = (t) => t[0].toUpperCase() + t.slice(1);
  const pocet = (n, jeden, dva, pet) => `${c(n)}\u00a0${n === 1 ? jeden : n >= 2 && n <= 4 ? dva : pet}`;
  const doPole = (n, mist) => (n === null || n === undefined ? "" : c(n, mist));

  const IK = {
    zpet: "M19 12H5M11 6l-6 6 6 6", plus: "M12 5v14M5 12h14", dolu: "M6 9l6 6 6-6", zavrit: "M6 6l12 12M18 6L6 18", ok: "M5 12l5 5 9-10",
    pozor: "M12 4l9 16H3zM12 10v4M12 17h.01", hodiny: "M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16zM12 8v4l3 2",
    posuvniky: "M4 7h10M18 7h2M4 17h2M10 17h10M16 5a2 2 0 1 0 0 4 2 2 0 0 0 0-4zM8 15a2 2 0 1 0 0 4 2 2 0 0 0 0-4z",
    palivo: "M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z", blesk: "M13 3L5 14h6l-1 7 8-11h-6z",
    servis: "M15 4a5 5 0 0 0-5 6.5L4 16.5a2.1 2.1 0 0 0 3 3l6-6A5 5 0 0 0 20 9l-3 2-3-3 2-3z", pneu: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z",
    stit: "M12 3l7 3v5c0 5-3 8-7 10-4-2-7-5-7-10V6z", silnice: "M8 4L4 20M16 4l4 16M12 5v2M12 11v2M12 17v2", parkovani: "M5 4h14v16H5zM10 17V8h3a2.5 2.5 0 0 1 0 5h-3",
    kapka: "M6 9c2-2 4 2 6 0s4 2 6 0M6 14c2-2 4 2 6 0s4 2 6 0M6 19c2-2 4 2 6 0s4 2 6 0", stitek: "M4 5h8l8 8-7 7-9-9zM8.5 9h.01",
    dum: "M4 11l8-7 8 7v9H4z", seznam: "M9 6h11M9 12h11M9 18h11M4 6h.01M4 12h.01M4 18h.01", graf: "M5 20v-8M12 20V5M19 20v-11", auto: "M3 16v-4l2-5h12l3 5v4zM7 16a1.5 1.5 0 1 0 .01 0zM17 16a1.5 1.5 0 1 0 .01 0zM4 12h16",
  };
  const ik = (n, vel = 22, tl = 2) => `<svg width="${vel}" height="${vel}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${tl}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${IK[n] || IK.stitek}"/></svg>`;

  // ---------- Stav ----------
  let uloziste, data;
  const S = { obrazovka: "prehled", autoId: null, druh: "vse", kat: "", hledat: "", limit: 60, rok: null, sloupec: null, zUvnitr: false, zmen: 0 };
  const pamet = {                                                                   // drobnosti jen pro tento prohlížeč
    cti(k) { try { return JSON.parse(localStorage.getItem(`carlog-${k}${DEMO ? "-demo" : ""}`)); } catch (e) { return null; } },
    pis(k, h) { try { localStorage.setItem(`carlog-${k}${DEMO ? "-demo" : ""}`, JSON.stringify(h)); } catch (e) { /* soukromý režim */ } },
  };
  const auto = () => data.vozidla.find((v) => v.id === S.autoId);
  const moje = (t) => data[t].filter((z) => z.vozidlo_id === S.autoId);
  const kategorie = (id) => data.kategorie.find((k) => k.id === id) || { nazev: "Ostatní", ikona: "stitek" };
  const jedn = () => V.jednotka(auto().palivo), jedn100 = () => jedn() + "/100\u00a0km";
  const jeElektro = () => auto().palivo === "elektro";
  const slovoTank = () => (jeElektro() ? "Nabíjení" : "Tankování");
  const stavKm = () => V.stavKm(auto(), moje("tankovani"), moje("naklady"));

  function prepocti() {                                                             // co se používá na víc místech
    const t = moje("tankovani"); S.useky = V.useky(t); S.podleId = new Map(S.useky.map((u) => [u.id, u])); S.overit = Z.kOvereni(t);
  }
  const zapis = (tabulka, r) => {
    const i = data[tabulka].findIndex((x) => x.id === r.id); S.zmen++;
    if (i >= 0) data[tabulka][i] = r; else data[tabulka].push(r);
    return r;
  };
  const pridej = async (tabulka, zaznam) => zapis(tabulka, await uloziste.pridej(tabulka, zaznam));
  const uprav = async (tabulka, zaznam) => zapis(tabulka, await uloziste.uprav(tabulka, zaznam));

  let casovac;
  function zprava(text, tlacitko, akce) {
    const el = $("#zprava"); clearTimeout(casovac);
    el.innerHTML = `<span>${esc(text)}</span>${tlacitko ? `<button type="button">${esc(tlacitko)}</button>` : ""}`;
    el.classList.add("je"); if (tlacitko) $("button", el).onclick = () => { el.classList.remove("je"); akce(); };
    casovac = setTimeout(() => el.classList.remove("je"), tlacitko ? 9000 : 4500);
  }

  // Proč se to nepovedlo, lidsky. Bez známého důvodu platí věta „jinak“.
  const prihlaseniUrl = () => window.RodinaAuth.LOGIN_URL + "?next=" + encodeURIComponent(location.href);
  const proc = (e, jinak) => ({
    prihlaseni: "Přihlášení vypršelo, přihlas se znovu.", spojeni: "Nejde se připojit k databázi, zkus to znovu.", pristup: "Na tohle nemáš v databázi oprávnění.",
    smazano: "Tenhle záznam mezitím někdo smazal.", odmitnuto: "Databáze to nepřijala, zkontroluj zadané hodnoty.",
  })[e.duvod] || jinak;
  function zpravaChyba(e, jinak) {
    console.error(e);
    if (e.duvod === "prihlaseni") zprava(proc(e), "Přihlásit", () => (location.href = prihlaseniUrl())); else zprava(proc(e, jinak));
  }
  function chybaVOkne(e, jinak, dodatek = "") {
    console.error(e); const p = $("#chyba-ulozeni", okno);
    p.innerHTML = esc(`${proc(e, jinak)} ${dodatek}`) + (e.duvod === "prihlaseni" ? ` <a href="${esc(prihlaseniUrl())}">Přihlásit</a>` : ""); p.hidden = false;
  }

  // ---------- Hlavička ----------
  const zpetNaRozcestnik = () => `<a class="domu" href="${NAHLED ? "https://jakubpechoucek-glitch.github.io" : ""}/rozcestnik/">${ik("zpet", 20)}Rozcestník</a>`;
  const hlavickaBezAuta = () => `<div class="sirka"><div class="horni">${zpetNaRozcestnik()}</div>${DEMO ? `<p class="ukazka">Ukázka se smyšlenými údaji. Změny vydrží do zavření stránky.</p>` : ""}<div class="auto"><h1>Car-log</h1></div></div>`;
  function hlavicka() {
    const poTerminu = data.pripominky.filter((p) => p.vozidlo_id === S.autoId && V.stavPripominky(p, dnes(), stavKm()).stav === "po").length;
    const IKONY = { prehled: "dum", zaznamy: "seznam", statistiky: "graf", pripominky: "hodiny", nastaveni: "posuvniky" };
    return `<div class="sirka">
      <div class="horni">${zpetNaRozcestnik()}
        <a class="ozubeni" href="#nastaveni" aria-label="Nastavení">${ik("posuvniky")}</a>
        <nav aria-label="Hlavní">${Object.entries(OBRAZOVKY).map(([k, n]) => `<a href="#${k}" class="n-${k}" ${S.obrazovka === k ? 'aria-current="page"' : ""}>${ik(IKONY[k])}<span>${n}</span>${k === "pripominky" && poTerminu ? `<b class="odznak" aria-label="${poTerminu} po termínu">${poTerminu}</b>` : ""}</a>`).join("")}</nav></div>
      ${DEMO ? `<p class="ukazka">Ukázka se smyšlenými údaji. Změny vydrží do zavření stránky.</p>` : ""}
      <div class="${S.obrazovka === "prehled" ? "vrsek" : ""}"><div class="vlevo">
        <div class="auto"><h1><a href="#auta" aria-label="Vybrat auto, teď ${esc(auto().nazev)}">${esc(auto().nazev)}${ik("dolu", 22, 2.5)}</a></h1><span>${c(stavKm())} km</span></div>
        ${S.obrazovka === "prehled" ? hlavniCislo() : ""}</div>
        ${S.obrazovka === "prehled" ? cesta() : ""}</div></div>`;
  }
  const poslednich12 = () => { const u = S.useky.filter((x) => x.datum > V.posunMesice(dnes(), -12)); return u.filter((x) => !x.podezrele).length >= 2 ? { u, text: "Posledních 12 měsíců" } : { u: S.useky, text: "Za celou dobu" }; };
  function hlavniCislo() {
    const dobre = S.useky.filter((u) => !u.podezrele), u = dobre[dobre.length - 1];
    return `<div class="hlavni"><div>Spotřeba z poslední nádrže</div>${u ? `<strong>${c(u.spotreba, 1)}<small> ${jedn100()}</small></strong>` : `<p>Spočítá se po druhé plné nádrži.</p>`}</div>
      <div class="akce"><a class="btn hlavni-btn" href="#tankovani">${ik("plus", 22, 2.6)}${slovoTank()}</a><a class="btn druhe-btn" href="#naklad">${ik("plus")}Náklad</a></div>`;
  }
  function cesta() {
    const u = S.useky.slice(-8); if (u.length < 2) return "";
    const { u: rok, text } = poslednich12(), s = V.souhrnUseku(rok); if (!s) return "";
    const max = Math.max(...u.map((x) => x.spotreba), s.prumer), v = (x) => Math.round((x / max) * 112), posl = u.map((x) => x.podezrele).lastIndexOf(false);
    const cislo = (n, h, j) => `<div><span>${n}</span><b>${h}<small> ${j}</small></b></div>`;
    return `<div class="vpravo"><div class="cesta" style="--n:${u.length}" role="img" aria-label="Spotřeba v ${jedn100()} u posledních tankování: ${u.map((x) => c(x.spotreba, 1) + (x.podezrele ? " (k ověření)" : "")).join("; ")}. Průměr ${c(s.prumer, 1)}.">
        <span class="popis-prumeru">průměr ${c(s.prumer, 1)}</span>
        <div class="patniky"><i class="cara-prumeru" style="bottom:${v(s.prumer)}px"></i>${u.map((x, i) => `<div class="${x.podezrele ? "nejiste" : i === posl ? "posledni" : ""}" style="height:${v(x.spotreba)}px"></div>`).join("")}</div>
        <div class="silnice"><i></i></div>
        <div class="popisky">${u.map((x) => `<div><b>${c(x.spotreba, 1)}${x.podezrele ? "?" : ""}</b><span>${+x.datum.slice(8)}.\u00a0${+x.datum.slice(5, 7)}.</span></div>`).join("")}</div></div>
      <div class="cisla"><p>${text}</p>${cislo(jeElektro() ? "Elektřina na km" : "Palivo na km", c(s.kcNaKm, 2), "Kč")}${cislo("Nejlepší", c(s.nejlepsi.spotreba, 1), jedn())}${cislo("Nejhorší", c(s.nejhorsi.spotreba, 1), jedn())}${cislo("Průměr", c(s.prumer, 1), jedn())}</div></div>`;
  }

  // ---------- Společné kousky ----------
  const karta = (nadpis, telo, odkaz = "", trida = "") => `<section class="karta ${trida}"><div class="nadpis"><h2>${nadpis}</h2>${odkaz}</div>${telo}</section>`;
  const STAV = { po: ["zle", "pozor", "Po termínu"], blizi: ["poz", "hodiny", "Blíží se"], ok: ["ok", "ok", "V pořádku"], hotovo: ["ticho", "ok", "Hotovo"] };
  function terminText(p, s) {
    const d = [];
    if (p.termin_datum) d.push(s.dni < 0 ? `termín byl ${den(p.termin_datum)}` : s.dni === 0 ? "termín je dnes" : `${den(p.termin_datum)}, za ${pocet(s.dni, "den", "dny", "dní")}`);
    if (p.termin_km) d.push(s.zbyvaKm < 0 ? `mělo být při ${c(p.termin_km)} km` : `za ${c(s.zbyvaKm)} km`);
    return d.join(" nebo ");
  }
  function pripominkaRadek(p, sTlacitkem) {
    const s = V.stavPripominky(p, dnes(), stavKm()), [tr, ikona, text] = STAV[s.stav];
    return `<li><a class="radek" href="#pripominka-${p.id}"><span class="ctverec ${tr}">${ik(ikona)}</span><span class="stred"><b>${esc(p.nazev)}</b><span>${p.hotovo ? "splněno" : terminText(p, s)}</span></span><span class="stav ${tr}">${text}</span></a>${sTlacitkem && !p.hotovo ? `<a class="btn maly" href="#hotovo-${p.id}">Hotovo</a>` : ""}</li>`;
  }
  const serazene = () => moje("pripominky").sort((a, b) => a.hotovo - b.hotovo || V.stavPripominky(a, dnes(), stavKm()).nalehavost - V.stavPripominky(b, dnes(), stavKm()).nalehavost);
  const vsechny = () => [...moje("tankovani").map((z) => ({ ...z, typ: "t" })), ...moje("naklady").map((z) => ({ ...z, typ: "n" }))]
    .sort((a, b) => (a.datum < b.datum ? 1 : a.datum > b.datum ? -1 : (b.km || 0) - (a.km || 0)));
  function zaznamRadek(z, podrobne) {
    const t = z.typ === "t", u = t && S.podleId.get(z.id), cizi = z.mena !== "CZK";
    const pod = t ? [den(z.datum), `${c(z.mnozstvi, z.mnozstvi % 1 ? (podrobne ? 2 : 1) : 0)} ${V.jednotka(z.palivo)}`, podrobne && `${c(z.km)} km`, podrobne && z.stanice, podrobne && !z.plna && "neúplná nádrž"]
      : [den(z.datum), kategorie(z.kategorie_id).nazev, podrobne && z.km && `${c(z.km)} km`];
    const vpravo = t ? (u ? (u.podezrele ? `<span class="pozn-overit">k ověření</span>` : `${c(u.spotreba, 1)} ${jedn100()}`) : "") : "";
    return `<li><a class="radek" href="#${t ? "tankovani" : "naklad"}-${z.id}"><span class="ikona">${ik(t ? (z.palivo === "elektro" ? "blesk" : "palivo") : kategorie(z.kategorie_id).ikona)}</span>
      <span class="stred"><b>${esc(t ? (z.palivo === "elektro" ? "Nabíjení" : "Tankování") : z.nazev)}</b><span>${esc(pod.filter(Boolean).join(" · "))}</span>${podrobne && (z.poznamka || z.zadal) ? `<span>${esc([z.poznamka, z.zadal && "zapsáno: " + z.zadal].filter(Boolean).join(" · "))}</span>` : ""}</span>
      <span class="castka"><b>${kc(V.vKc(z))}</b><span>${cizi && podrobne ? penize(t ? z.cena_celkem : z.castka, z.mena) : vpravo}</span></span></a></li>`;
  }
  const legenda = () => `<div class="legenda"><span><i class="s1"></i>${jeElektro() ? "Elektřina" : "Palivo"}</span><span><i class="s2"></i>Ostatní</span></div>`;
  const popisSloupce = (m, nazev) => `${nazev}: celkem ${kc(m.celkem)}, ${jeElektro() ? "elektřina" : "palivo"} ${kc(m.palivo)}, ostatní ${kc(m.ostatni)}${m.ujeto ? `, ${c(m.ujeto)} km` : ""}`;

  // ---------- Obrazovky ----------
  const kartaPrevod = (trida = "") => karta("Převod ze zálohy", `<p>Vyber zálohy CSV z aplikace Fuelio (jeden soubor na auto, můžeš i víc najednou). Nejdřív uvidíš, co v nich je, teprve pak se uloží.</p>${DEMO ? `<p class="tlum">V ukázce soubor neopustí tohle zařízení a po zavření stránky zmizí.</p>` : ""}<label class="btn soubor">Vybrat zálohy<input type="file" id="soubor" accept=".csv,text/csv" multiple></label>`, "", trida);
  const kartaPrihlaseni = (trida = "") => (DEMO ? "" : karta("Přihlášení", `<p>Zapisuješ jako <b>${esc(data.ja)}</b>. Záznamy vidí a upravuje celá rodina.</p><button type="button" class="btn" data-akce="odhlasit">Odhlásit</button>`, "", trida));
  const bezAuta = () => karta("Začni autem", `<p>Přidej auto, které chceš sledovat. Pak do něj můžeš zapisovat tankování, náklady a termíny.</p><p><a class="btn hlavni-btn" href="#vozidlo">${ik("plus")}Přidat auto</a></p>`, "", "uzka") + kartaPrevod("uzka") + kartaPrihlaseni("uzka");
  const kresleni = {
    prehled() {
      const t = moje("tankovani"), n = moje("naklady");
      if (!t.length && !n.length) return karta("Zatím prázdno", `<p>Zapiš první tankování do plné nádrže. Od druhého se začne počítat spotřeba.</p><p><a class="btn hlavni-btn" href="#tankovani">${ik("plus")}${slovoTank()}</a></p><p class="tlum">Máš zálohu z jiné aplikace? Převedeš ji v <a href="#nastaveni">Nastavení</a>.</p>`);
      const m = V.poMesicich(t, n, V.posunMesice(V.zacatekMesice(dnes()), -5), 6), ted = m[5], min = m[4], i = mes(dnes());
      S.sloupceData = m.map((x) => ({ ...x, nazev: MES_KR[mes(x.od)], nadpis: x.celkem ? c(Math.round(x.celkem)) : "0", popis: popisSloupce(x, velke(MES[mes(x.od)])) }));
      const rozdil = Math.round(ted.celkem - min.celkem), nejblizsi = serazene().filter((p) => !p.hotovo).slice(0, 3), overit = S.overit.spotreba.length + S.overit.cena.length;
      return `<div class="mrizka-karet">
        ${karta("Připomínky", nejblizsi.length ? `<ul class="seznam">${nejblizsi.map((p) => pripominkaRadek(p)).join("")}</ul>` : `<p class="tlum">Žádné termíny. Přidej třeba STK, pojištění nebo výměnu oleje.</p><p><a class="btn maly" href="#pripominka">Přidat připomínku</a></p>`, `<a href="#pripominky">Všechny</a>`)}
        ${karta(`Náklady v ${MES_V[i]}`, `<div class="soucet"><strong>${kc(ted.celkem)}</strong><span>${min.celkem ? (rozdil === 0 ? `zatím stejně jako celý ${MES[(i + 11) % 12]}` : `zatím o ${kc(Math.abs(rozdil))} ${rozdil < 0 ? "méně" : "více"} než v celém ${MES_V[(i + 11) % 12]}`) : ""}</span></div>${legenda()}${G.sloupce(S.sloupceData, S.sloupec)}<p class="detail-sloupce" aria-live="polite">${S.sloupec === null ? NAPOVEDA_GRAFU : esc(S.sloupceData[S.sloupec]?.popis)}</p>`)}
        ${karta("Poslední záznamy", `<ul class="seznam">${vsechny().slice(0, 5).map((z) => zaznamRadek(z)).join("")}</ul>${overit ? `<p class="overit">${ik("pozor", 20)}<a href="#statistiky">${pocet(overit, "záznam", "záznamy", "záznamů")} k ověření</a></p>` : ""}`, `<a href="#zaznamy">Všechny</a>`)}
      </div>`;
    },

    zaznamy() {
      const pouzite = [...new Set(moje("naklady").map((n) => n.kategorie_id))].map((id) => ({ id, ...kategorie(id) }));
      return karta("Záznamy", `<div class="filtry"><input type="search" id="hledat" placeholder="Hledat stanici, název, poznámku" aria-label="Hledat v záznamech" value="${esc(S.hledat)}">
          <div class="prepinac" role="group" aria-label="Druh záznamu">${[["vse", "Vše"], ["t", slovoTank()], ["n", "Náklady"]].map(([k, t]) => `<button type="button" data-akce="druh" data-k="${k}" aria-pressed="${S.druh === k}">${t}</button>`).join("")}</div>
          ${S.druh === "n" && pouzite.length > 1 ? `<select id="kat" aria-label="Kategorie"><option value="">Všechny kategorie</option>${pouzite.map((k) => `<option value="${k.id}" ${S.kat === k.id ? "selected" : ""}>${esc(k.nazev)}</option>`).join("")}</select>` : ""}</div><div id="vypis">${vypis()}</div>`,
        `<span class="akce"><a class="btn maly zluty" href="#tankovani">+ ${slovoTank()}</a><a class="btn maly" href="#naklad">+ Náklad</a></span>`, "uzka");
    },

    statistiky() {
      const t = moje("tankovani"), n = moje("naklady"), roky = V.letaZaznamu(t, n);
      if (!roky.length) return karta("Statistiky", `<p class="tlum">Ukážou se po prvních záznamech.</p>`);
      if (S.rok !== "vse" && !roky.includes(S.rok)) S.rok = roky[0];
      const vse = S.rok === "vse", o = vse ? { od: "0000-01-01", do: "9999-12-31" } : V.obdobiRoku(S.rok, dnes());
      const s = V.souhrn(t, n, o.od, o.do), l = vse ? null : V.souhrn(t, n, o.minuleOd, o.minuleDo), us = S.useky.filter((u) => u.datum >= o.od && u.datum <= o.do), su = V.souhrnUseku(us);
      const lu = vse ? null : V.souhrnUseku(S.useky.filter((u) => u.datum >= o.minuleOd && u.datum <= o.minuleDo));
      const zmena = (a, b) => { if (vse || !b || a === null || a === undefined) return ""; const p = Math.round((a / b - 1) * 100); return `<em>${p === 0 ? "stejně jako" : `o ${Math.abs(p)} % ${p > 0 ? "víc" : "méně"} než`} ${o.bezi ? "loni ke stejnému dni" : "rok předtím"}</em>`; };
      const cislo = (nazev, h, z = "") => `<div><span>${nazev}</span><strong>${h}</strong>${z}</div>`;
      const sl = vse ? V.poLetech(t, n).map((x) => ({ ...x, nazev: String(x.rok), popis: popisSloupce(x, "Rok " + x.rok) })) : V.poMesicich(t, n, o.od, 12).map((x) => ({ ...x, nazev: MES_KR[mes(x.od)], popis: popisSloupce(x, velke(MES[mes(x.od)]) + " " + S.rok) }));
      S.sloupceData = sl.map((x) => ({ ...x, nadpis: x.celkem ? c(Math.round(x.celkem)) : "" }));
      const kat = V.poKategoriich(n, o.od, o.do), maxKat = kat.length ? kat[0].kc : 1, st = V.poStanicich(V.vObdobi(t, o.od, o.do)).filter((x) => x.pocet > 1 || vse === false).slice(0, 8);
      const dobre = us.filter((u) => !u.podezrele), ceny = V.serad(V.vObdobi(t, o.od, o.do)).filter((x) => x.mnozstvi && !S.overit.cena.some((y) => y.id === x.id));
      const nejdelsi = [...dobre].sort((a, b) => b.ujeto - a.ujeto)[0];
      S.grafy = { spotreba: dobre.length > 1 && { body: dobre.map((u) => ({ t: V.zTextu(u.datum), y: u.spotreba, popis: `${den(u.datum)}, ${c(u.ujeto)} km` })), prumer: su.prumer, format: (y) => `${c(y, 1)} ${jedn100()}`, nazev: "Spotřeba v čase" },
        cena: ceny.length > 1 && { body: ceny.map((x) => ({ t: V.zTextu(x.datum), y: V.vKc(x) / x.mnozstvi, popis: den(x.datum) + (x.stanice ? ", " + x.stanice : "") })), format: (y) => `${c(y, 2)} Kč/${jedn()}`, nazev: "Cena za jednotku v čase" } };
      return `<div class="prepinac roky" role="group" aria-label="Období"><button type="button" data-akce="rok" data-k="vse" aria-pressed="${vse}">Vše</button>${roky.map((r) => `<button type="button" data-akce="rok" data-k="${r}" aria-pressed="${S.rok === r}">${r}</button>`).join("")}</div>
        ${overeni()}
        <section class="karta velka-cisla">${cislo("Celkem", kc(s.celkem), l ? zmena(s.celkem, l.celkem) : "")}${cislo("Ujeto", c(s.ujeto) + " km", l ? zmena(s.ujeto, l.ujeto) : "")}${cislo("Vše na km", s.naKm ? c(s.naKm, 2) + " Kč" : "–", l ? zmena(s.naKm, l.naKm) : "")}${cislo("Spotřeba", su ? c(su.prumer, 1) + ` <small>${jedn100()}</small>` : "–", su && lu ? zmena(su.prumer, lu.prumer) : "")}</section>
        <div class="mrizka-karet dve"><div>
        ${karta("Spotřeba", S.grafy.spotreba ? `<p class="tlum">${jedn100()}, čárkovaně průměr ${c(su.prumer, 1)}</p><div class="graf" data-graf="spotreba"></div>` : `<p class="tlum">Potřebuje aspoň dva spočítané úseky.</p>`)}
        ${karta(jeElektro() ? "Cena za kWh" : "Cena za " + (jedn() === "l" ? "litr" : jedn()), S.grafy.cena ? `<p class="tlum">Kč/${jedn()}</p><div class="graf" data-graf="cena"></div>` : `<p class="tlum">Potřebuje aspoň dvě tankování.</p>`)}
        ${su ? karta("Rekordy", `<ul class="pary"><li><span>Nejúspornější nádrž</span><b>${c(su.nejlepsi.spotreba, 1)} ${jedn100()}</b><span>${den(su.nejlepsi.datum)}</span></li><li><span>Nejžíznivější nádrž</span><b>${c(su.nejhorsi.spotreba, 1)} ${jedn100()}</b><span>${den(su.nejhorsi.datum)}</span></li><li><span>Nejdál mezi plnými nádržemi</span><b>${c(nejdelsi.ujeto)} km</b><span>${den(nejdelsi.datum)}</span></li></ul>`) : ""}
        </div><div>
        ${karta(vse ? "Náklady po letech" : "Náklady po měsících", `${legenda()}${G.sloupce(S.sloupceData, S.sloupec)}<p class="detail-sloupce" aria-live="polite">${S.sloupec === null ? NAPOVEDA_GRAFU : esc(S.sloupceData[S.sloupec]?.popis)}</p>`)}
        ${karta("Ostatní náklady", kat.length ? `<ul class="pruhy">${kat.map((k) => `<li><span>${esc(kategorie(k.kategorie_id).nazev)}</span><b>${kc(k.kc)}</b><i style="width:${Math.max(1, (k.kc / maxKat) * 100)}%"></i></li>`).join("")}</ul>` : `<p class="tlum">V tomhle období žádné.</p>`)}
        ${st.length ? karta("Stanice", `<table><thead><tr><th>Stanice</th><th>Kč/${jedn()}</th><th>Počet</th></tr></thead><tbody>${st.map((x) => `<tr><td>${esc(x.stanice)}</td><td>${c(x.cena, 2)}</td><td>${x.pocet}</td></tr>`).join("")}</tbody></table>`) : ""}</div>
        </div>
        <details class="karta"><summary>Čísla v tabulce</summary><div class="posun"><table><thead><tr><th>${vse ? "Rok" : "Měsíc"}</th><th>${jeElektro() ? "Elektřina" : "Palivo"}</th><th>Ostatní</th><th>Celkem</th><th>Km</th></tr></thead><tbody>${sl.map((x) => `<tr><td>${esc(x.nazev)}</td><td>${kc(x.palivo)}</td><td>${kc(x.ostatni)}</td><td>${kc(x.celkem)}</td><td>${c(x.ujeto)}</td></tr>`).join("")}</tbody></table></div></details>`;
    },

    pripominky() {
      const p = serazene();
      return karta("Připomínky", p.length ? `<ul class="seznam s-tlacitky">${p.map((x) => pripominkaRadek(x, true)).join("")}</ul>` : `<p class="tlum">Přidej termín podle data (STK, pojištění), podle kilometrů (olej), nebo podle obojího.</p>`, `<a class="btn maly zluty" href="#pripominka">+ Přidat</a>`, "uzka");
    },

    nastaveni() {
      const k = [...data.kategorie].sort((a, b) => a.poradi - b.poradi);
      return `<div class="mrizka-karet dve"><div>${karta("Auta", `<ul class="seznam">${data.vozidla.map((v) => `<li><a class="radek" href="#vozidlo-${v.id}"><span class="ikona">${ik("auto")}</span><span class="stred"><b>${esc(v.nazev)}</b><span>${PALIVA[v.palivo]}${v.aktivni ? "" : " · vyřazené"}</span></span><span class="castka"><span>Upravit</span></span></a></li>`).join("")}</ul>`, `<a class="btn maly" href="#vozidlo">+ Přidat</a>`)}
        ${kartaPrevod()}
        ${karta("Export", `<p>Všechna auta a záznamy v jedné tabulce, kterou otevřeš v Excelu.</p><button type="button" class="btn" data-akce="export">${NAHLED ? "Zkopírovat tabulku" : "Stáhnout CSV"}</button>`)}${kartaPrihlaseni()}</div><div>${karta("Kategorie nákladů", `<ul class="seznam">${k.map((x) => `<li><a class="radek" href="#kategorie-${x.id}"><span class="ikona">${ik(x.ikona)}</span><span class="stred"><b>${esc(x.nazev)}</b>${x.aktivni ? "" : "<span>skrytá</span>"}</span><span class="castka"><span>Upravit</span></span></a></li>`).join("")}</ul>`, `<a class="btn maly" href="#kategorie">+ Přidat</a>`)}</div></div>`;
    },
  };

  function overeni() {
    const n = S.overit.spotreba, ce = S.overit.cena; if (!n.length && !ce.length) return "";
    const RADY = { chybi: [(u) => `${c(u.ujeto)} km a jen ${c(u.mnozstvi, 1)} ${jedn()}, nejspíš chybí zapsané tankování.`, "Ano, chybí"], neplna: [() => "Dohromady s dalším tankováním to vychází normálně, nejspíš tehdy nádrž nebyla plná.", "Nebyla plná"], preklep: [(u) => `${c(u.mnozstvi, 1)} ${jedn()} na ${c(u.ujeto)} km je moc, zkontroluj km a množství.`] };
    return `<details class="karta kontrola" ${n.length + ce.length < 4 ? "open" : ""}><summary>${ik("pozor", 20)}K ověření: ${pocet(n.length + ce.length, "záznam", "záznamy", "záznamů")}</summary>
      <p class="tlum">Vymykají se průměru, proto se do něj nepočítají.</p><ul class="seznam">${n.map((u) => `<li class="overit-radek"><span><b>${den(u.datum)}: ${c(u.spotreba, 1)} ${jedn100()}</b><span>${RADY[u.navrh.druh][0](u)}</span></span><span class="akce">${RADY[u.navrh.druh][1] ? `<button type="button" class="btn maly" data-akce="oprav" data-druh="${u.navrh.druh}" data-id="${u.id}">${RADY[u.navrh.druh][1]}</button>` : ""}<a class="btn maly" href="#tankovani-${u.id}">Otevřít</a></span></li>`).join("")}
      ${ce.map((t) => `<li class="overit-radek"><span><b>${den(t.datum)}: ${c(V.vKc(t) / t.mnozstvi, 2)} Kč/${jedn()}</b><span>Cena je mimo obvyklé rozmezí, nejspíš překlep.</span></span><span class="akce"><a class="btn maly" href="#tankovani-${t.id}">Otevřít</a></span></li>`).join("")}</ul></details>`;
  }

  function vypis() {
    const h = S.hledat.trim().toLowerCase();
    const vse = vsechny().filter((z) => (S.druh === "vse" || z.typ === S.druh) && (!(S.druh === "n" && S.kat) || z.kategorie_id === S.kat)
      && (!h || [z.stanice, z.nazev, z.poznamka, z.zadal, z.typ === "n" && kategorie(z.kategorie_id).nazev, den(z.datum).replace(/\u00a0/g, " ")].some((x) => x && x.toLowerCase().includes(h))));
    if (!vse.length) return `<p class="tlum prazdno">${h || S.kat ? "Nic neodpovídá hledání." : "Zatím žádné záznamy."}</p>`;
    const skupiny = new Map(); for (const z of vse.slice(0, S.limit)) { const k = z.datum.slice(0, 7); skupiny.has(k) ? skupiny.get(k).push(z) : skupiny.set(k, [z]); }
    const soucty = new Map(); for (const z of vse) soucty.set(z.datum.slice(0, 7), (soucty.get(z.datum.slice(0, 7)) || 0) + V.vKc(z));
    return [...skupiny].map(([k, r]) => `<h3>${velke(MES[+k.slice(5) - 1])} ${k.slice(0, 4)}<span>${kc(soucty.get(k))}</span></h3><ul class="seznam">${r.map((z) => zaznamRadek(z, true)).join("")}</ul>`).join("")
      + (vse.length > S.limit ? `<p><button type="button" class="btn" data-akce="dalsi">Ukázat starší (zbývá ${c(vse.length - S.limit)})</button></p>` : "");
  }

  function kresli() {
    if (!data) return;
    if (!auto()) { document.title = "Car-log"; $("#hlavicka").innerHTML = hlavickaBezAuta(); $("#obsah").innerHTML = bezAuta(); return; }
    prepocti();
    $("#hlavicka").innerHTML = hlavicka();
    $("#obsah").innerHTML = kresleni[S.obrazovka]();
    document.title = (S.obrazovka === "prehled" ? "" : OBRAZOVKY[S.obrazovka] + " · ") + "Car-log";
    const rok = $(".roky [aria-pressed=true]"); if (rok) rok.parentNode.scrollLeft = rok.offsetLeft - rok.parentNode.offsetLeft - 60;
    document.querySelectorAll("[data-graf]").forEach((el) => { const g = S.grafy[el.dataset.graf]; G.cara(el, g.body, g); });
  }

  // ---------- Okna s formuláři ----------
  const okno = $("#okno");
  let F = null;                                                                      // otevřený formulář
  const pole = (id, popis, h, o = {}) => `<div class="pole ${o.trida || ""}"><div class="popisek"><label for="${id}">${popis}</label><span id="${id}-pozn">${o.pozn || ""}</span></div><div class="vstup">
      <input id="${id}" name="${id}" type="${o.typ || "text"}" ${o.cislo ? 'inputmode="decimal"' : ""} ${o.seznam ? `list="${id}-seznam"` : ""} ${o.max ? `max="${o.max}"` : ""} maxlength="${o.delka || 200}" autocomplete="off" placeholder="${esc(o.napoveda || "")}" value="${esc(h ?? "")}">${o.jednotka ? `<span class="jednotka" id="${id}-j">${o.jednotka}</span>` : ""}${o.za || ""}</div>
      ${o.seznam ? `<datalist id="${id}-seznam">${o.seznam.map((x) => `<option value="${esc(x)}">`).join("")}</datalist>` : ""}<p class="chyba" id="${id}-chyba" hidden></p></div>`;
  const vyber = (id, popis, moznosti, h) => `<div class="pole"><div class="popisek"><label for="${id}">${popis}</label></div><div class="vstup"><select id="${id}" name="${id}">${moznosti.map(([k, t]) => `<option value="${esc(k)}" ${String(k) === String(h) ? "selected" : ""}>${esc(t)}</option>`).join("")}</select></div><p class="chyba" id="${id}-chyba" hidden></p></div>`;
  const zatrzitko = (id, popis, pod, h) => `<label class="zatrzitko" for="${id}"><input type="checkbox" id="${id}" name="${id}" ${h ? "checked" : ""}><span><b>${popis}</b><span>${pod}</span></span></label>`;
  const menaVyber = (h) => `<select id="mena" name="mena" class="mena" aria-label="Měna">${[...new Set([...MENY, h])].map((m) => `<option value="${m}" ${m === h ? "selected" : ""}>${ZNAK[m] || m}</option>`).join("")}</select>`;
  const kurzPole = (z) => `<div id="kurz-radek" ${z.mena === "CZK" ? "hidden" : ""}>${pole("kurz", "Kurz", z.mena === "CZK" ? "" : doPole(z.kurz, 3), { cislo: true, jednotka: "Kč", pozn: `<span id="v-kc"></span>` })}</div>`;
  const hodnota = (id) => $("#" + id, okno)?.value.trim() ?? "";
  const chyba = (id, text) => Object.assign(new Error(text), { pole: id });
  const nutne = (id, h, text) => { if (h === null || h === "") throw chyba(id, text); return h; };
  const nepovinneCislo = (id, cti = V.cislo) => { const t = hodnota(id); if (!t) return null; const n = cti(t); if (n === null || n < 0) throw chyba(id, "Tohle není číslo."); return n; };
  const datumZ = (id) => { const d = nutne(id, hodnota(id), "Vyber datum."); if (!/^\d{4}-\d{2}-\d{2}$/.test(d) || d < "1980-01-01") throw chyba(id, "Zkontroluj datum."); return d; };
  const minuleDatum = (id) => { const d = datumZ(id); if (d > dnes()) throw chyba(id, "Datum je v budoucnosti."); return d; };
  const kurzZ = () => { const m = hodnota("mena") || "CZK"; if (m === "CZK") return { mena: m, kurz: 1 }; const k = V.cislo(hodnota("kurz")); if (!k || k <= 0) throw chyba("kurz", "Doplň kurz, kolik korun stojí 1 " + (ZNAK[m] || m) + "."); return { mena: m, kurz: k }; };
  const volnyNazev = (n) => { if (data.kategorie.some((k) => k.id !== F.z.id && k.nazev.trim().toLowerCase() === n.toLowerCase())) throw chyba("nazev", "Taková kategorie už je."); return n; };
  const stanice = () => [...new Set(V.serad(moje("tankovani")).reverse().map((t) => t.stanice).filter(Boolean))].slice(0, 30);
  const smazatelne = { tankovani: ["tankovani", "Záznam smazán."], naklad: ["naklady", "Náklad smazán."], pripominka: ["pripominky", "Připomínka smazána."] };

  function kurzPrekresli() {
    const m = hodnota("mena") || "CZK", radek = $("#kurz-radek", okno); if (!radek) return;
    radek.hidden = m === "CZK"; const j = $("#cena-j", okno); if (j) j.textContent = ZNAK[m] || m;
    const k = V.cislo(hodnota("kurz")), n = V.cislo(hodnota(F.druh === "tankovani" ? "celkem" : "castka"));
    $("#v-kc", okno).textContent = k && n !== null ? "= " + kc(n * k) : "";
  }
  async function kurzNacti() {
    const m = hodnota("mena"), otevreny = F; if (m === "CZK") return kurzPrekresli();
    $("#kurz", okno).value = ""; kurzPrekresli();
    let k = null, rada = "Pro tuhle měnu a den kurz nemám, napiš ho ručně."; try { k = await uloziste.kurz(m, hodnota("datum")); } catch (e) { console.error(e); rada = "Kurz se nepodařilo načíst, napiš ho ručně."; }
    if (F !== otevreny || hodnota("mena") !== m || hodnota("kurz")) return;
    if (k) $("#kurz", okno).value = doPole(k, 3); else ukazChybu("kurz", rada);
    kurzPrekresli(); ulozRozepsane();
  }

  const okna = {
    tankovani: {
      nadpis: (z) => (z.id ? (jeElektro() ? "Upravit nabíjení" : "Upravit tankování") : slovoTank()), pod: () => `${auto().nazev}, ${PALIVA[auto().palivo].toLowerCase()}`, tabulka: "tankovani",
      novy: () => ({ datum: dnes(), mena: auto().mena || "CZK", kurz: 1, plna: true, vynechane: false }),
      telo(z) {
        const cena = z.mnozstvi ? z.cena_celkem / z.mnozstvi : null, j = jedn(); F.rucne = z.id ? ["mnozstvi", "celkem"] : [];
        return `${pole("km", "Stav tachometru", z.id ? c(z.km) : "", { cislo: true, jednotka: "km", trida: "obri", delka: 12 })}<div class="pod-polem"><span id="minule"></span><span id="ujeto"></span></div>
          <div class="dva">${pole("mnozstvi", "Množství", doPole(z.mnozstvi, 2), { cislo: true, jednotka: j, trida: "velke", delka: 12 })}${pole("cena", j === "l" ? "Cena za litr" : "Cena za " + j, doPole(cena, 2), { cislo: true, jednotka: ZNAK[z.mena], trida: "velke", delka: 12 })}</div>
          ${pole("celkem", "Celkem", doPole(z.cena_celkem, 2), { cislo: true, trida: "velke", za: menaVyber(z.mena), delka: 14 })}${kurzPole(z)}
          <div id="varovani" role="status"></div>
          ${zatrzitko("plna", jeElektro() ? "Nabito doplna" : "Plná nádrž", jeElektro() ? "vždy na stejnou úroveň, třeba 100 %" : "natankováno doplna", z.plna)}${zatrzitko("vynechane", "Předchozí tankování chybí", "zapomnělo se zapsat, úsek se nepočítá", z.vynechane)}
          <div class="dva">${pole("datum", "Datum", z.datum, { typ: "date", max: dnes() })}${pole("stanice", "Stanice", z.stanice, { napoveda: "nepovinné", seznam: stanice(), delka: 80 })}</div>${pole("poznamka", "Poznámka", z.poznamka, { napoveda: "nepovinné" })}`;
      },
      vysledek: true,
      cti() {
        const kmT = hodnota("km"), km = V.km(kmT); if (km === null) throw chyba("km", kmT ? "Zapiš celé kilometry, třeba 48 560." : "Doplň stav tachometru.");
        const mnozstvi = V.cislo(hodnota("mnozstvi")); if (!mnozstvi || mnozstvi <= 0) throw chyba("mnozstvi", "Doplň množství.");
        const cena_celkem = V.cislo(hodnota("celkem")); if (cena_celkem === null || cena_celkem < 0) throw chyba("celkem", "Doplň cenu.");
        return { vozidlo_id: S.autoId, km, mnozstvi, cena_celkem, palivo: F.z.palivo || auto().palivo, ...kurzZ(), plna: $("#plna", okno).checked, vynechane: $("#vynechane", okno).checked, datum: minuleDatum("datum"), stanice: hodnota("stanice") || null, poznamka: hodnota("poznamka") || null };
      },
      po: (r) => { prepocti(); const u = S.podleId.get(r.id); return `Uloženo${u ? `, ${c(u.spotreba, 1)} ${jedn100()}` : ""}.`; },
    },
    naklad: {
      nadpis: (z) => (z.id ? "Upravit náklad" : "Náklad"), pod: () => auto().nazev, tabulka: "naklady",
      novy: () => ({ datum: dnes(), mena: auto().mena || "CZK", kurz: 1 }),
      telo(z) {
        const k = data.kategorie.filter((x) => x.aktivni || x.id === z.kategorie_id).sort((a, b) => a.poradi - b.poradi);
        return `${pole("castka", "Částka", doPole(z.castka, z.castka % 1 ? 2 : 0), { cislo: true, trida: "obri", za: menaVyber(z.mena), delka: 14 })}${kurzPole(z)}
          <fieldset><legend>Kategorie</legend><div class="volby">${k.map((x) => `<label><input type="radio" name="kategorie_id" value="${x.id}" ${x.id === z.kategorie_id ? "checked" : ""}><span>${ik(x.ikona, 20)}${esc(x.nazev)}</span></label>`).join("")}</div><p class="chyba" id="kategorie_id-chyba" hidden></p></fieldset>
          ${pole("nazev", "Za co", z.nazev, { napoveda: "nepovinné, jinak název kategorie", delka: 120 })}<div class="dva">${pole("datum", "Datum", z.datum, { typ: "date", max: dnes() })}${pole("km", "Stav tachometru", z.km ? c(z.km) : "", { cislo: true, jednotka: "km", napoveda: "nepovinné", delka: 12 })}</div>${pole("poznamka", "Poznámka", z.poznamka, { napoveda: "nepovinné" })}`;
      },
      cti() {
        const castka = V.cislo(hodnota("castka")); if (castka === null || castka < 0) throw chyba("castka", "Doplň částku.");
        const kategorie_id = $("input[name=kategorie_id]:checked", okno)?.value; if (!kategorie_id) throw chyba("kategorie_id", "Vyber kategorii.");
        return { vozidlo_id: S.autoId, castka, ...kurzZ(), kategorie_id, nazev: hodnota("nazev") || kategorie(kategorie_id).nazev, datum: minuleDatum("datum"), km: nepovinneCislo("km", V.km), poznamka: hodnota("poznamka") || null };
      },
      po: () => "Náklad uložen.",
    },
    pripominka: {
      nadpis: (z) => (z.id ? "Upravit připomínku" : "Připomínka"), pod: () => auto().nazev, tabulka: "pripominky", novy: () => ({ predstih_dni: 30, predstih_km: 1000, hotovo: false }),
      telo: (z) => `${pole("nazev", "Co hlídat", z.nazev, { napoveda: "třeba STK, pojištění, olej", seznam: ["STK", "Povinné ručení", "Havarijní pojištění", "Dálniční známka", "Výměna oleje", "Servisní prohlídka", "Přezutí na zimní", "Přezutí na letní"], delka: 80 })}
        <p class="tlum">Vyplň datum, kilometry, nebo obojí. Platí, co nastane dřív.</p>
        <div class="dva">${pole("termin_datum", "Termín", z.termin_datum, { typ: "date" })}${pole("termin_km", "Při stavu", z.termin_km ? c(z.termin_km) : "", { cislo: true, jednotka: "km", napoveda: c(Math.ceil((stavKm() + 1) / 5000) * 5000), delka: 12 })}</div>
        <div class="dva">${pole("opakovat_mesicu", "Opakovat po", z.opakovat_mesicu, { cislo: true, jednotka: "měs.", delka: 3 })}${pole("opakovat_km", "Opakovat po", z.opakovat_km ? c(z.opakovat_km) : "", { cislo: true, jednotka: "km", delka: 9 })}</div>
        <div class="dva">${pole("predstih_dni", "Upozornit předem", z.predstih_dni, { cislo: true, jednotka: "dní", delka: 3 })}${pole("predstih_km", "Upozornit předem", z.predstih_km ? c(z.predstih_km) : "", { cislo: true, jednotka: "km", delka: 9 })}</div>`,
      cti() {
        const r = { vozidlo_id: S.autoId, nazev: nutne("nazev", hodnota("nazev"), "Napiš, co hlídat."), termin_datum: hodnota("termin_datum") ? datumZ("termin_datum") : null, termin_km: nepovinneCislo("termin_km", V.km), opakovat_mesicu: nepovinneCislo("opakovat_mesicu", V.km) || null, opakovat_km: nepovinneCislo("opakovat_km", V.km) || null, predstih_dni: nepovinneCislo("predstih_dni", V.km) ?? 30, predstih_km: nepovinneCislo("predstih_km", V.km) ?? 1000, hotovo: false };
        if (!r.termin_datum && !r.termin_km) throw chyba("termin_datum", "Doplň datum nebo kilometry.");
        return r;
      },
      po: () => "Připomínka uložena.",
    },
    hotovo: {
      nadpis: (z) => z.nazev, pod: (z) => (z.opakovat_mesicu || z.opakovat_km ? "Zapíšu splnění a nastavím další termín." : "Připomínka se uzavře."), tabulka: "pripominky", tlacitko: "Je to hotovo", bezMazani: true,
      telo: (z) => { const k = data.kategorie.filter((x) => x.aktivni).sort((a, b) => a.poradi - b.poradi), t = z.nazev.toLowerCase(), tip = /ručen|pojišt/.test(t) ? "stit" : /přezut|pneu/.test(t) ? "pneu" : /známk/.test(t) ? "silnice" : "servis";
        return `<div class="dva">${pole("datum", "Kdy", dnes(), { typ: "date", max: dnes() })}${pole("km", "Stav tachometru", c(stavKm()), { cislo: true, jednotka: "km", delka: 12 })}</div><div id="dalsi-termin" class="tlum" aria-live="polite"></div><div class="dva">${pole("castka", "Kolik to stálo", "", { cislo: true, jednotka: "Kč", napoveda: "nepovinné", delka: 14 })}${vyber("kategorie_id", "Kategorie", k.map((x) => [x.id, x.nazev]), (k.find((x) => x.ikona === tip) || k[0])?.id)}</div><p class="tlum">S částkou se rovnou založí i náklad.</p>`; },
      async uloz() {
        const z = F.z, d = minuleDatum("datum"), kmT = V.km(hodnota("km")); if (kmT === null) throw chyba("km", "Zapiš celé kilometry.");
        const castka = nepovinneCislo("castka"), dalsi = V.dalsiTermin(z, d, kmT);
        if (castka) await pridej("naklady", { id: F.noveId, vozidlo_id: S.autoId, datum: d, km: kmT, kategorie_id: hodnota("kategorie_id"), nazev: z.nazev, castka, mena: "CZK", kurz: 1, poznamka: null });
        await uprav("pripominky", dalsi ? { id: z.id, ...dalsi } : { id: z.id, hotovo: true });
        return dalsi ? "Hotovo, další termín je nastavený." : "Připomínka je splněná.";
      },
    },
    vozidlo: {
      nadpis: (z) => (z.id ? "Upravit auto" : "Nové auto"), pod: () => "", tabulka: "vozidla", novy: () => ({ palivo: "benzin", mena: "CZK", aktivni: true }),
      telo: (z) => `${pole("nazev", "Název", z.nazev, { napoveda: "jak autu říkáte", delka: 60 })}${vyber("palivo", "Palivo", Object.entries(PALIVA), z.palivo)}<div class="dva">${pole("objem_nadrze", "Nádrž nebo baterie", doPole(z.objem_nadrze, z.objem_nadrze % 1 ? 1 : 0), { cislo: true, jednotka: V.jednotka(z.palivo), napoveda: "nepovinné", delka: 6 })}${pole("pocatecni_km", "Km na začátku", z.pocatecni_km ? c(z.pocatecni_km) : "", { cislo: true, jednotka: "km", delka: 12 })}</div>${pole("spz", "SPZ", z.spz, { napoveda: "nepovinné", delka: 12 })}${zatrzitko("aktivni", "Auto používáme", "vyřazené zůstane i se záznamy, jen níž v seznamu", z.aktivni)}`,
      cti: () => ({ nazev: nutne("nazev", hodnota("nazev"), "Doplň název."), palivo: hodnota("palivo"), objem_nadrze: nepovinneCislo("objem_nadrze") || null, pocatecni_km: nepovinneCislo("pocatecni_km", V.km) || 0, spz: hodnota("spz") || null, mena: F.z.mena, aktivni: $("#aktivni", okno).checked }),
      po: (r) => { if (!F.z.id) vyberAuto(r.id); return "Auto uloženo."; },
    },
    kategorie: {
      nadpis: (z) => (z.id ? "Upravit kategorii" : "Nová kategorie"), pod: () => "", tabulka: "kategorie", novy: () => ({ ikona: "stitek", aktivni: true, poradi: Math.max(0, ...data.kategorie.map((k) => k.poradi)) + 1 }),
      telo: (z) => `${pole("nazev", "Název", z.nazev, { delka: 40 })}<fieldset><legend>Obrázek</legend><div class="volby">${["servis", "pneu", "stit", "silnice", "parkovani", "kapka", "palivo", "auto", "stitek"].map((x) => `<label><input type="radio" name="ikona" value="${x}" ${x === z.ikona ? "checked" : ""} aria-label="${x}"><span>${ik(x)}</span></label>`).join("")}</div></fieldset>${zatrzitko("aktivni", "Nabízet u nových nákladů", "skrytá zůstane u starších záznamů", z.aktivni)}`,
      cti: () => ({ nazev: volnyNazev(nutne("nazev", hodnota("nazev"), "Doplň název.")), ikona: $("input[name=ikona]:checked", okno).value, aktivni: $("#aktivni", okno).checked, poradi: F.z.poradi }), po: () => "Kategorie uložena.",
    },
  };

  function oknoAuta() {
    const v = [...data.vozidla].sort((a, b) => b.aktivni - a.aktivni);
    return `<div class="okno-hlava"><div><h2 id="okno-nadpis" tabindex="-1" autofocus>Vyber auto</h2></div><button type="button" class="krizek" data-akce="zavri" aria-label="Zavřít">${ik("zavrit", 24)}</button></div><div class="okno-telo"><ul class="seznam">${v.map((x) => `<li><button type="button" class="radek" data-akce="auto" data-id="${x.id}" aria-pressed="${x.id === S.autoId}"><span class="ctverec ${x.id === S.autoId ? "vybrane" : ""}">${ik(x.palivo === "elektro" ? "blesk" : "auto")}</span><span class="stred"><b>${esc(x.nazev)}</b><span>${PALIVA[x.palivo]}${x.aktivni ? "" : " · vyřazené"}</span></span></button></li>`).join("")}</ul><p><a class="btn" href="#vozidlo" data-nahradit>+ Přidat auto</a></p></div>`;
  }
  function otevriOkno(druh, id) {
    const o = okna[druh];
    if (!auto() && druh !== "vozidlo") return false;
    if (druh === "auta") { F = null; okno.innerHTML = oknoAuta(); okno.className = "uzke"; if (!okno.open) okno.showModal(); return true; }
    let z = id ? data[o.tabulka].find((x) => x.id === id) : o.novy ? o.novy() : null;
    if (!z) return false;
    if (id && z.vozidlo_id && z.vozidlo_id !== S.autoId) { vyberAuto(z.vozidlo_id); kresli(); }
    F = { druh, z, klic: location.hash, noveId: crypto.randomUUID() };
    const mazat = id && !o.bezMazani && (smazatelne[druh] || (druh === "vozidlo" && !["tankovani", "naklady", "pripominky"].some((t) => data[t].some((x) => x.vozidlo_id === id))));
    const pod = o.pod(z);
    okno.className = o.vysledek ? "" : "uzke";
    okno.innerHTML = `<form novalidate data-druh="${druh}"><div class="okno-hlava"><div><h2 id="okno-nadpis" tabindex="-1" autofocus>${esc(o.nadpis(z))}</h2>${pod ? `<p>${esc(pod)}</p>` : ""}</div><button type="button" class="krizek" data-akce="zavri" aria-label="Zavřít">${ik("zavrit", 24)}</button></div>
      <div class="okno-telo"><p id="rozepsane" hidden>Pokračuješ v rozepsaném. <button type="button" class="odkaz" data-akce="zahodit">Začít znovu</button></p>${o.telo(z)}${mazat ? `<p class="mazani"><button type="button" class="odkaz zle-text" data-akce="smazat">Smazat</button></p>` : ""}</div>
      <div class="okno-pata">${o.vysledek ? `<div id="vysledek" aria-live="polite"></div>` : ""}<p class="chyba" id="chyba-ulozeni" role="alert" hidden></p><button type="submit" class="btn hlavni-btn">${o.tlacitko || "Uložit"}</button></div></form>`;
    nactiRozepsane(); prekresliFormular();
    if (!okno.open) okno.showModal();
    $(".okno-telo", okno).scrollTop = 0;
    if (!id && matchMedia("(pointer:fine)").matches) $(".okno-telo input", okno)?.focus();
    return true;
  }

  // Rozepsaný formulář přežije výpadek, omylem zavřené okno i zavřenou stránku
  function ulozRozepsane() {
    if (!F) return; const h = {}; for (const el of okno.querySelectorAll("input[name],select[name]")) { if (el.type === "radio") { if (el.checked) h[el.name] = el.value; } else h[el.name] = el.type === "checkbox" ? el.checked : el.value; }
    const r = pamet.cti("rozepsane") || {}; r[klicRozepsane()] = { h, rucne: F.rucne, dop: F.dop, noveId: F.noveId }; pamet.pis("rozepsane", r);
  }
  const klicRozepsane = () => F.klic + "|" + (F.z.id ? "" : S.autoId);
  function smazRozepsane() { if (!F) return; const r = pamet.cti("rozepsane") || {}; delete r[klicRozepsane()]; pamet.pis("rozepsane", r); }
  function nactiRozepsane() {
    const r = (pamet.cti("rozepsane") || {})[klicRozepsane()]; if (!r) return;
    for (const el of okno.querySelectorAll("input[name],select[name]")) { const h = r.h[el.name]; if (h === undefined) continue; if (el.type === "radio") el.checked = el.value === h; else if (el.type === "checkbox") el.checked = h; else el.value = h; }
    F.rucne = r.rucne; F.dop = r.dop; F.noveId = r.noveId || F.noveId; $("#rozepsane", okno).hidden = false;
  }

  function prekresliFormular() {
    if (F.druh === "tankovani" || F.druh === "naklad") kurzPrekresli();
    if (F.druh === "hotovo") {
      const d = hodnota("datum"), k = V.km(hodnota("km")), n = d && k !== null ? V.dalsiTermin(F.z, d, k) : null;
      $("#dalsi-termin", okno).textContent = n ? "Další termín: " + [n.termin_datum && den(n.termin_datum), n.termin_km && `při ${c(n.termin_km)} km`].filter(Boolean).join(" nebo ") : "";
    }
    if (F.druh === "vozidlo") $("#objem_nadrze-j", okno).textContent = V.jednotka(hodnota("palivo"));
    if (F.druh !== "tankovani") return;
    for (const id of ["mnozstvi", "cena", "celkem"]) $(`#${id}-pozn`, okno).textContent = F.dop === id ? "dopočítáno" : "";
    const ostatni = moje("tankovani").filter((t) => t.id !== F.z.id), km = V.km(hodnota("km")), mnozstvi = V.cislo(hodnota("mnozstvi")), celkem = V.cislo(hodnota("celkem")), datum = hodnota("datum") || dnes();
    const drive = V.serad(ostatni.filter((t) => t.datum <= datum && (F.z.id ? t.km < F.z.km : true))).pop();
    $("#minule", okno).textContent = drive ? `minule ${c(drive.km)} km` : "první záznam tohoto auta"; $("#ujeto", okno).textContent = drive && km > drive.km ? `ujeto ${c(km - drive.km)} km` : "";
    const z = { id: F.z.id || "nove", km, mnozstvi, cena_celkem: celkem, mena: hodnota("mena"), kurz: hodnota("mena") === "CZK" ? 1 : V.cislo(hodnota("kurz")) || 0, plna: $("#plna", okno).checked, vynechane: $("#vynechane", okno).checked, datum };
    const texty = { "km-nizke": (v) => `Dřív už bylo zapsáno ${c(v.km)} km. Zkontroluj stav tachometru nebo datum.`, "km-vysoke": (v) => `Později je zapsáno jen ${c(v.km)} km. Zkontroluj stav tachometru nebo datum.`, nadrz: (v) => `Je to víc, než se vejde (${c(v.objem)} ${jedn()}). Zkontroluj množství.`, cena: (v) => `Vychází ${c(v.cena, 2)} Kč za ${jedn()}, obvykle to je kolem ${c(v.obvykle, 0)}. Zkontroluj cenu.`, spotreba: (v) => `Spotřeba ${c(v.spotreba, 1)} se hodně liší od průměru. Nechybí předchozí tankování?` };
    const var_ = V.kontrola(z, ostatni, auto());
    $("#varovani", okno).innerHTML = var_.map((v) => `<p>${ik("pozor")}<span>${texty[v.druh](v)}</span></p>`).join("");
    let u = null; if (km !== null && mnozstvi) { const us = V.useky([...ostatni, z]), i = us.findIndex((x) => x.id === z.id); u = us[i]; if (u) u.pred = us.slice(0, i).filter((x) => !x.podezrele).pop(); }
    const rozdil = u && u.pred ? V.zaokrouhli(u.spotreba, 1) - V.zaokrouhli(u.pred.spotreba, 1) : null;
    const duvod = km === null || !mnozstvi ? "Doplň km a množství" : z.vynechane ? "Tenhle úsek se nepočítá" : !z.plna ? "Spočítá se po další plné nádrži" : drive ? "Teď ji spočítat nejde" : "Spočítá se od příštího tankování";
    $("#vysledek", okno).innerHTML = `<span>Spotřeba z této nádrže</span>${u ? `<div><strong>${c(u.spotreba, 1)}<small> ${jedn100()}</small></strong><span>${rozdil === null ? "" : Math.abs(rozdil) < 0.05 ? "stejně jako minule" : `o ${c(Math.abs(rozdil), 1)} ${rozdil > 0 ? "víc" : "méně"} než minule`}${celkem !== null && z.kurz ? `<br>${c(u.kc / u.ujeto, 2)} Kč na km` : ""}</span></div>` : `<p>${duvod}</p>`}`;
  }
  function ukazChybu(id, text) {
    const p = $(`#${id}-chyba`, okno); if (!p) return; p.textContent = text; p.hidden = false;
    const el = $("#" + id, okno) || $(`input[name=${id}]`, okno); el?.setAttribute("aria-invalid", "true"); el?.setAttribute("aria-describedby", id + "-chyba"); return el;
  }

  async function odesli() {
    const o = okna[F.druh], tl = $("button[type=submit]", okno); if (tl.disabled) return;
    okno.querySelectorAll(".chyba").forEach((p) => (p.hidden = true)); okno.querySelectorAll("[aria-invalid]").forEach((x) => x.removeAttribute("aria-invalid"));
    tl.disabled = true;
    try {
      let text;
      if (o.uloz) text = await o.uloz();
      else { const r = await (F.z.id ? uprav(o.tabulka, { id: F.z.id, ...o.cti() }) : pridej(o.tabulka, { id: F.noveId, ...o.cti() })); text = o.po(r); }
      smazRozepsane(); F = null; zavri(); kresli(); zprava(text);
    } catch (e) {
      if (e.pole) { const el = ukazChybu(e.pole, e.message); el?.focus(); el?.scrollIntoView({ block: "center" }); }
      else chybaVOkne(e, "Uložení se nepovedlo, zkus to znovu.", "Co je napsané, zůstává.");
    } finally { tl.disabled = false; }
  }
  async function smaz() {
    const { druh, z } = F, [tabulka, text] = smazatelne[druh] || ["vozidla", "Auto smazáno."];
    try { await uloziste.smaz(tabulka, z.id); } catch (e) { return zpravaChyba(e, "Smazání se nepovedlo, zkus to znovu."); }
    S.zmen++;
    data[tabulka] = data[tabulka].filter((x) => x.id !== z.id); if (tabulka === "vozidla" && S.autoId === z.id) vyberAuto(vychoziAuto());
    smazRozepsane(); F = null; zavri(); kresli();
    zprava(text, "Vrátit zpět", async () => { try { await pridej(tabulka, z); if (!auto()) vyberAuto(vychoziAuto()); kresli(); zprava("Vráceno."); } catch (e) { zpravaChyba(e, "Vrácení se nepovedlo."); } });
  }

  // ---------- Převod záloh ----------
  let prevody = null;
  async function nactiSoubory(soubory) {
    const hotove = [], chyby = [];
    for (const f of soubory) { try { hotove.push({ soubor: f.name, ...Z.prevod(await f.text()) }); } catch (e) { chyby.push(`${f.name}: ${e.message}`); } }
    const podleAuta = new Map();                                                    // víc záloh téhož auta se spojí, největší první
    for (const p of hotove.sort((a, b) => b.tankovani.length - a.tankovani.length)) {
      const k = p.vozidlo.nazev, uz = podleAuta.get(k);
      if (!uz) { podleAuta.set(k, { ...p, soubory: [p.soubor] }); continue; }
      const s = Z.slouceni(p, uz); uz.soubory.push(p.soubor); uz.preskoceno += p.preskoceno;
      const nazvy = new Map(p.kategorie.map((x) => [x.kod, x.nazev]));
      uz.tankovani = [...uz.tankovani, ...s.tankovani].sort((a, b) => a.km - b.km);
      uz.naklady.push(...s.naklady.map((n) => ({ ...n, kodKategorie: uz.kategorie.find((x) => x.nazev === nazvy.get(n.kodKategorie))?.kod })));
    }
    prevody = [...podleAuta.values()];
    okno.className = "uzke"; F = null;
    okno.innerHTML = `<div class="okno-hlava"><div><h2 id="okno-nadpis" tabindex="-1" autofocus>Co je v záloze</h2></div><button type="button" class="krizek" data-akce="zavri-prevod" aria-label="Zavřít">${ik("zavrit", 24)}</button></div><div class="okno-telo">
      ${chyby.map((x) => `<p class="chyba">${esc(x)}</p>`).join("")}${prevody.map((p, i) => { const o = Z.kOvereni(p.tankovani), n = o.spotreba.length + o.cena.length, stejne = data.vozidla.find((v) => v.nazev === p.vozidlo.nazev);
        return `<section class="prevod"><h3>${esc(p.vozidlo.nazev)}</h3><p>${pocet(p.tankovani.length, "tankování", "tankování", "tankování")}, ${pocet(p.naklady.length, "náklad", "náklady", "nákladů")}${p.tankovani.length ? `, ${den(p.tankovani[0].datum, true)} až ${den(p.tankovani[p.tankovani.length - 1].datum, true)}` : ""}</p>${p.soubory.length > 1 ? `<p class="tlum">Spojeno ze ${p.soubory.length} záloh, opakované záznamy jen jednou.</p>` : ""}${n ? `<p class="tlum">K ověření: ${n}. Ukážu je potom ve Statistikách.</p>` : ""}${p.preskoceno ? `<p class="tlum">Přeskočeno bez data, km nebo množství: ${p.preskoceno}</p>` : ""}${p.neznamePalivo ? `<p class="tlum">Neznámé palivo, nastavil jsem benzin.</p>` : ""}
        <div class="pole"><div class="popisek"><label for="cil${i}">Uložit do</label></div><div class="vstup"><select id="cil${i}"><option value="">nové auto</option>${data.vozidla.map((v) => `<option value="${v.id}" ${stejne === v ? "selected" : ""}>${esc(v.nazev)}</option>`).join("")}<option value="-">nepřevádět</option></select></div></div></section>`; }).join("")}</div>
      <div class="okno-pata"><p class="chyba" id="chyba-ulozeni" role="alert" hidden></p>${prevody.length ? `<button type="button" class="btn hlavni-btn" data-akce="prevest">Převést</button>` : ""}</div>`;
    if (!okno.open) okno.showModal();
  }
  async function prevest(tl) {
    tl.disabled = true; let t = 0, n = 0, preskoceno = 0, posledni = null;
    try {
      for (const [i, p] of prevody.entries()) {
        const cil = $("#cil" + i, okno).value; if (cil === "-") continue;
        const v = cil ? data.vozidla.find((x) => x.id === cil) : await pridej("vozidla", { id: (p.noveId ||= crypto.randomUUID()), ...p.vozidlo });
        $("#cil" + i, okno).add(new Option(v.nazev, v.id)); $("#cil" + i, okno).value = v.id;       // opakování po chybě nezaloží auto podruhé
        const kody = new Map();
        for (const k of p.kategorie) if (p.naklady.some((x) => x.kodKategorie === k.kod)) kody.set(k.kod, (data.kategorie.find((x) => x.nazev.toLowerCase() === k.nazev.toLowerCase()) || (await pridej("kategorie", { id: (k.noveId ||= crypto.randomUUID()), ...okna.kategorie.novy(), nazev: k.nazev }))).id);
        const nahradni = data.kategorie.find((k) => k.nazev === "Ostatní") || data.kategorie[0];
        const s = Z.slouceni(p, { tankovani: data.tankovani.filter((x) => x.vozidlo_id === v.id), naklady: data.naklady.filter((x) => x.vozidlo_id === v.id) });
        data.tankovani.push(...(await uloziste.pridejVse("tankovani", s.tankovani.map(({ spotrebaVZaloze, ...x }) => ({ ...x, vozidlo_id: v.id })))));
        data.naklady.push(...(await uloziste.pridejVse("naklady", s.naklady.map(({ kodKategorie, ...x }) => ({ ...x, vozidlo_id: v.id, kategorie_id: kody.get(kodKategorie) || nahradni.id })))));
        t += s.tankovani.length; n += s.naklady.length; preskoceno += s.duplicit; posledni = posledni || v.id;
      }
      S.zmen++; try { data = await uloziste.nacti(); } catch (e) { console.error(e); }                 // jistota, že je vidět i to, co se uložilo napoprvé
      if (posledni) vyberAuto(posledni);
      prevody = null; okno.close(); location.hash = "#prehled"; kresli(); zprava(posledni ? `Převedeno: ${c(t)} tankování a ${pocet(n, "náklad", "náklady", "nákladů")}${preskoceno ? `, ${c(preskoceno)} už tu bylo` : ""}.` : "Nic se nepřevedlo.");
    } catch (e) { chybaVOkne(e, "Převod se nedokončil, zkus to znovu.", "Co už je uložené, se nezdvojí."); tl.disabled = false; }
  }
  async function exportuj() {
    const text = Z.export(data);
    if (NAHLED) { try { await navigator.clipboard.writeText(text); zprava("Tabulka je zkopírovaná."); } catch (e) { zprava("Prohlížeč kopírování nepovolil."); } return; }
    const a = Object.assign(document.createElement("a"), { href: URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" })), download: `car-log-${dnes()}.csv` });
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000); zprava("Export je stažený.");
  }

  // ---------- Adresy a ovládání ----------
  const vychoziAuto = () => (data.vozidla.find((v) => v.aktivni) || data.vozidla[0])?.id ?? null;
  function vyberAuto(id) { S.autoId = id; S.sloupec = null; S.rok = null; S.limit = 60; S.kat = ""; S.hledat = ""; pamet.pis("auto", id); }
  function trasa() {
    const h = location.hash.slice(1), [druh, ...zbytek] = h.split("-"), id = zbytek.join("-");
    if ((druh === "auta" || okna[druh]) && otevriOkno(druh, id)) return;
    if (okno.open) okno.close(); F = null;
    const nova = OBRAZOVKY[h] ? h : "prehled";
    if (h && !OBRAZOVKY[h]) history.replaceState(null, "", "#prehled");             // smazaný záznam nebo neznámá adresa
    if (nova !== S.obrazovka) { S.obrazovka = nova; S.sloupec = null; kresli(); scrollTo(0, 0); }
  }
  // Zavření okna = krok zpět, aby tlačítko Zpět v telefonu fungovalo stejně jako křížek
  function zavri() {
    if (okno.open) okno.close();
    if (S.zUvnitr && !NAHLED) { S.zUvnitr = false; history.back(); }
    else { S.zUvnitr = false; history.replaceState(null, "", "#" + S.obrazovka); }
  }

  const akce = {
    zavri, "zavri-prevod": () => { okno.close(); prevody = null; },
    zahodit() { smazRozepsane(); otevriOkno(F.druh, F.z.id); },
    smazat: smaz, export: exportuj, prevest, znovu: () => location.reload(),
    odhlasit() { pamet.pis("rozepsane", {}); window.RodinaAuth.odhlasit(); },
    auto(b) { vyberAuto(b.dataset.id); zavri(); kresli(); },
    druh(b) { S.druh = b.dataset.k; S.limit = 60; kresli(); }, rok(b) { S.rok = b.dataset.k === "vse" ? "vse" : +b.dataset.k; S.sloupec = null; kresli(); },
    dalsi() { S.limit += 100; $("#vypis").innerHTML = vypis(); },
    sloupec(b) {
      const i = +b.dataset.i; S.sloupec = S.sloupec === i ? null : i;
      b.parentNode.querySelectorAll("button").forEach((x, j) => x.setAttribute("aria-pressed", j === S.sloupec)); b.closest(".karta").querySelector(".detail-sloupce").textContent = S.sloupec === null ? NAPOVEDA_GRAFU : S.sloupceData[i].popis;
    },
    async oprav(b) {
      const id = b.dataset.id, neplna = b.dataset.druh === "neplna", zmen = (ano) => uprav("tankovani", { id, ...(neplna ? { plna: !ano } : { vynechane: ano }) }); b.disabled = true;
      try { await zmen(true); kresli(); zprava(neplna ? "Označeno jako neúplná nádrž." : "Úsek se už nepočítá.", "Vrátit zpět", async () => { try { await zmen(false); kresli(); } catch (e) { zpravaChyba(e, "Vrácení se nepovedlo."); } }); }
      catch (e) { b.disabled = false; zpravaChyba(e, "Uložení se nepovedlo, zkus to znovu."); }
    },
  };

  document.addEventListener("click", (e) => {
    const b = e.target.closest("[data-akce]"); if (b) { akce[b.dataset.akce](b); return; }
    const a = e.target.closest('a[href^="#"]'); if (!a || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const druh = a.getAttribute("href").slice(1).split("-")[0];
    if (druh === "auta" || okna[druh]) { if ("nahradit" in a.dataset) { e.preventDefault(); location.replace(a.getAttribute("href")); } else S.zUvnitr = true; } else S.zUvnitr = false;
  });
  okno.addEventListener("cancel", (e) => { e.preventDefault(); prevody ? akce["zavri-prevod"]() : zavri(); });
  okno.addEventListener("click", (e) => { if (e.target === okno && !F) prevody ? akce["zavri-prevod"]() : zavri(); });
  // Ukládá se na kliknutí (Enter ho vyvolá taky): v uzavřeném rámu prohlížeč událost submit vůbec nepošle
  okno.addEventListener("submit", (e) => e.preventDefault());
  okno.addEventListener("click", (e) => { if (e.target.closest("button[type=submit]")) { e.preventDefault(); odesli(); } });
  okno.addEventListener("input", (e) => {
    if (!F) return; const id = e.target.id; const p = $(`#${id || e.target.name}-chyba`, okno); if (p) { p.hidden = true; e.target.removeAttribute("aria-invalid"); }
    if (F.druh === "tankovani" && ["mnozstvi", "cena", "celkem"].includes(id)) {
      const v = V.dopocet({ mnozstvi: V.cislo(hodnota("mnozstvi")), cena: V.cislo(hodnota("cena")), celkem: V.cislo(hodnota("celkem")) }, F.rucne || [], id);
      F.rucne = v.rucne; F.dop = v.dopoctene; if (v.dopoctene) $("#" + v.dopoctene, okno).value = doPole(v.hodnoty[v.dopoctene], 2);
    }
    if (id === "mena") kurzNacti();
    prekresliFormular(); ulozRozepsane();
  });
  document.addEventListener("input", (e) => { if (e.target.id === "hledat") { S.hledat = e.target.value; S.limit = 60; $("#vypis").innerHTML = vypis(); } });
  document.addEventListener("change", (e) => {
    if (e.target.id === "kat") { S.kat = e.target.value; $("#vypis").innerHTML = vypis(); }
    if (e.target.id === "soubor" && e.target.files.length) { nactiSoubory([...e.target.files]); e.target.value = ""; }
  });
  addEventListener("hashchange", trasa);

  // Zapisuje víc lidí: po návratu k otevřené aplikaci se načte, co mezitím přibylo
  let nacteno = 0;
  document.addEventListener("visibilitychange", async () => {
    if (DEMO || !data || document.visibilityState !== "visible" || okno.open || Date.now() - nacteno < 60000) return;
    const zmen = S.zmen;
    try {
      const nova = await uloziste.nacti(); if (okno.open || zmen !== S.zmen) return;
      data = nova; nacteno = Date.now(); if (!auto()) vyberAuto(vychoziAuto()); kresli();
    } catch (e) { zpravaChyba(e, "Novější záznamy se nepodařilo načíst."); }
  });

  // Vrátí úložiště, nebo null, když se místo aplikace ukázalo něco jiného (hláška, přesměrování na přihlášení)
  async function pripoj() {
    if (DEMO) return window.Uloziste.pamet(window.demoData(dnes()));
    if (!navigator.onLine) { potiz("Jsi bez připojení", "Car-log potřebuje internet. Jakmile se připojíš, načte se sám."); addEventListener("online", () => location.reload(), { once: true }); return null; }
    if (!window.RodinaAuth || !window.RodinaAuth.nastaveno) { potiz("Přihlášení se nenačetlo", "Zkus to znovu, nebo aplikaci otevři z Rozcestníku."); return null; }
    const s = await window.RodinaAuth.vyzadujPrihlaseni();
    return s && window.Uloziste.databaze(window.RodinaAuth.client, s.jmeno);
  }
  const potiz = (nadpis, text) => ($("#obsah").innerHTML = karta(nadpis, `<p>${text}</p><p><button type="button" class="btn hlavni-btn" data-akce="znovu">Zkusit znovu</button></p>`, "", "uzka"));

  async function start() {
    $("#hlavicka").innerHTML = hlavickaBezAuta();
    try { uloziste = await pripoj(); if (!uloziste) return; data = await uloziste.nacti(); nacteno = Date.now(); }
    catch (e) { console.error(e); potiz("Nepodařilo se načíst data", proc(e, "Zkontroluj připojení a zkus to znovu.")); return; }
    const ulozene = pamet.cti("auto"); S.autoId = data.vozidla.some((v) => v.id === ulozene) ? ulozene : vychoziAuto();
    const h = location.hash.slice(1); if (OBRAZOVKY[h]) S.obrazovka = h;
    kresli(); trasa();
  }
  start();
})();
