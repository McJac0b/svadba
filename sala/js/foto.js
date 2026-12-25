/* Sprievodca „Priestor z fotky“: fotky → rohy steny (označí Claude alebo používateľ) → rozmery → hotová miestnosť s fotkou na stenách. */
import { $, esc, ask, say, toast, busy, pickFile, plural, icon, num, fmt } from "./dom.js";
import { freshProject, uid } from "./project.js";
import { FACES, faceSize, solveCamera, boxLines, analyse, bake, hex, exifFocal } from "./fotomath.js";
import { hasAi, ready, maxImages, aiError, askJson, photoPrompt, cleanPhoto, goodQuad, editPrompt, applyOps, objectPrompt, cleanParts } from "./ai.js";
import { newScene, hideHome } from "./home.js";

const MAX = 6, DEFQ = [[0.27, 0.24], [0.73, 0.24], [0.73, 0.68], [0.27, 0.68]], CORN = ["vľavo hore", "vpravo hore", "vpravo dole", "vľavo dole"];
const toBlob = (c, type = "image/webp", q = 0.88) => new Promise(r => c.toBlob(r, type, q));
async function load(file) {
  let b; try { b = await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { throw new Error(`Fotka ${file.name || ""} sa nedá otvoriť. Podporované sú JPG, PNG a WebP. Fotky HEIC z iPhonu uložte najprv ako JPG.`); }
  const k = Math.min(1, 2000 / Math.max(b.width, b.height)), c = document.createElement("canvas"); c.width = Math.round(b.width * k); c.height = Math.round(b.height * k); const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(b, 0, 0, c.width, c.height); b.close?.();
  const mm = exifFocal(await file.slice(0, 262144).arrayBuffer()), long = Math.max(c.width, c.height);
  return { c, w: c.width, h: c.height, f0: long * (mm || 26) / 36, zoom: mm ? "exif" : "1", mm, face: 0, quad: DEFQ.map(p => p.slice()), set: false };
}
export async function photoWizard(A, files, into = "new") {
  if (A.wiz || A.foto) return; files ||= await pickFile("image/jpeg,image/png,image/webp,image/*", true); const L = [...files || []]; if (!L.length) return;
  const F = A.foto = { photos: [], cur: 0, W: 10, D: 12, H: 3.2, name: "Sála z fotky", into, wall: true, ceil: true, floor: false, ops: true, furn: true, touched: {} };
  try { await busy("Otváram fotky…"); for (const f of L.slice(0, MAX)) { const p = await load(f); p.face = Math.min(3, F.photos.length); F.photos.push(p); } } catch (e) { A.foto = null; busy(null); return say("Fotka sa nedá použiť", e.message); }
  busy(null); if (L.length > MAX) toast(`Použijem prvých ${MAX} fotiek.`); if (into === "here") { const C = A.p.room.corners, x = C.map(c => c[0]), z = C.map(c => c[1]); F.W = Math.max(...x) - Math.min(...x); F.D = Math.max(...z) - Math.min(...z); F.H = A.p.room.height; F.name = A.p.name; }
  document.body.classList.add("foto"); $("foto").hidden = false; draw(A); if (into === "new") { guess(F); paint(A); } ready.then(() => A.foto === F && draw(A));
}
export function closePhoto(A) { A.foto?.ctl?.abort(); A.foto = null; document.body.classList.remove("foto"); $("foto").hidden = true; $("foto").innerHTML = ""; }

const cams = F => F.photos.map(p => { const [S, Q] = faceSize(p.face, F.W, F.D); return solveCamera(p.quad.map(q => [q[0] * p.w, q[1] * p.h]), p.w, p.h, p.f0, S, F.H, Q, !!(F.ai || F.touched.D)); });
function draw(A) {
  const F = A.foto, p = F.photos[F.cur], ai = F.ai, cnt = k => ai.openings.filter(o => o.kind === k).length, chk = (k, l, on = true) => on ? `<label class="s-check"><input type="checkbox" data-f="${k}" ${F[k] ? "checked" : ""}><span>${l}</span></label>` : "";
  $("foto").innerHTML = `<div class="f-in"><header><h1>Priestor z fotky</h1><button type="button" class="btn sm icon ghost" data-act="fotoClose" aria-label="Zavrieť">${icon("x")}</button></header>
    ${hasAi() ? `<div class="f-top"><button type="button" class="btn primary f-ai" data-act="fotoAi" ${F.busy ? "disabled" : ""}>${icon("wand")}${ai ? "Rozpoznať znova" : "Rozpoznať priestor cez Claude"}</button><p class="muted small">Fotky sa pošlú Claude, ktorý odhadne rozmery, okná, dvere a nábytok. Použije sa váš limit.</p></div>` : ""}
    <div class="f-grid"><div class="f-left"><p class="f-help">Potiahnite 4 body do rohov steny, na ktorú sa fotka pozerá. Modré čiary majú ležať na hranách miestnosti.</p><div class="f-pic" id="fPic"><canvas id="fCv"></canvas>${CORN.map((n, i) => `<button type="button" class="f-h" data-h="${i}" aria-label="Roh steny ${n}, posúva sa šípkami"></button>`).join("")}${F.busy ? `<div class="f-wait" role="status"><i></i><b>Claude si prezerá ${F.photos.length === 1 ? "fotku" : "fotky"}…</b><span>Trvá to asi minútu.</span><button type="button" class="btn sm" data-act="fotoStop">Zastaviť</button></div>` : ""}</div>
      <div class="f-thumbs">${F.photos.map((q, i) => `<button type="button" class="${i === F.cur ? "on" : ""}" data-act="fotoCur" data-v="${i}" aria-label="Fotka ${i + 1}"><canvas data-t="${i}"></canvas></button>`).join("")}${F.photos.length < MAX ? `<button type="button" class="f-plus" data-act="fotoAdd">${icon("plus")}<span>Ďalší uhol</span></button>` : ""}</div>
      <div class="s-grid2"><label class="s-num"><span>Ktorá stena je na fotke</span><select class="input" data-f="face">${FACES.map(([k, l]) => `<option value="${k}" ${+k === p.face ? "selected" : ""}>${l}</option>`).join("")}</select></label><label class="s-num"><span>Objektív</span><select class="input" data-f="zoom">${[...(p.mm ? [["exif", `Z fotky (${p.mm} mm)`]] : []), ["0.5", "Širokouhlý (0,5×)"], ["1", "Bežný (1×)"], ["2", "Priblížený (2×)"]].map(([k, l]) => `<option value="${k}" ${k === p.zoom ? "selected" : ""}>${l}</option>`).join("")}</select></label></div>${F.photos.length > 1 ? `<button type="button" class="s-link" data-act="fotoDel">Odstrániť túto fotku</button>` : ""}</div>
    <div class="f-form">${ai ? `<div class="s-note"><b>Rozpoznané:</b> ${[[cnt("door"), "dvere", "dvere", "dverí"], [cnt("window"), "okno", "okná", "okien"], [ai.items.length, "predmet", "predmety", "predmetov"]].map(([n, ...w]) => `${n} ${plural(n, ...w)}`).join(", ")}.${ai.note ? `<br>${esc(ai.note)}` : ""}</div>` : ""}
      <label class="s-num"><span>Názov</span><input class="input" data-f="name" value="${esc(F.name)}"></label>
      <div class="f-dims">${[["W", "Šírka"], ["D", "Dĺžka"], ["H", "Výška"]].map(([k, l]) => `<label class="s-num"><span>${l} (m)</span><input class="input" inputmode="decimal" data-f="${k}" value="${fmt(F[k], 1)}"></label>`).join("")}</div>
      <p class="muted small" id="fDist"></p>
      <fieldset><legend>Čo preniesť do sály</legend>${chk("wall", "Fotku na steny")}${chk("ceil", "Fotku na strop")}${chk("floor", "Fotku aj na podlahu (aj s nábytkom, ktorý na nej stojí)")}${chk("ops", "Dvere a okná", !!ai?.openings.length)}${chk("furn", "Nábytok, ktorý tam stojí", !!ai?.items.length)}</fieldset>
      <p class="muted small">Rozmery z fotky sú odhad. Aspoň jeden rozmer si v sále zmerajte a prepíšte ho tu.</p>
      <button type="button" class="btn primary f-go" data-act="fotoMake" ${F.busy ? "disabled" : ""}>${F.into === "here" ? "Použiť v tejto sále" : "Vytvoriť priestor"}</button></div></div></div>`;
  $("foto").querySelectorAll("canvas[data-t]").forEach(c => { const q = F.photos[+c.dataset.t]; c.width = 120; c.height = 84; const k = Math.max(120 / q.w, 84 / q.h); c.getContext("2d").drawImage(q.c, (120 - q.w * k) / 2, (84 - q.h * k) / 2, q.w * k, q.h * k); });
  paint(A); wire(A);
}
const PAD = 0.12; // okraj okolo fotky, aby sa dal označiť aj roh mimo záberu
function paint(A) {
  const F = A.foto; if (!F) return; const p = F.photos[F.cur], cv = $("fCv"), W = $("fPic").clientWidth, k = W / (p.w * (1 + 2 * PAD)), h = p.h * k, H = h + 2 * PAD * p.w * k, ox = PAD * p.w * k, d = Math.min(2, devicePixelRatio || 1); cv.width = W * d; cv.height = H * d; cv.style.height = H + "px"; const x = cv.getContext("2d"); x.scale(d, d);
  x.drawImage(p.c, ox, ox, p.w * k, h); const cam = cams(F)[F.cur], P = q => [ox + q[0] * k, ox + q[1] * k], [S, Q] = faceSize(p.face, F.W, F.D); F.geo = { ox, k, w: p.w * k, h };
  const line = (a, b) => { x.beginPath(); x.moveTo(...a); x.lineTo(...b); x.stroke(); }; for (const [w, c] of [[4, "rgba(255,255,255,.75)"], [2, "#2f7fc0"]]) { x.lineWidth = w; x.strokeStyle = c; for (const [a, b] of boxLines(cam, S, F.H, Q)) line(P(a), P(b)); }
  for (const [w, c] of [[5, "rgba(255,255,255,.85)"], [3, "#b5476f"]]) { x.lineWidth = w; x.strokeStyle = c; for (let i = 0; i < 4; i++) { const a = p.quad[i], b = p.quad[(i + 1) % 4]; line(P([a[0] * p.w, a[1] * p.h]), P([b[0] * p.w, b[1] * p.h])); } }
  document.querySelectorAll(".f-h").forEach((b, i) => { const [a, c] = P([p.quad[i][0] * p.w, p.quad[i][1] * p.h]); b.style.left = a + "px"; b.style.top = c + "px"; });
  const L = $("fDist"); if (L) { const bad = cam.err > 0.03; L.textContent = `${bad ? "Rohy k týmto rozmerom nesedia, upravte šírku alebo výšku. " : ""}Fotili ste asi ${fmt(cam.dist, 1)} m od tejto steny, vo výške ${fmt(cam.pos[1], 1)} m.`; L.classList.toggle("f-bad", bad); }
}
/* kým šírku nikto nezadal, odhadnem ju z tvaru steny; dĺžka má siahať aspoň po fotografa */
function guess(F) {
  const p = F.photos[0], q = p.quad.map(c => [c[0] * p.w, c[1] * p.h]), len = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]), r = (len(q[0], q[1]) + len(q[3], q[2])) / (len(q[0], q[3]) + len(q[1], q[2])); const odd = p.face % 2, w = odd ? "D" : "W", d = odd ? "W" : "D";
  if (!F.touched[w]) F[w] = Math.min(60, Math.max(2.5, Math.round(F.H * r * 10) / 10)); if (!F.touched[d]) F[d] = Math.max(3, Math.min(80, Math.round((cams(F)[0].dist + 0.6) * 10) / 10)); for (const k of ["W", "D"]) { const e = $("foto").querySelector(`[data-f="${k}"]`); if (e && document.activeElement !== e) e.value = fmt(F[k], 1); }
}
function wire(A) {
  const F = A.foto;
  $("foto").querySelectorAll(".f-h").forEach(b => {
    const i = +b.dataset.h, put = (x, y) => { const p = F.photos[F.cur], q = p.quad.map(c => c.slice()); q[i] = [Math.min(1 + PAD, Math.max(-PAD, x)), Math.min(1 + PAD * p.w / p.h, Math.max(-PAD * p.w / p.h, y))]; if (!goodQuad(q)) return; p.quad = q; p.set = true; if (!F.ai) guess(F); paint(A); }; let off = null;
    b.onpointerdown = e => { e.preventDefault(); b.focus(); const r = $("fCv").getBoundingClientRect(), p = F.photos[F.cur]; off = [r.left + F.geo.ox + p.quad[i][0] * F.geo.w - e.clientX, r.top + F.geo.ox + p.quad[i][1] * F.geo.h - e.clientY]; b.setPointerCapture(e.pointerId); };
    b.onpointermove = e => { if (!off) return; const r = $("fCv").getBoundingClientRect(); put((e.clientX + off[0] - r.left - F.geo.ox) / F.geo.w, (e.clientY + off[1] - r.top - F.geo.ox) / F.geo.h); }; b.onpointerup = b.onpointercancel = () => { off = null; };
    b.onkeydown = e => { const s = e.shiftKey ? 0.02 : 0.003, d = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); const q = F.photos[F.cur].quad[i]; put(q[0] + d[0], q[1] + d[1]); };
  });
  $("foto").querySelectorAll("[data-f]").forEach(el => { el.onchange = () => { const k = el.dataset.f, p = F.photos[F.cur]; if (el.type === "checkbox") F[k] = el.checked; else if (k === "name") F.name = el.value.trim().slice(0, 60) || "Sála z fotky"; else if (k === "face") { p.face = +el.value; paint(A); } else if (k === "zoom") { p.zoom = el.value; p.f0 = Math.max(p.w, p.h) * (el.value === "exif" ? p.mm : 26 * +el.value) / 36; paint(A); } else { const v = num(el.value), [a, b] = k === "H" ? [2, 20] : [2, 100]; if (v >= a && v <= b) { F[k] = v; F.touched[k] = true; } else toast(`Zadajte číslo od ${a} do ${b}.`); if (!F.ai) guess(F); el.value = fmt(F[k], 1); paint(A); } }; });
}
let rt = 0; window.addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(() => window.SALA?.foto && paint(window.SALA), 80); });

async function recognise(A) {
  const F = A.foto; F.busy = true; F.ctl = new AbortController(); draw(A);
  try {
    const mx = await maxImages(); if (!mx) throw { code: "images_unavailable" }; const use = F.photos.slice(0, mx), images = []; for (const p of use) { const k = Math.min(1, 1568 / Math.max(p.w, p.h)), c = document.createElement("canvas"); c.width = p.w * k; c.height = p.h * k; c.getContext("2d").drawImage(p.c, 0, 0, c.width, c.height); images.push(await toBlob(c, "image/jpeg", 0.88)); }
    const T = F.touched, known = [["W", "width"], ["D", "depth"], ["H", "height"]].filter(([k]) => T[k]).map(([k, n]) => `${n} ${F[k]} m`).join(", "), j = cleanPhoto(await askJson(photoPrompt(use.length, known), { images, modelTier: "complex", signal: F.ctl.signal }), use.length); if (A.foto !== F) return;
    if (!j.room) { await say("Na fotke som nenašiel miestnosť", j.note || "Skúste fotku, na ktorej vidno celú stenu, podlahu a strop."); } else { for (const k of ["W", "D", "H"]) if (!T[k]) F[k] = j[k]; if (F.into === "new" && F.name === "Sála z fotky") F.name = j.name; use.forEach((p, i) => { p.face = j.photos[i].face; if (j.photos[i].quad) { p.quad = j.photos[i].quad; p.set = true; } }); F.photos[0].face = 0; F.ai = j; if (use.length < F.photos.length) toast(`Claude si pozrel prvých ${use.length} fotiek.`); }
  } catch (e) { if (A.foto !== F) return; if (e?.code !== "cancelled") await say("Rozpoznanie sa nepodarilo", aiError(e)); }
  F.busy = false; if (A.foto === F) draw(A);
}
/* hotové plochy ako obrázky, uložené v prehliadači */
async function surfaces(A, F) {
  const P = F.photos.filter((p, i) => p.set || i === 0).map(p => ({ face: p.face, w: p.w, h: p.h, data: p.c.getContext("2d").getImageData(0, 0, p.w, p.h).data })), C = cams(F); let i = 0; F.photos.forEach((p, k) => { if (p.set || k === 0) P[i++].cam = C[k]; });
  const an = analyse(P, F.W, F.D, F.H), out = [], want = [...(F.wall ? [0, 1, 2, 3] : []), ...(F.floor && an.cover[4] > 0.05 ? [4] : []), ...(F.ceil && an.cover[5] > 0.05 ? [5] : [])];
  for (const s of want) { await busy(`Kreslím priestor z fotky… ${out.length + 1} z ${want.length}`); const a = s > 3 ? F.W : s % 2 ? F.D : F.W, b = s > 3 ? F.D : F.H, k = Math.min(110, 1600 / Math.max(a, b)), c = document.createElement("canvas"); c.width = Math.max(32, Math.round(a * k)); c.height = Math.max(32, Math.round(b * k)); c.getContext("2d").putImageData(new ImageData(bake(P, an, s, F.W, F.D, F.H, c.width, c.height), c.width, c.height), 0, 0); const id = uid("f"), blob = await toBlob(c) || await toBlob(c, "image/png"); await A.files.put({ id, name: `fotka-${s}.webp`, type: blob.type, blob }); out.push({ s, file: id }); }
  return { an, out };
}
async function make(A) {
  const F = A.foto, ai = F.ai; if (F.busy) return;
  try {
    await busy("Kreslím priestor z fotky…"); const { an, out } = await surfaces(A, F), a = F.W / 2, b = F.D / 2, corners = [[-a, -b], [a, -b], [a, b], [-a, b]];
    // rozmery sa po rozpoznaní mohli prepísať, otvory a nábytok sa posunú pomerne
    const fx = ai ? F.W / ai.W : 1, fz = ai ? F.D / ai.D : 1, openings = ai && F.ops ? ai.openings.map(o => { const L = o.wall % 2 ? F.D : F.W, w = Math.min(o.w, L), h = Math.min(o.h, F.H - 0.05); return { ...o, w, h, y: Math.max(0, Math.min(o.y, F.H - h - 0.02)), at: Math.max(w / 2, Math.min(L - w / 2, o.at * (o.wall % 2 ? fz : fx))) }; }) : [];
    const room = { height: F.H, corners, wall: hex(an.wall), floor: "wood", floorTint: "#ffffff", wallStyle: "plain", ceil: an.ceil ? hex(an.ceil) : "#f8f5f0", beams: false, open: false, ...(ai ? { ...ai.look, beams: ai.look.beams && !out.some(q => q.s === 5) } : {}), openings, photo: out, photoOn: true }; if (room.open) { room.photo = []; }
    const items = ai && F.furn ? ai.items.map(i => ({ ...i, x: Math.max(-a, Math.min(a, i.x * fx)), z: Math.max(-b, Math.min(b, i.z * fz)) })) : [], { isDecor } = await import("./catalog.js"), here = F.into === "here"; closePhoto(A);
    if (here) { hideHome(); A.commit("Priestor z fotky", p => { p.room = room; p.view = "room"; const v = p.variants.find(v => v.id === p.active) || p.variants[0]; for (const i of items) (isDecor(i.type) ? v.items : p.items).push(i); }); A.view.frame(A.p.room.corners); }
    else { const p = freshProject(); p.name = F.name; p.room = room; p.items = items.filter(i => !isDecor(i.type)); p.variants[0].items = items.filter(i => isDecor(i.type)); if (ai) p.variants[0].light = ai.light; p.updated = Date.now(); newScene(A, p); }
    busy(null); toast("Priestor je hotový. Všetko sa dá posunúť a upraviť.", 5000);
  } catch (e) { console.warn(e); busy(null); await say("Priestor sa nepodarilo vytvoriť", e.message || "Skúste menšiu fotku."); }
}
/* ---------- slovná úprava a vlastný predmet ---------- */
async function wait(text, run) { const c = new AbortController(), b = $("busy"); await busy(text); const x = document.createElement("button"); x.type = "button"; x.className = "btn sm"; x.textContent = "Zastaviť"; x.onclick = () => c.abort(); b.append(x); try { return await run(c.signal); } finally { x.remove(); busy(null); } }
export async function tell(A, wish = "") {
  const r = await ask({ title: "Upraviť slovami", text: "Napíšte, čo chcete zmeniť. Claude dostane rozloženie, nie mená hostí. Krok sa dá vrátiť.", ok: "Upraviť", fields: [{ k: "w", label: "Vaša požiadavka", type: "area", value: wish, hint: "Napríklad: Rozmiestni 80 hostí po 8, parket pred hlavný stôl, bordové obrúsky a vysoké vázy." }] }); if (!r?.w) return;
  try { const id = A.p.active, before = JSON.stringify(A.p), j = await wait("Claude upravuje sálu…", s => askJson(editPrompt(A.p, A.v, r.w), { signal: s })); if (JSON.stringify(A.p) !== before && A.p.active !== id) return toast("Sála sa medzitým zmenila, skúste to znova."); const q = applyOps(A.p, id, A.planner, j, A.findSpot), msg = String(j?.say || "").slice(0, 400); if (!q.n) return say("Nič som nezmenil", msg || "Skúste požiadavku napísať presnejšie."); A.sel.clear(); q.p.updated = A.p.updated; A.store.replace(q.p, "Upraviť slovami"); toast(msg || "Hotovo.", 7000); } catch (e) { if (e?.code !== "cancelled") { if (await ask({ title: "Úprava sa nepodarila", text: e?.code ? aiError(e) : "Zmenu sa nepodarilo použiť.", ok: "Skúsiť znova" })) return tell(A, r.w); } }
}
export async function makeObject(A) {
  const r = await ask({ title: "Vlastný predmet", text: "Opíšte predmet alebo pridajte jeho fotku. Claude ho poskladá ako 3D model.", ok: "Vytvoriť", fields: [{ k: "t", label: "Čo to má byť", type: "area", hint: "Napríklad: drevený sud so sklenenou vázou, výška 1,2 m." }, { k: "f", label: "Fotka (nepovinná)", type: "file", accept: "image/*" }] }); if (!r || !r.t && !r.f) return;
  try {
    let images; if (r.f) { const p = await load(r.f), k = Math.min(1, 1200 / Math.max(p.w, p.h)), c = document.createElement("canvas"); c.width = p.w * k; c.height = p.h * k; c.getContext("2d").drawImage(p.c, 0, 0, c.width, c.height); images = [await toBlob(c, "image/jpeg", 0.88)]; }
    const o = cleanParts(await wait("Claude skladá predmet…", s => askJson(objectPrompt(r.t, !!images), { images, signal: s, modelTier: "complex" }))); if (!o.parts.length) return say("Predmet sa nepodarilo vytvoriť", "Skúste ho opísať inak."); const { partsToGlb } = await import("./tvary.js"), { addModel } = await import("./panels.js"); await addModel(A, new File([partsToGlb(o.parts, o.name)], o.name.replace(/[.\\/]/g, " ") + ".glb", { type: "model/gltf-binary" }));
  } catch (e) { if (e?.code !== "cancelled") say("Predmet sa nepodarilo vytvoriť", e?.code ? aiError(e) : e.message); }
}
export async function photoAction(A, act, d) {
  const F = A.foto;
  switch (act) {
    case "photoNew": return photoWizard(A, null, "new"); case "photoHere": return photoWizard(A, null, "here"); case "aiEdit": return tell(A); case "aiObject": return makeObject(A);
  }
  if (!F) return;
  switch (act) {
    case "fotoClose": return closePhoto(A); case "fotoCur": F.cur = +d.v; return draw(A); case "fotoAi": return recognise(A); case "fotoStop": return F.ctl?.abort(); case "fotoMake": return make(A);
    case "fotoDel": if (F.busy) return; F.photos.splice(F.cur, 1); F.cur = 0; F.photos[0].face = 0; return draw(A);
    case "fotoAdd": { if (F.busy) return; const L = await pickFile("image/jpeg,image/png,image/webp,image/*", true); try { for (const f of [...L || []].slice(0, MAX - F.photos.length)) { const p = await load(f), used = new Set(F.photos.map(q => q.face)); p.face = [0, 1, 2, 3].find(k => !used.has(k)) ?? 0; F.photos.push(p); F.cur = F.photos.length - 1; } } catch (e) { await say("Fotka sa nedá použiť", e.message); } return draw(A); }
  }
}
