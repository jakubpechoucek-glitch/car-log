// Proklikání ukázky v prohlížeči. Potřebuje Playwright:  node tests/test-prohlizec.js
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), path = require("path"), assert = require("assert");
const KOREN = path.join(__dirname, ".."), TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const server = http.createServer((q, r) => {
  const p = new URL(q.url, "http://x").pathname.replace(/^\/car-log\//, "") || "index.html", f = path.join(KOREN, path.normalize(p));
  if (!f.startsWith(KOREN) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYP[path.extname(f)] || "text/plain" }); r.end(fs.readFileSync(f));
});
(async () => {
  await new Promise((ok) => server.listen(0, ok));
  const URL_ = `http://localhost:${server.address().port}/car-log/`, b = await chromium.launch();
  let hotovo = 0; const chyby = [], fronta = [];
  for (const [zarizeni, sirka, vyska] of [["mobil", 390, 844], ["počítač", 1280, 860]]) {
    const test = (nazev, f) => fronta.push(async () => {
      const c = await b.newContext({ viewport: { width: sirka, height: vyska }, locale: "cs-CZ", timezoneId: "Europe/Prague", hasTouch: sirka < 500, acceptDownloads: true }), p = await c.newPage(); p.setDefaultTimeout(5000);
      p.on("pageerror", (e) => chyby.push(`${zarizeni}, ${nazev}: ${e.message}`));
      try { await p.goto(URL_ + "?demo"); await p.waitForSelector(".karta"); await f(p); hotovo++; } catch (e) { chyby.push(`${zarizeni}, ${nazev}: ${e.message.split("\n").slice(0, 4).join(" ")}`); }
      await c.close();
    });
    const text = (p, s) => p.locator(s).first().innerText().then((t) => t.replace(/\u00a0/g, " "));
    const okno = async (p, s) => { await p.locator(s).first().click(); await p.waitForSelector("dialog[open]"); };
    const na = async (p, k) => { await p.click(`nav a[href='#${k}']`); await p.waitForSelector(`nav a[href='#${k}'][aria-current]`); };
    const hlaska = async (p, vzor) => { await p.waitForFunction((v) => new RegExp(v).test(document.querySelector("#zprava.je")?.textContent.replace(/\u00a0/g, " ") || ""), vzor); };
    const zavreno = (p) => p.waitForFunction(() => !document.querySelector("dialog").open);

    test("nové tankování se dopočítá, uloží a změní přehled", async (p) => {
      await okno(p, ".vlevo a[href='#tankovani']"); await p.fill("#km", "49120"); await p.fill("#mnozstvi", "37"); await p.fill("#cena", "36,90");
      assert.equal((await p.inputValue("#celkem")).replace(/\s/g, " "), "1 365,30"); assert.match(await text(p, "#vysledek"), /6,6 l\/100 km/); assert.match(await text(p, "#ujeto"), /560 km/);
      await p.fill("#celkem", "1400"); assert.equal(await p.inputValue("#cena"), "37,84"); assert.equal(await p.inputValue("#mnozstvi"), "37");
      await p.click("button[type=submit]"); await zavreno(p); assert.match(await text(p, ".hlavni strong"), /6,6/); assert.match(await text(p, ".auto"), /49 120 km/); assert.match(p.url(), /#prehled$|\?demo$/);
      await okno(p, ".vlevo a[href='#tankovani']"); assert.equal(await p.inputValue("#km"), ""); assert.equal(await p.locator("#rozepsane").isVisible(), false);
    });
    test("prázdný formulář řekne, co chybí", async (p) => {
      await okno(p, ".vlevo a[href='#tankovani']"); await p.click("button[type=submit]"); assert.match(await text(p, "#km-chyba"), /Doplň stav/); assert.equal(await p.evaluate(() => document.activeElement.id), "km");
      await p.fill("#km", "49120,5"); await p.click("button[type=submit]"); assert.match(await text(p, "#km-chyba"), /celé kilometry/);
    });
    test("překlepy upozorní", async (p) => {
      await okno(p, ".vlevo a[href='#tankovani']"); await p.fill("#km", "4912"); assert.match(await text(p, "#varovani"), /48 560 km/); await p.fill("#km", "49120"); await p.fill("#mnozstvi", "77"); assert.match(await text(p, "#varovani"), /nevejde|vejde/);
      await p.fill("#mnozstvi", "37"); await p.fill("#cena", "3690"); assert.match(await text(p, "#varovani"), /obvykle/);
    });
    test("výpadek při ukládání nic nezahodí a rozepsané přežije znovunačtení", async (p) => {
      await p.route("**/uloziste.js*", async (r) => r.fulfill({ contentType: "text/javascript", body: fs.readFileSync(path.join(KOREN, "uloziste.js"), "utf8") + ";{const p=Uloziste.pamet;Uloziste.pamet=(d)=>{const u=p(d),uloz=u.pridej;u.pridej=async(...a)=>{if(!window.jde)throw new Error('výpadek');return uloz(...a)};return u}}" }));
      await p.reload(); await p.waitForSelector(".karta"); await okno(p, ".vlevo a[href='#tankovani']"); await p.fill("#km", "49120"); await p.fill("#mnozstvi", "37"); await p.fill("#cena", "36,9"); await p.click("button[type=submit]");
      assert.match(await text(p, "#chyba-ulozeni"), /zkus to znovu/); assert.equal(await p.inputValue("#km"), "49120");
      await p.reload(); await p.waitForSelector("dialog[open]"); assert.equal(await p.inputValue("#mnozstvi"), "37"); assert.ok(await p.locator("#rozepsane").isVisible());
      await p.evaluate(() => (window.jde = true)); await p.click("button[type=submit]"); await zavreno(p); assert.match(await text(p, ".auto"), /49 120 km/);
    });
    test("Zpět zavře okno a zůstane na stejné obrazovce", async (p) => {
      await na(p, "zaznamy"); await okno(p, "#vypis .radek"); await p.waitForSelector("dialog[open]"); await p.goBack(); await zavreno(p); assert.match(p.url(), /#zaznamy$/); assert.match(await text(p, "main h2"), /Záznamy/);
      await okno(p, "#vypis .radek"); await p.click("[data-akce=zavri]"); await zavreno(p); await p.waitForURL(/#zaznamy$/); await okno(p, "#vypis .radek"); await p.keyboard.press("Escape"); await zavreno(p);
    });
    test("eura s kurzem", async (p) => {
      await okno(p, ".vlevo a[href='#tankovani']"); await p.fill("#km", "49120"); await p.selectOption("#mena", "EUR"); await p.waitForFunction(() => document.querySelector("#kurz").value); await p.fill("#mnozstvi", "37"); await p.fill("#celkem", "60");
      assert.match(await text(p, "#v-kc"), /1 458 Kč/); await p.click("button[type=submit]"); await zavreno(p); await na(p, "zaznamy"); assert.match(await text(p, "#vypis li"), /1 458 Kč[\s\S]*60,00 €/);
      await okno(p, "#vypis li a"); assert.equal(await p.inputValue("#kurz"), "24,300"); assert.equal(await p.inputValue("#celkem"), "60,00");
    });
    test("náklad, úprava, smazání a vrácení", async (p) => {
      await okno(p, ".vlevo a[href='#naklad']"); await p.fill("#castka", "250"); await p.click("button[type=submit]"); assert.match(await text(p, "#kategorie_id-chyba"), /Vyber/); await p.click(".volby label:has-text('Mytí')"); await p.fill("#poznamka", "<img src=x onerror=alert(1)>"); await p.click("button[type=submit]"); await zavreno(p);
      await na(p, "zaznamy"); const prvni = p.locator("#vypis li").first(); assert.match(await prvni.innerText(), /Mytí[\s\S]*<img src=x/); assert.equal(await p.locator("#vypis img").count(), 0);
      await okno(p, "#vypis li a"); await p.fill("#castka", "300"); await p.press("#castka", "Enter"); await zavreno(p); assert.match(await text(p, "#vypis li"), /300 Kč/);
      const pred = await p.locator("#vypis li").count(); await okno(p, "#vypis li a"); await p.click("[data-akce=smazat]"); await zavreno(p); assert.equal(await p.locator("#vypis li").count(), pred - 1);
      await p.click("#zprava button"); await p.waitForFunction((n) => document.querySelectorAll("#vypis li").length === n, pred);
    });
    test("hledání a filtry", async (p) => {
      await na(p, "zaznamy"); await p.fill("#hledat", "baterie"); assert.equal(await p.locator("#vypis li").count(), 1); await p.fill("#hledat", "nesmysl"); assert.match(await text(p, "#vypis"), /Nic neodpovídá/); await p.fill("#hledat", "");
      await p.click("[data-k=n]"); await p.selectOption("#kat", { label: "Pneumatiky" }); assert.equal(await p.locator("#vypis li").count(), 4);
    });
    test("statistiky: roky, sloupec, graf a potvrzení chybějícího tankování", async (p) => {
      await na(p, "statistiky"); assert.equal(await p.locator(".kontrola li").count(), 1); await p.click("[data-akce=rok] >> nth=2"); assert.match(await text(p, ".velka-cisla"), /rok předtím/);
      await p.click(".sloupce button >> nth=5"); assert.match(await text(p, "main .detail-sloupce"), /Červen \d{4}: celkem/); const g = await p.locator("[data-graf=spotreba]"); await g.scrollIntoViewIfNeeded(); const r = await g.boundingBox(); await p.mouse.move(r.x + r.width / 2, r.y + 90); assert.match(await text(p, "[data-graf=spotreba] .bublina"), /l\/100 km/);
      await p.click("[data-k=vse]"); assert.doesNotMatch(await text(p, "main"), /null|undefined|NaN/); await p.click("[data-akce=oprav]"); await p.waitForFunction(() => !document.querySelector(".kontrola")); await p.click("#zprava button"); await p.waitForSelector(".kontrola");
    });
    test("splněná připomínka dostane další termín a náklad", async (p) => {
      await na(p, "pripominky"); await okno(p, "a[href='#hotovo-p1']"); assert.match(await text(p, "#dalsi-termin"), /Další termín/); await p.fill("#castka", "3200"); await p.click("button[type=submit]"); await zavreno(p); assert.equal(await p.locator(".odznak").count(), 0);
      await na(p, "zaznamy"); assert.match(await text(p, "#vypis"), /Povinné ručení[\s\S]*3 200 Kč/);
    });
    test("nová připomínka bez termínu neprojde", async (p) => { await na(p, "pripominky"); await okno(p, "a[href='#pripominka']"); await p.fill("#nazev", "Klimatizace"); await p.click("button[type=submit]"); assert.match(await text(p, "#termin_datum-chyba"), /datum nebo kilometry/); await p.fill("#termin_km", "55 000"); await p.click("button[type=submit]"); await zavreno(p); assert.match(await text(p, "main"), /Klimatizace/); });
    test("přepnutí na elektromobil a nové auto", async (p) => {
      await okno(p, ".auto a"); await p.click("[data-akce=auto][data-id=v2]"); await zavreno(p); assert.match(await text(p, ".hlavni"), /kWh\/100 km/); assert.match(await text(p, ".vlevo > .akce"), /Nabíjení/);
      await okno(p, ".auto a"); await p.click("a[data-nahradit]"); await p.fill("#nazev", "Dodávka"); await p.click("button[type=submit]"); await zavreno(p); assert.match(await text(p, ".auto"), /Dodávka/); assert.match(await text(p, "main"), /Zatím prázdno/);
      for (const o of ["zaznamy", "statistiky", "pripominky", "nastaveni"]) { await p.evaluate((x) => (location.hash = x), "#" + o); await p.waitForTimeout(30); }
    });
    test("převod zálohy, dvakrát bez zdvojení", async (p) => {
      const soubor = { name: "zaloha.csv", mimeType: "text/csv", buffer: fs.readFileSync(path.join(__dirname, "zaloha-smyslena.csv.txt")) }, otevri = () => p.evaluate(() => (location.hash = "#nastaveni"));
      await otevri(); await p.setInputFiles("#soubor", soubor); await p.waitForSelector("dialog[open]"); assert.match(await text(p, ".prevod"), /4 tankování, 1 náklad/); await p.click("[data-akce=prevest]"); await zavreno(p); await hlaska(p, "Převedeno: 4 tankování"); assert.match(await text(p, ".auto"), /Zkušební auto[\s\S]*11 200 km/);
      await otevri(); await p.setInputFiles("#soubor", soubor); await p.waitForSelector("dialog[open]"); await p.click("[data-akce=prevest]"); await zavreno(p); await hlaska(p, "Převedeno: 0 tankování.*5 už tu bylo"); assert.equal(await p.evaluate(() => location.hash), "#prehled");
      await otevri(); await p.setInputFiles("#soubor", { ...soubor, name: "jine.csv", buffer: Buffer.from("a,b\n1,2") }); assert.match(await text(p, "dialog .chyba"), /nevypadá jako záloha/);
    });
    test("export", async (p) => { await p.evaluate(() => (location.hash = "#nastaveni")); const [d] = await Promise.all([p.waitForEvent("download"), p.click("[data-akce=export]")]); const t = fs.readFileSync(await d.path(), "utf8"); assert.match(d.suggestedFilename(), /^car-log-.*\.csv$/); assert.ok(t.split("\r\n").length > 60); });
    test("neznámá adresa skončí na přehledu, Rozcestník má odkaz", async (p) => { await p.goto(URL_ + "?demo#tankovani-neexistuje"); await p.reload(); await p.waitForSelector(".hlavni"); assert.match(p.url(), /#prehled$/); assert.equal(await p.getAttribute(".domu", "href"), "/rozcestnik/"); });
    test("bez ?demo se žádná data neukážou", async (p) => { await p.goto(URL_); await p.waitForSelector(".karta"); assert.match(await text(p, "main"), /Přihlášení se nenačetlo/); });
    test("nic nepřetéká do strany", async (p) => { for (const o of ["prehled", "zaznamy", "statistiky", "pripominky", "nastaveni"]) { await p.evaluate((x) => (location.hash = x), "#" + o); await p.waitForTimeout(50); assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth), o); assert.doesNotMatch(await text(p, "body"), /null|undefined|NaN/); } });
  }
  await Promise.all(Array.from({ length: 5 }, async () => { while (fronta.length) await fronta.shift()(); }));                 // pět oken najednou
  await b.close(); server.close(); chyby.forEach((c) => console.error("✗ " + c));
  console.log(`prohlížeč: ${hotovo} testů v pořádku, ${chyby.length} chyb`); process.exitCode = chyby.length ? 1 : 0;
})();
