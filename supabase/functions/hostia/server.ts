import { createClient } from "npm:@supabase/supabase-js@2.49.4";

const ORIGINS = ["https://mcjac0b.github.io", ...(Deno.env.get("HOSTIA_TEST_ORIGIN") ?? "http://localhost:8765").split(",")];
const env = (k: string) => Deno.env.get(k) ?? "";
const admin = createClient(env("SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), { auth: { persistSession: false } });
const BUCKET = "svadba-tajne", MAX = 3_000_000;
// deno-lint-ignore no-explicit-any
type Any = any;
const rpc = async (f: string, a: Any = {}) => { const { data, error } = await admin.rpc(f, a); if (error) throw error; return data; };
const must = (r: { error: Any; data?: Any }) => { if (r.error) throw r.error; return r.data; };
const adresy = new Map<string, { url: string; do: number }>(); // podpísané adresy platia hodinu, polhodinu sa používajú znova

const api = vytvorApi({
  async planner() { const L = must(await admin.from("planner").select("id, data").in("id", ["main", "sala", "hostia"])); return Object.fromEntries(L.map((r: Any) => [r.id, r.data])); },
  kontext: (r: string) => rpc("hostia_kontext", { r }),
  limit: (d: string, k: string, minuty: number, najviac: number) => rpc("hostia_limit", { d, k, minuty, najviac }),
  relacia: async (r: Any) => must(await admin.from("hostia_relacie").insert(r)),
  pridaj: (z: Any, najviac: number) => rpc("hostia_pridaj", { z, najviac }),
  uloz: async (path: string, b: Uint8Array, typ: string) => must(await admin.storage.from(BUCKET).upload(path, b, { contentType: typ, upsert: true, cacheControl: "3600" })),
  hotovo: async (id: string) => must(await admin.from("hostia_zabery").update({ hotovo: true }).eq("id", id)),
  obsah: (ucel: string) => rpc("hostia_obsah", { ucel }),
  async adresy(P: string[]) {
    const now = Date.now(), chyba = P.filter((p) => !((adresy.get(p)?.do ?? 0) > now)), casti: string[][] = [];
    for (let i = 0; i < chyba.length; i += 400) casti.push(chyba.slice(i, i + 400));
    await Promise.all(casti.map(async (c) => { for (const x of must(await admin.storage.from(BUCKET).createSignedUrls(c, 3600))) if (x.signedUrl) adresy.set(x.path, { url: x.signedUrl, do: now + 18e5 }); }));
    return Object.fromEntries(P.map((p) => [p, adresy.get(p)?.url ?? ""]));
  },
  async zmaz(L: Any[]) { const P = L.flatMap((z) => [z.subor, z.nahlad]).filter(Boolean); if (P.length) must(await admin.storage.from(BUCKET).remove(P)); must(await admin.from("hostia_zabery").delete().in("id", L.map((z) => z.id))); P.forEach((p) => adresy.delete(p)); },
  skry: async (id: string, ano: boolean) => must(await admin.from("hostia_zabery").update({ skryte: ano }).eq("id", id)),
  odpoved: async (o: Any) => must(await admin.from("hostia_odpovede").upsert(o, { onConflict: "kolo,otazka,osoba", ignoreDuplicates: true })),
  tip: async (o: Any) => must(await admin.from("hostia_odpovede").upsert({ ...o, at: new Date().toISOString() }, { onConflict: "kolo,otazka,osoba" })),
  tipy: async () => (await rpc("hostia_tipy")) ?? {},
  prehlad: async () => (await rpc("hostia_prehlad")) ?? {},
  async pesnicka(p: Any, najviac: number) {
    const { count, error } = await admin.from("hostia_pesnicky").select("id", { count: "exact", head: true }).eq("osoba", p.osoba).neq("id", p.id); if (error) throw error;
    if ((count ?? 0) >= najviac) return -1; must(await admin.from("hostia_pesnicky").upsert(p, { onConflict: "id", ignoreDuplicates: true })); return najviac - (count ?? 0) - 1;
  },
  async pesnicky() { return must(await admin.from("hostia_pesnicky").select("id, meno, nazov, hrane").order("vznik")); },
  hrane: async (id: string, ano: boolean) => must(await admin.from("hostia_pesnicky").update({ hrane: ano }).eq("id", id)),
  stavZmen: (stary: Any, novy: Any) => rpc("hostia_stav_zmen", { stary, novy }),
  /* len to, čo vzniklo v skúšobnom režime; odkazy a tipy, ktoré hostia poslali z domu, ostanú */
  async vymaz() {
    const L = must(await admin.from("hostia_zabery").select("subor, nahlad").eq("skuska", true)), P = L.flatMap((z: Any) => [z.subor, z.nahlad]).filter(Boolean);
    for (let i = 0; i < P.length; i += 500) must(await admin.storage.from(BUCKET).remove(P.slice(i, i + 500)));
    for (const t of ["hostia_zabery", "hostia_pesnicky", "hostia_odpovede"]) must(await admin.from(t).delete().eq("skuska", true)); must(await admin.from("hostia_odpovede").delete().gte("kolo", 1)); must(await admin.from("hostia_pokusy").delete().gte("id", 0)); must(await admin.from("hostia_stav").update({ data: {} }).eq("id", "main"));
  },
} as Any);

/* my dvaja: prihlásenie spoločného účtu z plánovača; verejný kľúč nestačí */
const prihlaseni = new Map<string, number>();
async function my(req: Request) {
  const t = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, ""); if (t.split(".").length !== 3) return false;
  if ((prihlaseni.get(t) ?? 0) > Date.now()) return true;
  const { data, error } = await admin.auth.getUser(t); if (error || data.user?.aud !== "authenticated" || data.user.is_anonymous) return false;
  if (prihlaseni.size > 50) prihlaseni.clear(); prihlaseni.set(t, Date.now() + 60000); return true;
}
const MY = new Set(["sprava", "kontrola", "skry", "kapsula", "vymaz"]);

Deno.serve(async (req) => {
  const origin = req.headers.get("origin") ?? "";
  const headers = { "Access-Control-Allow-Origin": ORIGINS.includes(origin) ? origin : ORIGINS[0], "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Access-Control-Max-Age": "86400", "Vary": "Origin", "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...headers, "Content-Type": "application/json" } });
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "POST") return json({ chyba: "method" }, 405);
  if (Number(req.headers.get("content-length") ?? 0) > MAX) return json({ chyba: "subor" }, 413);
  const x: Any = { ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || "neznáma" };
  let body: Any = {};
  try {
    if ((req.headers.get("content-type") ?? "").startsWith("multipart/form-data")) {
      const f = await req.formData(); body = JSON.parse(String(f.get("json") ?? "{}"));
      for (const k of ["subor", "nahlad"]) { const v = f.get(k); if (v instanceof Blob) { if (v.size > MAX) return json({ chyba: "subor" }, 413); x[k] = new Uint8Array(await v.arrayBuffer()); } }
    } else body = await req.json();
  } catch { return json({ chyba: "zle" }, 400); }
  try { if (MY.has(body?.m)) x.my = await my(req); const r = await api(String(body?.m ?? ""), body, x); return json(r.body, r.status); }
  catch (e) { console.error(e); return json({ chyba: "server" }, 500); }
});
