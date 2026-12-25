/* Vlastné obrázky a GLB modely z IndexedDB. */
import * as THREE from "three";
import { loadGlb } from "./scan3d.js";
import { TYPES } from "./catalog.js";
const missing = () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: "#d9c6cd", transparent: true, opacity: 0.6 }));
export class Assets {
  constructor(files, changed) { this.files = files; this.changed = changed; this.tex = new Map(); this.models = new Map(); this.txt = new Map(); }
  texture(id) { if (!this.tex.has(id)) this.tex.set(id, (async () => { const f = await this.files.get(id); if (!f) return null; const bmp = await createImageBitmap(f.blob, { imageOrientation: "flipY" }); const t = new THREE.Texture(bmp); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; })().catch(() => null)); return this.tex.get(id); }
  model(id) { if (!this.models.has(id)) this.models.set(id, (async () => { const f = await this.files.get(id); if (!f) return null; return Assets.normalize(await loadGlb(f.blob)); })().catch(() => null)); return this.models.get(id); }
  /* stred do počiatku, spodok na zem; veľkosť sa určuje rozmermi predmetu */
  static normalize(s) { const b = new THREE.Box3().setFromObject(s), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()); s.position.sub(new THREE.Vector3(c.x, b.min.y, c.z)); const g = new THREE.Group(); g.add(s); g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); g.userData.size = z; return g; }
  /* obrázok s nápisom; rovnaký nápis sa kreslí len raz */
  textTex(key, W, H, draw) {
    if (this.txt.has(key)) return this.txt.get(key); if (this.txt.size > 40) { this.txt.forEach(t => t.dispose()); this.txt.clear(); }
    const c = document.createElement("canvas"); c.width = Math.round(W); c.height = Math.round(H); const x = c.getContext("2d"); x.textAlign = "center"; x.textBaseline = "middle"; draw(x, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; this.txt.set(key, t); return t;
  }
  sign(it, g, v) {
    g.userData.own = true; const lines = it.text.split("/").map(s => s.trim()).filter(Boolean), k = it.w / it.h, H = 512, W = Math.min(2048, Math.max(160, H * k)), key = [it.type, it.text, k.toFixed(3), it.color, v.palette.accent, v.palette.flower1, v.palette.green, this.fontOk].join("|"), S = '"Cormorant Garamond", Georgia, serif';
    /* veľkosť písma, pri ktorej sa všetky riadky zmestia */
    const fit = (x, f, w, h) => { let s = h / Math.max(1, lines.length) * 0.95; for (; s > 8; s *= 0.94) { x.font = f(s); if (Math.max(...lines.map(l => x.measureText(l).width)) <= w) break; } return s; }, each = (h, s, fn) => lines.forEach((l, i) => fn(l, h / 2 + (i - (lines.length - 1) / 2) * s * 1.02));
    const plane = (map, o = {}) => new THREE.Mesh(new THREE.PlaneGeometry(it.w, it.h), new THREE.MeshBasicMaterial({ map, transparent: true, side: THREE.DoubleSide, toneMapped: false, ...o }));
    if (it.type === "neon") {
      const col = it.color || "#ff9ec4", t = this.textTex(key, W, H, (x, w, h) => { const s = fit(x, q => `italic 600 ${q}px ${S}`, w * 0.88, h * 0.86); x.lineJoin = "round"; each(h, s, (l, y) => { x.shadowColor = col; x.fillStyle = col; for (const b of [s * 0.2, s * 0.08]) { x.shadowBlur = b; x.fillText(l, w / 2, y); } x.shadowBlur = s * 0.05; x.fillStyle = "#fff"; x.shadowBlur = 0; x.fillText(l, w / 2, y); x.lineWidth = s * 0.012; x.strokeStyle = col; x.strokeText(l, w / 2, y); }); });
      const m = plane(t, { depthWrite: false }); m.position.set(0, it.h / 2, 0.03); m.renderOrder = 4; g.add(m);
    } else if (it.type === "letters") {
      const col = it.color || "#fffaf4", txt = lines.join(" ").toUpperCase(), glyph = (x, w, h, f) => { x.textBaseline = "alphabetic"; x.font = "800 200px Mulish, Arial, sans-serif"; const q = x.measureText(txt), a = q.actualBoundingBoxAscent, H = a + q.actualBoundingBoxDescent, L = q.actualBoundingBoxLeft + q.actualBoundingBoxRight; x.save(); x.scale(w * 0.98 / L, h * 0.98 / H); x.translate(L * 0.51 + (q.actualBoundingBoxLeft - L / 2), a + H * 0.01); x.fillStyle = f; x.fillText(txt, 0, 0); x.restore(); };
      const back = this.textTex(key + "b", W, H, (x, w, h) => glyph(x, w, h, "#ffffff")), front = this.textTex(key + "f", W, H, (x, w, h) => { glyph(x, w, h, col); const d = x.getImageData(0, 0, w, h).data, st = Math.round(h / 15), r = st * 0.24, on = (a, b) => a >= 0 && b >= 0 && a < w && b < h && d[(Math.round(b) * w + Math.round(a)) * 4 + 3] > 200; for (let a = st / 2; a < w; a += st) for (let b = st / 2; b < h; b += st) if ([[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]].every(([p, q]) => on(a + p * r * 1.7, b + q * r * 1.7))) { x.fillStyle = "#ffcf73"; x.beginPath(); x.arc(a, b, r * 1.35, 0, 7); x.fill(); x.fillStyle = "#fffbe8"; x.beginPath(); x.arc(a, b, r * 0.8, 0, 7); x.fill(); } });
      const n = 9, side = new THREE.MeshStandardMaterial({ map: back, color: col, alphaTest: 0.5, side: THREE.DoubleSide, roughness: 0.6 }); for (let i = 0; i < n; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(it.w, it.h), side); m.position.set(0, it.h / 2, -it.d / 2 + i / n * it.d); m.castShadow = i === 4; g.add(m); }
      const f = plane(front, { transparent: false, alphaTest: 0.5 }); f.position.set(0, it.h / 2, it.d / 2); g.add(f);
    } else {
      const hh = it.h * 0.6, t = this.textTex(key, 512 * it.w / hh, 512, (x, w, h) => { x.fillStyle = it.color || "#fffdf8"; x.fillRect(0, 0, w, h); x.strokeStyle = v.palette.accent; x.lineWidth = 3; x.strokeRect(16, 16, w - 32, h - 32); const rgb = parseInt((it.color || "#fffdf8").slice(1), 16), dark = (rgb >> 16) * 0.3 + (rgb >> 8 & 255) * 0.59 + (rgb & 255) * 0.11 < 128; let q = 7; const r = () => (q = q * 16807 % 2147483647) / 2147483647; for (const [cx, cy] of [[w - 40, 40], [40, h - 40]]) for (let i = 0; i < 26; i++) { x.fillStyle = i % 3 ? v.palette.green : v.palette.flower1; x.beginPath(); x.ellipse(cx + (r() - 0.5) * w * 0.3, cy + (r() - 0.5) * h * 0.18, i % 3 ? 16 : 13, i % 3 ? 6 : 13, r() * 6, 0, 7); x.fill(); } x.fillStyle = dark ? "#fffaf2" : "#4a3540"; const s = fit(x, z => `italic 600 ${z}px ${S}`, w * 0.8, h * 0.5); each(h, s, (l, y) => x.fillText(l, w / 2, y)); });
      const m = new THREE.Mesh(new THREE.BoxGeometry(it.w, hh, 0.012), new THREE.MeshStandardMaterial({ map: t, roughness: 0.75 })); m.castShadow = true; m.position.set(0, it.h * 0.375 + hh / 2, 0.055); m.rotation.x = -0.07; g.add(m);
    }
  }
  fill(it, g, v) {
    if (TYPES[it.type].text) return this.sign(it, g, v);
    if (it.type === "picture") { g.userData.own = true;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(it.w, it.h), new THREE.MeshStandardMaterial({ color: "#fffdf8", roughness: 0.8, side: THREE.DoubleSide })); m.castShadow = true;
      if (it.wall) m.position.set(0, it.h / 2, 0); else { m.position.set(0, 0.75 + it.h / 2, 0.03); m.rotation.x = -0.07; } g.add(m);
      if (it.file) this.texture(it.file).then(t => { if (t) { m.material.map = t; m.material.color.set("#ffffff"); m.material.needsUpdate = true; this.changed(); } });
    } else if (it.file) this.model(it.file).then(src => {
      if (!src) { const k = missing(); k.scale.set(it.w, it.h, it.d); g.add(k); } else { const c = src.clone(true), z = src.userData.size; c.scale.setScalar(it.h / (z.y || 1)); g.add(c); } this.changed();
    }); else { const k = missing(); k.scale.set(it.w, it.h, it.d); g.add(k); }
  }
}
