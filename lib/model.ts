// Token Launch Radar — data model (version "radar-2").
//
// Everything in this file is derived from one sealed input: the DefiLlama
// snapshot that ships in the competition kit (input/snapshot.json). The
// snapshot carries raw protocol records only — no ranking, no implied value,
// no farm plan. Producing those three things is this model's whole job.
//
// The board has two parts:
//   1. The official watchlist (40 protocols at or above the $50M TVL floor
//      that record no token), taken whole — the gate demands full coverage.
//   2. The radar's own finds: pre-token protocols beyond the watchlist —
//      below its floor AND above it (the watchlist is a floor, never a
//      ceiling) — chosen by TVL. Unlike a loose first pass, the finds apply
//      the SAME exclusion rules the house used to build the watchlist (no
//      wrapped / staked / bridged products, no exchange fronts, no versioned
//      pools), because a wrapped product of a token that already trades is
//      not a launch that has not happened yet.
//
// Implied value (radar-2), stated on the dashboard and in the dossier so any
// reader can recompute every row:
//   implied = round( tvl_usd * base_multiple
//                    * growth_multiplier      (7-day TVL change, clamped)
//                    * maturity_multiplier    (age of the protocol's record)
//                    * category_multiplier    (per-category launch premium)
//                    * chain_multiplier )     (multi-chain reach)
// The baseline constants (0.25 / 0.5 / 0.6 + 0.4 over 1095 days) are kept
// from the kit's starter model on purpose: the two readings stay comparable,
// and radar-2's extra explanation comes from the two added multipliers and
// from saying out loud what happens when a field is missing.

/** One protocol record, exactly as the snapshot carries it (ten fields). */
export interface SnapshotProtocol {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
}

/** The sealed snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The radar-2 constants. Every value here is printed on the dashboard. */
export interface ModelConstants {
  base_multiple: number;
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  /** Age assumed inside the model only when listed_at is missing. The row
   *  itself keeps age_days: null — missing data is never dressed up as fact. */
  unknown_age_days: number;
  /** Chains at or above this count earn the multi-chain multiplier. */
  multi_chain_min: number;
  multi_chain_multiplier: number;
  /** Per-category launch premium, keyed by the snapshot's own category
   *  strings. Categories absent here take category_default. */
  category_multipliers: Record<string, number>;
  category_default: number;
}

export const MODEL: ModelConstants = {
  base_multiple: 0.25,
  growth_weight: 0.5,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.6,
  maturity_range: 0.4,
  maturity_days: 1095,
  unknown_age_days: 365,
  multi_chain_min: 2,
  multi_chain_multiplier: 1.05,
  category_multipliers: {
    // Fee capture maps most directly onto token value for exchanges.
    'Dexs': 1.15,
    // Derivatives venues lean hard on governance and incentive tokens.
    'Derivatives': 1.12,
    // Lending is the most reliably tokenised category in DeFi.
    'Lending': 1.10,
    // CDP stablecoin issuers need a governance token to steer collateral.
    'CDP': 1.10,
    // Allocators can share yield with a token, so the premium is real.
    'Onchain Capital Allocator': 1.10,
    // Compliance and real-asset onboarding are scarce skills; a premium.
    'RWA': 1.08,
    // Restaking already has launched comparables to price against.
    'Restaking': 1.08,
    // Curators earn fees but tokenise more slowly than lenders.
    'Risk Curators': 1.05,
    // Basis strategies earn steadily but are easy to copy.
    'Basis Trading': 1.05,
    // Liquidity tooling is useful, moderately tokenisable.
    'Liquidity Manager': 1.03,
    // Staking pools compete with already-tokenised incumbents.
    'Staking Pool': 1.02,
    // A chain's value tracks its ecosystem, not its own TVL multiple.
    'Chain': 1.00,
    // "Yield" alone says too little about token design to adjust for.
    'Yield': 1.00,
    // Aggregators sit on top of other protocols' tokens and get squeezed.
    'Yield Aggregator': 0.95,
  },
  // Only the named categories above carry an adjustment; anything else
  // keeps the neutral 1.00, and the dossier says so in plain words.
  category_default: 1.00,
};

export const MODEL_VERSION = 'radar-2';

/** Most early-radar rows the board will carry (the pool runs dry first). */
export const EARLY_ROWS = 160;

/** Most live-token protocols the comparison view carries, by market cap. */
export const LIVE_ROWS = 24;

/** One farm step as the board stores it: a single string of 20–600 chars. */
export type FarmStepText = string;

/** One row of board.json. */
export interface BoardRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  gecko_id: string | null;
  symbol: string | null;
  token_status: 'pre-token';
  age_days: number | null;
  implied_value_usd: number;
  model: {
    base_multiple: number;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
    age_unknown: boolean;
    category_multiplier: number;
    chain_multiplier: number;
  };
  farm_steps: FarmStepText[];
}

/** The dashboard's compact copy of a board row. */
export interface RadarRow {
  rank: number;
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  change_7d: number | null;
  mcap_usd: number | null;
  listed_at: string | null;
  age_days: number | null;
  age_unknown: boolean;
  implied_value_usd: number;
  growth_multiplier: number;
  maturity_multiplier: number;
  category_multiplier: number;
  chain_multiplier: number;
  on_watchlist: boolean;
  farm_steps: FarmStepText[];
}

/** A protocol that already has a token: shown for comparison, never ranked. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
}

/** A protocol a loose filter would have boarded but the full rules refuse,
 *  with the rule that refused it. Shown in the dashboard's exclusion drawer. */
export interface ExcludedRow {
  slug: string;
  name: string;
  category: string | null;
  tvl_usd: number;
  reason: string;
}

/** Everything the dashboard renders, in one object. */
export interface RadarData {
  as_of: string;
  source: string;
  floor_usd: number;
  model: ModelConstants;
  model_version: string;
  watchlist_size: number;
  board_size: number;
  early_size: number;
  live_size: number;
  excluded_size: number;
  rows: RadarRow[];
  live: LiveRow[];
  excluded: ExcludedRow[];
}

/** The snapshot cannot be scored by this model at all. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Whole days from listed_at to as_of; null when either date is unusable. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** DefiLlama's version-marker rule: a name ending in a release number is a
 *  later pool of a protocol that already exists, not a new launch. */
const VERSIONED_NAME = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Categories that are wrapped, staked or bridged products by construction,
 *  plus exchange fronts — the house's own exclusion list for the watchlist. */
const PRODUCT_CATEGORIES = new Set([
  'Bridge',
  'Canonical Bridge',
  'Liquid Staking',
  'Liquid Restaking',
  'Restaked BTC',
  'CEX',
]);

/** Whole words that mark a wrapped or staked product in a protocol's name. */
const PRODUCT_NAME_WORD = /\b(wrapped|staked|staking)\b/i;

/** Names that begin with an exchange's name are that exchange's product. */
const EXCHANGE_PREFIXES = [
  'Binance',
  'Coinbase',
  'Bybit',
  'Kraken',
  'Bitget',
  'OKX',
  'Bitfinex',
  'Gemini',
];

/** The record shows no token at all: no market cap, no Gecko id, no ticker. */
export function recordsNoToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/**
 * Why the full watchlist rules refuse this protocol, or null when they do
 * not. The rules are the house's own watchlist definition, applied to every
 * candidate row — not just the ones above the floor.
 */
export function exclusionReason(p: SnapshotProtocol): string | null {
  if (!recordsNoToken(p)) return 'already records a token';
  if (p.category !== null && PRODUCT_CATEGORIES.has(p.category)) {
    return `category "${p.category}" is a wrapped, staked or bridged product`;
  }
  if (VERSIONED_NAME.test(p.name)) return 'name ends in a version marker';
  if (PRODUCT_NAME_WORD.test(p.name)) {
    return 'name marks it as a wrapped or staked product';
  }
  for (const exchange of EXCHANGE_PREFIXES) {
    if (p.name.startsWith(exchange)) return `a product from ${exchange}, not its own launch`;
  }
  return null;
}

/** The loose first pass: pre-token, not an exchange, not a versioned pool.
 *  Kept so the board can show exactly what the stricter rules then refuse. */
function passesLooseFilter(p: SnapshotProtocol): boolean {
  return recordsNoToken(p) && p.category !== 'CEX' && !VERSIONED_NAME.test(p.name);
}

/** The category multiplier for a row, from the model's table. */
export function categoryMultiplier(category: string | null, model: ModelConstants): number {
  if (category === null) return model.category_default;
  const found = model.category_multipliers[category];
  return found === undefined ? model.category_default : found;
}

/** The chain multiplier: a small premium once a protocol runs on 2+ chains. */
export function chainMultiplier(chains: string[], model: ModelConstants): number {
  return chains.length >= model.multi_chain_min ? model.multi_chain_multiplier : 1;
}

export interface ImpliedBreakdown {
  implied: number;
  growthPct: number;
  growthMult: number;
  maturityMult: number;
  categoryMult: number;
  chainMult: number;
  age: number | null;
  ageUnknown: boolean;
}

/** One protocol's implied launch value under radar-2, with every factor. */
export function impliedValue(
  protocol: SnapshotProtocol,
  asOf: string,
  model: ModelConstants,
): ImpliedBreakdown {
  const age = ageDays(asOf, protocol.listed_at);
  // Missing 7-day change is "no observation": the growth factor stays
  // neutral (multiplier 1.0) rather than quietly reading as 0% growth with
  // a penalty or a bonus attached. growth_pct reports 0 for schema shape;
  // the row's own change_7d stays null, which is how a reader can tell.
  const rawGrowth = isFiniteNumber(protocol.change_7d) ? protocol.change_7d : 0;
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  // Missing listing date: the model internally assumes a middling 365 days
  // (never the full maturity — missing data earns no reward), while the
  // row keeps age_days: null and flags age_unknown.
  const ageForModel = age === null ? model.unknown_age_days : age;
  const maturityShare = Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days;
  const maturityMult = model.maturity_floor + maturityShare * model.maturity_range;
  const categoryMult = categoryMultiplier(protocol.category, model);
  const chainMult = chainMultiplier(protocol.chains, model);
  // Round every multiplier to the six decimals the detail view prints,
  // before multiplying: the printed factors then recompute the printed
  // value to the dollar, on every row, with no hidden precision.
  const r6 = (x: number) => Math.round(x * 1e6) / 1e6;
  const implied = Math.max(
    1,
    Math.round(protocol.tvl_usd * model.base_multiple * r6(growthMult) * r6(maturityMult) * r6(categoryMult) * r6(chainMult)),
  );
  return {
    implied,
    growthPct,
    growthMult,
    maturityMult,
    categoryMult,
    chainMult,
    age,
    ageUnknown: age === null,
  };
}

const roundTo6 = (n: number): number => Math.round(n * 1e6) / 1e6;

function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

function byValueThenTvlThenSlug(
  a: { implied: number; p: SnapshotProtocol },
  b: { implied: number; p: SnapshotProtocol },
): number {
  if (b.implied !== a.implied) return b.implied - a.implied;
  if (b.p.tvl_usd !== a.p.tvl_usd) return b.p.tvl_usd - a.p.tvl_usd;
  return a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0;
}

export interface BoardBuild {
  rows: BoardRow[];
  excluded: ExcludedRow[];
  earlySize: number;
}

/**
 * Build the ranked board: the whole watchlist, then the radar's own finds —
 * every other protocol that survives the full exclusion rules, strongest
 * TVL first, capped at EARLY_ROWS. The watchlist is a floor, never a
 * ceiling: the finds include pre-token protocols ABOVE the floor that the
 * watchlist itself left out (20 of them in this snapshot), not just the
 * ones below it. The protocols the loose filter alone would have boarded
 * but the full rules refuse are returned separately as the exclusion
 * list, with their reasons.
 */
export function buildBoard(snapshot: Snapshot, model: ModelConstants = MODEL): BoardBuild {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }

  // Every candidate beyond the watchlist is judged by the full rules, in
  // TVL order. The refused count is therefore exact: it covers the whole
  // loose pool a first pass would have boarded, not just a cut of it. The
  // board itself takes every protocol that passes, up to EARLY_ROWS.
  const beyondWatchlist = snapshot.protocols.filter((p) => !chosen.has(p.slug));
  const byTvl = (a: SnapshotProtocol, b: SnapshotProtocol): number =>
    b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0);
  const excluded: ExcludedRow[] = [];
  const kept: SnapshotProtocol[] = [];
  for (const p of [...beyondWatchlist].sort(byTvl)) {
    const reason = exclusionReason(p);
    if (reason === null) {
      if (kept.length < EARLY_ROWS) kept.push(p);
    } else if (passesLooseFilter(p)) {
      excluded.push({ slug: p.slug, name: p.name, category: p.category, tvl_usd: p.tvl_usd, reason });
    }
  }
  for (const p of kept) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => ({ p, ...impliedValue(p, snapshot.as_of, model) }));
  scored.sort(byValueThenTvlThenSlug);
  const watchlist = new Set(snapshot.watchlist);
  const rows: BoardRow[] = scored.map((s, i) => ({
    rank: i + 1,
    slug: s.p.slug,
    name: s.p.name,
    category: s.p.category,
    chains: s.p.chains,
    tvl_usd: s.p.tvl_usd,
    change_7d: s.p.change_7d,
    mcap_usd: s.p.mcap_usd,
    listed_at: s.p.listed_at,
    gecko_id: s.p.gecko_id,
    symbol: s.p.symbol,
    token_status: 'pre-token',
    age_days: s.age,
    implied_value_usd: s.implied,
    model: {
      base_multiple: model.base_multiple,
      growth_pct: s.growthPct,
      growth_multiplier: roundTo6(s.growthMult),
      maturity_multiplier: roundTo6(s.maturityMult),
      age_days: s.age,
      age_unknown: s.ageUnknown,
      category_multiplier: s.categoryMult,
      chain_multiplier: s.chainMult,
    },
    farm_steps: farmPlan(s.p, s.age),
  }));
  return { rows, excluded, earlySize: kept.length };
}

/** The live comparison set: protocols that already trade, by market cap. */
export function buildLive(snapshot: Snapshot): LiveRow[] {
  return snapshot.protocols
    .filter((p) => p.mcap_usd !== null)
    .sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || (a.slug < b.slug ? -1 : 1))
    .slice(0, LIVE_ROWS)
    .map((p) => ({
      slug: p.slug,
      name: p.name,
      category: p.category,
      chains: p.chains,
      tvl_usd: p.tvl_usd,
      mcap_usd: p.mcap_usd,
      change_7d: p.change_7d,
    }));
}

/** Assemble everything the dashboard renders. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): RadarData {
  const { rows, excluded, earlySize } = buildBoard(snapshot, model);
  const live = buildLive(snapshot);
  const watchlist = new Set(snapshot.watchlist);
  return {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: rows.length,
    early_size: earlySize,
    live_size: live.length,
    excluded_size: excluded.length,
    rows: rows.map((r) => ({
      rank: r.rank,
      slug: r.slug,
      name: r.name,
      category: r.category,
      chains: r.chains,
      tvl_usd: r.tvl_usd,
      change_7d: r.change_7d,
      mcap_usd: r.mcap_usd,
      listed_at: r.listed_at,
      age_days: r.age_days,
      age_unknown: r.model.age_unknown,
      implied_value_usd: r.implied_value_usd,
      growth_multiplier: r.model.growth_multiplier,
      maturity_multiplier: r.model.maturity_multiplier,
      category_multiplier: r.model.category_multiplier,
      chain_multiplier: r.model.chain_multiplier,
      on_watchlist: watchlist.has(r.slug),
      farm_steps: r.farm_steps,
    })),
    live,
    excluded,
  };
}

/** The dashboard data as a script body the page can load from disk. */
export function dataScript(data: RadarData): string {
  return `window.RADAR_DATA = ${JSON.stringify(data)};\n`;
}

// ---------------------------------------------------------------------------
// Farm plans. Six steps per protocol, each a single string of 20–600 chars,
// each starting with a verb and carrying its precondition, its cost and its
// time. The plan is generated from the protocol's own record — category,
// chains, TVL and age — never from a hand-written list of protocol names.
// ---------------------------------------------------------------------------

/** The first chain the protocol names, or a neutral phrase when it names none. */
function mainChain(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** Position size for one farm, scaled to the protocol's own TVL tier. */
function positionSize(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  return 50;
}

/** How long to hold the qualifying position, from the protocol's age. */
function holdDays(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** The one core action for the protocol's category, in a farmer's words. */
function coreAction(p: SnapshotProtocol, size: number, chain: string): string {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('cdp') || c.includes('collateral')) {
    return `Open a vault on ${name} on ${chain}: deposit $${size} of collateral and mint a modest amount of its stablecoin against it, keeping the ratio comfortably above liquidation`;
  }
  if (c.includes('lend')) {
    return `Supply $${size} of USDC as collateral to ${name} on ${chain}, then borrow a small amount against it so the position counts as active on both sides`;
  }
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm')) {
    return `Provide $${size} of liquidity to ${name}'s main pool on ${chain}, split evenly across the pair so the position starts balanced`;
  }
  if (c.includes('bridge')) {
    return `Bridge $${size} of USDC to ${chain} through ${name}, then use the bridged funds inside its app so the trip is recorded as real usage`;
  }
  if (c.includes('staking') || c.includes('restak')) {
    return `Stake $${size} of the chain's staking asset through ${name} on ${chain} and keep the receipt token in the same wallet`;
  }
  if (c.includes('derivative') || c.includes('perpetual')) {
    return `Deposit $${size} of USDC as margin on ${name} and open one small hedged position, sized so a normal week of funding cannot liquidate it`;
  }
  if (c.includes('curator') || c.includes('allocator')) {
    return `Deposit $${size} into a ${name} vault on ${chain} and keep the vault shares untouched for the full holding period`;
  }
  if (c.includes('rwa') || c.includes('stable')) {
    return `Mint or deposit $${size} of the protocol's yield asset through ${name} on ${chain} and hold it in the farming wallet`;
  }
  if (c.includes('insurance')) {
    return `Buy $${size} of cover from ${name} on ${chain} and keep the policy active for the full holding period`;
  }
  if (c.includes('prediction')) {
    return `Fund the account with $${size} on ${name} and place one small position in a liquid market, then let it settle naturally`;
  }
  return `Deposit $${size} of USDC into ${name} on ${chain} and keep the position open for the full holding period`;
}

/** Fit one step into the gate's 20–600 character window. */
function fitStep(text: string): string {
  let s = text.trim();
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Keep records as you go.`;
  return s;
}

/**
 * Six steps: verify the launch has really not happened, prepare the wallet,
 * take the category's core action, add a second touchpoint, hold and tend
 * the position, then review on a schedule with an exit rule.
 */
export function farmPlan(p: SnapshotProtocol, age: number | null): FarmStepText[] {
  const chain = mainChain(p);
  const size = positionSize(p);
  const hold = holdDays(age);
  const ageNote =
    age === null
      ? 'its listing date is unknown, so treat the shorter window as a reason to re-check sooner, not to skip it'
      : age < 30
        ? `it has only been tracked for ${age} days, so re-check sooner and size cautiously until its record lengthens`
        : `it has been tracked for ${age} days, so its record is long enough to judge the pattern`;
  const steps = [
    `Confirm ${p.name} still records no token: check its official site and docs for a contract address or a CoinGecko listing before spending anything. Cost: $0. Time: 15 minutes.`,
    `Prepare a fresh wallet on ${chain} with $${size + 25} of working capital plus the chain's gas token — $${size} for step 3 and $25 for step 4, gas separate; ${p.chains.length > 1 ? `${p.name} counts ${p.chains.length} chains, and ${chain} is the first chain in its snapshot record, so start there` : p.chains.length === 1 ? `${p.name} runs on one chain, ${chain}, so start there` : `the snapshot records no chain for ${p.name}, so confirm its main chain in its docs before funding the wallet`}. Cost: $0 beyond gas. Time: 20 minutes.`,
    `${coreAction(p, size, chain)}. Cost: $${size} committed. Time: 30 minutes including approvals.`,
    `Add a second, separate touchpoint inside ${p.name}: deposit $25 into a different pool, vault or market than the one used in step 3 — not a second deposit into the same pool — so the wallet reads as a user rather than a single deposit. Cost: $25. Time: 15 minutes.`,
    `Hold every position for at least ${hold} days and re-check the position weekly; ${ageNote}. Cost: gas only. Time: 5 minutes a week.`,
    `Review the farm every Sunday: exit if ${p.name} announces a snapshot date you cannot meet, ships a token through another vehicle, or its TVL falls by half from the level in this board. Cost: $0. Time: 10 minutes a week.`,
  ];
  return steps.map(fitStep);
}

/**
 * The gate's shape, checked locally before anything is submitted: the board
 * holds 100–4000 rows, covers every watchlist slug, ranks run 1..N with
 * implied values that never rise as rank ascends, and every farm plan has
 * 3–12 steps of 20–600 characters. Returns the first problem, or null.
 */
export function boardIssue(rows: BoardRow[], snapshot: Snapshot): string | null {
  if (rows.length < 100 || rows.length > 4000) {
    return `board holds ${rows.length} rows, outside the 100..4000 the gate allows`;
  }
  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.slug)) return `slug ${row.slug} appears twice`;
    seen.add(row.slug);
    if (row.rank < 1 || row.rank !== rows.indexOf(row) + 1) return `rank ${row.rank} is out of sequence`;
    if (!Number.isInteger(row.implied_value_usd) || row.implied_value_usd < 1) {
      return `${row.slug} has a non-positive implied value`;
    }
    if (row.farm_steps.length < 3 || row.farm_steps.length > 12) {
      return `${row.slug} has ${row.farm_steps.length} farm steps, outside 3..12`;
    }
    for (const step of row.farm_steps) {
      const len = step.trim().length;
      if (len < 20 || len > 600) return `${row.slug} has a farm step of ${len} characters`;
    }
  }
  for (let i = 1; i < rows.length; i++) {
    if (rows[i]!.implied_value_usd > rows[i - 1]!.implied_value_usd) {
      return `implied value rises at rank ${rows[i]!.rank}`;
    }
  }
  for (const slug of snapshot.watchlist) {
    if (!seen.has(slug)) return `watchlist slug ${slug} is missing from the board`;
  }
  return null;
}

/** Parse and shape-check the sealed snapshot; throws SnapshotError. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot is not valid JSON');
  }
  if (typeof raw !== 'object' || raw === null) throw new SnapshotError('snapshot is not an object');
  const doc = raw as Record<string, unknown>;
  if (typeof doc.as_of !== 'string' || typeof doc.source !== 'string') {
    throw new SnapshotError('snapshot lacks as_of or source');
  }
  if (!isFiniteNumber(doc.floor_usd)) throw new SnapshotError('snapshot lacks floor_usd');
  if (!Array.isArray(doc.protocols) || !Array.isArray(doc.watchlist)) {
    throw new SnapshotError('snapshot lacks protocols or watchlist');
  }
  return doc as unknown as Snapshot;
}
