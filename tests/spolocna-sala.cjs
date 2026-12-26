/* Synchronizácia rozloženia sály medzi dvoma zariadeniami (riadok „sala“) proti lokálnej Supabase. */
const T = require("./pomoc.cjs"), { is, admin, wait } = T;
(async () => {
  const { demoState } = await import("../sala/js/planner.js"), state = demoState(), W = await T.web(); await T.databaza(); await admin.from("planner").insert({ id: "main", data: state, version: 1 });
  const b = await T.chromium.launch({ args: T.GL }), cudzie = [], errs = [];
  const device = async () => { const c = await b.newContext({ viewport: { width: 1200, height: 700 } }), { session } = await T.prihlas(); await T.strazca(c, cudzie); await T.odomkni(c, session, state); const p = await c.newPage(); p.setDefaultTimeout(15000); p.on("pageerror", e => errs.push(e.message)); await p.goto(W.BASE + "sala.html"); await p.waitForSelector("body.ready"); await p.evaluate(() => { SALA.view.r.setPixelRatio(0.3); SALA.view.resize(); }); return { c, p, S: (f, a) => p.evaluate(f, a) }; };
  const row = async () => (await admin.from("planner").select("*").eq("id", "sala").maybeSingle()).data, until = async (f, name) => { for (let i = 0; i < 60; i++) { if (await f()) return is(true, name); await wait(150); } return is(false, name); };
  const A = await device(); await A.p.waitForFunction(() => SALA.shared.client); await A.p.click('[data-act="noScan"]'); await A.p.click("#modal [type=submit]"); await A.p.waitForSelector("#home", { state: "hidden" }); await A.p.click('[data-act="placeAll"]'); await A.p.keyboard.press("Escape"); await wait(600);
  is(!await row(), "bez súhlasu sa nič neodošle"); await A.p.click("#spolBtn"); await A.p.click("#modal [type=submit]"); await until(row, "sála je v databáze po potvrdení");
  let r = await row(); const txt = JSON.stringify(r.data); is(r.data.items.length === state.seatTables.length && !/Barbora|Ukážkoví|"scan"|"photo"|"settings"/.test(txt), "v riadku sú stoly, nie mená, skeny ani nastavenia"); is((await admin.from("planner").select("version").eq("id", "main").single()).data.version === 1, "riadok plánovača sa nezmenil");
  // druhé zariadenie má vlastnú scénu, tá ostane
  const B = await device(); await B.p.waitForFunction(() => SALA.shared.remote); await B.p.click('[data-act="noScan"]'); await B.p.click("#modal [type=submit]"); await B.p.waitForSelector("#home", { state: "hidden" }); await wait(500); await B.p.click('[data-act="home"]'); await B.p.click('[data-act="adopt"]'); await B.p.waitForFunction(n => SALA.p.items.length === n, state.seatTables.length); is(await B.S(() => SALA.scenes.list().length) === 2, "vlastná scéna druhého zariadenia ostala");
  // presun stola u A príde k B sám
  const mv = (d, i, x) => d.S(([i, x]) => SALA.commit("Posunúť", p => { p.items[i].x = x; }), [i, x]), X = (d, i) => d.S(i => SALA.p.items[i].x, i);
  await mv(A, 0, 1.23); await until(async () => await X(B, 0) === 1.23, "zmena príde na druhé zariadenie sama");
  // súbežné zmeny rôznych stolov sa spoja, aj po výpadku siete
  await B.c.setOffline(true); await mv(B, 1, -3.21); await mv(A, 2, 4.56); await wait(1200); await B.c.setOffline(false); await until(async () => await X(A, 1) === -3.21 && await X(B, 2) === 4.56, "presuny rôznych stolov sa spoja");
  // ten istý stôl: platí neskoršia zmena a používateľ dostane správu
  await B.c.setOffline(true); await mv(A, 3, 1); await wait(1200); await mv(B, 3, 2); await B.c.setOffline(false); await until(async () => await X(A, 3) === 2, "pri tom istom stole platí neskoršia zmena"); is(/menil to isté/.test(await B.p.textContent("#toast")), "používateľ dostal správu o súbehu");
  // zmazanie a nová výzdoba
  await A.S(() => SALA.commit("Zmazať", () => SALA.store.remove([SALA.p.items[4].id]))); await until(async () => await B.S(() => SALA.p.items.length) === state.seatTables.length - 1, "zmazaný stôl zmizne aj u partnera"); await B.S(() => SALA.commit("Farba", p => { SALA.v.palette.cloth = "#123456"; })); await until(async () => await A.S(() => SALA.v.palette.cloth) === "#123456", "výzdoba sa prenáša");
  // súkromná scéna sa neposiela
  const v0 = (await row()).version; await B.p.click('[data-act="home"]'); await B.p.locator('[data-act="sceneOpen"]').last().click(); await B.S(() => SALA.commit("Názov", p => { p.name = "Tajný pokus"; })); await wait(1200); is((await row()).version === v0 && !JSON.stringify((await row()).data).includes("Tajný"), "iná scéna ostáva len v prehliadači");
  // obnovenie stránky: spoločná sála sa dotiahne aj so zmenami z medzičasu
  await B.p.click('[data-act="home"]'); await B.p.close(); await mv(A, 5, 0.77); await wait(1200); B.p = await B.c.newPage(); await B.p.goto(W.BASE + "sala.html"); await B.p.waitForSelector("body.ready"); await until(() => B.p.evaluate(() => { const s = SALA.shared; return s.id && JSON.parse(localStorage.getItem(SALA.scenes.key(s.id))).items[5].x === 0.77; }), "po otvorení sa dotiahnu zmeny z medzičasu");
  const anon = await (await fetch(`${T.cfg.API_URL}/rest/v1/planner?select=*`, { headers: { apikey: T.cfg.ANON_KEY } })).json(); is(Array.isArray(anon) && !anon.length, "bez prihlásenia sa riadok prečítať nedá", anon);
  is(!cudzie.some(u => !/fonts\./.test(u)), "žiadne cudzie adresy", cudzie); is(!errs.length, "bez chýb na stránke", errs); await b.close(); W.close(); T.end();
})().catch(e => { console.log("CHYBA", e.message.slice(0, 600)); process.exit(1); });
