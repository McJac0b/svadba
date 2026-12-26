/* Vymyslená svadba pre ukážku a testy. Žiadne skutočné mená ani údaje. */
import { demoState, parsePlanner } from "../../sala/js/planner.js";
import { freshProject } from "../../sala/js/project.js";
import { autoLayout } from "../../sala/js/autolayout.js";
import { TYPES, isTable } from "../../sala/js/catalog.js";
const PRIEZ = [["Vymyslený", "Vymyslená"], ["Skúšobný", "Skúšobná"], ["Hravý", "Hravá"], ["Veselý", "Veselá"], ["Tichý", "Tichá"], ["Malý", "Malá"], ["Krátky", "Krátka"], ["Dlhý", "Dlhá"], ["Biely", "Biela"], ["Čierny", "Čierna"], ["Smutný", "Smutná"], ["Rýchly", "Rýchla"], ["Jemný", "Jemná"]];
const PROG = [["13:30", "14:00", "Príchod hostí", "ine", "Pred kostolom"], ["14:00", "15:00", "Obrad", "obrad", "Kostol vo Vymyslenej"], ["15:15", "16:00", "Gratulácie a spoločné foto", "ine", "Záhrada"], ["16:30", "18:00", "Svadobný obed", "hostina", "Sála"], ["18:00", "18:20", "Prvý tanec", "zabava", "Parket"], ["19:00", "19:40", "Hra stolov", "zabava", "Sála"], ["20:00", "21:00", "Večera", "hostina", "Sála"], ["21:30", "21:45", "Krájanie torty", "tradicia", "Sála"], ["23:30", "00:30", "Čepčenie", "tradicia", "Parket"], ["00:30", "", "Polnočná kapustnica", "hostina", "Bufet"]];
export function vymyslena(datum) {
  const s = demoState(); s.guests.forEach((g, i) => { g.rsvpToken = `ukazka-pozvanka-${String(i).padStart(3, "0")}`; g.lodging = i % 3 === 0; g.nights = 1; g.transport = i % 2 === 0; g.people.forEach((p, j) => { const [k] = p.name.split(" "); p.name = `${k} ${PRIEZ[(i * 5 + (i / 13 | 0)) % 13][/a$/.test(k) ? 1 : 0]}`; p.menu = p.menu || ["standard", "vegetarian", "standard"][(i + j) % 3]; }); });
  s.settings = { nameA: "Adam", nameB: "Eva", date: datum, time: "14:00", ceremony: "Kostol vo Vymyslenej", venue: "Kaštieľ Vymyslená", eveningTime: "20:00" };
  s.timeline = [["10:00", "12:00", "Príprava", "priprava", "Izby"], ...PROG].map(([time, end, title, kind, place], i) => ({ id: `h${i}`, time, end, title, kind, place, desc: "", who: "" }));
  const p = freshProject(), pln = parsePlanner(s); p.items = autoLayout(p, pln, { guests: 100, seats: 8, shape: "round", head: true, dance: true, dj: true, bar: true, buffet: true, candy: true }).items;
  s.seatTables.forEach(t => { if (!p.items.some(i => i.ref === t.id)) { const it = p.items.find(x => isTable(x) && TYPES[x.type].seats && !x.ref); if (it) it.ref = t.id; } }); return { main: s, sala: JSON.parse(JSON.stringify(p)) };
}
