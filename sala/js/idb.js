/* Veľké súbory (skeny, obrázky, modely) v IndexedDB. Zostávajú len v tomto prehliadači. */
export class Files {
  constructor(name = "svadba-sala") { this.name = name; this.db = null; }
  open() {
    return this.db ||= new Promise((ok, bad) => {
      const r = indexedDB.open(this.name, 1);
      r.onupgradeneeded = () => r.result.createObjectStore("files", { keyPath: "id" });
      r.onsuccess = () => ok(r.result); r.onerror = () => { this.db = null; bad(r.error); }; r.onblocked = () => bad(new Error("blocked"));
    });
  }
  async tx(mode, fn) {
    const db = await this.open();
    return new Promise((ok, bad) => { const t = db.transaction("files", mode), r = fn(t.objectStore("files")); t.oncomplete = () => ok(r?.result); t.onerror = t.onabort = () => bad(t.error || new Error("Uloženie súboru zlyhalo.")); });
  }
  async put(f) { // { id, name, type, blob }
    try { await this.tx("readwrite", s => s.put({ ...f, at: Date.now() })); }
    catch (e) { throw new Error(e?.name === "QuotaExceededError" ? "V prehliadači nie je dosť miesta na uloženie súboru. Uvoľnite miesto alebo použite menší sken." : "Súbor sa nepodarilo uložiť do prehliadača (možno súkromné okno)."); }
  }
  get(id) { return this.tx("readonly", s => s.get(id)); }
  drop(ids) { return this.tx("readwrite", s => { ids.forEach(id => s.delete(id)); }).catch(() => { }); }
  /* zmaže súbory, ktoré už nikto nepoužíva; čerstvé (do hodiny) nechá, môžu patriť otvorenej karte */
  async prune(keep) {
    const all = await this.tx("readonly", s => s.getAllKeys()), old = [];
    for (const id of all) if (!keep.has(id)) { const f = await this.get(id); if (f && Date.now() - f.at > 36e5) old.push(id); }
    if (old.length) await this.tx("readwrite", s => { old.forEach(id => s.delete(id)); });
    return old.length;
  }
}
