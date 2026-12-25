/* Menovky v scéne: všetky texty v jednej textúre, kreslené naraz a vždy otočené ku kamere. */
import * as THREE from "three";
const FONT = '"Mulish", "Segoe UI", system-ui, sans-serif';
const VS = `attribute vec3 aPos; attribute vec4 aUv; attribute vec2 aSize; varying vec2 vUv; uniform float uK; uniform bool uOrtho; uniform float uFar;
void main(){ vec4 mv = modelViewMatrix * vec4(aPos,1.); float s = uOrtho ? 1. : clamp(-mv.z*0.11, 0.55, 2.2); mv.xy += position.xy * aSize * s * uK * ((uOrtho || -mv.z < uFar) ? 1. : 0.); if(!uOrtho) mv.z += 0.05; vUv = aUv.xy + (position.xy+0.5)*aUv.zw; gl_Position = projectionMatrix * mv; }`;
const FS = `uniform sampler2D uMap; varying vec2 vUv; void main(){ vec4 c = texture2D(uMap, vUv); if(c.a<0.02) discard; gl_FragColor = c; }`;
export class Labels {
  /* far: v 3D sa menovky vzdialenejšie ako toľko metrov neukážu */
  constructor(depthTest, order, far = 1e6) {
    this.cv = document.createElement("canvas"); this.cv.width = 2048; this.cv.height = 64; this.tex = null;
    this.mat = new THREE.ShaderMaterial({ vertexShader: VS, fragmentShader: FS, uniforms: { uMap: { value: null }, uK: { value: 1 }, uOrtho: { value: false }, uFar: { value: far } }, transparent: true, depthTest, depthWrite: false, toneMapped: false });
    this.mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.mat); this.mesh.frustumCulled = false; this.mesh.renderOrder = order; this.mesh.visible = false;
    this.mesh.onBeforeRender = (r, s, cam) => { this.mat.uniforms.uOrtho.value = !!cam.isOrthographicCamera; };
  }
  /* L: [{ text, sub, x, y, z, h (výška v m), bg, fg }] */
  set(L) {
    if (!L.length) { this.mesh.visible = false; this.list = []; return; }
    const PX = 44, cx = this.cv.getContext("2d"), pos = []; let x = 2, y = 2; const W = 2048, f1 = `700 25px ${FONT}`, f2 = `600 20px ${FONT}`;
    const m = L.map(l => { cx.font = l.sub ? f1 : `600 25px ${FONT}`; let w = cx.measureText(l.text).width; cx.font = f2; const sw = l.sub ? cx.measureText(l.sub).width + 10 : 0; return { l, tw: w, w: Math.min(W - 4, Math.ceil(w + sw + 26)) }; });
    m.forEach(o => { if (x + o.w > W) { x = 2; y += PX + 4; } o.x = x; o.y = y; x += o.w + 4; });
    const H = THREE.MathUtils.ceilPowerOfTwo(y + PX + 4); if (this.cv.height !== H) this.cv.height = H; else cx.clearRect(0, 0, W, H);
    m.forEach(({ l, x, y, w, tw }) => { cx.fillStyle = l.bg || "rgba(255,252,253,.94)"; cx.beginPath(); cx.roundRect(x + 1, y + 1, w - 2, PX - 2, 10); cx.fill(); if (l.line) { cx.strokeStyle = l.line; cx.lineWidth = 2; cx.stroke(); } cx.textBaseline = "middle"; cx.fillStyle = l.fg || "#33222b"; cx.font = l.sub ? f1 : `600 25px ${FONT}`; cx.fillText(l.text, x + 13, y + PX / 2 + 1); if (l.sub) { cx.font = f2; cx.globalAlpha = 0.72; cx.fillText(l.sub, x + 23 + tw, y + PX / 2 + 1); cx.globalAlpha = 1; } });
    this.tex?.dispose(); this.tex = new THREE.CanvasTexture(this.cv); this.tex.anisotropy = 4; this.mat.uniforms.uMap.value = this.tex;
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const P = [], U = [], S = []; m.forEach(({ l, x, y, w }) => { P.push(l.x, l.y, l.z); U.push(x / W, 1 - (y + PX) / H, w / W, PX / H); S.push(l.h * w / PX, l.h); });
    g.setAttribute("aPos", new THREE.InstancedBufferAttribute(new Float32Array(P), 3)); g.setAttribute("aUv", new THREE.InstancedBufferAttribute(new Float32Array(U), 4)); g.setAttribute("aSize", new THREE.InstancedBufferAttribute(new Float32Array(S), 2)); g.instanceCount = L.length;
    this.mesh.geometry.dispose(); this.mesh.geometry = g; this.mesh.visible = true; this.list = L;
  }
}
