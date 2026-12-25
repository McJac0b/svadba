/* Sprievodca importom skenu: nahrať → podlaha → mierka → orez → uložiť. Potom splat (3+ zhodné body) a skrývanie zvyškov nábytku. */
import { checkGlb, loadGlb } from "./scan3d.js";
import { autoAlign, upsideDown, alignPoints, robustBounds, detectFloor, buildGrid, sampleTris } from "./scanmath.js";
import { mul, rotToY, rotY, scaleM, translate, plane3, apply, dist3, fitSimilarity, rotPt, scaleOf } from "./geom.js";
import { uid, scanBase } from "./project.js";
import { toast, say, busy, pickFile, metre, fmt, num, ask } from "./dom.js";

const WIDE = { min: [-1e3, -1e3, -1e3], max: [1e3, 1e3, 1e3] };
const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };
const rectOf = b => [[b.min[0], b.min[2]], [b.max[0], b.min[2]], [b.max[0], b.max[2]], [b.min[0], b.max[2]]];
const redraw = A => { A.drawTools(); A.renderAll(); };

/* Samostatný splat (bez meshu) ide tým istým sprievodcom: rozmery sa berú z náhradných plôšok a kliká sa priamo na splat. */
const isSolo = A => A.wiz ? !!A.wiz.solo : !A.p.scan.mesh && !!A.p.scan.splat?.crop;
const trisOf = A => isSolo(A) ? A.view.scan.splatTris : A.view.scan.tris;
const setM = (A, m) => isSolo(A) ? A.view.scan.setSplatMatrix(m) : A.view.scan.setMatrix(m);
const soloTol = A => { const b = A.wiz?.b || scanBase(A.p)?.crop, [w, h, d] = b.max.map((v, i) => v - b.min[i]); return Math.min(0.2, Math.max(0.03, 1.1 * Math.sqrt(2 * (w * d + w * h + d * h) / (A.view.scan.splatPts.length / 3 || 1)))); };
const pick = (A, ray) => isSolo(A) ? A.view.scan.pickSplat(ray, soloTol(A)) : A.view.scan.pickMesh(ray);
const done = (A, saved) => A.wizDone?.(saved);

/* ---------- uložený sken ---------- */
let loading = null;
export function ensureScan(A) {
  const S = A.view.scan, sc = A.p.scan; if (A.wiz) return;
  if (sc.mesh && A.loadedMesh === sc.mesh.file) { S.setMatrix(sc.mesh.m); S.setClip(sc.mesh); queueGrid(A); }
  if (!sc.mesh && A.loadedMesh) { S.setMesh(null); A.loadedMesh = null; A.grid = null; }
  if (sc.splat && A.loadedSplat === sc.splat.file) { S.setSplatMatrix(sc.splat.m); if (isSolo(A)) { S.setClip(sc.splat); queueGrid(A); } } if (!sc.splat && A.loadedSplat) { S.setSplat(null); A.loadedSplat = null; if (!sc.mesh) A.grid = null; }
  const needM = sc.mesh && A.loadedMesh !== sc.mesh.file, needS = sc.splat && A.p.view === "splat" && A.loadedSplat !== sc.splat.file; if (loading || !(needM || needS)) return;
  loading = (async () => {
    try {
      await busy("Načítavam uložený sken…");
      if (needM) { const id = sc.mesh.file; if (A.missing?.has(id)) return; const f = await A.files.get(id); if (!f) { (A.missing ||= new Set()).add(id); toast("Súbor skenu v tomto prehliadači chýba. Nahrajte ho znova v časti Sála.", 6000); if (A.p.view === "mesh") A.p.view = "room"; } else { S.setMesh(await loadGlb(f.blob)); A.loadedMesh = id; } }
      if (needS) { const id = sc.splat.file; const f = A.missing?.has(id) ? null : await A.files.get(id); if (!f) { (A.missing ||= new Set()).add(id); toast("Súbor splatu v tomto prehliadači chýba. Nahrajte ho znova v časti Sála.", 6000); A.p.view = "room"; } else { await S.loadSplat(f.blob, f.name); A.loadedSplat = id; } }
    } catch (e) { say("Sken sa nedal zobraziť", e.message); A.p.view = "room"; (A.missing ||= new Set()).add(needM ? sc.mesh.file : sc.splat.file); }
    finally { busy(null); loading = null; }
    A.view.show(A.p.view); A.sync({ content: false });
  })();
}
let gridKey = "", gridT = null;
function queueGrid(A) { const b = scanBase(A.p), k = JSON.stringify([b.file, b.m, b.crop, b.hide]); if (k === gridKey && A.grid) return; gridKey = k; clearTimeout(gridT); gridT = setTimeout(() => { buildObstacles(A); A.recheckAll?.(); A.sync({ content: false }); }, 60); }
export function buildObstacles(A) {
  const m = scanBase(A.p), S = A.view.scan, T = m && (isSolo(A) ? S.splat && S.splatTris : S.tris); if (!T) { A.grid = null; return; }
  A.grid = buildGrid(T, m.m, { bounds: m.crop, keep: p => S.visible(p, false) });
}

/* ---------- sprievodca meshom ---------- */
export async function openMesh(A, blob, name) {
  if (!blob) { const f = await pickFile(".glb,model/gltf-binary"); if (!f) return; blob = f; name = f.name; }
  try {
    await busy("Kontrolujem súbor…"); const info = await checkGlb(blob); await busy("Načítavam sken…"); const scene = await loadGlb(blob); A.view.scan.setMesh(scene); A.loadedMesh = null;
    await busy("Hľadám podlahu…"); const r = autoAlign(A.view.scan.tris);
    A.wiz = { kind: "mesh", step: "floor", blob, name: name || "sken.glb", tris: info.tris, m: r.m, floor: r.floor, pts: [], factor: 1, hide: [], cut: null, makeRoom: true };
    enter(A, r.bounds); if (info.warn) toast(info.warn, 6000);
  } catch (e) { A.loadedMesh = null; A.view.scan.setMesh(null); A.wiz = null; busy(null); A.sync(); await say("Sken sa nedal načítať", e.message); return done(A, false); }
  busy(null);
}
/* znova otvoriť uložený sken na úpravu */
export async function editMesh(A) {
  const s = scanBase(A.p), solo = isSolo(A); if (!s || (solo ? A.loadedSplat : A.loadedMesh) !== s.file) { if (solo && s) A.quiet(p => { p.view = "splat"; }); return toast("Sken sa ešte načítava, skúste o chvíľu."); } const b = robustBounds(trisOf(A), s.m);
  A.wiz = { kind: "mesh", solo, step: "floor", edit: s.file, name: s.name, size: s.size, m: s.m.slice(), pts: [], factor: 1, crop: structuredClone(s.crop), hide: structuredClone(s.hide), cut: s.cut, makeRoom: false, floor: { rms: s.floorRms, max: s.floorRms * 2 } }; enter(A, b);
}
function enter(A, bounds) { A.sel.clear(); A.setTool(null); A.tab = "sala"; document.body.classList.add("panel-open", "wizard"); if (A.view.mode === "walk") A.setMode("3d"); A.view.layer.group.visible = false; A.view.r.shadowMap.needsUpdate = true; A.drawLabels(); place(A); A.view.show(A.wiz.kind === "splat" ? A.wiz.side : A.wiz.solo ? "splat" : "mesh"); if (bounds) A.view.frame(rectOf(bounds), "both"); redraw(A); }
function place(A) { const w = A.wiz, S = A.view.scan; if (w.kind !== "mesh") return; setM(A, w.m); S.setClip({ crop: w.step === "crop" ? w.crop : WIDE, cut: w.step === "crop" ? w.cut : null, hide: w.step === "crop" ? w.hide : [] }); if (w.step !== "crop") { const b = w.b = robustBounds(trisOf(A), w.m); S.setClip({ crop: { min: b.min.map(v => v - 1.5), max: b.max.map(v => v + 1.5) }, cut: b.max[1] - 0.4 }); } A.view.invalidate(3); }
export function leave(A) { A.wiz = null; document.body.classList.remove("wizard"); A.setTool(null); A.view.layer.group.visible = true; const m = A.p.scan.mesh; if (!m || A.loadedMesh !== m.file) { A.view.scan.setMesh(null); A.loadedMesh = null; } const sp = A.p.scan.splat; if (A.view.scan.splat && (!sp || A.loadedSplat !== sp.file)) { A.view.scan.setSplat(null); A.loadedSplat = null; } A.view.what = ""; A.sync(); A.view.frame(A.p.room.corners, "both"); }
export const bounds = A => A.wiz.b || robustBounds(trisOf(A), A.wiz.m);

const refine = (A, m) => { const w = A.wiz, r = autoAlign(trisOf(A), w.up ? { normal: w.up.n, point: w.up.p } : {}); w.m = m || r.m; w.floor = w.up ? null : r.floor; place(A); redraw(A); };
export async function wizAct(A, act, data) {
  const w = A.wiz; if (!w) return;
  if (act === "wizCancel") { if (w.kind === "splat" && !A.p.scan.splat) A.view.scan.setSplat(null); if (w.kind === "splat") A.loadedSplat = null; if (w.edit) A[w.solo ? "loadedSplat" : "loadedMesh"] = w.edit; leave(A); return done(A, false); }
  if (w.kind === "splat") return splatAct(A, act);
  if (act === "wizFlip") { w.m = recenter(A, mul(rotX(Math.PI), w.m)); w.pts = []; place(A); return redraw(A); }
  if (act === "wizTilt") { w.m = recenter(A, mul(data.v === "z" ? [0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1] : rotX(Math.PI / 2), w.m)); place(A); A.view.frame(rectOf(bounds(A)), "both"); return redraw(A); }
  if (act === "wizYaw") { w.m = recenter(A, mul(rotY(+data.v * Math.PI / 180), w.m)); w.pts = []; place(A); return redraw(A); }
  if (act === "wizAuto") { w.up = null; w.pts = []; return refine(A); }
  if (act === "wizPick3") { w.pick = 3; w.pts = []; return redraw(A); }
  if (act === "wizQuick") { const b = robustBounds(trisOf(A), w.m); if (!w.crop) autoCrop(w, b); return saveMesh(A); }
  if (act === "wizNext") {
    if (w.step === "floor") { w.step = "scale"; w.pick = 2; w.pts = []; place(A); return redraw(A); }
    if (w.step === "scale") { w.step = "crop"; w.pick = 0; w.pts = []; const b = robustBounds(trisOf(A), w.m); if (!w.edit || w.rescaled || !w.crop) autoCrop(w, b); place(A); A.view.frame(rectOf(w.crop), "both"); return redraw(A); }
    return saveMesh(A);
  }
  if (act === "wizBack") { w.step = w.step === "crop" ? "scale" : "floor"; w.pick = w.step === "scale" ? 2 : 0; w.pts = []; place(A); return redraw(A); }
  if (act === "wizRepick") { w.pts = []; return redraw(A); }
  if (act === "wizScale") {
    const el = document.getElementById("realDist"), D = num(el?.value); if (w.pts.length < 2) return toast("Najprv označte dva body na skene."); if (!(D > 0.05 && D < 200)) { el?.focus(); return toast("Zadajte skutočnú vzdialenosť v metroch, napríklad 2,05."); }
    const L = dist3(w.pts[0], w.pts[1]); if (L < 1e-6) return toast("Body sú na tom istom mieste."); const k = D / L; if ((k < 0.5 || k > 2) && !await ask({ title: "Naozaj taká veľká zmena?", text: `Sken by sa ${k > 1 ? "zväčšil" : "zmenšil"} ${fmt(k > 1 ? k : 1 / k, 1)}×. Skeny z iPhonu bývajú presné na pár percent. Skontrolujte, či ste označili správne body a zadali metre.`, ok: "Áno, zmeniť" })) return;
    w.m = mul(scaleM(k), w.m); w.factor *= k; w.rescaled = true; w.pts = w.pts.map(p => p.map(v => v * k)); w.checked = D; place(A); A.view.frame(rectOf(bounds(A)), "both"); toast(`Mierka upravená o ${k >= 1 ? "+" : "−"}${fmt(Math.abs(k - 1) * 100, 1)} %.`); return redraw(A);
  }
}
const autoCrop = (w, b) => { w.crop = { min: [b.min[0] - 0.12, -0.25, b.min[2] - 0.12], max: [b.max[0] + 0.12, b.max[1] + 0.12, b.max[2] + 0.12] }; w.cut = Math.max(1.2, b.max[1] - 0.35); };
/* po otočení: najnižšia vodorovná plocha na y = 0 a stred do počiatku */
function recenter(A, m) { const T = trisOf(A), b = robustBounds(T, m); const ys = sampleTris(T, 6000, 2).pts.map(q => { const p = apply(m, q.p), e = apply(m, q.p.map((v, i) => v + q.n[i])); return [p[1], Math.abs(e[1] - p[1]) / scaleOf(m)]; }).filter(q => q[1] > 0.9).map(q => q[0]).sort((x, y) => x - y); let y = b.min[1]; if (ys.length > 50) { const lo = ys.slice(0, Math.max(10, Math.floor(ys.length * 0.3))); y = lo[Math.floor(lo.length / 2)]; } return mul(translate(-(b.min[0] + b.max[0]) / 2, -y, -(b.min[2] + b.max[2]) / 2), m); }
async function saveMesh(A) {
  const w = A.wiz, S = A.view.scan;
  try { await busy("Ukladám sken do prehliadača…"); const id = w.edit || uid("f"); if (!w.edit) await A.files.put({ id, name: w.name, type: w.solo ? "application/octet-stream" : "model/gltf-binary", blob: w.blob });
    let rms = w.floor?.rms ? w.floor.rms * scaleOf(w.m) : 0; if (w.edit && !w.rescaled) rms = w.floor?.rms || 0; const b = robustBounds(trisOf(A), w.m, 0.01), rec = { file: id, name: w.name, size: w.blob?.size || w.size || 0, m: w.m, crop: w.crop, cut: w.cut, hide: w.hide, floorRms: rms };
    if (w.solo) { A.p.scan = { mesh: null, splat: { ...rec, rms: null } }; A.p.view = "splat"; A.loadedSplat = id; }
    else { if (A.p.scan.splat?.crop) A.p.scan.splat = null; A.p.scan.mesh = rec; A.p.view = "mesh"; A.loadedMesh = id; }
    if (w.rescaled && w.edit && !w.solo && A.p.scan.splat) toast("Mierka sa zmenila. Zarovnajte znova aj splat.", 6000);
    if (w.makeRoom) { const r = v => Math.round(v * 100) / 100, x0 = Math.max(w.crop.min[0], b.min[0]), x1 = Math.min(w.crop.max[0], b.max[0]), z0 = Math.max(w.crop.min[2], b.min[2]), z1 = Math.min(w.crop.max[2], b.max[2]); A.p.room.corners = [[r(x0), r(z0)], [r(x1), r(z0)], [r(x1), r(z1)], [r(x0), r(z1)]]; A.p.room.height = Math.max(1.8, r(Math.min(w.crop.max[1], b.max[1]))); A.p.room.openings = []; }
    A.wiz = null; document.body.classList.remove("wizard"); A.view.layer.group.visible = true; A.setTool(null); A.view.what = ""; busy(null); A.store.settle("Uložiť sken"); A.sync(); A.view.frame(A.p.room.corners, "both"); toast(A.problems.some(q => q.kind === "outside") ? "Sken je uložený. Časť nábytku je mimo novej sály, pomôže Stoly → Navrhnúť rozloženie." : "Sken je uložený. Teraz pridajte stoly a výzdobu.", 5000); done(A, true);
  } catch (e) { busy(null); await say("Sken sa nepodarilo uložiť", e.message); }
}
export function scanClick(A, e) {
  const w = A.wiz, V = A.view, ray = V.rayAt(e.clientX, e.clientY);
  if (w.kind === "splat") {
    if (w.side === "mesh") { const q = V.scan.pickMesh(ray); if (!q) return toast("Kliknite priamo na sken."); w.open = q; w.side = "splat"; V.show("splat"); } else { const q = V.scan.pickSplat(ray, w.tol); if (!q) return toast("Tu nie je žiadny bod splatu, skúste vedľa."); w.pairs.push({ a: w.open, b: apply(inverse(w.m), q) }); w.open = null; w.side = "mesh"; w.fit = null; V.show("mesh"); }
    return redraw(A);
  }
  if (!w.pick) return; const q = pick(A, ray); if (!q) return toast("Kliknite priamo na sken.");
  if (w.pts.length >= w.pick) w.pts = []; w.pts.push(q);
  if (w.pick === 3 && w.pts.length === 3) { const n = plane3(...w.pts); if (!n) { w.pts = []; toast("Body sú v jednej priamke. Kliknite na tri miesta podlahy ďalej od seba."); } else if (n[1] < 0.5) { w.pts = []; toast("Body neležia na podlahe. Skúste znova."); } else { const h = rotToY(n), y = w.pts.reduce((s, p) => s + apply(h, p)[1], 0) / 3; w.m = mul(translate(0, -y, 0), mul(h, w.m)); w.pts = []; w.pick = 0; w.floor = null; w.manual = true; place(A); toast("Podlaha vyrovnaná podľa troch bodov."); } }
  redraw(A);
}

/* ---------- splat ---------- */
const inverse = m => { const s2 = m[0] ** 2 + m[1] ** 2 + m[2] ** 2, R = [m[0] / s2, m[4] / s2, m[8] / s2, 0, m[1] / s2, m[5] / s2, m[9] / s2, 0, m[2] / s2, m[6] / s2, m[10] / s2, 0, 0, 0, 0, 1], t = apply(R, [m[12], m[13], m[14]]); return mul(translate(-t[0], -t[1], -t[2]), R); };
export async function openSplat(A, blob, name) {
  if (!A.p.scan.mesh) return openSolo(A, blob, name); if (A.loadedMesh !== A.p.scan.mesh.file) return toast("Počkajte, kým sa načíta sken.");
  if (!blob) { const f = await pickFile(".spz,.ply,.splat"); if (!f) return; blob = f; name = f.name; }
  try { await busy("Načítavam splat…"); const r = await A.view.scan.loadSplat(blob, name || "splat.spz"); A.loadedSplat = null; if (r.warn) toast(r.warn, 6000); const m = guess(A); A.view.scan.setSplatMatrix(m); A.wiz = { kind: "splat", step: "pairs", side: "mesh", blob, name: name || "splat.spz", m, m0: m, pairs: [], tol: spacing(A), count: r.count }; busy(null); enter(A); }
  catch (e) { busy(null); A.view.scan.setSplat(null); A.loadedSplat = null; A.wiz = null; A.sync(); await say("Splat sa nedal načítať", e.message); return done(A, false); }
}
async function openSolo(A, blob, name) {
  if (!blob) { const f = await pickFile(".spz,.ply,.splat"); if (!f) return; blob = f; name = f.name; }
  try {
    await busy("Načítavam splat…"); const S = A.view.scan, r = await S.loadSplat(blob, name || "splat.spz"); A.loadedSplat = null; await busy("Hľadám podlahu…"); const T = S.splatTris; let a = autoAlign(T); if (upsideDown(T, a.m)) a = autoAlign(T, { flip: true });
    A.wiz = { kind: "mesh", solo: true, step: "floor", blob, name: name || "splat.spz", count: r.count, m: a.m, floor: a.floor, pts: [], factor: 1, hide: [], cut: null, makeRoom: true }; enter(A, a.bounds); if (r.warn) toast(r.warn, 6000);
  } catch (e) { busy(null); A.view.scan.setSplat(null); A.loadedSplat = null; A.wiz = null; A.sync(); await say("Splat sa nedal načítať", e.message); return done(A, false); }
  busy(null);
}
/* pri riedkom splate treba hľadať v širšom okolí kliknutia: vychádza z priemernej vzdialenosti bodov na povrchu sály */
function spacing(A) { const c = A.p.scan.mesh.crop, [w, h, d] = c.max.map((v, i) => v - c.min[i]); return Math.min(0.2, Math.max(0.03, 1.1 * Math.sqrt(2 * (w * d + w * h + d * h) / (A.view.scan.splatPts.length / 3 || 1)))); }
/* prvý odhad: rovnaké súradnice ako mesh; ak to veľkostne nesedí, tak stred a veľkosť podľa meshu */
function guess(A) {
  const P = A.view.scan.splatPts, B = m => { const L = [[], [], []]; for (let i = 0; i < P.length; i += 3 * Math.max(1, Math.floor(P.length / 60000))) { const q = apply(m, [P[i], P[i + 1], P[i + 2]]); q.forEach((v, k) => L[k].push(v)); } return L.map(v => { v.sort((a, b) => a - b); return [v[Math.floor(v.length * 0.01)], v[Math.floor(v.length * 0.99)]]; }); };
  const c = A.p.scan.mesh.crop, size = Math.hypot(...c.max.map((v, i) => v - c.min[i])), M = A.p.scan.mesh.m, b = B(M), s = Math.hypot(...b.map(v => v[1] - v[0])), mid = b.map(v => (v[0] + v[1]) / 2), cm = c.max.map((v, i) => (v + c.min[i]) / 2);
  if (Math.abs(s / size - 1) < 0.15 && dist3(mid, cm) < size * 0.08) return M.slice();
  const T = sampleTris(A.view.scan.tris, 20000, 5).pts.map(q => apply(M, q.p)).filter(p => A.view.scan.visible(p, false)), dot = r => [M[1], M[5], M[9]].map(v => v / scaleOf(M) * r);
  return alignPoints(P, dot(1), T, c) || fitBox(b, cm, size, M);
}
const fitBox = (b, cm, size, M) => { const k = size / Math.hypot(...b.map(v => v[1] - v[0])), mid = b.map(v => (v[0] + v[1]) / 2); return mul(translate(cm[0], cm[1], cm[2]), mul(scaleM(k), mul(translate(-mid[0], -mid[1], -mid[2]), M))); };
async function splatAct(A, act) {
  const w = A.wiz, V = A.view, c = A.p.scan.mesh.crop, mid = c.max.map((v, i) => (v + c.min[i]) / 2), about = R => mul(translate(...mid), mul(R, mul(translate(...mid.map(v => -v)), w.m)));
  if (act === "splatTurnX" || act === "splatTurnY") { w.m = about(act === "splatTurnX" ? rotX(Math.PI / 2) : rotY(Math.PI / 2)); w.fit = null; V.scan.setSplatMatrix(w.m); return redraw(A); }
  if (act === "splatSide") { w.side = w.side === "mesh" ? "splat" : "mesh"; if (w.side === "splat" && !w.open && !w.fit) { } V.show(w.side); return redraw(A); }
  if (act === "splatUndo") { if (w.open) { w.open = null; w.side = "mesh"; } else w.pairs.pop(); w.fit = null; V.show(w.side); return redraw(A); }
  if (act === "splatFit") { try { const r = fitSimilarity(w.pairs.map(p => p.b), w.pairs.map(p => p.a)); w.fit = r; w.m = r.m; w.side = "splat"; w.open = null; V.scan.setSplatMatrix(r.m); V.show("splat"); } catch (e) { await say("Zarovnanie sa nepodarilo", e.message); } return redraw(A); }
  if (act === "splatSave") { try { await busy("Ukladám splat do prehliadača…"); const id = uid("f"); await A.files.put({ id, name: w.name, type: "application/octet-stream", blob: w.blob }); A.p.scan.splat = { file: id, name: w.name, size: w.blob.size, m: w.m, rms: w.fit ? w.fit.rms : null }; A.p.view = "splat"; A.loadedSplat = id; busy(null); A.store.settle("Uložiť splat"); leave(A); toast("Splat je uložený. Vzhľad prepnete hore."); done(A, true); } catch (e) { busy(null); await say("Splat sa nepodarilo uložiť", e.message); } }
}

/* ---------- skryť zvyšky nábytku ---------- */
export function hideTool(A) {
  const want = isSolo(A) ? "splat" : "mesh"; if (A.p.view !== want) { A.quiet(p => { p.view = want; }); A.view.show(want); }
  A.setTool({ hint: "Kliknite na nábytok v skene, ktorý chcete skryť.", click(e) {
    const q = pick(A, A.view.rayAt(e.clientX, e.clientY)); if (!q) return toast("Kliknite priamo na predmet v skene."); if (q[1] < 0.06) return toast("Toto je podlaha. Kliknite na predmet, ktorý na nej stojí."); const b = { id: uid("h"), rot: 0, ...around(A, q) }; A.setTool(null); A.box = b.id; A.commit("Skryť časť skenu", p => scanBase(p).hide.push(b));
  } });
}
/* veľkosť boxu odhadne zo súvislých obsadených buniek okolo kliknutia */
function around(A, q) {
  const g = A.grid, m = scanBase(A.p), def = { c: [q[0], Math.max(0.6, q[1] / 2 + 0.1), q[2]], s: [1.2, Math.max(1.2, q[1] + 0.2), 1.2] }; if (!g) return def;
  const at = (x, z) => [Math.floor((x - g.x0) / g.cell), Math.floor((z - g.z0) / g.cell)], [i0, j0] = at(q[0], q[2]), seen = new Set(), Q = []; for (let r = 0; r <= 3 && !Q.length; r++) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) if (g.cells[(j0 + j) * g.nx + i0 + i]) { Q.push([i0 + i, j0 + j]); break; }
  let a = Infinity, b = -Infinity, c = Infinity, d = -Infinity; while (Q.length) { const [i, j] = Q.pop(), k = j * g.nx + i; if (i < 0 || j < 0 || i >= g.nx || j >= g.nz || seen.has(k) || !g.cells[k]) continue; seen.add(k); a = Math.min(a, i); b = Math.max(b, i); c = Math.min(c, j); d = Math.max(d, j); if ((b - a) * g.cell > 4 || (d - c) * g.cell > 4) return def; for (let x = -2; x <= 2; x++) for (let z = -2; z <= 2; z++) if (x || z) Q.push([i + x, j + z]); }
  if (!seen.size) return def; const x0 = g.x0 + a * g.cell - 0.06, x1 = g.x0 + (b + 1) * g.cell + 0.06, z0 = g.z0 + c * g.cell - 0.06, z1 = g.z0 + (d + 1) * g.cell + 0.06; let top = 0.3; const T = trisOf(A); for (let i = 0; i < T.length; i += 3) { const p = apply(m.m, [T[i], T[i + 1], T[i + 2]]); if (p[0] > x0 && p[0] < x1 && p[2] > z0 && p[2] < z1 && p[1] < 2.4 && p[1] > top) top = p[1]; }
  const lo = Math.max(0.03, (m.floorRms || 0) * 2.5); return { c: [(x0 + x1) / 2, (lo + top + 0.05) / 2, (z0 + z1) / 2], s: [x1 - x0, top + 0.05 - lo, z1 - z0] };
}
const sideHandle = (A, p, set, end) => ({ key: "side", p, color: "#d98324", r: 0.12, move(e) { const q = A.view.floorAt(e.clientX, e.clientY, p[1]); if (q) { set(q); live(A); } }, end });
function live(A) { const w = A.wiz; if (w) A.view.scan.setClip({ crop: w.crop, cut: w.cut, hide: w.hide }); else A.view.scan.setClip(scanBase(A.p)); A.drawTools(); }

/* grafika sprievodcu a orezových boxov */
export function scanTool(A, d) {
  const w = A.wiz, V = A.view;
  if (w?.kind === "mesh") {
    w.pts.forEach(p => d.handles.push({ key: "x", p, color: "#b5476f", r: 0.08 }));
    if (w.pick === 2 && w.pts.length === 2) { d.lines.push({ p3: w.pts, color: "#b5476f", w: 0.018 }); d.labels.push({ text: metre(dist3(...w.pts)), x: (w.pts[0][0] + w.pts[1][0]) / 2, y: V.mode === "top" ? 60 : (w.pts[0][1] + w.pts[1][1]) / 2 + 0.25, z: (w.pts[0][2] + w.pts[1][2]) / 2, h: 0.34, bg: "rgba(181,71,111,.95)", fg: "#fff" }); }
    if (w.step === "floor") { const b = bounds(A), k = { k: "p", pts: rectOf(b) }; d.fills.push({ shape: k, color: "#3d8a72", op: 0.13, y: 0.01 }); d.outlines.push({ shape: k, color: "#3d8a72", w: 0.05, y: 0.01 }); }
    if (w.step === "crop") { const c = w.crop, mx = (c.min[0] + c.max[0]) / 2, mz = (c.min[2] + c.max[2]) / 2, y = 0.6; d.boxes.push({ c: [mx, (c.min[1] + c.max[1]) / 2, mz], s: c.max.map((v, i) => v - c.min[i]), color: "#d98324" }); const fin = () => A.renderAll();
      d.handles.push(sideHandle(A, [c.min[0], y, mz], q => { c.min[0] = Math.min(q[0], c.max[0] - 1); }, fin), sideHandle(A, [c.max[0], y, mz], q => { c.max[0] = Math.max(q[0], c.min[0] + 1); }, fin), sideHandle(A, [mx, y, c.min[2]], q => { c.min[2] = Math.min(q[1], c.max[2] - 1); }, fin), sideHandle(A, [mx, y, c.max[2]], q => { c.max[2] = Math.max(q[1], c.min[2] + 1); }, fin)); }
  }
  if (w?.kind === "splat") { w.pairs.forEach((p, i) => { const at = w.side === "mesh" || w.fit ? p.a : apply(w.m, p.b); d.handles.push({ key: "x", p: at, color: "#b5476f", r: 0.09 }); d.labels.push({ text: String(i + 1), x: at[0], y: V.mode === "top" ? 60 : at[1] + 0.28, z: at[2], h: 0.3 }); }); if (w.open && w.side === "mesh") d.handles.push({ key: "x", p: w.open, color: "#d98324", r: 0.09 }); }
  if (!w && A.tab === "sala" && A.p.view !== "room" && scanBase(A.p)) {
    const b = scanBase(A.p).hide.find(h => h.id === A.box); if (b) { const y = b.c[1], fin = (e, moved) => { if (moved) A.store.settle("Upraviť skrytú časť"); }, loc = q => rotPt(q[0] - b.c[0], q[1] - b.c[2], -b.rot), side = (ax, s) => { const o = ax ? [0, s * b.s[2] / 2] : [s * b.s[0] / 2, 0], [x, z] = rotPt(o[0], o[1], b.rot); return sideHandle(A, [b.c[0] + x, y, b.c[2] + z], q => { const l = loc(q)[ax] * s, i = ax ? 2 : 0, half = b.s[i] / 2, n = Math.max(0.1, l + half), sh = (n - b.s[i]) / 2 * s, [dx, dz] = rotPt(ax ? 0 : sh, ax ? sh : 0, b.rot); b.s[i] = n; b.c[0] += dx; b.c[2] += dz; }, fin); };
      d.boxes.push({ c: b.c, s: b.s, rot: b.rot, color: "#d98324" }); d.handles.push(side(0, -1), side(0, 1), side(1, -1), side(1, 1), { key: "side", p: b.c.slice(), color: "#b5476f", r: 0.14, move(e) { const q = V.floorAt(e.clientX, e.clientY, y); if (q) { b.c[0] = q[0]; b.c[2] = q[1]; live(A); } }, end: fin }); }
  }
}
export { detectFloor };
