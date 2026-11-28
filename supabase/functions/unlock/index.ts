// Odomknutie plánovača (Supabase Edge Function „unlock“).
// Overí 8-miestny kód s obmedzením počtu pokusov a pri správnom kóde prihlási spoločný účet.
// Heslo účtu, kód aj mená sú len v tajných premenných funkcie, nie na webe.
//
// Tajné premenné (Edge Functions → Secrets): UNLOCK_PIN, PLANNER_EMAIL, PLANNER_PASSWORD, NAME_A, NAME_B.
// SUPABASE_URL, SUPABASE_ANON_KEY a SUPABASE_SERVICE_ROLE_KEY dodá Supabase sám.
import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const ORIGINS = ["https://mcjac0b.github.io", "http://localhost:8765"];
const PER_IP = 5, PER_IP_MIN = 15;   // chybné pokusy z jednej adresy za 15 minút
const GLOBAL = 30, GLOBAL_MIN = 60;  // chybné pokusy spolu za hodinu (proti skúšaniu z mnohých adries)

const env = (k: string) => Deno.env.get(k) ?? "";
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });

const cors = (origin: string) => ({
  "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0],
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Vary": "Origin",
});

const sha = async (s: string) => new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s)));
// porovnanie v konštantnom čase
async function samePin(a: string, b: string) {
  const [x, y] = await Promise.all([sha(a), sha(b)]);
  let d = 0;
  for (let i = 0; i < x.length; i++) d |= x[i] ^ y[i];
  return d === 0;
}

const since = (min: number) => new Date(Date.now() - min * 60000).toISOString();
async function failures(ip: string | null, min: number) {
  let q = admin.from("unlock_attempts").select("id", { count: "exact", head: true }).eq("ok", false).gte("at", since(min));
  if (ip) q = q.eq("ip", ip);
  const { count, error } = await q;
  if (error) throw error;
  return count ?? 0;
}

Deno.serve(async (req) => {
  const headers = cors(req.headers.get("origin") ?? "");
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return json({ error: "method" }, 405);

  const ip = (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "neznáma";
  try {
    const [ipFails, allFails] = await Promise.all([failures(ip, PER_IP_MIN), failures(null, GLOBAL_MIN)]);
    if (ipFails >= PER_IP) return json({ error: "limit", retryMin: PER_IP_MIN }, 429);
    if (allFails >= GLOBAL) return json({ error: "limit", retryMin: GLOBAL_MIN }, 429);

    let pin = "";
    try { pin = String((await req.json()).pin ?? ""); } catch { /* prázdne telo */ }
    const ok = /^\d{8}$/.test(pin) && env("UNLOCK_PIN") !== "" && await samePin(pin, env("UNLOCK_PIN"));
    const { error: logErr } = await admin.from("unlock_attempts").insert({ ip, ok });
    if (logErr) throw logErr;
    if (!ok) return json({ error: "wrong", left: Math.max(0, PER_IP - ipFails - 1) }, 401);

    const auth = createClient(env("SUPABASE_URL"), env("SUPABASE_ANON_KEY"), { auth: { persistSession: false } }).auth;
    const { data, error } = await auth.signInWithPassword({ email: env("PLANNER_EMAIL"), password: env("PLANNER_PASSWORD") });
    if (error || !data.session) { console.error("login", error); return json({ error: "login" }, 500); }

    await admin.from("unlock_attempts").delete().lt("at", since(24 * 60)); // staré záznamy netreba
    return json({
      nameA: env("NAME_A"),
      nameB: env("NAME_B"),
      session: { access_token: data.session.access_token, refresh_token: data.session.refresh_token },
    });
  } catch (e) {
    console.error(e);
    return json({ error: "server" }, 500);
  }
});
