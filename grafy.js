// Car-log – kreslení grafů. Dostanou hotová čísla, nic nepočítají.
window.Grafy = (function () {
  "use strict";
  const esc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

  // Kroky osy: 1, 2, 2,5 nebo 5 × mocnina deseti
  function osa(min, max, kolik) {
    const hruby = (max - min || 1) / kolik, rad = 10 ** Math.floor(Math.log10(hruby));
    const krok = [1, 2, 2.5, 5, 10].map((x) => x * rad).find((x) => x >= hruby);
    const od = Math.floor(min / krok) * krok, hodnoty = [];
    for (let v = od; v < max + krok * 0.999; v += krok) hodnoty.push(+v.toFixed(6));
    return { hodnoty, krok };
  }

  // Čára v čase. body = [{ t: Date, y, popis }], popis se ukáže při najetí nebo ťuknutí.
  function cara(el, body, { prumer = null, barva = "var(--r1)", format, nazev }) {
    let vybrany = null;
    function kresli() {
      const w = el.clientWidth, h = 210; if (!w) return;
      const L = 38, P = 14, N = 14, D = 26;
      const ys = body.map((b) => b.y).concat(prumer ?? []), { hodnoty, krok } = osa(Math.min(...ys), Math.max(...ys), 4);
      const y0 = hodnoty[0], y1 = hodnoty[hodnoty.length - 1], t0 = +body[0].t, t1 = +body[body.length - 1].t || t0 + 1;
      const X = (t) => L + ((+t - t0) / (t1 - t0 || 1)) * (w - L - P), Y = (y) => N + (1 - (y - y0) / (y1 - y0 || 1)) * (h - N - D);
      const mist = krok % 1 ? (String(krok).split(".")[1] || "").length : 0;
      const roku = (t1 - t0) / 31557600000, znacky = [];
      const d = new Date(t0); d.setDate(1); d.setHours(0, 0, 0, 0);
      const poMes = roku > 5 ? 24 : roku > 1.6 ? (w < 500 && roku > 2.5 ? 12 : 6) : w < 500 ? 3 : 2;
      if (poMes >= 12) d.setMonth(0);
      else d.setMonth(Math.floor(d.getMonth() / poMes) * poMes);
      for (; +d <= t1; d.setMonth(d.getMonth() + poMes)) if (+d >= t0) znacky.push(new Date(d));
      const popisek = (x) => (poMes >= 12 ? x.getFullYear() : `${x.getMonth() + 1}/${String(x.getFullYear()).slice(2)}`);
      const r = body.length > 60 ? 0 : body.length > 30 ? 2.5 : 4;
      const v = vybrany === null ? null : body[vybrany];
      el.innerHTML = `<svg width="${w}" height="${h}" role="img" tabindex="0" aria-label="${esc(nazev)}">
        ${hodnoty.map((y) => `<line x1="${L}" x2="${w - P}" y1="${Y(y)}" y2="${Y(y)}" class="mrizka"/><text x="${L - 8}" y="${Y(y) + 4}" text-anchor="end">${y.toFixed(mist).replace(".", ",")}</text>`).join("")}
        ${znacky.map((x) => `<text x="${Math.min(Math.max(X(x), L + 10), w - P - 12)}" y="${h - 6}" text-anchor="middle">${popisek(x)}</text>`).join("")}
        ${prumer === null ? "" : `<line x1="${L}" x2="${w - P}" y1="${Y(prumer)}" y2="${Y(prumer)}" class="prumer"/>`}
        <polyline points="${body.map((b) => `${X(b.t).toFixed(1)},${Y(b.y).toFixed(1)}`).join(" ")}" fill="none" stroke="${barva}" stroke-width="2" stroke-linejoin="round"/>
        ${r ? body.map((b) => `<circle cx="${X(b.t).toFixed(1)}" cy="${Y(b.y).toFixed(1)}" r="${r}" fill="${barva}" class="bod"/>`).join("") : ""}
        ${v ? `<line x1="${X(v.t)}" x2="${X(v.t)}" y1="${N}" y2="${h - D}" class="zamer"/><circle cx="${X(v.t)}" cy="${Y(v.y)}" r="6" fill="${barva}" class="bod"/>` : ""}
      </svg>${v ? `<div class="bublina" style="${X(v.t) > w / 2 ? `right:${w - X(v.t) + 12}px` : `left:${X(v.t) + 12}px`};top:${Y(v.y) > h / 2 ? 8 : h - D - 62}px"><b>${format(v.y)}</b><span>${esc(v.popis)}</span></div>` : ""}`;
      el._najdi = (px) => body.reduce((nej, b, i) => (Math.abs(X(b.t) - px) < Math.abs(X(body[nej].t) - px) ? i : nej), 0);
    }
    const na = (i) => { if (i !== vybrany) { const mel = el.contains(document.activeElement); vybrany = i; kresli(); if (mel) el.querySelector("svg").focus({ preventScroll: true }); } };
    const bod = (e) => na(el._najdi(e.clientX - el.getBoundingClientRect().left));
    el.addEventListener("pointermove", bod); el.addEventListener("pointerdown", bod);
    el.addEventListener("pointerleave", (e) => { if (e.pointerType === "mouse") na(null); });
    el.addEventListener("keydown", (e) => {
      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
      e.preventDefault(); na(Math.min(body.length - 1, Math.max(0, (vybrany ?? body.length) + (e.key === "ArrowLeft" ? -1 : 1))));
    });
    let sirka = 0;
    const hlidac = new ResizeObserver(() => { if (el.clientWidth !== sirka) { sirka = el.clientWidth; kresli(); } });
    hlidac.observe(el);
    kresli();
  }

  // Sloupce palivo + ostatní. sloupce = [{ nazev, popis, palivo, ostatni, nadpis }]; popis se ukáže pod grafem.
  function sloupce(data, vybrany) {
    const max = Math.max(1, ...data.map((m) => m.palivo + m.ostatni));
    return `<div class="sloupce ${data.length > 8 ? "huste" : ""}" style="--n:${data.length}">${data.map((m, i) => {
      const o = (m.ostatni / max) * 100, p = (m.palivo / max) * 100;
      return `<button type="button" data-akce="sloupec" data-i="${i}" aria-pressed="${i === vybrany}" aria-label="${esc(m.popis)}">
        <span class="hodnota">${esc(m.nadpis)}</span><span class="plocha-sloupce"><i class="s2" style="height:${o}%"></i><i class="s1${o ? "" : " vrch"}" style="height:${p}%"></i></span><span class="mesic">${esc(m.nazev)}</span></button>`;
    }).join("")}</div>`;
  }
  return { cara, sloupce, osa };
})();
