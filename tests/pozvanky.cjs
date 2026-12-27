/* Odkazy v pozvánkach (tabuľka rsvp_invites): odkaz, ktorý už hosť má, musí platiť aj po obnovení zmazanej pozvánky.
     SUPA_DIR=../supa node tests/pozvanky.cjs */
const T = require("./svadba.cjs"), { is, admin, kym } = T;
(async () => {
  await T.databaza(["schema", "unlock", "history", "storage", "rsvp"]); const s = await T.stav(), n = s.main.guests.length, [G, H, K, M] = s.main.guests; for (const k of ["sections", "tasks", "budgetCats", "notes", "tables", "offers", "log"]) s.main[k] = []; /* časti plánovača, ktoré vymyslená svadba nemá */ s.main.budget = []; await admin.from("planner").insert({ id: "main", data: s.main });
  const W = await T.web(), b = await T.chromium.launch(), errs = [], { session } = await T.prihlas(), c = await b.newContext({ viewport: { width: 1200, height: 800 } }); await T.strazca(c); await T.odomkni(c, session, s.main);
  const p = await c.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", e => errs.push(e.message)); p.on("dialog", d => d.accept()); await p.goto(W.BASE + "index.html#hostia");
  const odkazy = async () => (await admin.from("rsvp_invites").select("token")).data.map(x => x.token), pocet = k => kym(async () => (await odkazy()).length === k, 12000), ma = async t => (await odkazy()).includes(t);
  const zmaz = async g => { await p.locator(`[data-act="editGuest"][data-id="${g.id}"]`).first().click(); await p.click("#mdel"); await p.click("#mdel"); /* druhý klik potvrdí */ };
  is(await pocet(n), "každá pozvánka má platný odkaz", [(await odkazy()).length, n]);

  /* zmazanie a obnovenie z histórie verzií */
  await zmaz(G); is(await kym(async () => !await ma(G.rsvpToken), 12000) && (await odkazy()).length === n - 1, "odkaz zmazanej pozvánky prestane platiť, ostatné ostanú");
  await p.evaluate(() => { const x = document.createElement("button"); x.dataset.act = "history"; x.id = "t-hist"; document.body.append(x); }); await p.click("#t-hist", { force: true }); await p.locator('[data-act="restoreVer"]').first().click();
  is(await p.locator(`[data-act="editGuest"][data-id="${G.id}"]`).first().waitFor().then(() => true, () => false), "pozvánka je späť v Hosťoch"); is(await kym(() => ma(G.rsvpToken), 12000), "po obnovení z histórie odkaz znova platí");

  /* zmazanie a načítanie zálohy */
  await zmaz(H); is(await kym(async () => !await ma(H.rsvpToken), 12000), "druhá pozvánka je zmazaná"); await p.setInputFiles("#importFile", { name: "zaloha.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(s.main)) });
  is(await kym(() => ma(H.rsvpToken), 12000), "po načítaní zálohy odkaz znova platí"); is(await pocet(n), "platia všetky odkazy", (await odkazy()).length);

  /* partner práve pridal pozvánku, toto zariadenie o nej ešte nevie: jej odkaz ani odpoveď nesmie zmazať */
  const novy = "pozvanka-od-partnera-01"; await admin.from("rsvp_invites").insert({ token: novy, guest_id: "g-partner", title: "Nová", people: [{ id: "p1", name: "Nová", kid: false }] }); await admin.from("rsvp_answers").insert({ token: novy, guest_id: "g-partner", answers: { people: [{ id: "p1", rsvp: "pride" }] } });
  await zmaz(K); is(await kym(async () => !await ma(K.rsvpToken), 12000), "zariadenie medzitým zverejnilo svoje zmeny"); is(await ma(novy), "odkaz od partnera ostal"); is((await admin.from("rsvp_answers").select("token").eq("token", novy)).data.length === 1, "aj odpoveď hosťa ostala");

  /* pozvánku pridal partner, prišla sem synchronizáciou a zmazali sme ju my */
  const riadok = async () => (await admin.from("planner").select("data, version").eq("id", "main").single()).data, r = await riadok(); r.data.guests.push({ ...s.main.guests[4], id: "g-partner", rsvpToken: novy, people: [{ ...s.main.guests[4].people[0], id: "p1", name: "Nová" }] });
  await admin.from("planner").update({ data: r.data, version: r.version + 1 }).eq("id", "main"); await p.locator('[data-act="editGuest"][data-id="g-partner"]').first().waitFor(); await zmaz({ id: "g-partner" }); is(await kym(async () => !await ma(novy), 12000), "zmazaná pozvánka od partnera už odkaz nemá");

  /* návrat k stavu, v ktorom pozvánka ešte nemala odkaz: hosť si nechá ten istý, ktorý už dostal, a zverejňovanie sa nezasekne */
  const stara = JSON.parse(JSON.stringify(s.main)); delete stara.guests[3].rsvpToken; await p.setInputFiles("#importFile", { name: "stara.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify(stara)) }); is(await kym(() => ma(K.rsvpToken), 12000) && await ma(M.rsvpToken), "odkaz ostane, aj keď o ňom obnovený stav nevie");
  await p.click('[data-act="rsvpLinks"]'); is(await kym(() => p.locator("#modal .hist .row").count(), 8000), "odkazy sa dajú zverejniť"); is(await kym(async () => (await riadok()).data.guests.find(g => g.id === M.id)?.rsvpToken === M.rsvpToken), "pozvánka dostala späť pôvodný odkaz"); await p.click('#modal .actions [data-act="closeModal"]');
  await c.setOffline(true); await p.click('[data-act="rsvpLinks"]'); is(await kym(() => p.locator("#modal .hist .row").count(), 8000), "zoznam odkazov sa otvorí aj bez internetu"); await c.setOffline(false);
  is(!errs.length, "bez chýb na stránke", errs); await b.close(); W.close(); T.end();
})().catch(e => { console.log("CHYBA", e.stack.slice(0, 700)); process.exit(1); });
