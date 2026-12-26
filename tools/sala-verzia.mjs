/* Prepíše v sala.html zoznam súborov 3D sály s ?v=N (import mapa + modulepreload), aby fungoval offline režim v sw.js.
   Spustite po každej zmene v priečinku sala/:  node tools/sala-verzia.mjs        (zvýši N)
                                              node tools/sala-verzia.mjs --keep (N nechá)
   Nie je to build: súbory sa nijako nemenia, len sa vypíšu ich adresy. */
import { readFileSync, writeFileSync, readdirSync } from "node:fs";
const root = new URL("../", import.meta.url), file = new URL("sala.html", root), html = readFileSync(file, "utf8"), keep = process.argv.includes("--keep");
const cur = Number((html.match(/sala\/sala\.css\?v=(\d+)/) || [])[1] || 0), N = keep && cur ? cur : cur + 1, q = `?v=${N}`;
// knižnice majú vlastné číslo, mení sa len pri ich výmene
const LIB = "?v=1", own = readdirSync(new URL("sala/js/", root)).filter(f => f.endsWith(".js")).sort().map(f => `sala/js/${f}`);
const V = "sala/vendor/three/", bare = { "three": `${V}three.module.min.js`, "three/addons/utils/BufferGeometryUtils.js": `${V}addons/utils/BufferGeometryUtils.js`, "three/addons/controls/OrbitControls.js": `${V}addons/controls/OrbitControls.js`, "three/addons/environments/RoomEnvironment.js": `${V}addons/environments/RoomEnvironment.js`, "three/addons/loaders/GLTFLoader.js": `${V}addons/loaders/GLTFLoader.js`, "three/addons/libs/meshopt_decoder.module.js": `${V}addons/libs/meshopt_decoder.module.js`, "three/addons/postprocessing/Pass.js": `${V}addons/postprocessing/Pass.js`, "@sparkjsdev/spark": "sala/vendor/spark/spark.module.min.js" };
const imports = {}; for (const [k, v] of Object.entries(bare)) imports[k] = `./${v}${LIB}`;
imports[`./${V}three.core.min.js`] = `./${V}three.core.min.js${LIB}`; imports[`./${V}addons/utils/BufferGeometryUtils.js`] = imports["three/addons/utils/BufferGeometryUtils.js"];
imports["./js/riadok.js"] = `./js/riadok.js${q}`;
for (const f of own) imports[`./${f}`] = `./${f}${q}`;
// splat knižnica (2,8 MB) a Pass.js sa načítajú až pri prvom splate, preto nie sú v modulepreload
const pre = [`${V}three.core.min.js${LIB}`, ...Object.entries(bare).filter(([k]) => !/spark|Pass/.test(k)).map(([, v]) => v + LIB), `js/riadok.js${q}`, ...own.map(f => f + q)];
const block = `<!-- verzie:začiatok (generuje node tools/sala-verzia.mjs) -->\n  <link rel="stylesheet" href="sala/sala.css${q}">\n  <link rel="preload" as="image" id="ikony" href="sala/ikony.webp${q}">\n  <script type="importmap">\n${JSON.stringify({ imports }, null, 2).replace(/^/gm, "  ")}\n  </script>\n${pre.map(u => `  <link rel="modulepreload" href="${u}">`).join("\n")}\n  <script type="module" src="sala/js/app.js${q}"></script>\n  <!-- verzie:koniec -->`;
writeFileSync(file, html.replace(/<!-- verzie:začiatok[\s\S]*?verzie:koniec -->/, () => block)); console.log(`sala.html: súbory 3D sály majú verziu ${N}`);
