# Čo je na rade

Zadanie: `SVADBA_PRE_HOSTI.md`. Vetva: `claude/focused-heisenberg-uaxhzu`. Do `main` ide až po schválení.

| Úloha | Stav |
|---|---|
| 0. Synchronizácia rozloženia sály | hotová (`tests/spolocna-sala.cjs`) |
| 1. Nájdi si miesto | hotová |
| 2. Svadobný fotoaparát | hotová |
| 3. Odkazy | hotová |
| 4. Odhalenie | hotová |
| 5. Živá stena | hotová |
| 6. Hra stolov | hotová |
| 7. Praktické | hotová |
| 8. Prekvap ma | 5 nápadov v `IDEAS.md`, hotová ukážka: svetelná vlna |
| `UKAZKA.md` | hotová |

Úlohy 1 až 8 sú overené na lokálnej Supabase a v Chromiu s vymyslenými hosťami. Na živú databázu sa nič nenasadilo.

## Testy

Potrebujú lokálnu Supabase v priečinku `SUPA_DIR` a Deno; tie s príponou `.mjs` stačí spustiť v Node.

- `node --test tests/hostia-logika.test.mjs`: cesty, susedia, úlohy, kvíz, verzie
- `node tests/odpovede.cjs`: odpovede hostí cez skutočnú funkciu `rsvp`, od pozvánky po zápis do Hostí
- `node tests/hostia-api.cjs`: funkcia a databáza, zámok, limity, súkromie
- `node tests/uprava-hosti.cjs`: odpoveď hosťa a naša úprava pozvánky si nezmažú údaje
- `node tests/hostia-web.cjs`: celý večer v prehliadači, offline, posunuté hodiny, odhalenie
- `node tests/hostia-ukazka.cjs`: ukážka bez servera v každom čase
- `node tests/pozvanky.cjs`: odkazy v pozvánkach po zmazaní, obnovení z histórie a zo zálohy

Po zmene v `js/hostia/jadro.js` spustite `node tools/hostia-funkcia.mjs`, po zmene stránok `node tools/hostia-verzia.mjs`.

## Zostáva na vás

1. Skúška na skutočnom iPhone a Androide: fotoaparát, hlas, 3D.
2. Zapnutie podľa `UKAZKA.md`, časť 2, a zlúčenie do `main`.
3. Vlastné otázky do hry stolov, menu, odvoz a ubytovanie.

## Zrušené

Ostatné úlohy o plánovaní sály (skúšanie skutočného skenu, zdieľanie skenov medzi zariadeniami, jemné ladenie 3D sály) sú na pokyn zrušené.
