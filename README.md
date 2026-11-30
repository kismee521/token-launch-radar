# Token Launch Radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/kismee521/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/kismee521/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

An entry for make.fun's **token-radar-01** ("Build the best token launch radar").

It reads the competition's sealed DefiLlama snapshot (758 protocols, fetched
2026-11-14), covers the whole official watchlist of 40 pre-token protocols,
and extends the board beyond it — the watchlist is a floor, never a ceiling,
so the radar's finds include 20 clean pre-token protocols above the floor
that the watchlist itself left out — filtered by the watchlist's own full
definition: no token, and not a wrapped, staked or bridged product of one
that trades. 69 protocols a loose filter would board are excluded by those
rules and listed, with reasons, in the dashboard.

Each of the 198 board rows carries an implied launch value under the
**radar-2** model, stated in the open so any row can be recomputed:

```
implied = TVL × 0.25 × growth × maturity × category × chains
```

plus a six-step farm plan derived from the protocol's own record.

## Run it

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to-snapshot.json>
```

Writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and
`dossier.json` (built with the vendored `vendor/makefun-board.ts`) into the
output directory. The dashboard is a static page with no network references:
open `dashboard/index.html` from the output directory and it renders from
`data.js` alone.

## Layout

- `main.ts` — the entry program (Node 22, standard library only)
- `lib/model.ts` — the radar-2 model: selection rules, valuation, farm plans
- `vendor/makefun-board.ts` — the kit's dossier library, kept verbatim
- `dashboard/` — the static dashboard (board, detail views, filters)
- `screenshots/` — the board, a detail view, a filtered view

MIT licensed.
