/* Zloží funkciu „hostia“ pre Supabase do jedného súboru: pravidlá z js/hostia/jadro.js + server.ts → index.ts.
   Spustite po zmene niektorého z nich:  node tools/hostia-funkcia.mjs   (--check len porovná) */
import { readFileSync, writeFileSync } from "node:fs";
const R = new URL("../", import.meta.url), rd = f => readFileSync(new URL(f, R), "utf8"), out = "supabase/functions/hostia/index.ts";
const jadro = rd("js/hostia/jadro.js").replace(/^export /gm, ""), srv = rd("supabase/functions/hostia/server.ts"), imp = srv.match(/^import .*$/m)[0];
const txt = `// Svadba pre hostí (Supabase Edge Function „hostia“). Vygenerované: node tools/hostia-funkcia.mjs. Neupravujte ručne.\n// Nasadenie: Edge Functions → Deploy a new function → Via Editor, názov „hostia“, vložiť celý tento súbor, Verify JWT vypnuté.\n// SUPABASE_URL a SUPABASE_SERVICE_ROLE_KEY dodá Supabase sám.\n// @ts-nocheck\n${imp}\n\n${jadro}\n${srv.replace(imp, "").trimStart()}`;
if (process.argv.includes("--check")) { if (rd(out) !== txt) { console.log("index.ts nie je aktuálny, spustite node tools/hostia-funkcia.mjs"); process.exit(1); } } else { writeFileSync(new URL(out, R), txt); console.log(`${out}: ${Math.round(txt.length / 1024)} kB`); }
