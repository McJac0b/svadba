/* Malé pomôcky pre rozhranie: escapovanie, formátovanie, okno, hlásenie. */
export const $ = id => document.getElementById(id);
export const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
export const num = v => { const n = parseFloat(String(v ?? "").replace(/\s/g, "").replace(",", ".")); return isFinite(n) ? n : NaN; };
export const fmt = (v, d = 2) => (Math.round(v * 10 ** d) / 10 ** d).toFixed(d).replace(".", ",");
export const metre = v => v >= 1 ? `${fmt(v)} m` : `${Math.round(v * 100)} cm`;
export const plural = (n, one, few, many) => n === 1 ? one : n >= 2 && n <= 4 ? few : many;
let tt = null;
export function toast(msg, ms = 3200) { const t = $("toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(() => t.classList.remove("on"), ms); }
/* Okno. fields: [{ k, label, type, value, opts, hint, min, max }]; vráti hodnoty alebo null pri zrušení. */
export function ask({ title, text = "", html = "", fields = [], ok = "OK", danger = false, cancel = "Zrušiť" }) {
  return new Promise(done => {
    const back = $("modalBack"), m = $("modal"), prev = document.activeElement;
    m.innerHTML = `<form><h2 id="modalTitle">${esc(title)}</h2>${text ? `<p>${esc(text)}</p>` : ""}${html}<div class="s-fields">${fields.map(f => f.type === "check" ? `<label class="s-check"><input type="checkbox" name="${f.k}" ${f.value ? "checked" : ""}> <span>${esc(f.label)}</span></label>` : `<label><span>${esc(f.label)}</span>${f.type === "select" ? `<select class="input" name="${f.k}">${f.opts.map(([v, l]) => `<option value="${esc(v)}" ${v === f.value ? "selected" : ""}>${esc(l)}</option>`).join("")}</select>` : f.type === "area" ? `<textarea class="input" rows="4" name="${f.k}">${esc(f.value ?? "")}</textarea>` : f.type === "file" ? `<input class="input" type="file" name="${f.k}" accept="${esc(f.accept || "")}">` : `<input class="input" name="${f.k}" value="${esc(f.value ?? "")}" ${f.type === "num" ? 'inputmode="decimal"' : ""} ${f.list ? `list="${f.list}"` : ""} autocomplete="off">`}${f.hint ? `<small class="muted">${esc(f.hint)}</small>` : ""}</label>`).join("")}</div><p class="err" id="askErr" hidden></p>
      <div class="actions"><div class="r">${cancel ? `<button type="button" class="btn" data-x>${esc(cancel)}</button>` : ""}<button class="btn primary ${danger ? "s-danger" : ""}" type="submit">${esc(ok)}</button></div></div></form>`;
    back.classList.add("open"); const f = m.querySelector("form");
    const close = v => { back.classList.remove("open"); document.removeEventListener("keydown", key, true); back.onmousedown = null; m.innerHTML = ""; prev?.focus?.(); done(v); };
    const key = e => { if (e.key === "Escape") { e.stopPropagation(); close(null); } if (e.key === "Tab") { const L = [...m.querySelectorAll("button,input,select,textarea")]; const i = L.indexOf(document.activeElement); if (e.shiftKey && i <= 0) { e.preventDefault(); L.at(-1).focus(); } else if (!e.shiftKey && i === L.length - 1) { e.preventDefault(); L[0].focus(); } } };
    document.addEventListener("keydown", key, true); back.onmousedown = e => { if (e.target === back) close(null); }; m.querySelector("[data-x]")?.addEventListener("click", () => close(null));
    f.addEventListener("submit", e => { e.preventDefault(); const out = {}; for (const q of fields) { const el = f.elements[q.k]; if (q.type === "check") out[q.k] = el.checked; else if (q.type === "file") out[q.k] = el.files[0] || null; else if (q.type === "num") { const n = num(el.value); if (!isFinite(n) || (q.min != null && n < q.min) || (q.max != null && n > q.max)) { const er = m.querySelector("#askErr"); er.hidden = false; er.textContent = `${q.label}: zadajte číslo${q.min != null ? ` od ${String(q.min).replace(".", ",")}` : ""}${q.max != null ? ` do ${String(q.max).replace(".", ",")}` : ""}.`; el.focus(); return; } out[q.k] = n; } else out[q.k] = el.value.trim(); } close(out); });
    const first = m.querySelector("input:not([type=checkbox]),select,textarea") || m.querySelector("[type=submit]"); first.focus(); first.select?.();
  });
}
export const say = (title, text) => ask({ title, text, ok: "Rozumiem", cancel: "" });
export function busy(text) { const b = $("busy"); if (text) { b.querySelector("span").textContent = text; b.hidden = false; return new Promise(r => requestAnimationFrame(() => setTimeout(r, 0))); } b.hidden = true; }
/* iPhone a iPad nepoznajú prípony GLB, SPZ a PLY a súbory by zosiveli, preto tam výber neobmedzujem */
const IOS = /iP(hone|ad|od)/.test(navigator.userAgent) || /Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
export function pickFile(accept, many = false) { return new Promise(r => { const i = $("file"); i.value = ""; i.accept = IOS && !/^image/.test(accept) ? "" : accept; i.multiple = many; i.onchange = () => r(many ? [...i.files] : i.files[0] || null); i.oncancel = () => r(null); i.click(); }); }
/* stránka v Claude nesmie sťahovať sama, ukladá cez Claude, ktorý sa používateľa opýta */
export const inClaude = () => document.documentElement.dataset.host === "claude";
async function claudeSave(blob, name) {
  try { const d = await window.claude.use("downloads"); if (!d) throw {}; await d.save({ filename: name.replace(/\.sala$/, ".json"), data: blob }); toast("Súbor je uložený."); }
  catch (e) { toast(e?.code === "declined" ? "Súbor sa neuložil." : e?.code === "rate_limited" ? "Najprv potvrďte predošlé uloženie." : "Ukladanie tu nie je dostupné. Skúste to v prehliadači na claude.ai.", 6000); }
}
export function download(blob, name) { if (inClaude()) return claudeSave(blob, name); const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 4000); }
export const stamp = () => { const d = new Date(), p = n => String(n).padStart(2, "0"); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; };
const I = {
  table: '<circle cx="12" cy="12" r="5.5"/><circle cx="12" cy="3.2" r="1.4"/><circle cx="12" cy="20.8" r="1.4"/><circle cx="3.2" cy="12" r="1.4"/><circle cx="20.8" cy="12" r="1.4"/>',
  rect: '<rect x="4" y="8.5" width="16" height="7" rx="1"/><circle cx="8" cy="5" r="1.4"/><circle cx="16" cy="5" r="1.4"/><circle cx="8" cy="19" r="1.4"/><circle cx="16" cy="19" r="1.4"/>',
  head: '<rect x="3" y="10" width="18" height="6" rx="1"/><circle cx="6.5" cy="6.5" r="1.4"/><circle cx="12" cy="6.5" r="1.4"/><circle cx="17.5" cy="6.5" r="1.4"/>',
  gear: '<rect x="3" y="11" width="18" height="8" rx="1"/><path d="M6 11V7h5v4M14 11V5h3v6"/>',
  deco: '<circle cx="12" cy="9" r="2.4"/><path d="M12 6.6c-1.6-3.4 1.6-3.4 0 0M14.4 9c3.4-1.6 3.4 1.6 0 0M9.6 9c-3.4 1.6-3.4-1.6 0 0M12 11.4V21M12 17c2-3 5-3 5-3s0 4-5 4"/>',
  people: '<circle cx="9" cy="8" r="3"/><path d="M3 20c0-4 2.5-6 6-6s6 2 6 6"/><circle cx="17" cy="9" r="2.3"/><path d="M17 13.5c2.6 0 4 1.8 4 4.5"/>',
  room: '<path d="M4 20V5h16v15zM4 15h6v5M15 5v4"/>', check: '<path d="M4 12.5l5 5L20 6.5"/>', out: '<path d="M12 3v12M7.5 10.5L12 15l4.5-4.5M4 17v3h16v-3"/>',
  undo: '<path d="M8 5L4 9l4 4M4 9h9a6 6 0 010 12h-3"/>', redo: '<path d="M16 5l4 4-4 4M20 9h-9a6 6 0 000 12h3"/>', copy: '<rect x="8" y="8" width="12" height="12" rx="1.5"/><path d="M4 15V4h11"/>', trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>', lock: '<rect x="5" y="11" width="14" height="9" rx="1.5"/><path d="M8 11V8a4 4 0 018 0v3"/>', plus: '<path d="M12 5v14M5 12h14"/>', fit: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', ruler: '<path d="M3 16L16 3l5 5L8 21zM7 12l2 2M10 9l2 2M13 6l2 2"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', up: '<path d="M12 16V4M7 8.5L12 3.5l5 5M4 15v5h16v-5"/>', back: '<path d="M15 5l-7 7 7 7"/>', foto: '<path d="M4 8h3.5L9 5.5h6L16.5 8H20v11H4z"/><circle cx="12" cy="13" r="3.6"/>', wand: '<path d="M5 19L16 8M14 4v3M20 10h-3M18 5l-2 2M9 5v2M8 6h2"/>'
};
export const icon = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${I[k] || ""}</svg>`;
