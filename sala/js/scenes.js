/* Viac scén v jednom prehliadači. Každá scéna je samostatný projekt pod vlastným kľúčom, prvá používa základný kľúč.
   Zoznam drží len poradie a naposledy otvorenú scénu; názov a obsah sa čítajú priamo z projektu. */
import { uid, freshProject, cleanProject } from "./project.js";
const FILE = /"file":"([^"]+)"/g;
export class Scenes {
  constructor(storage, base) {
    this.storage = storage; this.base = base; this.load();
    if (!this.has(this.active)) this.active = this.ids.find(i => this.has(i)) || "1";
  }
  load() { let j = null; try { j = JSON.parse(this.storage?.getItem(this.base + "-sceny")); } catch (e) { } this.ids = [...new Set(["1", ...(Array.isArray(j?.ids) ? j.ids : [])])].filter(i => typeof i === "string" && /^\w{1,40}$/.test(i)).slice(0, 100); if (this.active == null) this.active = this.ids.includes(j?.active) ? j.active : "1"; }
  save() { try { this.storage?.setItem(this.base + "-sceny", JSON.stringify({ ids: this.ids, active: this.active })); return true; } catch (e) { return false; } }
  key(id = this.active) { return id === "1" ? this.base : `${this.base}-${id}`; }
  raw(id) { try { return this.storage?.getItem(this.key(id)) || null; } catch (e) { return null; } }
  has(id) { return !!this.raw(id); }
  use(id) { this.load(); if (!this.ids.includes(id)) this.ids.push(id); this.active = id; this.save(); return this.key(id); }
  /* nová scéna s hotovým projektom; vráti id, alebo vyhodí chybu, keď sa nezmestí */
  create(p = freshProject()) {
    this.load(); let id = "1"; if (this.has("1")) { id = uid("s"); }
    try { this.storage.setItem(this.key(id), JSON.stringify(p)); } catch (e) { throw new Error("V prehliadači nie je dosť miesta na ďalšiu scénu."); }
    if (!this.ids.includes(id)) this.ids.push(id); this.save(); return id;
  }
  remove(id) { this.load(); try { this.storage?.removeItem(this.key(id)); } catch (e) { } this.ids = this.ids.filter(i => i !== id); this.save(); }
  /* prehľad na úvodnú obrazovku, najnovšie prvé */
  list() {
    this.load(); const out = [];
    for (const id of this.ids) { const raw = this.raw(id); if (!raw) continue; try { const p = JSON.parse(raw), n = Array.isArray(p.items) ? p.items : []; out.push({ id, name: typeof p.name === "string" && p.name || "Sála", updated: +p.updated || 0, items: n.length, tables: n.filter(i => i && "seats" in i).length, scan: !!p.scan?.mesh, splat: !!p.scan?.splat }); } catch (e) { out.push({ id, name: "Poškodená scéna", updated: 0, items: 0, tables: 0, bad: true }); } }
    return out.sort((a, b) => b.updated - a.updated);
  }
  /* súbory všetkých scén (aj ich náhľady), aby sa pri upratovaní nezmazali */
  files() { this.load(); const s = new Set(); for (const id of this.ids) { const raw = this.raw(id); if (raw) { s.add("nahlad-" + id); for (const m of raw.matchAll(FILE)) s.add(m[1]); } let old = null; try { old = this.storage?.getItem(this.key(id) + "-poskodene"); } catch (e) { } if (old) for (const m of old.matchAll(FILE)) s.add(m[1]); } return s; }
  read(id) { const raw = this.raw(id); if (!raw) throw new Error("Scéna už neexistuje."); return cleanProject(JSON.parse(raw)); }
}
