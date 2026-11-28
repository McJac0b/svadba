// Upozornenia na telefón (Supabase Edge Function „notify“).
// Režimy (POST JSON { mode }):
//   cron   – každú hodinu z pg_cron (hlavička x-cron-secret). O 8:00 miestneho času zariadenia pošle v pondelok
//            súhrn týždňa a každý deň platby, ktoré sú o 3 dni. Pri každom spustení aj zmeny od partnera.
//   change – plánovač po uložení zmien (prihlásený používateľ): zmeny od partnera, najviac raz za hodinu.
//   test   – skúšobné upozornenie na jedno zariadenie (prihlásený používateľ, { endpoint }).
// Tajné premenné: VAPID_PUBLIC, VAPID_PRIVATE, CRON_SECRET. SUPABASE_URL a SUPABASE_SERVICE_ROLE_KEY dodá Supabase.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const APP = "https://mcjac0b.github.io/svadba/";
const ORIGINS = ["https://mcjac0b.github.io", "http://localhost:8765"];
const env = (k: string) => Deno.env.get(k) ?? "";
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

// ---------- Web Push: šifrovanie aes128gcm (RFC 8291) a podpis VAPID (RFC 8292), len WebCrypto ----------
const te = new TextEncoder();
const b64uEnc = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const b64uDec = (s: string) => Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((s.length + 3) % 4)), (c) => c.charCodeAt(0));
const cat = (...a: Uint8Array[]) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
async function hkdf(salt: Uint8Array, ikm: Uint8Array, info: Uint8Array, len: number) {
  const k = await crypto.subtle.importKey("raw", ikm, "HKDF", false, ["deriveBits"]);
  return new Uint8Array(await crypto.subtle.deriveBits({ name: "HKDF", hash: "SHA-256", salt, info }, k, len * 8));
}
let vapidKey: CryptoKey | null = null;
async function vapidHeader(endpoint: string) {
  const pub = b64uDec(env("VAPID_PUBLIC"));
  if (!vapidKey) {
    vapidKey = await crypto.subtle.importKey("jwk", { kty: "EC", crv: "P-256", x: b64uEnc(pub.slice(1, 33)), y: b64uEnc(pub.slice(33, 65)), d: env("VAPID_PRIVATE"), ext: true },
      { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"]);
  }
  const head = b64uEnc(te.encode(JSON.stringify({ typ: "JWT", alg: "ES256" })));
  const claims = b64uEnc(te.encode(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: APP })));
  const sig = new Uint8Array(await crypto.subtle.sign({ name: "ECDSA", hash: "SHA-256" }, vapidKey, te.encode(`${head}.${claims}`)));
  return `vapid t=${head}.${claims}.${b64uEnc(sig)}, k=${env("VAPID_PUBLIC")}`;
}
async function encrypt(p256dh: string, authSecret: string, payload: string) {
  const ua = b64uDec(p256dh), auth = b64uDec(authSecret);
  const eph = await crypto.subtle.generateKey({ name: "ECDH", namedCurve: "P-256" }, true, ["deriveBits"]) as CryptoKeyPair;
  const asPub = new Uint8Array(await crypto.subtle.exportKey("raw", eph.publicKey));
  const uaKey = await crypto.subtle.importKey("raw", ua, { name: "ECDH", namedCurve: "P-256" }, false, []);
  const shared = new Uint8Array(await crypto.subtle.deriveBits({ name: "ECDH", public: uaKey }, eph.privateKey, 256));
  const ikm = await hkdf(auth, shared, cat(te.encode("WebPush: info\0"), ua, asPub), 32);
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const cek = await hkdf(salt, ikm, te.encode("Content-Encoding: aes128gcm\0"), 16);
  const nonce = await hkdf(salt, ikm, te.encode("Content-Encoding: nonce\0"), 12);
  const key = await crypto.subtle.importKey("raw", cek, "AES-GCM", false, ["encrypt"]);
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv: nonce }, key, cat(te.encode(payload), new Uint8Array([2]))));
  return cat(salt, new Uint8Array([0, 0, 16, 0]), new Uint8Array([asPub.length]), asPub, ct);
}
type Sub = { endpoint: string; p256dh: string; auth: string; who: string; tz: string | null; hour: number | null; prefs: Record<string, boolean> | null;
  last_daily: string | null; last_change_at: number | null; last_change_sent: string | null; last_rsvp_at: string | null; created_at: string };
type Msg = { title: string; body: string; url: string; tag: string };
// vráti false, ak zariadenie už odber nemá (vtedy sa zmaže)
async function send(sub: Sub, msg: Msg) {
  const res = await fetch(sub.endpoint, {
    method: "POST",
    headers: { Authorization: await vapidHeader(sub.endpoint), "Content-Encoding": "aes128gcm", "Content-Type": "application/octet-stream", TTL: "86400", Urgency: "normal" },
    body: await encrypt(sub.p256dh, sub.auth, JSON.stringify(msg)),
  });
  if (res.status === 404 || res.status === 410) { await admin.from("push_subs").delete().eq("endpoint", sub.endpoint); return false; }
  if (!res.ok) console.error("push", res.status, await res.text());
  return true;
}

// ---------- obsah upozornení ----------
type Data = { settings?: Record<string, unknown>; tasks?: Record<string, unknown>[]; budget?: Record<string, unknown>[]; log?: { by: string; at: number; act: string; col: string }[] };
const num = (v: unknown) => { const n = parseFloat(String(v ?? "").replace(/\s/g, "").replace(",", ".")); return isFinite(n) ? n : 0; };
const isoUTC = (y: number, m: number, d: number) => new Date(Date.UTC(y, m, d)).toISOString().slice(0, 10);
const addDays = (iso: string, n: number) => { const [y, m, d] = iso.split("-").map(Number); return isoUTC(y, m - 1, d + n); };
const fmt = (iso: string) => { const [, m, d] = iso.split("-").map(Number); return `${d}. ${m}.`; };
const WD = ["po", "ut", "st", "št", "pi", "so", "ne"];
const wdOf = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7; };
const eurF = new Intl.NumberFormat("sk-SK", { style: "currency", currency: "EUR", maximumFractionDigits: 0 });
const eur = (n: number) => eurF.format(Math.round(n));
const plural = (n: number, one: string, few: string, many: string) => n === 1 ? one : n >= 2 && n <= 4 ? few : many;
const PH: Record<string, { m?: number; d?: number }> = { p12: { m: -12 }, p9: { m: -9 }, p6: { m: -6 }, p3: { m: -3 }, p1: { m: -1 }, m: { d: -7 }, w: { d: -1 }, d: { d: 0 }, po: { d: 60 } };
function effDue(t: Record<string, unknown>, wedding: string) {
  if (/^\d{4}-\d{2}-\d{2}$/.test(String(t.due || ""))) return String(t.due);
  const p = PH[String(t.phase)];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(wedding) || !p) return "";
  const [y, m, d] = wedding.split("-").map(Number);
  return p.m !== undefined ? isoUTC(y, m - 1 + p.m, d) : isoUTC(y, m - 1, d + (p.d as number));
}
const leftOf = (e: Record<string, unknown>) => Math.max(0, (num(e.actual) > 0 ? num(e.actual) : num(e.planned)) - num(e.paid));
// miestny dátum, hodina a deň v týždni (po = 0) v časovom pásme zariadenia
function local(now: Date, tz: string) {
  let parts: Record<string, string>;
  try { parts = Object.fromEntries(new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", hourCycle: "h23" }).formatToParts(now).map((p) => [p.type, p.value])); }
  catch { return local(now, "Europe/Bratislava"); }
  const date = `${parts.year}-${parts.month}-${parts.day}`;
  return { date, hour: Number(parts.hour), wd: wdOf(date) };
}
function weekly(S: Data, who: string, today: string): Msg | null {
  const mon = addDays(today, -wdOf(today)), sun = addDays(mon, 6), wedding = String(S.settings?.date || "");
  const mine = (S.tasks || []).filter((t) => !t.done && [who, "AB", "", undefined].includes(t.owner as string)).map((t) => ({ t, d: effDue(t, wedding) })).filter((x) => x.d);
  const week = mine.filter((x) => x.d >= mon && x.d <= sun).sort((a, b) => a.d.localeCompare(b.d)), late = mine.filter((x) => x.d < mon);
  const pays = (S.budget || []).filter((e) => leftOf(e) > 0 && String(e.due || "") >= mon && String(e.due || "") <= sun);
  if (!week.length && !late.length && !pays.length) return null;
  const parts: string[] = [];
  if (week.length) parts.push(`${week.length} ${plural(week.length, "úloha", "úlohy", "úloh")}: ${week.slice(0, 3).map((x) => x.t.title).join(", ")}${week.length > 3 ? ` a ${week.length - 3} ${plural(week.length - 3, "ďalšia", "ďalšie", "ďalších")}` : ""}`);
  if (late.length) parts.push(`${late.length} po termíne`);
  pays.forEach((e) => parts.push(`Platba: ${e.name} ${eur(leftOf(e))} (${WD[wdOf(String(e.due))]} ${fmt(String(e.due))})`));
  return { title: `Tento týždeň (${fmt(mon)} – ${fmt(sun)})`, body: parts.join(" · "), url: APP + "#prehlad", tag: "weekly" };
}
function payments(S: Data, today: string): Msg | null {
  const day = addDays(today, 3);
  const pays = (S.budget || []).filter((e) => leftOf(e) > 0 && e.due === day);
  if (!pays.length) return null;
  return { title: `Platba o 3 dni (${WD[wdOf(day)]} ${fmt(day)})`, body: pays.map((e) => `${e.name}${e.vendor ? ` – ${e.vendor}` : ""}, ${eur(leftOf(e))}`).join("; "), url: APP + "#rozpocet", tag: "pay-" + day };
}
const VERB: Record<string, string> = { add: "pridal", edit: "upravil", done: "dokončil", undone: "znovu otvoril", del: "zmazal" };
const NOUN: Record<string, string[]> = { tasks: ["úlohu", "úlohy", "úloh"], guests: ["pozvánku", "pozvánky", "pozvánok"], budget: ["položku rozpočtu", "položky rozpočtu", "položiek rozpočtu"], offers: ["ponuku", "ponuky", "ponúk"], timeline: ["bod programu", "body programu", "bodov programu"], notes: ["poznámku", "poznámky", "poznámok"], tables: ["tabuľku", "tabuľky", "tabuliek"], seatTables: ["stôl", "stoly", "stolov"] };
function changes(S: Data, entries: { act: string; col: string }[], partner: string): Msg {
  const name = String((partner === "A" ? S.settings?.nameA : S.settings?.nameB) || (partner === "A" ? "Ženích" : "Nevesta"));
  const counts = new Map<string, number>();
  entries.forEach((l) => counts.set(`${l.act}|${l.col}`, (counts.get(`${l.act}|${l.col}`) || 0) + 1));
  const what = [...counts].map(([k, n]) => { const [act, col] = k.split("|"); const nn = NOUN[col] || ["položku", "položky", "položiek"]; return `${VERB[act] || "upravil"}${partner === "B" ? "a" : ""} ${n} ${plural(n, nn[0], nn[1], nn[2])}`; });
  return { title: "Zmeny v plánovači", body: `${name} ${what.join(", ")}.`, url: APP + "#prehlad", tag: "changes" };
}

// ---------- spracovanie ----------
async function run(mode: "cron" | "change", now: Date) {
  const [{ data: row }, { data: subs }, { data: answers }, { data: invites }] = await Promise.all([
    admin.from("planner").select("data").eq("id", "main").maybeSingle(),
    admin.from("push_subs").select("*"),
    admin.from("rsvp_answers").select("token, answers, at"),   // ak tabuľka ešte neexistuje, vráti chybu a data = null
    admin.from("rsvp_invites").select("token, title"),
  ]);
  const S = (row?.data || {}) as Data;
  let sent = 0;
  for (const sub of (subs || []) as Sub[]) {
    const prefs = { weekly: true, pay: true, changes: true, ...(sub.prefs || {}) };
    const upd: Record<string, unknown> = {};
    let alive = true;
    // zmeny od partnera a nové odpovede hostí (spolu najviac raz za hodinu)
    if (prefs.changes) {
      const partner = sub.who === "A" ? "B" : "A";
      const fresh = (S.log || []).filter((l) => l.by === partner && num(l.at) > num(sub.last_change_at));
      const since = Date.parse(sub.last_rsvp_at || sub.created_at || "1970-01-01");
      const replies = (answers || []).filter((a) => Date.parse(a.at) > since);
      const quiet = !sub.last_change_sent || now.getTime() - Date.parse(sub.last_change_sent) >= 3600e3;
      if ((fresh.length || replies.length) && quiet) {
        const parts: string[] = [];
        if (fresh.length) parts.push(changes(S, fresh, partner).body);
        if (replies.length) parts.push("Odpovede hostí: " + replies.map((a) => { const ps = (a.answers?.people || []) as { rsvp: string }[]; const y = ps.filter((p) => p.rsvp === "pride").length, n = ps.length - y;
          return `${(invites || []).find((i) => i.token === a.token)?.title || "pozvánka"} (${[y ? `${y} ${plural(y, "príde", "prídu", "príde")}` : "", n ? `${n} ${plural(n, "nepríde", "neprídu", "nepríde")}` : ""].filter(Boolean).join(", ")})`; }).join("; ") + ".");
        alive = await send(sub, { title: replies.length && !fresh.length ? "Nové odpovede hostí" : "Zmeny v plánovači", body: parts.join(" "), url: APP + "#prehlad", tag: "changes" }); sent++;
        if (fresh.length) upd.last_change_at = Math.max(...fresh.map((l) => num(l.at)));
        if (replies.length) upd.last_rsvp_at = new Date(Math.max(...replies.map((a) => Date.parse(a.at)))).toISOString();
        upd.last_change_sent = now.toISOString();
      }
    }
    // ranné upozornenia
    const L = local(now, sub.tz || "Europe/Bratislava");
    if (alive && mode === "cron" && L.hour === (sub.hour ?? 8) && sub.last_daily !== L.date) {
      upd.last_daily = L.date;
      const w = prefs.weekly && L.wd === 0 ? weekly(S, sub.who, L.date) : null;
      if (w && alive) { alive = await send(sub, w); sent++; }
      const p = prefs.pay ? payments(S, L.date) : null;
      if (p && alive) { alive = await send(sub, p); sent++; }
    }
    if (alive && Object.keys(upd).length) await admin.from("push_subs").update(upd).eq("endpoint", sub.endpoint);
  }
  return { sent };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const headers = { "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* prázdne */ }
  try {
    if (body.mode === "cron") {
      if (!env("CRON_SECRET") || req.headers.get("x-cron-secret") !== env("CRON_SECRET")) return json({ error: "auth" }, 401);
      const now = typeof body.now === "string" && !isNaN(Date.parse(body.now)) ? new Date(body.now) : new Date(); // „now“ len na skúšku
      return json(await run("cron", now));
    }
    // ostatné režimy len pre prihláseného (po zadaní kódu)
    const token = (req.headers.get("authorization") ?? "").replace(/^Bearer\s+/i, "");
    const { data: u, error } = await admin.auth.getUser(token);
    if (error || !u?.user) return json({ error: "auth" }, 401);
    if (body.mode === "change") return json(await run("change", new Date()));
    if (body.mode === "test") {
      const { data: sub } = await admin.from("push_subs").select("*").eq("endpoint", String(body.endpoint || "")).maybeSingle();
      if (!sub) return json({ error: "not subscribed" }, 404);
      await send(sub as Sub, { title: "Svadobný plánovač", body: "Upozornenia na tomto zariadení fungujú ✓", url: APP + "#prehlad", tag: "test" });
      return json({ sent: 1 });
    }
    return json({ error: "mode" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "server" }, 500);
  }
});
