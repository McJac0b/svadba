/* Odpoveď hosťa a naša úprava tej istej pozvánky si nesmú navzájom zmazať údaje.
     SUPA_DIR=../supa node tests/uprava-hosti.cjs */
const T = require("./svadba.cjs"), { is, admin, kym } = T;
(async () => {
  await T.databaza(["schema", "unlock", "history", "storage", "rsvp"]); const s = await T.stav(); for (const k of ["sections", "tasks", "budgetCats", "notes", "tables", "offers", "log"]) s.main[k] = []; s.main.budget = []; /* časti plánovača, ktoré vymyslená svadba nemá */
  const g = s.main.guests[0], zaklad = { ...g.people[0], rsvp: "", allergies: "", kid: false }; g.people = [["a", "orechy"], ["b", ""], ["c", "laktóza"]].map(([id, allergies]) => ({ ...zaklad, id, name: `Osoba ${id}`, allergies, seat: s.main.seatTables[0].id })); delete g.rsvpAt; await admin.from("planner").insert({ id: "main", data: s.main });
  const W = await T.web(), b = await T.chromium.launch(), errs = [], { session } = await T.prihlas(), c = await b.newContext({ viewport: { width: 1200, height: 800 } }); await T.strazca(c); await T.odomkni(c, session, s.main);
  const p = await c.newPage(); p.setDefaultTimeout(8000); p.on("pageerror", e => errs.push(e.message)); await p.goto(W.BASE + "index.html#hostia"); is(await kym(async () => (await admin.from("rsvp_invites").select("token").eq("token", g.rsvpToken)).data.length === 1, 12000), "pozvánka je zverejnená");
  const plan = async () => (await admin.from("planner").select("data").eq("id", "main").single()).data.data.guests.find(x => x.id === g.id), alergie = async () => (await plan()).people.map(x => x.allergies).join("|");
  /* odpoveď hosťa v podobe, v akej ju uloží funkcia rsvp; plánovač ju prevezme po otvorení */
  const posli = async (al, rsvp = "pride") => { const at = new Date().toISOString(); await admin.from("rsvp_answers").upsert({ token: g.rsvpToken, guest_id: g.id, at, answers: { people: g.people.map((o, i) => ({ id: o.id, rsvp, menu: "standard", allergies: al[i], drinks: [] })) } }); return Date.parse(at); }, prevzata = at => kym(async () => (await plan()).rsvpAt === at, 12000);
  const odpoved = async (...al) => { const at = await posli(al); await p.reload(); is(await prevzata(at), "odpoveď je prevzatá"); return alergie(); };
  let r = await odpoved("", "vajcia", "sója"); is(r === "orechy|vajcia|laktóza, sója", "prázdne pole našu alergiu nechá, vyplnené sa k nej pridá", r);
  r = await odpoved("", "vajcia", "sója"); is(r === "orechy|vajcia|laktóza, sója", "druhá odpoveď nič nezmaže ani nezdvojí", r);
  const bunka = async (id, t) => { const x = p.locator(`[data-person="${g.id}"][data-pid="${id}"][data-k="allergies"]`).first(); await x.fill(t); await x.blur(); return kym(async () => (await plan()).people.find(o => o.id === id).allergies === t); };
  is(await bunka("b", "") && await bunka("c", ""), "alergie od hosťa sme omylom zmazali"); r = await odpoved("", "vajcia", "sója"); is(r === "orechy|vajcia|sója", "keď ich hosť potvrdí znova, vrátia sa", r);

  /* formulár Upraviť pozvánku */
  const formular = async () => { await p.locator(`[data-act="editGuest"][data-id="${g.id}"]`).first().click(); await p.locator("#mform").waitFor(); }, uloz = () => p.click('#mform button[type="submit"]'), vo = (id, k) => p.locator(`#mform [data-pid="${id}"] [data-f="${k}"]`);
  await formular(); await vo("b", "allergies").fill("vajcia, aj stopy"); await uloz(); is(await kym(async () => (await alergie()).includes("aj stopy")), "spresnili sme alergiu od hosťa"); is((await plan()).people.every(o => o.seat === s.main.seatTables[0].id), "uloženie formulára nechá osobám stôl", (await plan()).people.map(o => o.seat));
  r = await odpoved("", "vajcia", ""); is(r === "orechy|vajcia, aj stopy|", "nezmenený údaj hosťa naše spresnenie neprepíše, zrušený zmizne", r);

  /* odpoveď príde, kým máme formulár otvorený (návrat na kartu v mobile) */
  const navrat = () => p.evaluate(() => { document.dispatchEvent(new Event("visibilitychange")); }), stiahol = () => p.waitForResponse(x => x.url().includes("/rsvp_answers") && x.request().method() === "GET");
  await formular(); let at = await posli(["", "vajcia", "ryby"], "nepride"); await Promise.all([stiahol(), navrat()]); await T.wait(300); is(await p.locator("#mform").count() === 1, "rozpísaný formulár ostal otvorený"); await vo("a", "name").fill("Nové Meno"); await uloz();
  is(await prevzata(at), "odpoveď sa prevezme po uložení"); let P = (await plan()).people; is(P.every(o => o.rsvp === "nepride") && P[2].allergies === "ryby" && P[0].name === "Nové Meno" && P[0].allergies === "orechy", "platí odpoveď hosťa aj naša úprava", P);
  await formular(); at = await posli(["", "vajcia", "ryby"]); await Promise.all([stiahol(), navrat()]); await T.wait(300); await p.click('#mform [data-act="closeModal"]'); is(await prevzata(at), "aj po zrušení formulára");

  /* všeobecnejší údaj hosťa nie je to isté, čo náš presnejší */
  await bunka("a", "lieskové orechy"); r = (await odpoved("Orechy, sója", "vajcia", "ryby")).split("|")[0]; is(r === "lieskové orechy, Orechy, sója", "„orechy“ sa nestratia v „lieskové orechy“", r);

  /* dve zariadenia: tu píšeme alergiu do otvoreného formulára, partnerovo zariadenie medzitým prevezme odpoveď hosťa. Poradie sťahovania sa mení */
  for (const [co, nazov, nasa, hostova] of [["planner", "skôr prídu odpovede", "med", "zeler"], ["rsvp_answers", "skôr príde plán od partnera", "kiwi", "horčica"]]) {
    const brzda = u => u.pathname.endsWith("/" + co), spomal = async q => { if (q.request().method() === "GET") await T.wait(700); await q.fallback(); };
    await bunka("b", ""); await formular(); at = await posli(["", hostova, "ryby"]); const riadok = (await admin.from("planner").select("data, version").eq("id", "main").single()).data, o = riadok.data.guests.find(y => y.id === g.id); Object.assign(o, { rsvpAt: at }); Object.assign(o.people[1], { rsvp: "pride", allergies: hostova, guestAl: hostova });
    await admin.from("planner").update({ data: riadok.data, version: riadok.version + 1 }).eq("id", "main"); await c.route(brzda, spomal); await vo("b", "allergies").fill(nasa); await Promise.all([stiahol(), navrat()]); await T.wait(300); await uloz();
    await kym(async () => { const t = (await plan()).people[1].allergies; return t.includes(nasa) && t.includes(hostova); }, 6000); await T.wait(1500); r = (await plan()).people[1].allergies; is(r.split(", ").sort().join() === [nasa, hostova].sort().join(), `${nazov}: ostane naša alergia aj alergia od hosťa, každá raz`, r); await c.unroute(brzda, spomal);
  }
  is(!errs.length, "bez chýb na stránke", errs); await b.close(); W.close(); T.end();
})().catch(e => { console.log("CHYBA", e.stack.slice(0, 700)); process.exit(1); });
