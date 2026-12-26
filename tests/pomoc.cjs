/* Spoločné veci pre testy, ktoré potrebujú databázu. Beží proti LOKÁLNEJ Supabase v Dockeri, nikdy nie proti živej.
     mkdir ../supa && cd ../supa && npm i supabase @supabase/supabase-js@2.49.4 && npx supabase init && npx supabase start
     SUPA_DIR=../supa node tests/spolocna-sala.cjs
   Testy databázu vždy vymažú a naplnia vymyslenými hosťami. */
const http = require("node:http"), fs = require("node:fs"), path = require("node:path"), { execFileSync, spawn } = require("node:child_process");
const ROOT = path.resolve(__dirname, ".."), DIR = path.resolve(process.env.SUPA_DIR || path.join(ROOT, "../supa"));
const cfg = Object.fromEntries(execFileSync("npx", ["supabase", "status", "-o", "env"], { cwd: DIR, stdio: ["ignore", "pipe", "ignore"] }).toString().split("\n").map(l => l.match(/^(\w+)="?([^"]*)"?$/)).filter(Boolean).map(m => [m[1], m[2]]));
if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(cfg.API_URL || "")) throw new Error("Testy smú bežať len proti lokálnej Supabase.");
const MAIL = "spolocny@priklad.invalid", PASS = "vymyslene-heslo-do-testov", { createClient } = require(path.join(DIR, "node_modules/@supabase/supabase-js"));
const admin = createClient(cfg.API_URL, cfg.SERVICE_ROLE_KEY, { auth: { persistSession: false } });
const sql = (q, file) => execFileSync("psql", [cfg.DB_URL, "-v", "ON_ERROR_STOP=1", "-qAt", ...(file ? ["-f", file] : ["-c", q])], { stdio: ["ignore", "pipe", "pipe"] }).toString().trim();
let ok = 0, bad = 0;
const is = (c, name, extra = "") => { if (c) ok++; else { bad++; console.log(`  ✗ ${name} ${typeof extra === "string" ? extra : JSON.stringify(extra)}`); } return !!c; };
const end = () => { console.log(`${ok} v poriadku, ${bad} chýb`); process.exitCode = bad ? 1 : 0; };
/* čistá databáza so súbormi v poradí, v akom ich spúšťa používateľ */
async function databaza(files = ["schema", "unlock", "history", "storage"]) {
  sql(`do $$ begin execute (select coalesce(string_agg(format('drop table if exists public.%I cascade', tablename), ';'), 'select 1') from pg_tables where schemaname = 'public'); end $$`);
  for (const f of files) sql(null, path.join(ROOT, "supabase", f + ".sql"));
  const { data } = await admin.auth.admin.listUsers(); if (!data.users.some(u => u.email === MAIL)) await admin.auth.admin.createUser({ email: MAIL, password: PASS, email_confirm: true });
  sql("notify pgrst, 'reload schema'"); await new Promise(r => setTimeout(r, 400));
}
const prihlas = async () => { const c = createClient(cfg.API_URL, cfg.ANON_KEY, { auth: { persistSession: false } }), { data, error } = await c.auth.signInWithPassword({ email: MAIL, password: PASS }); if (error) throw error; return { c, session: data.session }; };
const MIME = { ".html": "text/html; charset=utf-8", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".webp": "image/webp", ".png": "image/png", ".webmanifest": "application/json" };
/* jeden server so stránkou; lock-config.js nahradí adresou lokálnej Supabase */
function web(fnUrl, port = 0) {
  return new Promise(res => { const s = http.createServer((q, r) => {
    const p = decodeURIComponent(new URL(q.url, "http://x").pathname);
    if (p === "/js/lock-config.js") { r.writeHead(200, { "content-type": "text/javascript" }); return r.end(`window.LOCK=${JSON.stringify({ url: cfg.API_URL, key: cfg.ANON_KEY, ...(fnUrl ? { fn: fnUrl } : {}) })}`); }
    const f = path.join(ROOT, p.replace(/\/$/, "/index.html")); if (!f.startsWith(ROOT) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); return r.end(); } r.writeHead(200, { "content-type": MIME[path.extname(f)] || "application/octet-stream" }); fs.createReadStream(f).pipe(r);
  }).listen(port, "127.0.0.1", () => res({ s, BASE: `http://127.0.0.1:${s.address().port}/`, close: () => { s.close(); s.closeAllConnections(); } })); });
}
const UMD = path.join(DIR, "node_modules/@supabase/supabase-js/dist/umd/supabase.js");
/* povolené je len 127.0.0.1; knižnica supabase-js sa podáva z disku a jej kontrolný súčet overí prehliadač */
async function strazca(ctx, cudzie = []) { await ctx.route(u => !["127.0.0.1", "localhost"].includes(u.hostname), r => { const u = r.request().url(); if (/supabase-js@2\.49\.4/.test(u)) return r.fulfill({ path: UMD, contentType: "text/javascript", headers: { "access-control-allow-origin": "*" } }); cudzie.push(u); return r.abort(); }); return cudzie; }
const odomkni = (ctx, session, state) => ctx.addInitScript(([s, u, st]) => { if (localStorage.getItem("svadba-odomknute")) return; localStorage.setItem("svadba-odomknute", JSON.stringify({ cfg: u, nameA: "Adam", nameB: "Eva" })); localStorage.setItem("svadba-sb-auth", JSON.stringify(s)); localStorage.setItem("svadba-ja", "A"); if (st) localStorage.setItem("svadba-planovac-v1", st); }, [session, cfg.API_URL, state ? JSON.stringify(state) : null]);
/* čaká, kým podmienka neplatí */
async function kym(f, ms = 9000) { const t = Date.now(); while (Date.now() - t < ms) { if (await f()) return true; await new Promise(r => setTimeout(r, 200)); } return false; }
module.exports = { kym, ROOT, DIR, cfg, admin, sql, is, end, databaza, prihlas, web, strazca, odomkni, spawn, fs, path, chromium: require("playwright").chromium, GL: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"], wait: ms => new Promise(r => setTimeout(r, ms)) };
