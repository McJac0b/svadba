/* Zábery a odkazy čakajúce na odoslanie. Sú len v úložisku stránky v mobile, po potvrdení zo servera sa zmažú. Nikde sa neukazujú. */
import { volaj, UKAZKA, wait } from "./spolu.js";
const DB = UKAZKA ? "svadba-hostia-ukazka" : "svadba-hostia"; let db = null, pamat = [], bezi = null, zivi = new Set(), pauza = 4000, casovac = 0;
const req = r => new Promise((a, b) => { r.onsuccess = () => a(r.result); r.onerror = () => b(r.error); });
async function sklad(mode) { db ??= await new Promise((a, b) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore("cakaju", { keyPath: "id" }); r.onsuccess = () => a(r.result); r.onerror = () => b(r.error); r.onblocked = () => b(new Error("blocked")); }); return db.transaction("cakaju", mode).objectStore("cakaju"); }
export const uuid = () => crypto.randomUUID?.() || "10000000-1000-4000-8000-100000000000".replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
export async function vsetky() { let L = []; try { L = await req((await sklad("readonly")).getAll()); } catch (e) { } return [...L, ...pamat].sort((a, b) => a.cas - b.cas); }
export async function pocty(s) { const L = (await vsetky()).filter(z => z.s === s); return { foto: L.filter(z => z.druh === "foto").length, odkazy: L.filter(z => z.druh !== "foto").length }; }
const zmaz = async id => { pamat = pamat.filter(z => z.id !== id); try { await req((await sklad("readwrite")).delete(id)); } catch (e) { } };
/* b, n = už prečítané súbory; s nimi a s commit() sa zápis stihne aj vtedy, keď sa stránka práve zatvára. Čaká sa na celý zápis, plné úložisko ho zruší až na konci.
   Vráti true, ak je záber bezpečne uložený v mobile; false = drží sa len v pamäti otvorenej stránky */
export async function pridaj({ blob, nahlad, b, n, ...z }) {
  const v = { ...z, id: uuid(), cas: Date.now(), typ: blob?.type || "", b: b || (blob ? await blob.arrayBuffer() : null), n: n || (nahlad ? await nahlad.arrayBuffer() : null) }; let ok = true;
  try { const S = await sklad("readwrite"), t = S.transaction, p = new Promise((a, b) => { t.oncomplete = a; t.onabort = () => b(t.error); }); S.put(v); t.commit?.(); await p; navigator.storage?.persist?.().catch(() => { }); } catch (e) { pamat.push(v); ok = false; } pauza = 4000; setTimeout(posli, 0); return ok;
}
export const sleduj = f => { zivi.add(f); return () => zivi.delete(f); };
const povedz = x => zivi.forEach(f => f(x));
/* odosiela po jednom; pri výpadku skúša znova s rastúcou prestávkou */
export function posli() {
  return bezi ??= (async () => {
    clearTimeout(casovac); let znova = false;
    for (const z of await vsetky()) {
      const r = await volaj("zaber", { s: z.s, id: z.id, druh: z.druh, pre: z.pre, uloha: z.uloha, text: z.text, trvanie: z.trvanie, vek: Math.max(0, Math.round((Date.now() - z.cas) / 1000)) }, z.b ? { subor: new Blob([z.b], { type: z.typ }), nahlad: z.n ? new Blob([z.n], { type: "image/jpeg" }) : null } : {});
      if (r.ulozene) { await zmaz(z.id); pauza = 4000; povedz({ stav: r.stav, druh: z.druh, s: z.s }); }
      else if (["plno", "koniec", "zle", "subor", "id"].includes(r.chyba)) { await zmaz(z.id); povedz({ odmietnute: r.chyba, druh: z.druh, s: z.s }); }
      else { znova = true; if (r.chyba !== "relacia" && r.chyba !== "skoro") break; }
      await wait(30);
    }
    if (znova) { casovac = setTimeout(posli, pauza); pauza = Math.min(pauza * 1.7, 60000); } povedz({ koniec: true });
  })().catch(e => console.error(e)).finally(() => { bezi = null; });
}
addEventListener("online", () => { pauza = 4000; posli(); }); document.addEventListener("visibilitychange", () => { if (!document.hidden) posli(); });
