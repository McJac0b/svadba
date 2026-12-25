/* Sken sály: načítanie GLB a splatu, orezanie, skrývanie častí, výber bodov. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { mul, ident } from "./geom.js";
import { surfels } from "./scanmath.js";

export const LIMITS = { glb: 400e6, glbWarn: 120e6, splat: 500e6, splatWarn: 200e6, tris: 6e6, trisWarn: 2e6, splats: 8e6 };
const mb = n => `${Math.round(n / 1e6)} MB`;
const MAXH = 24;

/* Skontroluje súbor ešte pred načítaním a vráti zrozumiteľnú chybu. */
export async function checkGlb(blob, limit = LIMITS.glb) {
  if (!blob.size) throw new Error("Súbor je prázdny. Skúste ho z telefónu preniesť znova.");
  if (blob.size > limit) throw new Error(`Súbor má ${mb(blob.size)}, najviac sa dá načítať ${mb(limit)}. Exportujte sken v nižšej kvalite.`);
  const h = new DataView(await blob.slice(0, 20).arrayBuffer()), txt = new TextDecoder().decode(new Uint8Array(h.buffer).slice(0, 5));
  if (h.byteLength < 20 || h.getUint32(0, true) !== 0x46546c67) {
    if (txt.startsWith("ply")) throw new Error("Toto je súbor PLY. Sem patrí GLB, PLY nahrajte ako splat.");
    if (txt.startsWith("PK")) throw new Error("Toto je ZIP alebo USDZ. V skenovacej appke zvoľte export GLB.");
    throw new Error("Súbor nie je GLB. V skenovacej appke zvoľte export GLB (nie OBJ, FBX ani USDZ).");
  }
  if (h.getUint32(4, true) !== 2) throw new Error("Súbor je v starej verzii formátu GLB. Exportujte ho znova.");
  if (h.getUint32(8, true) > blob.size) throw new Error("Súbor je neúplný, prenos sa asi prerušil. Preneste ho z telefónu znova.");
  const jl = h.getUint32(12, true); let j; try { j = JSON.parse(await blob.slice(20, 20 + jl).text()); } catch (e) { throw new Error("Súbor GLB je poškodený. Exportujte ho znova."); }
  const need = j.extensionsRequired || [];
  if (need.includes("KHR_draco_mesh_compression")) throw new Error("Súbor používa kompresiu Draco, ktorú aplikácia nepodporuje. Exportujte GLB bez kompresie.");
  if (need.includes("KHR_texture_basisu")) throw new Error("Súbor má textúry vo formáte KTX2, ktorý aplikácia nepodporuje. Exportujte GLB s textúrami JPG alebo PNG.");
  if (!(j.meshes || []).length) throw new Error("V súbore nie je žiadny 3D povrch (mesh). Pri exporte zvoľte mesh, nie splat ani mračno bodov.");
  let tris = 0; for (const m of j.meshes) for (const p of m.primitives || []) { const a = (j.accessors || [])[p.indices ?? p.attributes?.POSITION]; if (a) tris += a.count / 3; }
  if (tris > LIMITS.tris) throw new Error(`Sken má ${(tris / 1e6).toFixed(1).replace(".", ",")} milióna trojuholníkov, čo prehliadač nezvládne. Exportujte ho v nižšej kvalite.`);
  return { tris: Math.round(tris), warn: blob.size > LIMITS.glbWarn || tris > LIMITS.trisWarn ? "Sken je veľký. Na slabšom počítači môže byť pohyb trhaný." : "" };
}
export async function loadGlb(blob) {
  const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder); let g;
  try { g = await L.parseAsync(await blob.arrayBuffer(), ""); }
  catch (e) { console.warn(e); throw new Error(/memory|allocation/i.test(e?.message) ? "Na načítanie súboru nestačí pamäť. Použite menší sken." : "Súbor GLB je poškodený alebo ho aplikácia nevie prečítať. Exportujte ho znova."); }
  return g.scene;
}
/* všetky trojuholníky ako jedno pole v súradniciach súboru */
export function collectTris(root) {
  root.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(root.matrixWorld).invert(), L = []; let n = 0;
  root.traverse(o => { if (o.isMesh && o.geometry.attributes.position) { const c = (o.geometry.index || o.geometry.attributes.position).count; L.push([o, c]); n += c - c % 3; } });
  const out = new Float32Array(n * 3), v = new THREE.Vector3(), m = new THREE.Matrix4(); let k = 0;
  for (const [o, c] of L) { m.multiplyMatrices(inv, o.matrixWorld); const p = o.geometry.attributes.position, ix = o.geometry.index; for (let i = 0; i < c - c % 3; i++) { v.fromBufferAttribute(p, ix ? ix.getX(i) : i).applyMatrix4(m); if (!isFinite(v.x + v.y + v.z)) v.set(0, 0, 0); out[k++] = v.x; out[k++] = v.y; out[k++] = v.z; } }
  if (n < 30) throw new Error("Sken neobsahuje takmer žiadny povrch. Skontrolujte ho v telefóne a exportujte znova.");
  return out;
}

export class Scan3D {
  constructor(renderer, invalidate) {
    this.renderer = renderer; this.invalidate = invalidate; this.group = new THREE.Group(); this.mesh = null; this.splat = null; this.tris = null; this.spark = null;
    this.u = { uMin: { value: new THREE.Vector3(-1e3, -1e3, -1e3) }, uMax: { value: new THREE.Vector3(1e3, 1e3, 1e3) }, uN: { value: 0 }, uHide: { value: Array.from({ length: MAXH }, () => new THREE.Matrix4()) } };
    this.box = { min: [-1e3, -1e3, -1e3], max: [1e3, 1e3, 1e3] }; this.live = { min: [-1e3, -1e3, -1e3], max: [1e3, 1e3, 1e3] }; this.hide = []; this.cutY = null; this.tint = new THREE.Color(1, 1, 1); this.mats = [];
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.shadow = new THREE.Mesh(g, new THREE.ShadowMaterial({ opacity: 0.28 })); this.shadow.position.y = 0.012; this.shadow.receiveShadow = true; this.shadow.visible = false; this.group.add(this.shadow);
  }
  setMesh(scene) {
    if (this.mesh) { this.group.remove(this.mesh); this.mesh.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); }
    this.mesh = null; this.tris = null; this.mats = []; if (!scene) return;
    this.tris = collectTris(scene); const root = new THREE.Group(); root.add(scene); root.matrixAutoUpdate = false;
    scene.traverse(o => { if (!o.isMesh) return; const src = Array.isArray(o.material) ? o.material[0] : o.material; const hasLook = src?.map || o.geometry.attributes.color;
      const mat = new THREE.MeshBasicMaterial({ map: src?.map || src?.emissiveMap || null, color: hasLook ? 0xffffff : src?.color || 0xcfc7bf, vertexColors: !!o.geometry.attributes.color, side: THREE.DoubleSide, toneMapped: false });
      if (!hasLook) { mat.dispose(); o.geometry.computeVertexNormals(); const l = new THREE.MeshLambertMaterial({ color: 0xcfc7bf, side: THREE.DoubleSide }); this.patch(l); o.material = l; } else { this.patch(mat); o.material = mat; }
      o.material.userData.base = o.material.color.clone(); this.mats.push(o.material); });
    this.mesh = root; this.group.add(root); this.setTint(this.tint);
  }
  /* orez a skryté časti v shaderi; hrbole podlahy do 6 cm sa len pri kreslení vyrovnajú, aby neprerážali parket (rozmery ani výber bodov to nemení) */
  patch(mat) {
    mat.onBeforeCompile = s => {
      Object.assign(s.uniforms, this.u);
      s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vSala;").replace("#include <project_vertex>", `#include <project_vertex>\nvec4 wSala = modelMatrix * vec4(transformed, 1.); vSala = wSala.xyz;\nif(wSala.y > 0. && wSala.y < .12){ wSala.y = wSala.y < .06 ? 0. : (wSala.y - .06) * 2.; gl_Position = projectionMatrix * viewMatrix * wSala; }`);
      s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vSala; uniform vec3 uMin; uniform vec3 uMax; uniform int uN; uniform mat4 uHide[${MAXH}];`)
        .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\nif(any(lessThan(vSala,uMin))||any(greaterThan(vSala,uMax))) discard;\nfor(int i=0;i<${MAXH};i++){ if(i>=uN) break; vec3 q=(uHide[i]*vec4(vSala,1.)).xyz; if(all(lessThan(abs(q),vec3(.5)))) discard; }`);
    };
    mat.customProgramCacheKey = () => "sala-scan";
  }
  setTint(c) { this.tint = c.clone(); this.mats.forEach(m => m.color.copy(m.userData.base).multiply(c)); if (this.splat) { this.splat.recolor = c.clone(); this.splat.updateVersion?.(); } }
  setMatrix(m) { if (this.mesh) { this.mesh.matrix.fromArray(m); this.mesh.matrixWorldNeedsUpdate = true; } }
  /* orez, strop a orezové boxy */
  setClip({ crop, cut = null, hide = [] }) {
    this.box = { min: crop.min.slice(), max: crop.max.slice() }; this.shadow.position.set((crop.min[0] + crop.max[0]) / 2, 0.012, (crop.min[2] + crop.max[2]) / 2); this.shadow.scale.set(Math.min(200, crop.max[0] - crop.min[0]), 1, Math.min(200, crop.max[2] - crop.min[2])); this.cutY = cut; this.hide = hide.slice(0, MAXH);
    this.inv = this.hide.map(b => new THREE.Matrix4().compose(new THREE.Vector3(...b.c), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), b.rot || 0), new THREE.Vector3(...b.s)).invert());
    this.u.uN.value = this.inv.length; this.inv.forEach((m, i) => this.u.uHide.value[i].copy(m)); this.lastCull = ""; this.syncSplat();
  }
  /* podľa kamery odreže strop a steny medzi kamerou a sálou */
  cull(cam, { ceiling, auto, all, margin = 0.45 }) {
    const { min, max } = this.box, lo = min.slice(), hi = max.slice();
    if (!all) { if (!ceiling || cam.y > max[1]) hi[1] = Math.min(hi[1], this.cutY ?? max[1] - 0.35); else if (this.cutY != null) hi[1] = Math.min(hi[1], this.cutY);
      if (auto) { if (cam.x < min[0]) lo[0] += margin; if (cam.x > max[0]) hi[0] -= margin; if (cam.z < min[2]) lo[2] += margin; if (cam.z > max[2]) hi[2] -= margin; } }
    const k = lo.concat(hi).join(); if (k === this.lastCull) return; this.lastCull = k; this.live = { min: lo, max: hi }; this.u.uMin.value.set(...lo); this.u.uMax.value.set(...hi); this.syncSplat();
  }
  visible(p, useLive = true) {
    const b = useLive ? this.live : this.box; for (let i = 0; i < 3; i++) if (p[i] < b.min[i] || p[i] > b.max[i]) return false;
    const v = new THREE.Vector3(); return !(this.inv || []).some(m => { v.set(...p).applyMatrix4(m); return Math.abs(v.x) < 0.5 && Math.abs(v.y) < 0.5 && Math.abs(v.z) < 0.5; });
  }
  pickMesh(ray) { if (!this.mesh) return null; this.mesh.updateMatrixWorld(true); const h = ray.intersectObject(this.mesh, true).find(h => this.visible(h.point.toArray())); return h ? h.point.toArray() : null; }

  /* ---------- Gaussian splat (Spark sa načíta až tu) ---------- */
  async loadSplat(blob, name) {
    if (!blob.size) throw new Error("Súbor je prázdny. Skúste ho z telefónu preniesť znova.");
    if (blob.size > LIMITS.splat) throw new Error(`Splat má ${mb(blob.size)}, najviac sa dá načítať ${mb(LIMITS.splat)}. Použite formát SPZ, je približne 10× menší.`);
    const head = new Uint8Array(await blob.slice(0, 4096).arrayBuffer()), txt = new TextDecoder("latin1").decode(head), isPly = txt.startsWith("ply"), isGz = head[0] === 0x1f && head[1] === 0x8b, isNgsp = txt.startsWith("NGSP");
    if (txt.startsWith("glTF")) throw new Error("Toto je GLB. Sem patrí splat vo formáte SPZ, PLY alebo SPLAT.");
    const isRaw = !isPly && !isGz && !isNgsp && /\.splat$/i.test(name || "") && blob.size % 32 === 0;
    if (!isPly && !isGz && !isNgsp && !isRaw) throw new Error("Súbor nie je splat vo formáte SPZ, PLY ani SPLAT.");
    if (isPly) { const n = +(txt.match(/element vertex (\d+)/) || [])[1] || 0; if (n > LIMITS.splats) throw new Error("Splat je príliš veľký pre prehliadač. Exportujte ho v nižšej kvalite."); if (!/property \w+ (scale_0|packed_position|f_dc_0)/.test(txt)) throw new Error("PLY obsahuje len obyčajné body, nie Gaussian splat. Zvoľte export splatu (SPZ alebo PLY)."); }
    const S = await import("@sparkjsdev/spark"); this.S = S;
    if (!this.spark) { this.spark = new S.SparkRenderer({ renderer: this.renderer, onDirty: () => this.invalidate(), enableLod: false }); this.spark.frustumCulled = false; }
    let sm; try { sm = new S.SplatMesh({ fileBytes: new Uint8Array(await blob.arrayBuffer()), fileType: isPly ? "ply" : isRaw ? "splat" : "spz", fileName: name, editable: true, raycastable: false }); await sm.initialized; }
    catch (e) { console.warn(e); throw new Error("Splat je poškodený alebo ho aplikácia nevie prečítať. Exportujte ho znova (najlepšie SPZ)."); }
    const pts = []; const tot = sm.splats?.getNumSplats?.() || sm.packedSplats?.numSplats || 0; if (!tot) { sm.dispose(); throw new Error("Splat neobsahuje žiadne dáta."); }
    const skip = Math.max(1, Math.ceil(tot / 1.5e6)); sm.forEachSplat((i, c, s, q, o) => { if (i % skip === 0 && o > 0.25) pts.push(c.x, c.y, c.z); });
    this.setSplat(sm, new Float32Array(pts)); this.splatCount = tot; return { count: tot, warn: blob.size > LIMITS.splatWarn || tot > 3e6 ? "Splat je veľký. Na slabšom počítači môže byť pohyb trhaný." : "" };
  }
  setSplat(sm, pts) {
    if (this.splat) { this.group.remove(this.splat); this.splat.dispose(); } this.splat = sm; this.splatPts = pts; this.surf = null; if (!sm) return;
    sm.matrixAutoUpdate = true; this.group.add(sm); if (!this.spark.parent) this.group.add(this.spark); this.lastCull = ""; this.syncSplat(); this.setTint(this.tint);
  }
  /* náhradné plôšky zo splatu, keď k nemu nie je mesh */
  get splatTris() { return this.surf ||= this.splatPts ? surfels(this.splatPts) : null; }
  setSplatMatrix(m = ident()) { if (!this.splat) return; const M = new THREE.Matrix4().fromArray(m); M.decompose(this.splat.position, this.splat.quaternion, this.splat.scale); this.splatM = m; this.invalidate(); }
  syncSplat() {
    if (!this.splat || !this.S) return; const { SplatEdit, SplatEditSdf, SplatEditSdfType } = this.S;
    if (!this.edits) { this.edits = new THREE.Group(); this.group.add(this.edits); }
    this.edits.clear(); const mk = (c, half, rot, inv) => { const e = new SplatEdit({ rgbaBlendMode: "multiply", softEdge: 0.01, invert: inv }), s = new SplatEditSdf({ type: SplatEditSdfType.BOX, opacity: 0, radius: 0 }); s.position.set(...c); s.scale.set(...half.map(v => Math.max(0.001, v))); s.rotation.y = rot; e.addSdf(s); this.edits.add(e); };
    const { min, max } = this.live; mk([0, 1, 2].map(i => (min[i] + max[i]) / 2), [0, 1, 2].map(i => (max[i] - min[i]) / 2), 0, true);
    this.hide.forEach(b => mk(b.c, b.s.map(v => v / 2), b.rot || 0, false)); this.edits.updateMatrixWorld(true); this.invalidate();
  }
  /* najbližší splat k lúču (pred kamerou), uprednostní bližšie body */
  pickSplat(ray, tol = 0.02) {
    if (!this.splat) return null; const m = this.splatM || ident(), P = this.splatPts, o = ray.ray.origin, d = ray.ray.direction; let best = null, bs = Infinity;
    const cone = ray.camera?.isOrthographicCamera ? 0 : 0.006;
    for (let i = 0; i < P.length; i += 3) { const x = m[0] * P[i] + m[4] * P[i + 1] + m[8] * P[i + 2] + m[12], y = m[1] * P[i] + m[5] * P[i + 1] + m[9] * P[i + 2] + m[13], z = m[2] * P[i] + m[6] * P[i + 1] + m[10] * P[i + 2] + m[14], dx = x - o.x, dy = y - o.y, dz = z - o.z, t = dx * d.x + dy * d.y + dz * d.z; if (t < 0.05) continue;
      const q = Math.sqrt(Math.max(0, dx * dx + dy * dy + dz * dz - t * t)), lim = tol + cone * t; if (q > lim) continue; const sc = t + q * 6; if (sc < bs && this.visible([x, y, z])) { bs = sc; best = [x, y, z]; } }
    return best;
  }
  show(mode) { if (this.mesh) this.mesh.visible = mode === "mesh"; if (this.splat) { this.splat.visible = mode === "splat"; } if (this.spark) this.spark.visible = mode === "splat"; this.shadow.visible = mode !== "room"; }
}
export { mul };
