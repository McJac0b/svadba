/* Prechod z pozvánky (odpoved.html) na stránku pre hostí.  SUPA_DIR=../supa node tests/hostia-pozvanka.cjs */
const T = require("./pomoc.cjs"), { is, wait } = T, iso = d => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Bratislava" }).format(d);
(async () => {
  const W = await T.web(), b = await T.chromium.launch(), errs = [];
  const skus = async (posun, open, zapnute, pozri) => {
    const c = await b.newContext({ viewport: { width: 390, height: 780 } }); await T.strazca(c); await c.route(/functions\/v1\//, r => { const u = r.request().url(), h = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" }; if (r.request().method() === "OPTIONS") return r.fulfill({ status: 200, headers: h }); if (/\/rsvp/.test(u)) return r.fulfill({ status: 200, headers: h, json: JSON.parse(r.request().postData() || "{}").mode === "save" ? { ok: true } : { open, deadline: iso(new Date(Date.now() - 9 * 864e5)), couple: { nameA: "Adam", nameB: "Eva", date: iso(new Date(Date.now() + posun * 864e5)) }, people: [{ id: "p1", name: "Vymyslený Hosť" }], answers: null } }); return r.fulfill({ status: zapnute ? 200 : 404, headers: h, json: zapnute ? { osoby: [] } : { chyba: "x" } }); });
    const p = await c.newPage(); p.on("pageerror", e => errs.push(e.message)); await p.goto(W.BASE + "odpoved.html#k=pozvanka-token-0001"); await wait(900); await pozri(p); await c.close();
  };
  await skus(20, false, true, async p => { is(/Termín/.test(await p.textContent("body")), "po termíne ostáva správa"); is(/hostia\.html#k=pozvanka-token-0001$/.test(await p.getAttribute(".rs-msg a", "href")), "a pribudne odkaz na stránku pre hostí"); });
  await skus(20, false, false, async p => is(/Termín/.test(await p.textContent("body")) && await p.locator(".rs-msg a").count() === 0, "kým server nie je zapnutý, odkaz sa neponúka"));
  await skus(0, false, true, async p => is(/hostia\.html#k=pozvanka-token-0001/.test(p.url()), "v deň svadby ide rovno k fotoaparátu", p.url()));
  await skus(0, false, false, async p => is(/odpoved\.html/.test(p.url()), "bez servera sa nikam nepresmeruje"));
  await skus(40, true, true, async p => is(await p.locator("form, button").count() > 0 && /odpoved\.html/.test(p.url()), "pred termínom sa dá normálne odpovedať"));
  await skus(40, true, true, async p => { await p.locator('input[value="pride"]').check({ force: true }); await p.click(".rs-send"); is(await T.kym(async () => await p.locator('.rs-msg a[href*="hostia.html#k="]').count() === 1), "po potvrdení účasti ponúkne drobnosti na doma"); });
  await skus(40, true, true, async p => { await p.locator('input[value="nepride"]').check({ force: true }); await p.click(".rs-send"); await p.waitForSelector(".rs-msg"); await wait(600); is(await p.locator(".rs-msg a").count() === 0, "kto nepríde, ponuku nedostane"); });
  is(!errs.length, "bez chýb na stránke", errs); await b.close(); W.close(); T.end();
})().catch(e => { console.log("CHYBA", e.stack.slice(0, 500)); process.exit(1); });
