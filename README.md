# Token Launch Radar — the watchlist missed the biggest one

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/kismee521/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/kismee521/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

**Finding:** the official 40-protocol watchlist missed the biggest
pre-token protocol in its own snapshot — Sentora Curator ($2.76B TVL,
board rank #2) is not on it, and neither are 19 other clean pre-token
protocols above the watchlist's own $50M floor. This radar covers all
40 watchlist protocols, finds those 20, and ranks 198 pre-token
protocols in all. The watchlist is a floor, never a ceiling.

![The board](screenshots/1-board.png)

## What the radar found

- **The gap:** 20 clean pre-token protocols at or above $50M TVL that
  the watchlist left out, led by Sentora Curator (#2) and Polymarket
  International (#8) — listed in the open in the dashboard's "Beyond
  the watchlist" section, each passing the watchlist's own definition:
  no token, and not a wrapped, staked or bridged product of one that
  trades.
- **The top pick:** Steakhouse Financial carries the highest implied
  launch value, $599.4M on $2.75B TVL.
- **The audit trail:** 91 protocols a loose filter would board are
  excluded by the full rules and listed with reasons; every row's
  factors are printed to six decimals and recompute its value to the
  dollar.
- **The calibration:** the 24 already-trading comparison protocols
  trade at a median of about 1.3× TVL, so the model's 0.25 base —
  roughly 0.2–0.3× TVL once multipliers land — prices a launch
  deliberately conservatively.
- **The plans:** every row carries a six-step farm plan with costs and
  times, derived from the protocol's own record.

![A detail view](screenshots/2-detail.png)

## The model (radar-2), in the open

```
implied = TVL × 0.25 × growth × maturity × category × chains
```

Growth reads the 7-day TVL change, clamped to −60%…+120% and weighted
0.5; missing change stays neutral ×1.00. Maturity rises 0.6 → 1.0
across 1,095 tracked days; unknown age is costed at a cautious 365.
Category multipliers are stated judgements (Dexs ×1.15 at the top,
Yield Aggregator ×0.95 at the bottom; only named categories adjust).
Two or more chains add ×1.05. Implied value is a fully-diluted launch
proxy, not a circulating market cap. Limits, stated plainly: one
sealed snapshot (758 protocols, fetched 2026-11-14), curator TVL can
overlap the protocols it allocates to, and the constants are judgement,
not fitted — printed so they can be disagreed with precisely.

## Run it

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts --input <path-to-snapshot.json>
```

Writes `board.json`, `data.js`, `dashboard/`, `screenshots/` and
`dossier.json` (built with the vendored `vendor/makefun-board.ts`) into
the output directory. The dashboard is a static page with no network
references: open `dashboard/index.html` from the output directory and
it renders from `data.js` alone. Same snapshot in, same board out —
198 rows, 40/40 watchlist covered, 91 excluded with reasons.

## Layout

- `main.ts` — the entry program (Node 22, standard library only)
- `lib/model.ts` — the radar-2 model: selection rules, valuation, farm plans
- `vendor/makefun-board.ts` — the kit's dossier library, kept verbatim
- `dashboard/` — the static dashboard (board, detail views, filters)
- `screenshots/` — the board, a detail view, a filtered view, the gap

MIT licensed.
