/* Poskladá model z jednoduchých telies a zabalí ho do GLB, takže sa v sále správa ako každý vlastný model. */
import * as THREE from "three";
const GEO = { box: () => new THREE.BoxGeometry(1, 1, 1), cyl: () => new THREE.CylinderGeometry(0.5, 0.5, 1, 28), cone: () => new THREE.CylinderGeometry(0.001, 0.5, 1, 28), sphere: () => new THREE.SphereGeometry(0.5, 20, 14) };
const MAT = { matte: [0, 0.8], gloss: [0, 0.25], metal: [0.9, 0.3], glass: [0, 0.08], glow: [0, 0.6] };
export function partsToGlb(parts, name = "model") {
  const by = new Map(), base = {};
  for (const q of parts) {
    const g = q.s === "torus" ? new THREE.TorusGeometry(Math.max(0.001, (q.d[0] - q.d[2]) / 2), q.d[2] / 2, 10, 40).scale(1, q.d[1] / q.d[0], 1) : (base[q.s] ||= GEO[q.s]()).clone().scale(...q.d);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(q.r[0], q.r[1], q.r[2], "ZYX")).setPosition(...q.p)); const k = q.c + q.m; if (!by.has(k)) by.set(k, { c: q.c, m: q.m, pos: [], nor: [], idx: [] });
    const o = by.get(k), off = o.pos.length / 3; for (const v of g.attributes.position.array) o.pos.push(v); for (const v of g.attributes.normal.array) o.nor.push(v); for (const v of g.index.array) o.idx.push(v + off); g.dispose();
  }
  const views = [], acc = [], mats = [], prims = [], bin = []; let at = 0;
  const put = (arr, target) => { const u = new Uint8Array(arr.buffer); views.push({ buffer: 0, byteOffset: at, byteLength: u.length, target }); bin.push(u); at += u.length; return views.length - 1; };
  for (const o of by.values()) {
    const lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; o.pos.forEach((v, i) => { lo[i % 3] = Math.min(lo[i % 3], Math.fround(v)); hi[i % 3] = Math.max(hi[i % 3], Math.fround(v)); }); const n = o.pos.length / 3, a = acc.length, c = new THREE.Color(o.c), [me, ro] = MAT[o.m];
    acc.push({ bufferView: put(new Float32Array(o.pos), 34962), componentType: 5126, count: n, type: "VEC3", min: lo, max: hi }, { bufferView: put(new Float32Array(o.nor), 34962), componentType: 5126, count: n, type: "VEC3" }, { bufferView: put(new Uint32Array(o.idx), 34963), componentType: 5125, count: o.idx.length, type: "SCALAR" });
    mats.push({ pbrMetallicRoughness: { baseColorFactor: [c.r, c.g, c.b, o.m === "glass" ? 0.35 : 1], metallicFactor: me, roughnessFactor: ro }, ...(o.m === "glass" ? { alphaMode: "BLEND" } : {}), ...(o.m === "glow" ? { emissiveFactor: [c.r, c.g, c.b] } : {}) }); prims.push({ attributes: { POSITION: a, NORMAL: a + 1 }, indices: a + 2, material: mats.length - 1 });
  }
  const js = new TextEncoder().encode(JSON.stringify({ asset: { version: "2.0", generator: "3D sála" }, scene: 0, scenes: [{ nodes: [0] }], nodes: [{ mesh: 0, name }], meshes: [{ primitives: prims }], materials: mats, accessors: acc, bufferViews: views, buffers: [{ byteLength: at }] })), pad = (4 - js.length % 4) % 4, h = new DataView(new ArrayBuffer(20)), b = new DataView(new ArrayBuffer(8));
  h.setUint32(0, 0x46546c67, true); h.setUint32(4, 2, true); h.setUint32(8, 28 + js.length + pad + at, true); h.setUint32(12, js.length + pad, true); h.setUint32(16, 0x4e4f534a, true); b.setUint32(0, at, true); b.setUint32(4, 0x004e4942, true);
  return new Blob([h.buffer, js, new Uint8Array(pad).fill(32), b.buffer, ...bin], { type: "model/gltf-binary" });
}
