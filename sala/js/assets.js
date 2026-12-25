/* Vlastné obrázky a GLB modely z IndexedDB. */
import * as THREE from "three";
import { loadGlb } from "./scan3d.js";
const missing = () => new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0), new THREE.MeshStandardMaterial({ color: "#d9c6cd", transparent: true, opacity: 0.6 }));
export class Assets {
  constructor(files, changed) { this.files = files; this.changed = changed; this.tex = new Map(); this.models = new Map(); }
  texture(id) { if (!this.tex.has(id)) this.tex.set(id, (async () => { const f = await this.files.get(id); if (!f) return null; const bmp = await createImageBitmap(f.blob, { imageOrientation: "flipY" }); const t = new THREE.Texture(bmp); t.flipY = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; })().catch(() => null)); return this.tex.get(id); }
  model(id) { if (!this.models.has(id)) this.models.set(id, (async () => { const f = await this.files.get(id); if (!f) return null; return Assets.normalize(await loadGlb(f.blob)); })().catch(() => null)); return this.models.get(id); }
  /* stred do počiatku, spodok na zem; veľkosť sa určuje rozmermi predmetu */
  static normalize(s) { const b = new THREE.Box3().setFromObject(s), c = b.getCenter(new THREE.Vector3()), z = b.getSize(new THREE.Vector3()); s.position.sub(new THREE.Vector3(c.x, b.min.y, c.z)); const g = new THREE.Group(); g.add(s); g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } }); g.userData.size = z; return g; }
  fill(it, g) {
    if (it.type === "picture") {
      const m = new THREE.Mesh(new THREE.PlaneGeometry(it.w, it.h), new THREE.MeshStandardMaterial({ color: "#fffdf8", roughness: 0.8, side: THREE.DoubleSide })); m.castShadow = true;
      if (it.wall) m.position.set(0, it.h / 2, 0); else { m.position.set(0, 0.75 + it.h / 2, 0.03); m.rotation.x = -0.07; } g.add(m);
      if (it.file) this.texture(it.file).then(t => { if (t) { m.material.map = t; m.material.color.set("#ffffff"); m.material.needsUpdate = true; this.changed(); } });
    } else if (it.file) this.model(it.file).then(src => {
      if (!src) { const k = missing(); k.scale.set(it.w, it.h, it.d); g.add(k); } else { const c = src.clone(true), z = src.userData.size; c.scale.setScalar(it.h / (z.y || 1)); g.add(c); } this.changed();
    }); else { const k = missing(); k.scale.set(it.w, it.h, it.d); g.add(k); }
  }
}
