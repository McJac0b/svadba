// Online odpovede hostí (Supabase Edge Function „rsvp“). Verejná, bez prihlásenia: hosť sa preukáže
// náhodným kľúčom zo svojho odkazu a vidí a mení len svoju pozvánku.
//   { mode: "get", token }            → pozvánka (názov, osoby, termín, údaje o svadbe) a uložená odpoveď
//   { mode: "save", token, answers }  → uloží odpoveď (do termínu)
// SUPABASE_URL a SUPABASE_SERVICE_ROLE_KEY dodá Supabase sám.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const ORIGINS = ["https://mcjac0b.github.io", "http://localhost:8765"];
const MENUS = ["standard", "vegetarian", "vegan", "bezlepok", "detske", "ine"];
const DRINKS = ["pivo", "vino_b", "vino_c", "sekt", "tvrdy", "nepije"];
const env = (k: string) => Deno.env.get(k) ?? "";
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

const str = (v: unknown, max = 300) => String(v ?? "").trim().slice(0, max);
const todaySK = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Bratislava", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());

// odpoveď len s povolenými hodnotami a len pre osoby z pozvánky
function clean(a: Record<string, unknown>, people: { id: string; kid?: boolean }[]) {
  const given = Array.isArray(a.people) ? a.people as Record<string, unknown>[] : [];
  const out = people.map((p) => {
    const x = given.find((g) => g && g.id === p.id) || {};
    const rsvp = x.rsvp === "pride" || x.rsvp === "nepride" ? x.rsvp : "";
    const drinks = p.kid || !Array.isArray(x.drinks) ? [] : [...new Set((x.drinks as unknown[]).map(String).filter((d) => DRINKS.includes(d)))];
    return { id: p.id, rsvp, menu: MENUS.includes(String(x.menu)) ? String(x.menu) : "", allergies: str(x.allergies), drinks: drinks.includes("nepije") ? ["nepije"] : drinks };
  });
  const nights = Math.max(0, Math.min(10, Math.round(Number(a.nights) || 0)));
  return { people: out, lodging: !!a.lodging, nights: a.lodging ? nights : 0, transport: !!a.transport, note: str(a.note, 1000) };
}

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const headers = { "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Vary": "Origin" };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return json({ error: "method" }, 405);
  let body: Record<string, unknown> = {};
  try { body = await req.json(); } catch { /* prázdne */ }
  const token = str(body.token, 64);
  if (!/^[A-Za-z0-9_-]{16,64}$/.test(token)) return json({ error: "token" }, 404);
  try {
    const { data: inv } = await admin.from("rsvp_invites").select("token, guest_id, title, people, deadline, couple").eq("token", token).maybeSingle();
    if (!inv) return json({ error: "token" }, 404);
    const open = !inv.deadline || todaySK() <= inv.deadline;
    if (body.mode === "get") {
      const { data: ans } = await admin.from("rsvp_answers").select("answers, at").eq("token", token).maybeSingle();
      return json({ title: inv.title, people: inv.people, deadline: inv.deadline, couple: inv.couple, open, answers: ans?.answers || null, at: ans?.at || null });
    }
    if (body.mode === "save") {
      if (!open) return json({ error: "closed" }, 403);
      const answers = clean((body.answers || {}) as Record<string, unknown>, inv.people as { id: string; kid?: boolean }[]);
      if (!answers.people.some((p) => p.rsvp)) return json({ error: "empty" }, 400);
      const at = new Date().toISOString();
      const { error } = await admin.from("rsvp_answers").upsert({ token, guest_id: inv.guest_id, answers, at }, { onConflict: "token" });
      if (error) throw error;
      return json({ ok: true, at });
    }
    return json({ error: "mode" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: "server" }, 500);
  }
});
