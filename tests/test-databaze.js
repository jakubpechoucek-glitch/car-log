// Aplikace proti skutečnému Postgresu a PostgRESTu (stejné rozhraní jako Supabase) a s nezměněným /rozcestnik/auth.js.
// Vše běží místně a po sobě uklidí. Potřebuje Playwright, nainstalovaný Postgres, vedle složky car-log i rozcestnik
// a program PostgREST (github.com/PostgREST/postgrest, vydání):  POSTGREST=/cesta/postgrest node tests/test-databaze.js
const { chromium } = require("playwright"), http = require("http"), fs = require("fs"), os = require("os"), path = require("path"), assert = require("assert"), crypto = require("crypto");
const { spawn, execFileSync } = require("child_process");
const KOREN = path.join(__dirname, ".."), ROZCESTNIK = path.join(KOREN, "..", "rozcestnik"), TYP = { ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".svg": "image/svg+xml", ".png": "image/png", ".webmanifest": "application/manifest+json" };
const PG = fs.readdirSync("/usr/lib/postgresql").map((v) => `/usr/lib/postgresql/${v}/bin/`).pop(), TAJNE = crypto.randomBytes(32).toString("hex"), PORT = 5500 + Math.floor(Math.random() * 400), API = PORT + 1000;
const SLOZKA = fs.mkdtempSync(path.join("/var/tmp", "carlog-")), jako = process.getuid() ? {} : { uid: +execFileSync("id", ["-u", "postgres"]), gid: +execFileSync("id", ["-g", "postgres"]) };
const sql = (q, soubor) => execFileSync("psql", ["-h", SLOZKA, "-p", PORT, "-U", "postgres", "-d", "postgres", "-XqAt", "-v", "ON_ERROR_STOP=1", ...(soubor ? ["-f", soubor] : ["-c", q])], { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] }).trim();
const cekej = async (f, co) => { for (let i = 0; i < 100; i++) { try { if (await f()) return; } catch (e) { /* ještě neběží */ } await new Promise((r) => setTimeout(r, 100)); } throw new Error("Nenastartovalo: " + co); };
const b64 = (x) => Buffer.from(typeof x === "string" ? x : JSON.stringify(x)).toString("base64url");
const token = (email) => { const t = b64({ alg: "HS256", typ: "JWT" }) + "." + b64({ role: "authenticated", email, sub: crypto.randomUUID(), exp: Math.floor(Date.now() / 1000) + 3600 }); return t + "." + crypto.createHmac("sha256", TAJNE).update(t).digest("base64url"); };

const web = http.createServer((q, r) => {
  const cesta = decodeURIComponent(new URL(q.url, "http://x").pathname), [, web_, ...zb] = cesta.split("/"), koren = web_ === "rozcestnik" ? ROZCESTNIK : KOREN, f = path.join(koren, path.normalize(zb.join("/") || "index.html"));
  if (!f.startsWith(koren) || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  r.writeHead(200, { "content-type": TYP[path.extname(f)] || "text/plain" }); r.end(fs.readFileSync(f));
});

(async () => {
  let pg, api, b, hotovo = 0; const chyby = [];
  try {
    if (jako.uid) fs.chownSync(SLOZKA, jako.uid, jako.gid);
    execFileSync(PG + "initdb", ["-D", SLOZKA + "/data", "-E", "UTF8", "--locale=C.UTF-8", "-A", "trust", "-U", "postgres"], { ...jako, cwd: SLOZKA, stdio: "ignore" });
    pg = spawn(PG + "postgres", ["-D", SLOZKA + "/data", "-p", PORT, "-k", SLOZKA, "-c", "listen_addresses="], { ...jako, cwd: SLOZKA, stdio: "ignore" });
    await cekej(() => sql("select 1") === "1", "Postgres"); sql("", path.join(__dirname, "zaklad-databaze.sql")); sql("", path.join(KOREN, "docs", "supabase.sql"));
    api = spawn(process.env.POSTGREST || "postgrest", [], { stdio: "ignore", env: { ...process.env, PGRST_DB_URI: `postgresql://postgres@/postgres?host=${SLOZKA}&port=${PORT}`, PGRST_DB_SCHEMAS: "public", PGRST_DB_ANON_ROLE: "anon", PGRST_JWT_SECRET: TAJNE, PGRST_SERVER_PORT: API, PGRST_DB_MAX_ROWS: "1000" } });
    api.on("error", (e) => chyby.push("PostgREST: " + e.message));
    await cekej(async () => (await fetch(`http://localhost:${API}/`)).status < 500, "PostgREST");
    await new Promise((ok) => web.listen(0, ok)); b = await chromium.launch();
    const URL_ = `http://localhost:${web.address().port}/car-log/`;

    // Přihlášený člověk v prohlížeči; poruchy: s.porucha(požadavek) → "ztrata" (uloží se, odpověď nedorazí) | "vypadek" | číslo stavu
    async function clovek(email, sirka = 390) {
      const c = await b.newContext({ viewport: { width: sirka, height: 844 }, locale: "cs-CZ", timezoneId: "Europe/Prague" }), p = await c.newPage(), s = { p, c, porucha: null, pristupy: [], dotazy: 0, chyby: [] };
      p.setDefaultTimeout(6000); p.on("pageerror", (e) => s.chyby.push(e.message));
      if (email) await c.addInitScript(([e, t]) => { if (!localStorage.getItem("test")) { localStorage.setItem("test", "1"); localStorage.setItem("rodina-auth", JSON.stringify({ access_token: t, refresh_token: "x", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: "u", email: e, aud: "authenticated" } })); } }, [email, token(email)]);
      await c.route(/\.supabase\.co\//, async (r) => {
        const q = r.request(), u = new URL(q.url()), CORS = { "access-control-allow-origin": "*", "access-control-allow-headers": "*", "access-control-allow-methods": "*", "access-control-expose-headers": "*" }; s.dotazy++;
        if (q.method() === "OPTIONS") return r.fulfill({ status: 204, headers: { ...CORS, "access-control-allow-headers": q.headers()["access-control-request-headers"] || "*" } });
        if (u.pathname.startsWith("/auth/")) return r.fulfill({ status: u.pathname.endsWith("/logout") ? 204 : 400, headers: CORS, body: "" });
        if (u.pathname.endsWith("/pristupy")) { s.pristupy.push(q.postDataJSON().projekt); return r.fulfill({ status: 201, headers: CORS, body: "" }); }
        const por = s.porucha && s.porucha(q); if (por === "vypadek") return r.abort(); if (typeof por === "number") return r.fulfill({ status: por, headers: { ...CORS, "content-type": "application/json" }, body: '{"message":"porucha"}' });
        const h = { ...q.headers() }; delete h.host; delete h["content-length"]; delete h.apikey; if (/^Bearer sb_/.test(h.authorization || "")) delete h.authorization;   // bez přihlášení posílá knihovna veřejný klíč
        const o = await fetch(`http://localhost:${API}${u.pathname.replace("/rest/v1", "")}${u.search}`, { method: q.method(), headers: h, body: q.postData() ?? undefined }), telo = Buffer.from(await o.arrayBuffer());
        if (por === "ztrata") return r.abort();
        const zpet = Object.fromEntries(o.headers); delete zpet["content-encoding"]; delete zpet["transfer-encoding"]; delete zpet["content-length"];
        r.fulfill({ status: o.status, headers: { ...zpet, ...CORS }, body: o.status === 204 ? "" : telo });
      });
      s.otevri = async (h = "") => { await p.goto(URL_ + h); await p.waitForSelector(".karta, dialog[open]"); };
      s.text = (x) => p.locator(x).first().innerText().then((t) => t.replace(/\u00a0/g, " "));
      s.okno = async (x) => { await p.locator(x).first().click(); await p.waitForSelector("dialog[open]"); };
      s.uloz = async () => { await p.click("button[type=submit]"); await p.waitForFunction(() => !document.querySelector("dialog").open); };
      s.selze = async (vzor) => { await p.click("button[type=submit]"); await p.waitForSelector("#chyba-ulozeni:not([hidden])"); assert.match(await s.text("#chyba-ulozeni"), vzor); };
      s.hlaska = (v) => p.waitForFunction((x) => new RegExp(x).test(document.querySelector("#zprava.je")?.textContent.replace(/\u00a0/g, " ") || ""), v);
      s.tankuj = async (km, l, kc) => { await s.okno(".vlevo a[href='#tankovani']"); await p.fill("#km", String(km)); await p.fill("#mnozstvi", String(l)); await p.fill("#celkem", String(kc)); };
      return s;
    }
    const AUTO = "11111111-1111-4111-8111-111111111111", pocet = (t, kde = "true") => +sql(`select count(*) from auto_${t} where ${kde}`);
    const sAutem = () => sql(`insert into auto_vozidla (id, nazev, palivo, pocatecni_km) values ('${AUTO}', 'Zkušební auto', 'nafta', 1000); insert into auto_tankovani (vozidlo_id, datum, km, palivo, mnozstvi, cena_celkem, zadal) values ('${AUTO}', current_date - 20, 1000, 'nafta', 40, 1400, 'Alex')`);
    async function test(nazev, f, lide = ["robin@example.com"], sirka) {
      sql("truncate auto_vozidla, auto_tankovani, auto_naklady, auto_pripominky cascade; delete from auto_kategorie where poradi > 7"); const l = [];
      try { for (const e of lide) l.push(await clovek(e, sirka)); await f(...l); for (const x of l) assert.deepEqual(x.chyby, []); hotovo++; } catch (e) { chyby.push(`${nazev}: ${e.message.split("\n").slice(0, 5).join(" ")}`); }
      for (const x of l) await x.c.close();
    }

    await test("nepřihlášeného pošle na Rozcestník a zpátky", async (s) => {
      await s.p.goto(URL_ + "#zaznamy"); await s.p.waitForURL(/\/rozcestnik\/\?next=/); assert.equal(new URL(s.p.url()).searchParams.get("next"), URL_ + "#zaznamy");
    }, [null]);
    await test("cizí účet se k datům nedostane", async (s) => { sAutem(); await s.p.goto(URL_); await s.p.waitForSelector("text=Nemáte přístup"); assert.doesNotMatch(await s.text("body"), /Zkušební/); }, ["cizi@example.com"]);
    await test("ukázka se databáze ani přihlášení nedotkne", async (s) => { await s.otevri("?demo"); await s.tankuj(49120, 37, 1365); await s.uloz(); assert.equal(s.dotazy, 0); assert.equal(await s.p.locator("text=Odhlásit").count(), 0); }, [null]);
    for (const sirka of [390, 1280]) await test(`od prázdné databáze k prvním záznamům (${sirka})`, async (s, druhy) => {
      const { p } = s; await s.otevri(); assert.match(await s.text("main h2"), /Začni autem/); assert.match(await s.text("main"), /Zapisuješ jako Robin/); assert.equal(s.pristupy.length, 1);
      assert.ok(await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); if (process.env.SNIMKY) await p.screenshot({ path: `${process.env.SNIMKY}/prazdno-${sirka}.png` });
      await p.evaluate(() => (location.hash = "#tankovani")); await p.waitForURL(/#prehled$/); assert.equal(await p.locator("dialog[open]").count(), 0);
      await s.okno("a[href='#vozidlo']"); await p.fill("#nazev", "Zkušební auto"); await p.selectOption("#palivo", "nafta"); await s.uloz(); assert.match(await s.text(".auto"), /Zkušební auto/);
      await s.tankuj(1000, 40, 1400); await s.uloz(); await s.tankuj(1500, 30, 1050); await s.uloz(); assert.match(await s.text(".hlavni strong"), /6,0/);
      await p.reload(); await p.waitForSelector(".hlavni strong"); assert.match(await s.text(".hlavni strong"), /6,0/); assert.equal(pocet("tankovani", "zadal = 'Robin' and zdroj = 'rucne' and palivo = 'nafta'"), 2);
      // druhý člen rodiny záznam vidí a opraví, zadavatel zůstane
      await druhy.otevri("#zaznamy"); assert.match(await druhy.text("#vypis li"), /1 050 Kč/); await druhy.okno("#vypis li a"); await druhy.p.fill("#celkem", "1100"); await druhy.uloz(); assert.equal(sql("select zadal || cena_celkem from auto_tankovani where km = 1500"), "Robin1100");
      // první se vrátí k otevřené aplikaci a uvidí to taky
      await p.evaluate(() => { const d = Date.now; Date.now = () => d() + 120000; document.dispatchEvent(new Event("visibilitychange")); }); await p.click("nav a[href='#zaznamy']"); await p.waitForFunction(() => /1\s100\sKč/.test(document.querySelector("#vypis li")?.innerText));
    }, ["robin@example.com", "alex@example.com"], sirka);
    await test("ztracená odpověď a výpadek: opakované uložení nic nezdvojí", async (s) => {
      sAutem(); await s.otevri(); await s.tankuj(1500, 30, 1050); s.porucha = (q) => (q.method() === "POST" ? "ztrata" : null); await s.selze(/Nejde se připojit.*zůstává/); assert.equal(pocet("tankovani"), 2);
      s.porucha = null; await s.p.reload(); await s.p.waitForSelector("dialog[open]"); assert.equal(await s.p.inputValue("#mnozstvi"), "30"); await s.p.fill("#celkem", "1060"); await s.uloz(); assert.equal(pocet("tankovani"), 2); assert.equal(pocet("tankovani", "cena_celkem = 1060"), 1);
      await s.tankuj(2000, 30, 1050); s.porucha = () => "vypadek"; await s.selze(/Nejde se připojit/); s.porucha = () => 503; await s.selze(/Nejde se připojit/); s.porucha = null; await s.uloz(); assert.equal(pocet("tankovani"), 3);
    });
    await test("splněná připomínka s nákladem: po chybě uprostřed jen jeden náklad", async (s) => {
      sAutem(); sql(`insert into auto_pripominky (vozidlo_id, nazev, termin_datum, opakovat_mesicu) values ('${AUTO}', 'STK', current_date + 5, 24)`); await s.otevri("#pripominky"); await s.okno("a[href^='#hotovo-']"); await s.p.fill("#castka", "1900");
      s.porucha = (q) => (q.method() === "PATCH" ? "vypadek" : null); await s.selze(/Nejde se připojit/); s.porucha = null; await s.uloz(); assert.equal(pocet("naklady", "castka = 1900 and zadal = 'Robin'"), 1); assert.equal(pocet("pripominky", "termin_datum > current_date + 700 and not hotovo"), 1);
    });
    await test("vypršelé přihlášení: řekne to, nabídne přihlášení a rozepsané zůstane", async (s) => {
      sAutem(); await s.otevri(); await s.tankuj(1500, 30, 1050); await s.p.evaluate(() => localStorage.removeItem("rodina-auth")); await s.selze(/Přihlášení vypršelo.*Přihlásit/);
      const next = new URL(await s.p.locator("#chyba-ulozeni a").getAttribute("href"), URL_).searchParams.get("next"); assert.match(next, /#tankovani$/); assert.equal(pocet("tankovani"), 1);
      await s.p.evaluate(([t]) => localStorage.setItem("rodina-auth", JSON.stringify({ access_token: t, refresh_token: "x", token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, user: { id: "u", email: "robin@example.com" } })), [token("robin@example.com")]);
      await s.p.goto(next); await s.p.reload(); await s.p.waitForSelector("dialog[open]"); assert.equal(await s.p.inputValue("#mnozstvi"), "30"); await s.uloz(); assert.equal(pocet("tankovani"), 2);
    });
    await test("záznam, který mezitím někdo smazal", async (s) => { sAutem(); await s.otevri("#zaznamy"); await s.okno("#vypis li a"); sql("delete from auto_tankovani"); await s.p.fill("#celkem", "1500"); await s.selze(/mezitím někdo smazal/); assert.equal(pocet("tankovani"), 0); });
    await test("smazání a vrácení, i posledního auta", async (s) => {
      const { p } = s; sAutem(); await s.otevri("#zaznamy"); await s.okno("#vypis li a"); await p.click("[data-akce=smazat]"); await s.hlaska("smazán"); assert.equal(pocet("tankovani"), 0); await p.click("#zprava button"); await s.hlaska("Vráceno"); assert.equal(pocet("tankovani", "km = 1000"), 1);
      sql("delete from auto_tankovani"); await p.goto(URL_ + "#nastaveni"); await p.reload(); await s.okno("a[href^='#vozidlo-']"); await p.click("[data-akce=smazat]"); await p.waitForSelector("text=Začni autem"); assert.equal(pocet("vozidla"), 0); await p.click("#zprava button"); await s.hlaska("Vráceno"); assert.match(await s.text(".auto"), /Zkušební auto/); assert.equal(pocet("vozidla"), 1);
    });
    await test("kategorie se stejným názvem a cizí měna s kurzem", async (s) => {
      const { p } = s; sAutem(); await s.otevri("#nastaveni"); await s.okno("a[href='#kategorie']"); await p.fill("#nazev", "servis"); await p.click("button[type=submit]"); assert.match(await s.text("#nazev-chyba"), /už je/); await p.fill("#nazev", "Myčka"); await s.uloz(); assert.equal(pocet("kategorie", "nazev = 'Myčka'"), 1);
      await p.click(".horni a[href='#prehled'], nav a[href='#prehled']"); await s.tankuj(1500, 30, 45); await p.selectOption("#mena", "EUR"); await p.waitForFunction(() => document.querySelector("#kurz").value === "24,470");
      for (const m of ["HUF", "USD"]) { await p.selectOption("#mena", m); await p.waitForSelector("#kurz-chyba:not([hidden])"); assert.match(await s.text("#kurz-chyba"), /kurz nemám/); }
      await p.selectOption("#mena", "EUR"); await p.waitForFunction(() => document.querySelector("#kurz").value === "24,470"); await s.uloz(); assert.equal(pocet("tankovani", "mena = 'EUR' and kurz = 24.47 and cena_celkem = 45"), 1);
    });
    await test("převod zálohy: ztracená odpověď a opakování nic nezdvojí", async (s) => {
      const { p } = s, soubor = path.join(__dirname, "zaloha-smyslena.csv.txt"), prevod = async () => { await p.setInputFiles("#soubor", soubor); await p.waitForSelector("dialog[open] [data-akce=prevest]"); };
      await s.otevri(); await prevod(); s.porucha = (q) => (q.method() === "POST" && /auto_(vozidla|kategorie|tankovani)/.test(q.url()) ? "ztrata" : null);
      for (const jen of ["vozidla", "kategorie", "tankovani", "naklady"]) { s.porucha = (q) => (q.method() === "POST" && q.url().includes("auto_" + jen) ? "ztrata" : null); await p.click("[data-akce=prevest]"); await p.waitForFunction(() => { const x = document.querySelector("#chyba-ulozeni"); return !document.querySelector("dialog").open || (!x.hidden && !document.querySelector("[data-akce=prevest]").disabled); }); if (!(await p.locator("dialog[open]").count())) throw new Error("mělo selhat: " + jen); assert.match(await s.text("#chyba-ulozeni"), /nezdvojí/); await p.evaluate(() => (document.querySelector("#chyba-ulozeni").hidden = true)); }
      s.porucha = null; await p.click("[data-akce=prevest]"); await s.hlaska("Převedeno|Nic"); const Z = require("../zaloha.js"), z = Z.prevod(fs.readFileSync(soubor, "utf8"));
      const sedi = () => { assert.equal(pocet("vozidla"), 1); assert.equal(pocet("tankovani", "zdroj = 'import' and zadal = 'Robin'"), z.tankovani.length); assert.equal(pocet("naklady"), z.naklady.length); assert.equal(sql("select sum(mnozstvi) from auto_tankovani") * 1, Math.round(z.tankovani.reduce((a, t) => a + t.mnozstvi, 0) * 1000) / 1000); };
      sedi(); await p.click("nav a[href='#zaznamy']"); await p.waitForSelector("#vypis li"); assert.equal(await p.locator("#vypis li").count(), z.tankovani.length + z.naklady.length);
      await p.goto(URL_ + "#nastaveni"); await p.reload(); await prevod(); await p.click("[data-akce=prevest]"); await s.hlaska("už tu bylo"); sedi();
    });
    await test("přes tisíc záznamů se načte celých", async (s) => {
      sAutem(); sql(`insert into auto_tankovani (vozidlo_id, datum, km, palivo, mnozstvi, cena_celkem) select '${AUTO}', current_date - 2500 + i, 1000 + i * 10, 'nafta', 5, 100 from generate_series(1, 2300) i`); await s.otevri("#zaznamy"); await s.p.waitForSelector("[data-akce=dalsi]"); assert.match(await s.text("[data-akce=dalsi]"), /zbývá 2 241/);
    });
    await test("start bez připojení a s výpadkem databáze", async (s) => {
      sAutem(); s.porucha = (q) => (q.url().includes("auto_naklady") ? 503 : null); await s.otevri(); assert.match(await s.text("main"), /Nepodařilo se načíst data[\s\S]*Zkusit znovu/); s.porucha = null; await s.p.click("[data-akce=znovu]"); await s.p.waitForSelector(".vlevo .akce");
      await s.p.addInitScript(() => Object.defineProperty(navigator, "onLine", { get: () => false })); await s.otevri(); assert.match(await s.text("main"), /Jsi bez připojení/);
    });
    await test("odhlášení", async (s) => { sAutem(); await s.otevri("#nastaveni"); await s.p.click("[data-akce=odhlasit]"); await s.p.waitForURL(/\/rozcestnik\/$/); assert.equal(await s.p.evaluate(() => localStorage.getItem("rodina-auth")), null); });
  } catch (e) { chyby.push(e.stack); }
  if (b) await b.close(); web.close(); if (api) api.kill(); if (pg) { pg.kill("SIGINT"); await new Promise((r) => pg.on("exit", r)); } fs.rmSync(SLOZKA, { recursive: true, force: true });
  chyby.forEach((c) => console.log("✗ " + c)); console.log(`databáze: ${hotovo} testů v pořádku, ${chyby.length} chyb`); process.exit(chyby.length ? 1 : 0);
})();
