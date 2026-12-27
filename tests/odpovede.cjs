/* Odpovede hostí: skutočná funkcia „rsvp“, odpoved.html a prevzatie do Hostí. Všetko lokálne.
     SUPA_DIR=../supa node tests/odpovede.cjs */
const T = require("./svadba.cjs"), { is, admin, cfg, kym, iso, DEN } = T;
(async () => {
  await T.databaza(["schema", "unlock", "history", "storage", "rsvp"]);
  const s = await T.stav(), F = await T.funkcia("", "rsvp"), W = await T.web("", 8765), b = await T.chromium.launch(), errs = [];
  const call = (mode, token, answers, x = {}) => F.call(undefined, { mode, token, answers, ...x });
  const ulozene = async t => (await admin.from("rsvp_answers").select("*").eq("token", t).maybeSingle()).data;
  const planovac = async () => (await admin.from("planner").select("data").eq("id", "main").single()).data.data;
  for (const k of ["sections", "tasks", "budgetCats", "notes", "tables", "offers", "log"]) s.main[k] = []; s.main.budget = []; /* časti plánovača, ktoré vymyslená svadba nemá */
  /* A: rodina s dieťaťom, B: iná pozvánka, V: večerný hosť */
  const [A, B, V] = s.main.guests; for (const g of [A, B, V]) { g.rsvp = "pozvany"; g.lodging = false; g.nights = ""; g.transport = false; g.rsvpNote = ""; g.people.forEach(p => Object.assign(p, { rsvp: "", menu: "standard", allergies: "", drinks: [] })); }
  A.people = [{ ...A.people[0], id: "a1", name: "Prvá Vymyslená", kid: false }, { ...A.people[0], id: "a2", name: "Druhý Vymyslený", kid: false }, { ...A.people[0], id: "a3", name: "Malá Vymyslená", kid: true, menu: "detske" }]; V.evening = true;
  await admin.from("planner").insert({ id: "main", data: s.main }); const a = A.rsvpToken, z = B.rsvpToken, v = V.rsvpToken;

  /* plánovač zverejní pozvánky */
  const { session } = await T.prihlas(), c = await b.newContext({ viewport: { width: 1200, height: 800 } }); await T.strazca(c); await T.odomkni(c, session, s.main);
  const p = await c.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", e => errs.push(e.message)); await p.goto(W.BASE + "index.html#hostia");
  is(await kym(async () => (await admin.from("rsvp_invites").select("token")).data.length === s.main.guests.length, 12000), "plánovač zverejnil všetky pozvánky");

  /* čo hosť dostane */
  let r = await call("get", a); is(r.status === 200 && r.open && r.answers === null && r.people.map(x => x.id).join() === "a1,a2,a3", "pozvánka pred odpoveďou", r);
  is(!/TAJN|98765|\+000|priklad\.invalid/.test(JSON.stringify(r)) && !JSON.stringify(r).includes(B.people[0].name), "bez súkromných údajov a cudzích mien", r);
  is((await call("get", "vymysleny-token-123456")).status === 404 && (await call("get", "kratky")).status === 404 && (await call("get", "x' or 1=1 --aaaaaaaa")).status === 404, "cudzí a poškodený odkaz nič nevráti");
  is((await call("zmaz", a)).status === 400 && (await fetch(F.url)).status === 405, "neznáme požiadavky odmietne");
  const pred = await fetch(F.url, { method: "OPTIONS", headers: { origin: "https://mcjac0b.github.io" } }), hl = k => pred.headers.get("access-control-allow-" + k) || ""; is(pred.status === 204 && hl("origin") === "https://mcjac0b.github.io" && /POST/.test(hl("methods")) && ["authorization", "apikey", "content-type"].every(k => hl("headers").includes(k)), "prehliadač na živej stránke smie funkciu volať");

  /* uloženie: iba vlastná pozvánka a iba povolené hodnoty */
  is((await call("save", "vymysleny-token-123456", { people: [{ id: "a1", rsvp: "pride" }] })).status === 404, "cez neplatný odkaz sa nič neuloží");
  is((await call("save", a, { people: [{ id: "a1" }] })).error === "empty" && !await ulozene(a), "prázdna odpoveď sa neuloží");
  r = await call("save", a, { people: [{ id: "a1", rsvp: "pride", menu: "hocico", drinks: ["pivo", "nepije", "benzin"], allergies: "x".repeat(900) }, { id: "a3", rsvp: "pride", drinks: ["pivo"] }, { id: B.people[0].id + "-cudzi", rsvp: "pride" }], lodging: true, nights: 99, note: "y".repeat(5000) }, { guest_id: B.id });
  let u = await ulozene(a); is(r.ok && u.guest_id === A.id && u.answers.people.map(x => x.id).join() === "a1,a2,a3", "odpoveď patrí k svojej pozvánke, cudzia osoba sa zahodí", u);
  is(u.answers.people[0].menu === "" && u.answers.people[0].drinks.join() === "nepije" && u.answers.people[0].allergies.length === 300 && !u.answers.people[2].drinks.length && u.answers.nights === 10 && u.answers.note.length === 1000, "nepovolené hodnoty sa zahodia, dlhé sa skrátia", u.answers); is(!await ulozene(z), "cudzia pozvánka ostala bez odpovede");

  /* termín: posledný deň ešte platí, deň po ňom už nie */
  const termin = d => admin.from("rsvp_invites").update({ deadline: d }).eq("token", z), jedna = { people: [{ id: B.people[0].id, rsvp: "pride" }] };
  await termin(iso(new Date(Date.now() - DEN))); is(!(await call("get", z)).open && (await call("save", z, jedna)).status === 403 && !await ulozene(z), "po termíne sa odpoveď neuloží");
  await termin(iso(new Date())); is((await call("get", z)).open && (await call("save", z, jedna)).ok, "v posledný deň termínu sa ešte dá odpovedať");

  /* bez funkcie sa k tabuľkám hosť nedostane */
  for (const t of ["rsvp_invites", "rsvp_answers"]) { const H = { apikey: cfg.ANON_KEY, authorization: `Bearer ${cfg.ANON_KEY}`, "content-type": "application/json" }, u = `${cfg.API_URL}/rest/v1/${t}`, x = await fetch(`${u}?select=*`, { headers: H }), y = await x.json(); is(x.status >= 400 || !y.length, `hosť tabuľku ${t} neprečíta`, y); await fetch(`${u}?token=eq.${a}`, { method: "DELETE", headers: H }); is((await admin.from(t).select("token").eq("token", a)).data.length === 1, `ani z ${t} nič nezmaže`); }

  /* hosť na mobile: stránka → funkcia → databáza. Adresa localhost:8765 je medzi povolenými vo funkcii */
  const m = await b.newContext({ viewport: { width: 390, height: 780 } }); await T.strazca(m); await m.route(/\/functions\/v1\/rsvp$/, async q => q.fulfill({ response: await q.fetch({ url: F.url }) })); await m.route(/\/functions\/v1\/hostia$/, q => q.fulfill({ status: 404, json: {} }));
  const otvor = async t => { const x = await m.newPage(); x.setDefaultTimeout(8000); x.on("pageerror", e => errs.push(e.message)); await x.goto(`http://localhost:8765/odpoved.html#k=${t}`); await x.locator("#rsForm").waitFor(); return x; }, osoba = (x, id) => x.locator(`[data-p="${id}"]`), klik = (x, id, co) => osoba(x, id).locator(`label:has(input[value="${co}"])`).click();
  await admin.from("rsvp_answers").delete().eq("token", a); let x = await otvor(a); await klik(x, "a1", "pride"); await x.click(".rs-send"); is(/Druhý/.test(await x.textContent("#rsErr")) && !await ulozene(a), "stránka si vypýta odpoveď za každého");
  await klik(x, "a2", "nepride"); await klik(x, "a3", "pride"); await osoba(x, "a1").locator('[data-k="menu"]').selectOption("vegan"); await osoba(x, "a1").locator('[data-k="allergies"]').fill("orechy"); await osoba(x, "a1").locator('[data-drink="vino_b"]').check(); await x.check("#lodging"); await x.selectOption("#nights", "2"); await x.fill("#note", "Tešíme sa"); await x.click(".rs-send");
  is(await x.getByText("Zapísali sme 2 osoby").waitFor().then(() => true, () => false), "hosť vidí potvrdenie"); is((await ulozene(a))?.answers.note === "Tešíme sa", "odpoveď je v databáze"); await x.close();
  x = await otvor(v); is(!await osoba(x, V.people[0].id).locator('[data-k="menu"]').count(), "večerný hosť si menu nevyberá"); for (const o of V.people) await klik(x, o.id, "nepride"); await x.click(".rs-send"); await x.getByText("Ďakujeme za odpoveď").waitFor(); await x.close();

  /* plánovač odpovede prevezme */
  const prevzate = async f => { await p.reload(); return kym(async () => f((await planovac()).guests), 15000); }, g = (G, o) => G.find(y => y.id === o.id);
  is(await prevzate(G => g(G, A).rsvpAt && g(G, V).rsvpAt), "odpovede sú v Hosťoch"); let G = (await planovac()).guests, H = g(G, A);
  is(H.rsvp === "pride" && H.people.map(y => y.rsvp).join() === "pride,nepride,pride" && H.people[0].menu === "vegan" && H.people[0].allergies === "orechy" && H.people[0].drinks.join() === "vino_b" && H.people[2].menu === "detske" && H.lodging && H.nights === 2 && !H.transport && H.rsvpNote === "Tešíme sa", "zapísalo sa všetko, čo hosť zadal", H); is(g(G, V).rsvp === "nepride", "odmietnutie je zapísané");

  /* zmena odpovede cez ten istý odkaz */
  x = await otvor(a); is(await osoba(x, "a1").locator('[data-k="allergies"]').inputValue() === "orechy" && await x.locator("#nights").inputValue() === "2" && /Uložiť zmenu/.test(await x.textContent(".rs-send")), "stránka si pamätá predošlú odpoveď"); await klik(x, "a2", "pride"); await x.uncheck("#lodging"); await x.click(".rs-send"); await x.getByText("Zapísali sme 3 osoby").waitFor();
  is(await prevzate(G => g(G, A).people[1].rsvp === "pride"), "zmena prišla do Hostí"); H = g((await planovac()).guests, A); is(!H.lodging && H.nights === "" && H.people[0].allergies === "orechy", "zrušené ubytovanie zmizlo, alergia ostala", H); is((await admin.from("rsvp_answers").select("token").eq("token", a)).data.length === 1, "odpoveď je stále jedna");

  is(!errs.length, "bez chýb na stránke", errs); is(!/error/i.test(F.log()), "server bez chýb", F.log().slice(-400)); await b.close(); W.close(); F.stop(); T.end();
})().catch(e => { console.log("CHYBA", e.stack.slice(0, 700)); process.exit(1); });
