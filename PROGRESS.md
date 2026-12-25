# Stav prác na 3D sále

Zadanie: `SVADBA_3D.md`. Vetva: `claude/focused-heisenberg-uaxhzu`.

| Fáza | Stav |
|---|---|
| 1. Základ (v0.1) | hotové, overené v prehliadači (`e2e.cjs zaklad`) |
| 2. Sken | hotové, overené na vymyslenom skene (`e2e.cjs sken sala chybne splat`); skutočný sken čaká na vás |
| 3. Rozloženie | hotové, overené (`e2e.cjs rozlozenie`) |
| 4. Výzdoba | hotové, overené (`e2e.cjs vyzdoba`) |
| 5. Hostia | hotové, overené (`e2e.cjs hostia`) |
| 6. Výstupy | hotové, overené (`e2e.cjs vystupy video`) |
| 7. Testy a výkon | hotové: 13 testov logiky, 14 skupín v prehliadači (aj `planovac offline mobil vykon`), obrazovky prezreté; skutočná grafická karta a Safari neoverené |
| 8. Dokumentácia | hotové: README, `SKENOVANIE.md`, `REPORT.md`, `PRODUCT_NOTES.md` |

## Blokované

- **Push na GitHub:** server vracia 403, Claude nemá do repozitára `McJac0b/svadba` právo zápisu (čítanie funguje). Treba ho povoliť na https://claude.ai/connect-github. Commity sú zatiaľ len lokálne vo vetve, záloha je poslaná ako súbor `3d-sala.bundle`.
