/* Vytvorí hostia.html, stena.html, starejsi.html a pre-hosti.html aj so zoznamom súborov s ?v=N (kvôli offline režimu).
   Spustite po každej zmene v js/hostia/, css/hostia.css alebo v súboroch sály, ktoré stránka používa:
     node tools/hostia-verzia.mjs          (zvýši N)     --keep (N nechá) */
import { readFileSync, writeFileSync, readdirSync, existsSync } from "node:fs";
const root = new URL("../", import.meta.url), rd = f => readFileSync(new URL(f, root), "utf8"), cur = existsSync(new URL("hostia.html", root)) ? Number(rd("hostia.html").match(/hostia\.css\?v=(\d+)/)?.[1] || 0) : 0, N = process.argv.includes("--keep") && cur ? cur : cur + 1, q = `?v=${N}`, STYL = rd("index.html").match(/css\/style\.css\?v=\d+/)[0];
const T = "sala/vendor/three/", imports = { "three": `./${T}three.module.min.js?v=1`, [`./${T}three.core.min.js`]: `./${T}three.core.min.js?v=1`, "three/addons/utils/BufferGeometryUtils.js": `./${T}addons/utils/BufferGeometryUtils.js?v=1` };
const hostia = readdirSync(new URL("js/hostia/", root)).filter(f => f.endsWith(".js")).sort(), sala = ["autolayout", "catalog", "checks", "geom", "planner", "project", "scanmath"]; for (const f of [...hostia.map(f => `js/hostia/${f}`), "js/riadok.js", ...sala.map(f => `sala/js/${f}.js`)]) imports[`./${f}`] = `./${f}${q}`;
const PRE = { app: ["boot", "spolu", "app", "doma", "cesta", "mapa", "foto", "odkaz", "hra", "galeria", "vlna", "fronta"], stena: ["boot", "spolu", "stena", "hadaj", "vlna"], starejsi: ["boot", "spolu", "starejsi", "hadaj", "hra"], sprava: ["boot", "spolu", "sprava", "jadro", "galeria", "zip"] };
const ICON = `data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 64 64'%3E%3Ccircle cx='24' cy='34' r='14' fill='none' stroke='%23c4577f' stroke-width='5'/%3E%3Ccircle cx='40' cy='34' r='14' fill='none' stroke='%234f8fc0' stroke-width='5'/%3E%3C/svg%3E`;
for (const [subor, k, titul] of [["hostia.html", "app", "Naša svadba"], ["stena.html", "stena", "Živá stena"], ["starejsi.html", "starejsi", "Starejší"], ["pre-hosti.html", "sprava", "Pre hostí"]]) {
  const pre = [...PRE[k].map(f => `js/hostia/${f}.js${q}`), ...(k === "app" ? ["catalog", "geom", "project"].map(f => `sala/js/${f}.js${q}`) : [])];
  writeFileSync(new URL(subor, root), `<!DOCTYPE html>
<html lang="sk">
<head>
  <!-- vytvára node tools/hostia-verzia.mjs, neupravujte ručne -->
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${titul}</title>
  <meta name="robots" content="noindex, nofollow, noarchive">
  <meta name="referrer" content="no-referrer">
  <meta name="theme-color" content="${k === "stena" ? "#1d1019" : "#fbf2f5"}">
  <link rel="icon" href="${ICON}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600&family=Mulish:wght@400;500;600;700&display=swap" rel="stylesheet">
  <link rel="stylesheet" href="${STYL}">
  <link rel="stylesheet" href="css/hostia.css${q}">
  <script type="importmap">
${JSON.stringify({ imports }, null, 2).replace(/^/gm, "  ")}
  </script>
${pre.map(u => `  <link rel="modulepreload" href="${u}">`).join("\n")}
</head>
<body>
  <div id="hostia"></div>
  <noscript>Táto stránka potrebuje zapnutý JavaScript.</noscript>
  <script src="${rd("index.html").match(/js\/lock-config\.js\?v=\d+/)[0]}"></script>
  <script type="module">import { boot } from "./js/hostia/boot.js"; boot("${k}");</script>
</body>
</html>
`);
}
console.log(`stránky pre hostí: verzia ${N}`);
