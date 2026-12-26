/* Spustí jednu zo stránok: app (hosť), stena, starejsi, sprava. S ?ukazka beží bez servera, s vymyslenými hosťami. */
import { UKAZKA } from "./spolu.js";
const MOD = { app: () => import("./app.js"), stena: () => import("./stena.js"), starejsi: () => import("./starejsi.js"), sprava: () => import("./sprava.js") };
export const otvor = async (k, root, o) => (await MOD[k]()).start(root, o);
export async function boot(k) {
  const root = document.getElementById("hostia"); if (UKAZKA) return (await import("./lista.js")).lista(k, root); addEventListener("hashchange", () => location.reload()); await otvor(k, root);
  if (k === "app" && "serviceWorker" in navigator && location.protocol === "https:" || k === "app" && location.hostname === "127.0.0.1") navigator.serviceWorker.register("hostia-sw.js", { scope: "./hostia.html" }).catch(() => { });
}
