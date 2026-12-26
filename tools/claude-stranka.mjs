/* Pripraví 3D sálu ako samostatnú stránku pre Claude (artifact): node tools/claude-stranka.mjs CIEĽOVÝ_PRIEČINOK
   Zdrojové súbory nemení. V Claude nie je plánovač ani service worker, súbory sa ukladajú cez Claude a pribudne rozpoznanie fotiek. */
import { readFileSync, writeFileSync, readdirSync, mkdirSync, copyFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
const root = new URL("../", import.meta.url).pathname, out = process.argv[2]; if (!out) throw new Error("Chýba cieľový priečinok."); if (existsSync(out) && readdirSync(out).length) throw new Error("Priečinok musí byť prázdny.");
const put = f => { mkdirSync(dirname(join(out, f)), { recursive: true }); copyFileSync(join(root, f), join(out, f)); }, js = d => readdirSync(join(root, d), { recursive: true }).filter(f => f.endsWith(".js")).forEach(f => put(join(d, f)));
js("sala/js"); js("sala/vendor"); put("js/riadok.js"); ["css/style.css", "sala/sala.css", "sala/ikony.webp"].forEach(put);
/* súbory GLB tam stránka nesmie čítať, ukážkový sken je preto zabalený v skripte */
mkdirSync(join(out, "sala/ukazka"), { recursive: true }); writeFileSync(join(out, "sala/ukazka/sken.js"), `export default "${readFileSync(join(root, "sala/ukazka/sken-ukazka.glb")).toString("base64")}";\n`);
/* fetch na blob: a data: adresy tam nie je povolený, preto ich obslúži priamo z pamäte (textúry skenov) */
const shim = `<script>
  document.documentElement.dataset.host = "claude";
  { const mem = new Map(), mk = URL.createObjectURL.bind(URL), rm = URL.revokeObjectURL.bind(URL), get = window.fetch.bind(window);
    URL.createObjectURL = o => { const u = mk(o); if (o instanceof Blob) mem.set(u, o); return u; };
    URL.revokeObjectURL = u => { mem.delete(u); rm(u); };
    window.fetch = async (q, o) => {
      const u = typeof q === "string" ? q : q && q.url || String(q);
      if (u.startsWith("blob:") && mem.has(u)) return new Response(mem.get(u));
      if (u.startsWith("data:")) { const i = u.indexOf(","), h = u.slice(5, i), b = /;base64/.test(h) ? Uint8Array.from(atob(u.slice(i + 1)), c => c.charCodeAt(0)) : new TextEncoder().encode(decodeURIComponent(u.slice(i + 1))); return new Response(b, { headers: { "content-type": h.split(";")[0] || "text/plain" } }); }
      if (u.endsWith("sken-ukazka.glb")) return new Response(Uint8Array.from(atob((await import(new URL("sala/ukazka/sken.js", document.baseURI).href)).default), c => c.charCodeAt(0)));
      return get(q, o);
    }; }
  </script>`;
let h = readFileSync(join(root, "sala.html"), "utf8").replace(", viewport-fit=cover", "").replace(/\?v=\d+/g, "").replace(/<title>[^<]*<\/title>/, `<title>3D sála</title>\n  <meta name="claude:search" content="Editor svadobnej sály v 3D po slovensky. Z fotky alebo skenu miestnosti vytvorí priestor, do ktorého sa kladú stoly, vybavenie, kvety, svetlá a vlastné predmety. Venue planner, floor plan, seating layout, 3D room builder. Svetlé ružové rozhranie s 3D pohľadom.">`).replace(/\s*<meta name="robots"[^>]*>/, "").replace("<!-- verzie:začiatok", () => shim + "\n  <!-- verzie:začiatok");
if (!h.includes('dataset.host = "claude"') || h.includes("?v=")) throw new Error("Šablóna sala.html sa zmenila."); writeFileSync(join(out, "index.html"), h); console.log("Hotovo:", out);
