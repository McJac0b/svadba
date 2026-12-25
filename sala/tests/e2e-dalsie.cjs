/* Ďalšie skupiny pre e2e.cjs: sken, splat, chybné súbory, rozloženie, výzdoba, hostia, výstupy, pôvodný plánovač, offline. */
module.exports = (G, lib) => {
  const M = () => Promise.all([import("./gen-sken.mjs"), import("../js/geom.js")]);
  const pickFile = async (t, act, f) => { const [c] = await Promise.all([t.p.waitForEvent("filechooser"), t.act(act)]); await c.setFiles(f); };
  const world = (t, pts) => t.p.evaluate(pts => pts.map(q => SALA.view.screen(q)), pts);
  // skutočný bod sály → bod v uloženom/rozpracovanom skene podľa aktuálnej matice sprievodcu
  const click = async (t, q) => { const [s] = await world(t, [q]); await t.p.mouse.click(...s); await t.p.waitForTimeout(80); };

  /* ---------- fáza 1 a 2: import GLB, podlaha, mierka, orez ---------- */
  async function importScan(t, { fix = true } = {}) {
    const { is, near } = lib(), [g, m] = await M(), { p } = t; await t.tab("sala"); await t.act("scanDemo"); await p.waitForSelector('[data-act="wizNext"]', { timeout: 30000 }); await t.shot("10-podlaha");
    const dim = () => t.S(() => { const b = SALA.wiz.b; return [b.max[0] - b.min[0], b.max[2] - b.min[2], b.max[1]]; }), d0 = await dim(); near(Math.max(d0[0], d0[1]), g.TRUE.w * g.SCAN_SCALE, 0.12, "sken má pred úpravou zlú mierku"); 
    await t.act("wizNext"); const at = async (x, y, z) => { const w = await t.S(() => SALA.wiz.m); return m.apply(w, m.apply(g.MESH_M, [x, y, z])); };
    // dva body na hranách kontrolného kvádra by boli krátke, preto merám dlhšiu stranu: stred kocky na podlahe je zakrytý, volím body na podlahe 10 m od seba
    await t.act("mode", "top"); await p.waitForTimeout(300); await click(t, await at(-4, 0, -3)); await click(t, await at(6, 0, -3)); is(await t.S(() => SALA.wiz.pts.length) === 2, "označené dva body skenu"); await t.shot("11-mierka");
    const L = await t.S(() => Math.hypot(...SALA.wiz.pts[0].map((v, i) => v - SALA.wiz.pts[1][i]))); near(L, 9.3, 0.06, "vzdialenosť v skene"); if (fix) { await p.fill("#realDist", "10"); await t.act("wizScale"); }
    const d1 = await dim(); near(d1[0], g.TRUE.w, 0.12, "šírka sály po úprave mierky"); near(d1[1], g.TRUE.d, 0.1, "dĺžka sály po úprave mierky");
    await t.act("mode", "3d"); await t.act("wizNext"); await t.shot("12-orez"); await t.act("wizNext"); await p.waitForFunction(() => !SALA.wiz && SALA.p.scan.mesh, null, { timeout: 20000 }); await p.waitForTimeout(400); return { g, m };
  }
  const cube = async (t, g, m) => { const s = await t.S(() => SALA.p.scan.mesh.m), k = g.TRUE.cube, P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => m.apply(s, m.apply(g.MESH_M, [k.x + a / 2, 1, k.z + b / 2]))); return { P, len: [0, 1, 2, 3].map(i => m.dist3(P[i], P[(i + 1) % 4])), top: P.map(q => q[1]) }; };

  G.sken = async () => {
    const { open, is, near } = lib(), t = await open(), { p } = t, { g, m } = await importScan(t);
    const c = await cube(t, g, m); c.len.forEach((l, i) => near(l, 1, 0.02, `hrana kontrolnej kocky ${i + 1} (1 m)`)); c.top.forEach(y => near(y, 1, 0.03, "výška kontrolnej kocky")); 
    is(await t.S(() => SALA.p.view === "mesh" && SALA.view.what === "mesh"), "po uložení vidno sken"); is(await t.S(() => SALA.p.room.corners.length === 4), "steny podľa skenu"); await t.shot("13-ulozeny");
    // meranie v scéne: kliknutia na rohy kocky v pohľade zhora
    await t.act("mode", "top"); await p.waitForTimeout(300); await t.p.click('.s-tools [data-act="measure"]'); await click(t, c.P[0]); await click(t, c.P[1]); await t.shot("14-meranie"); await p.keyboard.press("Escape"); await p.keyboard.press("Escape");
    // skrytie zvyšku nábytku
    await t.act("mode", "3d"); await t.tab("sala"); await t.act("hideAdd"); const s = await t.S(() => SALA.p.scan.mesh.m); await click(t, m.apply(s, m.apply(g.MESH_M, [-5, 0.75, 2.5]))); is(await t.S(() => SALA.p.scan.mesh.hide.length) === 1, "starý stôl skrytý boxom"); const h = await t.S(() => SALA.p.scan.mesh.hide[0]); is(h && h.s[0] > 1.7 && h.s[2] > 0.7, "box obopína celý stôl", h); await t.shot("15-skryte");
    // strop a steny
    is(await t.S(() => SALA.view.scan.live.max[1] < 3.6), "strop je odrezaný"); is(await t.S(() => { const S = SALA.view.scan, c = SALA.view.p3.position; return c.z > S.box.max[2] ? S.live.max[2] < S.box.max[2] : true; }), "predná stena je skrytá");
    await t.act("what", "room"); await t.shot("16-miestnost"); await t.act("what", "mesh");
    await p.waitForTimeout(700); await p.reload(); await p.waitForSelector("body.ready"); await p.waitForFunction(() => SALA.loadedMesh && SALA.view.scan.mesh, null, { timeout: 20000 }); is(true, "sken sa po obnovení načíta z IndexedDB");
    await t.tab("stoly"); await t.act("auto"); await t.form({ guests: 60, candy: false }); await p.waitForTimeout(600); if (await p.isVisible("#modalBack.open")) await p.click("#modal [type=submit]"); is(await t.n() > 8, "rozloženie v naskenovanej sále"); await t.shot("17-stoly-v-skene");
    await p.waitForTimeout(500); await t.done();
  };

  /* ručné kreslenie: obkreslenie, dvere, okno, stĺp, pódium */
  G.sala = async () => {
    const { open, is } = lib(), t = await open({ url: "sala.html" }), { p } = t; await t.tab("sala"); await t.act("mode", "top"); await p.waitForTimeout(300); await t.act("trace");
    const P = [[-6, -4], [6, -4], [6, 0], [2, 0], [2, 4], [-6, 4]]; for (const q of [...P, P[0]]) await click(t, [q[0], 0, q[1]]); is(await t.S(() => SALA.p.room.corners.length) === 6, "obkreslená miestnosť v tvare L", await t.S(() => SALA.p.room.corners)); await t.shot("20-obkreslenie");
    const o0 = await t.S(() => SALA.p.room.openings.length); await t.act("opening", "door"); await click(t, [-2, 0, -4]); await t.act("opening", "window"); await click(t, [3.5, 0, -4]); is(await t.S(() => SALA.p.room.openings.length) === o0 + 2, "dvere a okno pridané");
    for (const k of ["stage", "pillar", "wall", "bar"]) { const n = await t.n(); await p.keyboard.press("Escape"); await p.click(`#panel [data-act="add"][data-v="${k}"]`); is(await t.n() === n + 1, `pridané: ${k}`); }
    await p.keyboard.press("Escape"); await t.act("mode", "3d"); await t.shot("21-tvar-L"); await t.done();
  };

  /* poškodené, cudzie a priveľké súbory */
  G.chybne = async () => {
    const { open, is, TMP, fs, path } = lib(), [g] = await M(), good = g.toGlb(g.buildScan({ step: 1 })), w = (n, b) => { const f = path.join(TMP, n); fs.writeFileSync(f, b); return f; }, t = await open({ fail: [/GLTF|splat|JSON|Error/i] }), { p } = t; await t.tab("sala");
    const jb = (o, bin = Buffer.alloc(4)) => g.packGlb(o, bin), half = Buffer.from(good); for (let i = Math.floor(good.length / 2); i < good.length; i++) half[i] = 255;
    for (const [n, b, re] of [["prazdny.glb", Buffer.alloc(0), /prázdny/], ["text.glb", Buffer.from("toto nie je sken, len text a nič viac"), /nie je GLB/], ["foto.glb", Buffer.from("PK\u0003\u0004" + "x".repeat(60)), /ZIP alebo USDZ/], ["useknuty.glb", good.subarray(0, 20000), /neúplný/], ["json.glb", (() => { const b = Buffer.from(good); b.write("{{{{", 20); return b; })(), /poškodený/], ["draco.glb", jb({ asset: { version: "2.0" }, extensionsRequired: ["KHR_draco_mesh_compression"], meshes: [{ primitives: [] }] }), /Draco/], ["bezmeshu.glb", jb({ asset: { version: "2.0" } }), /žiadny 3D povrch/], ["obrovsky.glb", jb({ asset: { version: "2.0" }, accessors: [{ count: 3e7 }], meshes: [{ primitives: [{ indices: 0, attributes: {} }] }] }), /milióna trojuholníkov/], ["nan.glb", half, /poškodený|podlahu|povrch|načítať/]]) {
      await pickFile(t, "scanNew", w(n, b)); await p.waitForSelector("#modalBack.open", { timeout: 20000 }).catch(() => { }); const m = await p.textContent("#modal"); is(re.test(m), `zrozumiteľná chyba: ${n}`, m.slice(0, 160)); if (n === "useknuty.glb") await t.shot("25-chyba"); await p.click("#modal [type=submit]").catch(() => { }); is(await p.isHidden("#busy"), `po chybe sa dá pokračovať: ${n}`);
      if (await t.S(() => !!SALA.wiz)) { is(false, `chybný súbor sa dostal do sprievodcu: ${n}`); await t.act("wizCancel"); }
    }
    is(await t.S(() => !SALA.p.scan.mesh && SALA.p.items.length > 10), "sála po chybách ostala celá"); await t.tab("vystupy");
    for (const [n, b] of [["zly.sala", Buffer.from("nezmysel")], ["cudzi.json", Buffer.from('{"a":1}')]]) { await pickFile(t, "import", w(n, b)); await p.waitForSelector("#modalBack.open"); is(/nedal načítať/.test(await p.textContent("#modal")), `chyba projektu: ${n}`); await p.click("#modal [type=submit]"); }
    await t.done();
  };

  /* splat: tri a viac dvojíc bodov, zarovnanie, orez */
  G.splat = async () => {
    const { open, is, near, TMP, fs, path } = lib(), t = await open({ vp: { width: 900 + 380, height: 700 } }), { p } = t, { g, m } = await importScan(t), f = path.join(TMP, "s.spz"); fs.copyFileSync(path.join(lib().ROOT, "sala/ukazka/sken-ukazka.spz"), f);
    await t.tab("sala"); await pickFile(t, "splatNew", f); await p.waitForFunction(() => SALA.wiz?.kind === "splat", null, { timeout: 40000 }); await p.waitForTimeout(500); await t.shot("30-splat-mesh");
    await t.act("mode", "top"); await p.waitForTimeout(400); const mm = await t.S(() => SALA.p.scan.mesh.m), inv = q => q; void inv;
    for (const q of [[-7.2, 0, -4.5], [6.5, 0, -4.4], [6.8, 0, 4.6], [-7, 0, 4.4], [5, 1, 3]]) { await click(t, m.apply(mm, m.apply(g.MESH_M, q))); is(await t.S(() => SALA.wiz.side) === "splat", "po meshi nasleduje splat"); const sm = await t.S(() => SALA.wiz.m); if (!q[1]) await t.shot("30-splat-" + q[0]); await click(t, m.apply(sm, m.apply(g.SPLAT_M, q))); is(await t.S(() => SALA.wiz.side) === "mesh", `bod ${q} na splate`, await t.S(() => document.getElementById("toast").textContent)); }
    is(await t.S(() => SALA.wiz.pairs.length) === 5, "päť dvojíc bodov"); await t.act("splatFit"); const rms = await t.S(() => SALA.wiz.fit?.rms); near(rms, 0, 0.08, "odchýlka zarovnania"); await t.shot("31-splat-zarovnany");
    const sm = await t.S(() => SALA.wiz.m); let e = 0; for (const q of [[-8, 0, -5.5], [8, 0, 5.5], [8, 3.6, -5.5], [0, 1.8, 0]]) e = Math.max(e, m.dist3(m.apply(mm, m.apply(g.MESH_M, q)), m.apply(sm, m.apply(g.SPLAT_M, q)))); near(e, 0, 0.2, "splat sedí na meshi aj v rohoch");
    await t.act("splatSave"); await p.waitForFunction(() => !SALA.wiz && SALA.p.view === "splat", null, { timeout: 20000 }); await p.waitForTimeout(3000); const r0 = await t.S(() => SALA.view.renderCount); await p.waitForTimeout(2000); const r1 = await t.S(() => SALA.view.renderCount); is(r1 - r0 < 5, "splat v pokoji neprekresľuje dokola", `${r1 - r0} snímok`); is(await p.isHidden("#busy"), "po uložení nič neblokuje"); await t.act("mode", "3d"); await p.waitForTimeout(1500); await t.shot("32-splat"); await t.act("mode", "walk"); await p.waitForTimeout(1000); await t.shot("33-splat-dnu"); await t.done();
  };
  require("./e2e-obsah.cjs")(G, lib, { pickFile, click });
};
