/* Jeden spoločný riadok v tabuľke „planner“ (rozloženie sály, nastavenia pre hostí). Rovnaký princíp ako synchronizácia
   plánovača v js/app.js: zápis prejde len vtedy, keď sa version nezmenila; inak sa novší stav stiahne a zlúči po položkách. */
const LIB = "https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.49.4/dist/umd/supabase.js", SRI = "sha384-rwykjmWNwVxboyFmvK9OXN0wj9hnMHA2aAHtits54DuACyCq0M2PrSNxhRb+hvXT";
const clone = o => o === undefined ? undefined : JSON.parse(JSON.stringify(o));
/* rovnosť bez ohľadu na poradie kľúčov (databáza si ich v jsonb preusporiada) */
export function same(a, b) {
  if (a === b) return true; if (!a || !b || typeof a !== "object" || typeof b !== "object" || Array.isArray(a) !== Array.isArray(b)) return false;
  const k = Object.keys(a).filter(x => a[x] !== undefined), l = Object.keys(b).filter(x => b[x] !== undefined);
  return k.length === l.length && k.every(x => Object.hasOwn(b, x) && same(a[x], b[x]));
}
const isObj = o => o !== null && typeof o === "object" && !Array.isArray(o), isList = a => Array.isArray(a) && a.every(x => isObj(x) && typeof x.id === "string");
/* 3-cestné zlúčenie: b = posledný spoločný stav, l = tu, r = v databáze. Pri tej istej hodnote platí zmena odtiaľto, clash() sa o tom dozvie.
   whole(cesta) = tento objekt sa berie vždy celý (napr. steny a dvere patria k sebe). */
export function merge3(b, l, r, { clash, whole } = {}, path = "") {
  if (same(l, b)) return clone(r); if (same(r, b) || same(l, r)) return clone(l);
  if (!whole?.(path) && isObj(l) && isObj(r)) { const o = {}; for (const k of new Set([...Object.keys(r), ...Object.keys(l)])) { const v = merge3(isObj(b) ? b[k] : undefined, l[k], r[k], { clash, whole }, path ? `${path}.${k}` : k); if (v !== undefined) o[k] = v; } return o; }
  if (!whole?.(path) && isList(l) && isList(r)) {
    const by = a => new Map((isList(a) ? a : []).map(x => [x.id, x])), B = by(b), L = by(l), R = by(r), out = [];
    for (const it of r) { if (L.has(it.id)) out.push(merge3(B.get(it.id), L.get(it.id), it, { clash, whole }, `${path}.${it.id}`)); else if (!B.has(it.id) || !same(it, B.get(it.id))) out.push(clone(it)); }
    for (const it of l) if (!R.has(it.id) && (!B.has(it.id) || !same(it, B.get(it.id)))) out.push(clone(it)); return out;
  }
  clash?.(path, l, r); return clone(l);
}
let lib = null;
const loadLib = () => window.supabase ? Promise.resolve() : lib ||= new Promise((ok, bad) => { const s = document.createElement("script"); s.src = LIB; s.integrity = SRI; s.crossOrigin = "anonymous"; s.onload = ok; s.onerror = () => { lib = null; s.remove(); bad(new Error("knižnica")); }; document.head.append(s); });
/* Pripojenie s prihlásením, ktoré už zariadenie má z plánovača. null = zamknuté alebo bez nastavenia. */
export async function pripoj() {
  const cfg = window.LOCK || {}; let st = null; if (!cfg.url || !cfg.key) return null;
  for (const s of [localStorage, sessionStorage]) try { const u = JSON.parse(s.getItem("svadba-odomknute")); if (u?.cfg === cfg.url && s.getItem("svadba-sb-auth")) { st = s; break; } } catch (e) { }
  if (!st) return null; await loadLib();
  const c = window.supabase.createClient(cfg.url, cfg.key, { auth: { persistSession: true, storageKey: "svadba-sb-auth", storage: st } }), { data, error } = await c.auth.getSession();
  if (error) throw error; return data.session ? c : null;
}
export class Riadok {
  /* get() = súčasný stav tu; apply(stav, info) = prevezmi zlúčený stav; status(text kód); opt = nastavenie merge3 */
  constructor({ client, id, get, apply, status = () => { }, opt = {}, storage = localStorage }) { Object.assign(this, { client, id, get, apply, status, opt, storage, version: 0, base: null, timer: null, busy: false, dirty: false, hold: () => false }); this.key = `svadba-riadok-${id}`; }
  loadBase() { try { const b = JSON.parse(this.storage.getItem(this.key)); if (b?.data) { this.version = b.version; this.base = b.data; return true; } } catch (e) { } return false; }
  setBase(v, data) { this.version = v; this.base = clone(data); try { this.storage.setItem(this.key, JSON.stringify({ version: v, data })); } catch (e) { } }
  async read() { const { data, error } = await this.client.from("planner").select("data, version, updated_at").eq("id", this.id).maybeSingle(); if (error) throw error; return data; }
  /* prvé uloženie alebo vedomé nahradenie toho, čo v databáze je */
  async publish(data) {
    const row = await this.read(), v = (row?.version || 0) + 1, at = new Date().toISOString();
    const q = row ? this.client.from("planner").update({ data, version: v, updated_at: at }).eq("id", this.id).eq("version", row.version) : this.client.from("planner").insert({ id: this.id, data, version: 1 });
    const { data: rows, error } = await q.select("version"); if (error) throw error; if (!rows.length) throw new Error("Partner práve ukladal, skúste znova."); this.setBase(v, data); this.status("ok"); return row;
  }
  listen() {
    if (this.on) return; this.on = true;
    const dobeh = () => { if (!this.busy && !this.dirty) this.pull(); }; // čo pribudlo, kým sa spojenie otváralo alebo bolo prerušené
    this.ch = this.client.channel("riadok-" + this.id).on("postgres_changes", { event: "*", schema: "public", table: "planner", filter: `id=eq.${this.id}` }, p => { if (p.new?.version !== this.version && !this.busy) this.pull(); })
      .on("system", {}, p => { if (p?.status === "ok") dobeh(); }).subscribe(s => { if (s === "SUBSCRIBED") dobeh(); });
    this.vis = () => { if (document.visibilityState === "visible") this.pull(); }; this.net = () => { this.dirty ? this.push() : this.pull(); }; document.addEventListener("visibilitychange", this.vis); window.addEventListener("online", this.net);
  }
  stop() { clearTimeout(this.timer); this.dead = true; if (this.on) { document.removeEventListener("visibilitychange", this.vis); window.removeEventListener("online", this.net); this.client.removeChannel(this.ch); } }
  changed(ms = 700) { if (this.dead) return; if (same(this.get(), this.base)) return; this.dirty = true; this.status("saving"); clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), ms); }
  async push() {
    if (this.busy || !this.dirty || this.dead) return; this.busy = true; this.dirty = false; const data = clone(this.get());
    try {
      const { data: rows, error } = await this.client.from("planner").update({ data, version: this.version + 1, updated_at: new Date().toISOString() }).eq("id", this.id).eq("version", this.version).select("version");
      if (error) throw error; if (rows.length) { this.setBase(rows[0].version, data); if (!this.dirty) this.status("ok"); } else await this.pull(true);
    } catch (e) { this.dirty = true; this.status("offline"); clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 15000); }
    finally { this.busy = false; if (this.dirty && !this.dead) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 400); } }
  }
  async pull(inPush) {
    if (this.dead) return; if (this.hold()) { clearTimeout(this.wait); this.wait = setTimeout(() => this.pull(), 800); return; } let row; // nerušiť ťahanie
    try { row = await this.read(); } catch (e) { if (inPush) throw e; return this.status("offline"); } if (!row) { if (inPush) { this.status("gone"); this.stop(); } return; } if (row.version === this.version && !inPush) return;
    const mine = this.get(), hit = [], out = this.base ? merge3(this.base, mine, row.data, { ...this.opt, clash: p => hit.push(p) }) : row.data;
    this.setBase(row.version, row.data); if (!same(out, mine)) this.apply(out, { clash: hit }); else if (hit.length) this.apply(null, { clash: hit });
    if (!same(this.get(), row.data)) { this.dirty = true; this.status("saving"); if (!inPush) { clearTimeout(this.timer); this.timer = setTimeout(() => this.push(), 200); } } else { this.dirty = false; this.status("ok"); }
  }
}
