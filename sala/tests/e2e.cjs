/* Prechod hlavných tokov v skutočnom prehliadači. Potrebuje Playwright s Chromiom.
     node sala/tests/e2e.cjs               všetky skupiny
     node sala/tests/e2e.cjs zaklad sken   len vybrané
     SHOTS=priečinok node …                uloží aj snímky obrazoviek
   Beží jeden server a jeden prehliadač. Všetko okrem vlastného servera je zablokované, takže sa nedá dotknúť živej databázy.
   Stav plánovača je vymyslený (demoState). */
const http = require("node:http"), fs = require("node:fs"), path = require("node:path"), os = require("node:os");
const { chromium } = require("playwright");
const ROOT = path.resolve(__dirname, "../.."), SHOTS = process.env.SHOTS, TMP = fs.mkdtempSync(path.join(os.tmpdir(), "sala-e2e-"));
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".webmanifest": "application/json", ".png": "image/png", ".webp": "image/webp", ".glb": "model/gltf-binary" };
const server = http.createServer((q, r) => { const f = path.join(ROOT, decodeURIComponent(new URL(q.url, "http://x").pathname).replace(/\/$/, "/index.html")); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r); });
let ok = 0, bad = 0, browser, BASE, cur = "";
const is = (c, name, extra = "") => { if (c) ok++; else { bad++; console.log(`  ✗ [${cur}] ${name} ${typeof extra === "string" ? extra : JSON.stringify(extra)}`); } return c; };
const near = (a, b, t, name) => is(Math.abs(a - b) <= t, name, `je ${a}, čakal som ${b} ± ${t}`);

async function open({ url = "sala.html?ukazka", vp = { width: 1440, height: 860 }, state, unlock = true, ctx = {}, ready = true, fail = [], home = false, init } = {}) {
  const c = await browser.newContext({ viewport: vp, acceptDownloads: true, ...ctx }), out = { foreign: [], own: [], errors: [] };
  await c.route(u => !u.href.startsWith(BASE), r => { out.foreign.push(r.request().url()); return r.abort(); });
  await c.addInitScript(([s, u]) => { if (s && !localStorage.getItem("svadba-planovac-v1")) localStorage.setItem("svadba-planovac-v1", s); if (u && !localStorage.getItem("svadba-odomknute")) localStorage.setItem("svadba-odomknute", u); }, [state ? JSON.stringify(state) : null, unlock && state ? JSON.stringify({ cfg: "https://priklad.invalid", nameA: "Eva", nameB: "Adam" }) : null]);
  if (init) await init(c);
  const p = await c.newPage(); p.setDefaultTimeout(8000);
  c.on("request", r => { if (r.url().startsWith(BASE)) out.own.push(r.url().slice(BASE.length)); });
  p.on("pageerror", e => out.errors.push(e.message)); p.on("console", m => { if (m.type() === "error" && !/ERR_FAILED|ERR_INTERNET/.test(m.text()) && !fail.some(f => f.test(m.text()))) out.errors.push(m.text().slice(0, 300)); });
  await p.goto(BASE + url); if (ready && url.startsWith("sala")) await p.waitForSelector("body.ready", { timeout: 20000 });
  if (ready && !home && url.startsWith("sala") && await p.isVisible("#home")) { await p.click('[data-act="noScan"]'); await p.click("#modal [type=submit]"); await p.waitForSelector("#home", { state: "hidden" }); }
  // softvérové vykresľovanie je pomalé, na overenie správania stačí malé rozlíšenie
  if (ready && url.startsWith("sala") && !SHOTS) await p.evaluate(() => { SALA.view.r.setPixelRatio(0.3); SALA.view.resize(); });
  Object.assign(out, { c, p, S: f => p.evaluate(f), act: (a, v) => p.click(`[data-act="${a}"]${v != null ? `[data-v="${v}"]` : ""}:visible`), tab: k => p.click(`#rail [data-v="${k}"]`),
    shot: async n => { if (!SHOTS) return; await p.waitForTimeout(500); await p.screenshot({ path: path.join(SHOTS, n + ".png") }); },
    at: id => p.evaluate(id => { const i = SALA.store.item(id); return SALA.view.screen([i.x, 0.76, i.z]); }, id),
    get: id => p.evaluate(id => { const i = SALA.store.item(id); return i && JSON.parse(JSON.stringify(i)); }, id),
    n: () => p.evaluate(() => SALA.p.items.length), sel: () => p.evaluate(() => [...SALA.sel]),
    drag: async (a, b, o = {}) => { await p.mouse.move(...a); await p.mouse.down(); await p.mouse.move((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, { steps: 4 }); await p.mouse.move(...b, { steps: 4 }); if (!o.hold) await p.mouse.up(); },
    form: async v => { await p.waitForSelector("#modalBack.open"); for (const [k, x] of Object.entries(v)) { const e = p.locator(`#modal [name="${k}"]`); if (typeof x === "boolean") await e.setChecked(x); else if (await e.evaluate(n => n.tagName === "SELECT")) await e.selectOption(x); else await e.fill(String(x)); } await p.click("#modal [type=submit]"); await p.waitForTimeout(60); },
    save: async f => { const [d] = await Promise.all([p.waitForEvent("download", { timeout: 60000 }), f()]); const to = path.join(TMP, d.suggestedFilename()); await d.saveAs(to); return to; },
    done: async () => { is(!out.errors.length, "bez chýb v konzole", out.errors); is(!out.foreign.some(u => !/fonts\.(googleapis|gstatic)/.test(u)) || !url.startsWith("sala"), "3D sála nevolá cudzie adresy", out.foreign); await c.close(); } });
  return out;
}
const G = {};
const serverOff = () => new Promise(r => { server.close(r); server.closeAllConnections(); }), serverOn = () => new Promise(r => server.listen(Number(new URL(BASE).port), "127.0.0.1", r));
const lib = () => ({ open, is, near, TMP, ROOT, BASE, fs, path, serverOff, serverOn });

/* ---------- fáza 1: základ ---------- */
G.zaklad = async () => {
  const { demoState } = await import("../js/planner.js"), state = demoState(), S0 = JSON.stringify(state);
  const t = await open({ url: "sala.html", state }), { p } = t;
  is(await p.isHidden("#demoTag"), "bez označenia ukážky"); is(await t.n() === 0, "nová sála je prázdna"); is(await t.S(() => SALA.planner.tables.length) === state.seatTables.length, "stoly z plánovača načítané");
  is(await t.S(() => SALA.planner.coming.length < SALA.planner.people.length && !SALA.planner.coming.some(x => x.rsvp === "nepride")), "kto nepríde, nie je medzi hosťami");
  await t.shot("01-prazdna"); await t.act("placeAll"); is(await t.n() === state.seatTables.length, "všetky stoly umiestnené"); is(await t.S(() => SALA.p.items.every(i => i.ref && SALA.planner.tables.some(q => q.id === i.ref))), "stoly sú prepojené cez id");
  await p.keyboard.press("Escape");
  // okrúhly a obdĺžnikový stôl cez hlavné tlačidlo
  const n0 = await t.n(); await p.click('#addBar > [data-act="addMenu"]'); await t.shot("02-pridat"); await p.click('#addMenu [data-v="round"]'); is(await t.n() === n0 + 1, "okrúhly stôl pridaný"); const id = (await t.sel())[0]; is((await t.get(id)).seats >= 6, "má stoličky");
  await p.click('#addBar > [data-act="addMenu"]'); await p.click('#addMenu [data-v="rect"]'); is(await t.n() === n0 + 2, "obdĺžnikový stôl pridaný");
  await t.act("mode", "top"); await p.waitForTimeout(200); await p.keyboard.press("Escape");
  // posun v oboch pohľadoch, otočenie, kópia, zmazanie, späť a znova
  for (const m of ["top", "3d"]) { await p.keyboard.press("Escape"); await t.act("mode", m); await p.waitForTimeout(200); const a = await t.at(id), b0 = await t.get(id); await t.drag(a, [a[0] + 60, a[1] + 40]); const b1 = await t.get(id); is(Math.hypot(b1.x - b0.x, b1.z - b0.z) > 0.3, `ťahanie posunie stôl (${m})`, [b0, b1]); await p.keyboard.press("Control+z"); const b2 = await t.get(id); near(b2.x, b0.x, 1e-9, `späť vráti polohu (${m})`); await p.keyboard.press("Control+Shift+z"); near((await t.get(id)).x, b1.x, 1e-9, `znova (${m})`); }
  const r0 = (await t.get(id)).rot; await p.click(`#inspect [data-act="rot"] >> nth=1`); is((await t.get(id)).rot !== r0, "otočenie tlačidlom"); await p.click('#inspect [data-act="copy"]'); is(await t.n() === n0 + 3, "kópia"); const cid = (await t.sel())[0]; is(cid !== id, "kópia je vybraná");
  await p.keyboard.press("Delete"); is(await t.n() === n0 + 2, "zmazanie klávesom"); await p.keyboard.press("Control+z"); is(await t.n() === n0 + 3, "zmazanie sa dá vrátiť");
  // automatické uloženie
  await p.waitForTimeout(700); await p.reload(); await p.waitForSelector("body.ready"); is(await t.n() === n0 + 3, "po obnovení stránky ostalo všetko");
  await t.tab("vystupy"); const f = await t.save(() => t.act("export")); const items = await t.S(() => JSON.stringify(SALA.p.items)), pr = fs.readFileSync(f, "latin1"); is(!pr.includes("Barbora") && !/\d{9}/.test(await t.S(() => JSON.stringify(SALA.p).replace(/"(updated|x|z|rot|id|m)":[^,]+/g, ""))), "v projekte nie sú mená ani kontakty");
  is(await t.S(() => localStorage.getItem("svadba-planovac-v1")) === S0, "stav plánovača sa nezmenil ani o znak"); await t.done();
  // import do čistého prehliadača
  const u = await open({ url: "sala.html", state }); await u.tab("vystupy"); await Promise.all([u.p.waitForEvent("filechooser").then(c => c.setFiles(f)), u.act("import")]); await u.p.waitForFunction(n => SALA.p.items.length === n, n0 + 3); is(await u.S(() => JSON.stringify(SALA.p.items)) === items, "import obnoví rovnaké rozloženie"); await u.done();
  const l = await open({ url: "sala.html", state, unlock: false }); is(await l.S(() => !SALA.planner.ok && !SALA.planner.people.length && !document.body.textContent.includes("Barbora")), "zamknutý plánovač neukáže hostí"); await l.shot("03-zamknute"); await l.done();
};

require("./e2e-dalsie.cjs")(G, lib); require("./e2e-stare.cjs")(G, lib); require("./e2e-sceny.cjs")(G, lib); require("./e2e-ponuka.cjs")(G, lib); require("./e2e-foto.cjs")(G, lib);
(async () => {
  await new Promise(r => server.listen(0, "127.0.0.1", r)); BASE = `http://127.0.0.1:${server.address().port}/`;
  browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] }); if (SHOTS) fs.mkdirSync(SHOTS, { recursive: true });
  const pick = process.argv.slice(2); for (const [k, f] of Object.entries(G)) if (!pick.length || pick.includes(k)) { cur = k; const t0 = Date.now(), b0 = bad; try { await f(); } catch (e) { bad++; console.log(`  ✗ [${k}] prerušené: ${e.stack.split("\n").slice(0, 4).join(" | ").slice(0, 700)}`); } console.log(`${bad > b0 ? "✗" : "✓"} ${k} (${((Date.now() - t0) / 1000).toFixed(1)} s)`); for (const c of browser.contexts()) await c.close(); }
  await browser.close(); server.close(); fs.rmSync(TMP, { recursive: true, force: true }); console.log(`${ok} v poriadku, ${bad} chýb`); process.exit(bad ? 1 : 0);
})();
