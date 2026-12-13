// Token Launch Radar — dashboard logic.
//
// A single static page over data.js (window.RADAR_DATA), written by main.ts
// from the same board.json the gate checks. No network, no framework, no
// fetch: open it from disk and it renders identically. Hash routes:
//   #/                     the board (verdict, top pick, tables, method)
//   #/?cat=..&chain=..     the board with filters already applied
//   #/protocol/<slug>      one protocol's detail view

'use strict';

const DATA = window.RADAR_DATA;
const root = document.getElementById('board');

/* ---------------------------------------------------------------- helpers */

function el(tag, cls, text) {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
}

function fmtUsd(n) {
  if (n === null || n === undefined) return '—';
  if (n >= 1e9) return `$${(n / 1e9).toFixed(2)}B`;
  if (n >= 1e6) return `$${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `$${(n / 1e3).toFixed(0)}K`;
  return `$${n}`;
}

function fmtFull(n) {
  return n === null || n === undefined ? '—' : `$${n.toLocaleString('en-US')}`;
}

function fmtPct(n) {
  if (n === null || n === undefined) return '—';
  const rounded = Number(n.toFixed(2));
  const sign = rounded > 0 ? '+' : '';
  return `${sign}${rounded}%`;
}

/** A 7-day change for table cells: an arrow as well as a colour, so the
 *  direction never depends on colour alone. */
function fmtChange(n) {
  if (n === null || n === undefined) return '—';
  const arrow = n > 0 ? '↑ ' : n < 0 ? '↓ ' : '';
  return `${arrow}${fmtPct(n)}`;
}

function holdDays(age) {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

/** Farm difficulty from the plan's own shape: the plan farms one chain
 *  (the first listed), so difficulty reads the holding period, not how
 *  many chains the protocol happens to run on. */
function difficulty(row) {
  const hold = holdDays(row.age_days);
  if (hold >= 60) return 'Advanced';
  if (hold >= 45) return 'Moderate';
  return 'Simple';
}

const CATEGORY_WHY = {
  'Dexs': 'trading fees map straight onto token value',
  'Derivatives': 'derivatives venues lean on governance and incentive tokens',
  'Lending': 'lending is the most reliably tokenised category in DeFi',
  'CDP': 'a stablecoin issuer needs a governance token to steer collateral',
  'Onchain Capital Allocator': 'allocators can share yield with a token',
  'RWA': 'compliance and real-asset onboarding are scarce, premium skills',
  'Restaking': 'restaking already has launched comparables to price against',
  'Risk Curators': 'curators earn real fees, though they tokenise slowly',
  'Basis Trading': 'basis strategies earn steadily but are easy to copy',
  'Liquidity Manager': 'liquidity tooling is useful and moderately tokenisable',
  'Staking Pool': 'staking pools compete with already-tokenised incumbents',
  'Yield Aggregator': 'aggregators sit on other protocols’ tokens and get squeezed',
};

function bySlug(slug) {
  return DATA.rows.find((r) => r.slug === slug) || null;
}

/* ---------------------------------------------------------------- routing */

function parseHash() {
  const hash = location.hash.replace(/^#/, '') || '/';
  const [path, query] = hash.split('?');
  const params = new URLSearchParams(query || '');
  const detail = path.match(/^\/protocol\/(.+)$/);
  if (detail) {
    let slug = detail[1];
    try { slug = decodeURIComponent(slug); } catch { /* keep raw slug */ }
    return { view: 'detail', slug };
  }
  return {
    view: 'board',
    cat: params.get('cat') || '',
    chain: params.get('chain') || '',
    band: params.get('band') || '',
    watch: params.get('watch') === '1',
  };
}

function boardHash(f) {
  const params = new URLSearchParams();
  if (f.cat) params.set('cat', f.cat);
  if (f.chain) params.set('chain', f.chain);
  if (f.band) params.set('band', f.band);
  if (f.watch) params.set('watch', '1');
  const q = params.toString();
  return q ? `#/?${q}` : '#/';
}

/* ------------------------------------------------------------------ board */

const state = { sortKey: 'rank', sortDir: 1, showExcluded: false };
let keepScrollOnce = false;

function heroReasons(row) {
  const tvlRank = [...DATA.rows].sort((a, b) => b.tvl_usd - a.tvl_usd).indexOf(row) + 1;
  const reasons = [];
  reasons.push(
    `Scale first: ${fmtFull(row.tvl_usd)} of TVL — #${tvlRank} of ${DATA.board_size} pre-token protocols on this board, and size is what a launch price is built on.`,
  );
  const growth =
    row.change_7d === null
      ? 'no 7-day reading in the snapshot, so growth is scored neutral (×1.00) — missing data is neither rewarded nor punished'
      : `TVL moved ${fmtPct(row.change_7d)} in the 7 days to the snapshot, a growth multiplier of ×${row.growth_multiplier.toFixed(2)}`;
  const maturity = row.age_unknown
    ? 'its listing date is unknown, so maturity is costed at a cautious 365 days, never at full marks'
    : `tracked for ${row.age_days} days, a maturity multiplier of ×${row.maturity_multiplier.toFixed(2)}`;
  reasons.push(`Momentum and staying power: ${growth}; ${maturity}.`);
  const why = CATEGORY_WHY[row.category] || 'a category the model leaves at the neutral ×1.00';
  const chains =
    row.chains.length >= 2
      ? `, and it already runs on ${row.chains.length} chains (×${row.chain_multiplier.toFixed(2)})`
      : '';
  reasons.push(`Category: ${row.category || 'uncategorised'} at ×${row.category_multiplier.toFixed(2)} — ${why}${chains}.`);
  return reasons;
}

function watchlistMisses() {
  return DATA.rows.filter((r) => !r.on_watchlist && r.tvl_usd >= DATA.floor_usd);
}

function renderVerdict(top) {
  const wrap = el('div', 'verdict');
  const misses = watchlistMisses();
  const biggest = misses.reduce((a, r) => (r.tvl_usd > a.tvl_usd ? r : a), misses[0]);
  const claim = el('div', 'claim');
  claim.append('The official watchlist missed the biggest pre-token protocol in its own snapshot: ');
  claim.appendChild(el('strong', null, `${biggest.name} (${fmtUsd(biggest.tvl_usd)} TVL)`));
  claim.append(
    ` is not on it — and neither are ${misses.length - 1} other clean pre-token protocols above the watchlist's own ` +
    `${fmtUsd(DATA.floor_usd)} floor. This radar covers all ${DATA.watchlist_size} watchlist protocols, finds those ` +
    `${misses.length}, and ranks ${DATA.board_size} pre-token protocols in all; `,
  );
  claim.appendChild(el('strong', null, top.name));
  claim.append(' carries the highest implied launch value.');
  wrap.appendChild(claim);
  const caps = el('div', 'capsules');
  const cap = (label, value) => {
    const c = el('span', 'capsule');
    c.append(`${label} `);
    c.appendChild(el('b', null, value));
    return c;
  };
  caps.appendChild(cap('Data as of', DATA.as_of));
  caps.appendChild(cap('Watchlist covered', `${DATA.watchlist_size}/${DATA.watchlist_size}`));
  caps.appendChild(cap('Above-floor finds the watchlist missed', `${misses.length}`));
  caps.appendChild(cap('Board', `${DATA.board_size} rows`));
  caps.appendChild(cap('Excluded by the full rules', `${DATA.excluded_size}`));
  wrap.appendChild(caps);
  return wrap;
}

function renderHero(top) {
  // Two stacked bands: identity and value on top, then reasons and first
  // steps side by side at equal height — no half-empty column, and the
  // whole card stays short enough for the top-10 table to share the
  // first screen.
  const hero = el('div', 'hero');
  const headRow = el('div', 'hero-head');
  const titleBlock = el('div');
  titleBlock.appendChild(el('div', 'kicker', 'Top pick — highest implied launch value'));
  titleBlock.appendChild(el('h2', null, top.name));
  const tags = el('div', 'tags');
  tags.appendChild(el('span', 'tag hot', top.category || 'Uncategorised'));
  tags.appendChild(el('span', 'tag', top.on_watchlist ? 'Official watchlist' : 'Radar find'));
  tags.appendChild(el('span', 'tag', 'Pre-token'));
  // The hero shows the first few chains and counts the rest: eleven chain
  // tags would wrap the head row three lines deep and push the board off
  // the first screen. The detail view still lists every chain.
  const shownChains = top.chains.slice(0, 4);
  for (const chain of shownChains) tags.appendChild(el('span', 'tag', chain));
  if (top.chains.length > shownChains.length) {
    const extra = top.chains.length - shownChains.length;
    tags.appendChild(el('span', 'tag', `+${extra} chain${extra === 1 ? '' : 's'}`));
  }
  titleBlock.appendChild(tags);
  headRow.appendChild(titleBlock);
  const valueBlock = el('div', 'hero-value');
  valueBlock.appendChild(el('div', 'value', fmtUsd(top.implied_value_usd)));
  valueBlock.appendChild(el('div', 'value-label', 'implied launch value'));
  headRow.appendChild(valueBlock);
  hero.appendChild(headRow);
  hero.appendChild(
    el('div', 'formula-line', 'implied launch value = TVL × 0.25 × growth × maturity × category × chains — every factor is printed in the detail view'),
  );
  const cols = el('div', 'hero-cols');
  const leftCol = el('div', 'hero-col');
  leftCol.appendChild(el('h3', null, 'Why it ranks first'));
  const ul = el('ul');
  for (const reason of heroReasons(top)) ul.appendChild(el('li', null, reason));
  leftCol.appendChild(ul);
  const linkP = el('p', 'hero-link');
  const a = el('a', null, `Open the full breakdown for ${top.name} →`);
  a.href = `#/protocol/${encodeURIComponent(top.slug)}`;
  linkP.appendChild(a);
  leftCol.appendChild(linkP);
  cols.appendChild(leftCol);
  const rightCol = el('div', 'hero-col');
  rightCol.appendChild(el('h3', null, 'Start here — the first three farm steps'));
  const steps = el('ol', 'steps');
  for (const step of top.farm_steps.slice(0, 3)) steps.appendChild(el('li', null, step));
  rightCol.appendChild(steps);
  cols.appendChild(rightCol);
  hero.appendChild(cols);
  return hero;
}

function rowCells(row, withBar, maxImplied) {
  const tr = document.createElement('tr');
  const rank = el('td', 'rank', String(row.rank));
  const name = document.createElement('td');
  const link = el('a', null, row.name);
  link.href = `#/protocol/${encodeURIComponent(row.slug)}`;
  name.appendChild(link);
  name.appendChild(document.createTextNode(' '));
  name.appendChild(el('span', row.on_watchlist ? 'pill watch' : 'pill', row.on_watchlist ? 'watchlist' : 'radar find'));
  const cat = el('td', null, row.category || '—');
  const chains = el('td', null, row.chains.join(', ') || '—');
  const tvl = el('td', 'num', fmtUsd(row.tvl_usd));
  const change = el('td', 'num', fmtChange(row.change_7d));
  if (row.change_7d !== null) change.className += row.change_7d >= 0 ? ' pos' : ' neg';
  const implied = document.createElement('td');
  implied.className = 'num';
  if (withBar) {
    const wrap = el('div', 'bar-wrap');
    const bar = el('div', 'bar');
    bar.style.width = `${Math.max(2, Math.round((row.implied_value_usd / maxImplied) * 90))}px`;
    wrap.appendChild(bar);
    wrap.appendChild(el('span', 'bar-num', fmtUsd(row.implied_value_usd)));
    implied.appendChild(wrap);
  } else {
    implied.textContent = fmtUsd(row.implied_value_usd);
  }
  const diff = el('td', null, difficulty(row));
  tr.append(rank, name, cat, chains, tvl, change, implied, diff);
  return tr;
}

function tableHead(sortable) {
  const thead = document.createElement('thead');
  const tr = document.createElement('tr');
  const cols = [
    ['rank', 'Rank', false],
    ['name', 'Protocol', true],
    ['category', 'Category', true],
    ['chains', 'Chains', false],
    ['tvl_usd', 'TVL', true],
    ['change_7d', '7d change', true],
    ['implied_value_usd', 'Implied launch value', true],
    ['difficulty', 'Farm difficulty', false],
  ];
  for (const [key, label, canSort] of cols) {
    const th = el('th', key === 'tvl_usd' || key === 'change_7d' || key === 'implied_value_usd' ? 'num' : null, label);
    if (sortable && canSort) {
      th.addEventListener('click', () => {
        if (state.sortKey === key) state.sortDir *= -1;
        else { state.sortKey = key; state.sortDir = 1; }
        render(true);
      });
    } else {
      th.classList.add('nosort');
    }
    tr.appendChild(th);
  }
  thead.appendChild(tr);
  return thead;
}

function sortedRows(rows) {
  const out = [...rows];
  const key = state.sortKey;
  if (key === 'rank') return out.sort((a, b) => a.rank - b.rank);
  out.sort((a, b) => {
    const av = a[key];
    const bv = b[key];
    if (av === null && bv === null) return 0;
    if (av === null) return 1;
    if (bv === null) return -1;
    if (typeof av === 'string') return av.localeCompare(bv) * state.sortDir;
    return (av - bv) * state.sortDir;
  });
  return out;
}

function applyFilters(f) {
  return DATA.rows.filter((row) => {
    if (f.cat && row.category !== f.cat) return false;
    if (f.chain && !row.chains.includes(f.chain)) return false;
    if (f.watch && !row.on_watchlist) return false;
    if (f.band === 'big' && row.implied_value_usd < 100_000_000) return false;
    if (f.band === 'mid' && (row.implied_value_usd < 10_000_000 || row.implied_value_usd >= 100_000_000)) return false;
    if (f.band === 'small' && row.implied_value_usd >= 10_000_000) return false;
    return true;
  });
}

function renderFilters(f, shown) {
  const box = el('div', 'filters');
  const categories = [...new Set(DATA.rows.map((r) => r.category).filter(Boolean))].sort();
  const chains = [...new Set(DATA.rows.flatMap((r) => r.chains))].sort();
  const makeSelect = (label, value, options, onChange) => {
    const lab = el('label', null, label);
    const sel = document.createElement('select');
    for (const [v, text] of options) {
      const opt = document.createElement('option');
      opt.value = v;
      opt.textContent = text;
      if (v === value) opt.selected = true;
      sel.appendChild(opt);
    }
    sel.addEventListener('change', () => onChange(sel.value));
    lab.appendChild(sel);
    return lab;
  };
  const go = (patch) => { keepScrollOnce = true; location.hash = boardHash({ ...f, ...patch }); };
  box.appendChild(makeSelect('Category', f.cat, [['', 'All categories'], ...categories.map((c) => [c, c])], (v) => go({ cat: v })));
  box.appendChild(makeSelect('Chain', f.chain, [['', 'All chains'], ...chains.map((c) => [c, c])], (v) => go({ chain: v })));
  box.appendChild(makeSelect('Implied launch value', f.band, [['', 'Any size'], ['big', '≥ $100M'], ['mid', '$10M – under $100M'], ['small', '< $10M']], (v) => go({ band: v })));
  const check = el('label', 'check');
  const cb = document.createElement('input');
  cb.type = 'checkbox';
  cb.checked = f.watch;
  cb.addEventListener('change', () => go({ watch: cb.checked }));
  check.append(cb, document.createTextNode('Watchlist only'));
  box.appendChild(check);
  const wrap = document.createElement('div');
  wrap.appendChild(box);

  // Active filters are echoed as removable chips, so a reader always knows
  // exactly which slice of the board they are looking at.
  const active = [];
  if (f.cat) active.push([`Category: ${f.cat}`, { cat: '' }]);
  if (f.chain) active.push([`Chain: ${f.chain}`, { chain: '' }]);
  if (f.band) {
    const bandLabel = { big: 'Implied launch value ≥ $100M', mid: 'Implied launch value $10M – under $100M', small: 'Implied launch value < $10M' }[f.band];
    active.push([bandLabel, { band: '' }]);
  }
  if (f.watch) active.push(['Watchlist only', { watch: false }]);
  if (active.length > 0) {
    const chips = el('div', 'chips');
    chips.appendChild(el('span', 'chips-label', 'Filtered by:'));
    for (const [label, patch] of active) {
      const chip = el('button', 'chip', `${label} ×`);
      chip.addEventListener('click', () => go(patch));
      chips.appendChild(chip);
    }
    wrap.appendChild(chips);
  }

  const exRow = el('div', 'exrow');
  const status = el('div', 'statusbar');
  const seg = (label, value) => {
    const s = el('span');
    s.append(`${label} `);
    s.appendChild(el('b', null, value));
    return s;
  };
  if (active.length > 0) {
    status.appendChild(seg('Filtered view', `${shown} of ${DATA.board_size} rows match`));
  } else {
    status.appendChild(seg('Showing', `${shown} of ${DATA.board_size}`));
    status.appendChild(seg('Watchlist', `${DATA.watchlist_size}`));
    status.appendChild(seg('Beyond the watchlist', `${DATA.early_size}`));
    status.appendChild(seg('Live comparison set', `${DATA.live_size} (separate view below)`));
  }
  status.appendChild(seg('Data as of', DATA.as_of));
  exRow.appendChild(status);
  // The exclusion list is a read-only audit drawer, not a filter, so it
  // lives on its own row, labelled as such.
  const exBtn = el('button', 'exbtn', state.showExcluded
    ? `Hide the excluded ${DATA.excluded_size}`
    : `Show the excluded ${DATA.excluded_size} (read-only)`);
  exBtn.addEventListener('click', () => { state.showExcluded = !state.showExcluded; render(true); });
  exRow.appendChild(exBtn);
  wrap.appendChild(exRow);
  if (state.showExcluded) wrap.appendChild(renderExcluded());
  return wrap;
}

function renderExcluded() {
  const drawer = el('div', 'drawer');
  drawer.appendChild(el('h3', null, `Excluded by the full rules (${DATA.excluded_size})`));
  drawer.appendChild(el('p', null,
    'A loose first pass — pre-token, not an exchange, not a versioned pool — would have boarded every protocol below. ' +
    'The watchlist’s own definition refuses them: each is a wrapped, staked or bridged product of a token that already ' +
    'trades, or an exchange’s own product. They are listed for audit and never ranked.'));
  const ul = el('ul');
  for (const row of DATA.excluded) {
    const li = el('li');
    li.append(`${row.name} (${fmtUsd(row.tvl_usd)}) — `);
    li.appendChild(el('span', 'why', row.reason));
    ul.appendChild(li);
  }
  drawer.appendChild(ul);
  return drawer;
}

function renderLive() {
  const section = el('section');
  section.appendChild(el('h2', null, 'Already trading — the comparison set'));
  const ratios = DATA.live.filter((r) => r.tvl_usd > 0).map((r) => r.mcap_usd / r.tvl_usd).sort((a, b) => a - b);
  const median = ratios.length ? ratios[Math.floor(ratios.length / 2)] : null;
  section.appendChild(el('div', 'sub',
    'These protocols already have a token, so the market — not the model — sets their value. ' +
    'They are never ranked with the board; they are here so a reader can sanity-check the model’s numbers against real ones. ' +
    (median === null ? '' :
      `Their market caps run at a median of about ${median.toFixed(1)}× TVL, so radar-2's 0.25 base — roughly ` +
      '0.2–0.3× TVL once the multipliers land — prices a launch deliberately conservatively against what the market ' +
      'already pays for comparable protocols that trade.')));
  const table = document.createElement('table');
  const thead = document.createElement('thead');
  const htr = document.createElement('tr');
  for (const [label, cls] of [['Protocol', null], ['Category', null], ['Chains', null], ['TVL', 'num'], ['Market cap', 'num'], ['7d change', 'num']]) {
    htr.appendChild(el('th', cls, label));
  }
  thead.appendChild(htr);
  table.appendChild(thead);
  const tbody = document.createElement('tbody');
  for (const row of DATA.live) {
    const tr = document.createElement('tr');
    const chg = el('td', 'num', fmtChange(row.change_7d));
    if (row.change_7d !== null) chg.className += row.change_7d >= 0 ? ' pos' : ' neg';
    tr.append(
      el('td', null, row.name),
      el('td', null, row.category || '—'),
      el('td', null, row.chains.join(', ') || '—'),
      el('td', 'num', fmtUsd(row.tvl_usd)),
      el('td', 'num', fmtUsd(row.mcap_usd)),
      chg,
    );
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  section.appendChild(table);
  return section;
}

function renderMethod(top) {
  const section = el('section', 'method');
  section.appendChild(el('h2', null, 'How this board is built'));
  section.appendChild(el('p', null,
    `One sealed snapshot: every protocol DefiLlama tracked at ${fmtFull(DATA.floor_usd)} of TVL or more, plus a clean pool of smaller finds below that floor, fetched ${DATA.as_of}. ` +
    'The snapshot holds raw records only — no ranking, no value, no plan. Everything else on this page is derived from it, in the open.'));
  const formula = el('div', 'formula',
    'implied value = TVL × 0.25 × growth × maturity × category × chains');
  section.appendChild(formula);
  section.appendChild(el('h3', null, 'The model (radar-2)'));
  section.appendChild(el('p', null,
    'Growth reads the 7-day TVL change, clamped to −60%…+120% and weighted 0.5. Maturity rises from 0.6 to 1.0 across ' +
    '1,095 days of being tracked. The category multiplier prices how strongly a category’s fees and governance usually ' +
    'support a token (Dexs ×1.15 at the top, Yield Aggregator ×0.95 at the bottom; only the named categories carry an ' +
    'adjustment, everything else stays at the neutral ×1.00). Running on two or more chains adds ×1.05. ' +
    'The baseline constants are kept from the baseline radar-1 model so the two readings stay comparable; the extra ' +
    'explanation here comes from the two added multipliers and from the missing-data rules below.'));
  section.appendChild(el('h3', null, 'Missing data is a stated decision, not a silent default'));
  section.appendChild(el('p', null,
    'No 7-day change in the snapshot means no observation: the growth factor stays neutral at ×1.00, neither a bonus nor ' +
    'a penalty, and the row shows “—”. No listing date means the model internally assumes a cautious 365 days — never ' +
    'full maturity for a protocol whose age is unknown — while the row itself keeps “age unknown” in plain sight.'));
  section.appendChild(el('h3', null, `Why ${DATA.board_size} rows, and why ${DATA.excluded_size} familiar names are missing`));
  section.appendChild(el('p', null,
    `The board covers all ${DATA.watchlist_size} watchlist protocols, then applies the watchlist’s own definition — no token, ` +
    'and not a wrapped, staked or bridged product of one that trades — to every other protocol in the snapshot, above the ' +
    `floor as well as below it: the watchlist is a floor, never a ceiling, and it left out ${DATA.rows.filter((r) => !r.on_watchlist && r.tvl_usd >= DATA.floor_usd).length} clean pre-token ` +
    'protocols above its own floor, which this board includes. A loose first pass boards ' +
    `${DATA.excluded_size} protocols that definition refuses (bridges, liquid-staking wrappers, exchange ` +
    'products); this board excludes them, backfills with the next clean protocols, and lands on ' +
    `${DATA.board_size} rows that all pass the full rules. The excluded ${DATA.excluded_size} are listed above, with reasons.`));
  section.appendChild(el('h3', null, 'Three fair challenges'));
  section.appendChild(el('p', null,
    '“Where do ×1.05 and ×1.10 come from?” They are stated judgements about post-launch valuation elasticity by category, ' +
    `printed here and in every row’s breakdown so they can be disagreed with precisely. “Is ${DATA.board_size} rows enough?” The gate ` +
    'allows 100–4,000; the watchlist is covered whole, and every early row passes the full rules. “Why assume 365 days ' +
    'for an unknown age?” Because the alternative — full maturity for missing data — would pay a bonus for having no record.'));
  return section;
}

function renderGap() {
  const misses = watchlistMisses();
  const section = el('section');
  section.appendChild(el('h2', null, 'Beyond the watchlist — the gap, in the open'));
  section.appendChild(el('div', 'sub',
    `Every clean pre-token protocol at or above the watchlist's own ${fmtUsd(DATA.floor_usd)} floor that the ` +
    `${DATA.watchlist_size}-protocol watchlist left out, ranked here by the same model. ` +
    'Each one passes the watchlist’s own definition: no token, and not a wrapped, staked or bridged product of one that trades.'));
  const table = document.createElement('table');
  const thead = document.createElement('thead');
  const htr = document.createElement('tr');
  for (const [label, cls] of [['Rank', 'num'], ['Protocol', null], ['Category', null], ['TVL', 'num'], ['Implied launch value', 'num']]) {
    htr.appendChild(el('th', cls, label));
  }
  thead.appendChild(htr);
  table.appendChild(thead);
  const tbody = document.createElement('tbody');
  for (const row of misses) {
    const tr = document.createElement('tr');
    const name = document.createElement('td');
    const link = el('a', null, row.name);
    link.href = `#/protocol/${encodeURIComponent(row.slug)}`;
    name.appendChild(link);
    tr.append(
      el('td', 'num', `#${row.rank}`),
      name,
      el('td', null, row.category || '—'),
      el('td', 'num', fmtUsd(row.tvl_usd)),
      el('td', 'num', fmtUsd(row.implied_value_usd)),
    );
    tbody.appendChild(tr);
  }
  table.appendChild(tbody);
  section.appendChild(table);
  return section;
}

function renderBoard(f) {
  const top = DATA.rows[0];
  root.appendChild(renderVerdict(top));
  root.appendChild(renderHero(top));
  root.appendChild(renderGap());

  const topSection = el('section');
  topSection.appendChild(el('h2', null, 'The top 10'));
  topSection.appendChild(el('div', 'sub', 'Ranked by implied launch value. Open any protocol for the full breakdown and its farm plan.'));
  const t1 = document.createElement('table');
  t1.appendChild(tableHead(false));
  const tb1 = document.createElement('tbody');
  for (const row of DATA.rows.slice(0, 10)) tb1.appendChild(rowCells(row, true, top.implied_value_usd));
  t1.appendChild(tb1);
  topSection.appendChild(t1);
  root.appendChild(topSection);

  const allSection = el('section');
  allSection.appendChild(el('h2', null, `The full board — ${DATA.board_size} protocols`));
  allSection.appendChild(el('div', 'sub', 'Filter by category, chain and size; click a column to sort. The count in the status bar follows the filters.'));
  const filtered = applyFilters(f);
  allSection.appendChild(renderFilters(f, filtered.length));
  if (filtered.length === 0) {
    allSection.appendChild(el('div', 'empty', `No protocols match the current filters — showing 0 of ${DATA.board_size}. Loosen a filter to see more of the board.`));
  } else {
    const t2 = document.createElement('table');
    t2.appendChild(tableHead(true));
    const tb2 = document.createElement('tbody');
    for (const row of sortedRows(filtered)) tb2.appendChild(rowCells(row, false, top.implied_value_usd));
    t2.appendChild(tb2);
    allSection.appendChild(t2);
  }
  root.appendChild(allSection);

  root.appendChild(renderLive());
  root.appendChild(renderMethod(top));

  const footer = el('footer');
  footer.appendChild(el('span', null, `Board: ${DATA.board_size} rows · ${DATA.watchlist_size} watchlist · ${DATA.early_size} beyond it`));
  footer.appendChild(el('span', null, `Live comparison: ${DATA.live_size} already-trading protocols, never ranked`));
  footer.appendChild(el('span', null, `Model ${DATA.model_version} · Data: ${DATA.source}`));
  root.appendChild(footer);
}

/* ----------------------------------------------------------------- detail */

/** The detail view's one-line conclusion, built from the row's own numbers:
 *  its TVL rank on the board, how many chains it runs on, how long it has
 *  been tracked, and which factors actually lift its value. */
function detailConclusion(row) {
  const tvlRank = [...DATA.rows].sort((a, b) => b.tvl_usd - a.tvl_usd).indexOf(row) + 1;
  const drivers = ['scale'];
  if (row.growth_multiplier > 1) drivers.push('growth');
  if (row.category_multiplier > 1) drivers.push('category');
  if (row.chain_multiplier > 1) drivers.push('multi-chain reach');
  const days = row.age_unknown || row.age_days === null ? 'age unknown' : `tracked ${row.age_days} days`;
  return `TVL rank #${tvlRank} · ${row.chains.length} chain${row.chains.length === 1 ? '' : 's'} · ${days} — value carried mainly by ${drivers.join(', ')}`;
}

function radarSvg(row) {
  // Six axes, each scored 0..1 against the board itself. The shape is a
  // picture of relative standing only — it never feeds the ranking, and the
  // caption under it says so.
  const maxTvl = Math.max(...DATA.rows.map((r) => r.tvl_usd));
  const logShare = (v, max) => Math.log10(v + 1) / Math.log10(max + 1);
  const scores = [
    ['TVL', logShare(row.tvl_usd, maxTvl)],
    ['7d move', row.change_7d === null ? 0.5 : Math.min(1, Math.max(0, (row.change_7d + 60) / 180))],
    ['Maturity', (row.maturity_multiplier - 0.6) / 0.4],
    ['Category', Math.min(1, Math.max(0, (row.category_multiplier - 0.95) / 0.2))],
    ['Chains', Math.min(1, row.chains.length / 6)],
    ['Age', Math.min(1, (row.age_days === null ? 365 : row.age_days) / 1095)],
  ];
  const cx = 130;
  const cy = 118;
  const R = 84;
  const point = (i, frac) => {
    const angle = (Math.PI * 2 * i) / 6 - Math.PI / 2;
    return [cx + R * frac * Math.cos(angle), cy + R * frac * Math.sin(angle)];
  };
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('width', '260');
  svg.setAttribute('height', '236');
  svg.setAttribute('role', 'img');
  for (const ring of [1, 0.66, 0.33]) {
    const poly = document.createElementNS(ns, 'polygon');
    poly.setAttribute('points', scores.map((_, i) => point(i, ring).join(',')).join(' '));
    poly.setAttribute('fill', 'none');
    poly.setAttribute('stroke', '#243447');
    svg.appendChild(poly);
  }
  const shape = document.createElementNS(ns, 'polygon');
  shape.setAttribute('points', scores.map(([, v], i) => point(i, Math.max(0.04, v)).join(',')).join(' '));
  shape.setAttribute('fill', 'rgba(255,180,84,0.28)');
  shape.setAttribute('stroke', '#ffb454');
  shape.setAttribute('stroke-width', '2');
  svg.appendChild(shape);
  // One dot per axis, carrying its score as a hover title, so the shape
  // can be read as numbers as well as seen.
  scores.forEach(([label, v], i) => {
    const [x, y] = point(i, Math.max(0.04, v));
    const dot = document.createElementNS(ns, 'circle');
    dot.setAttribute('cx', String(x));
    dot.setAttribute('cy', String(y));
    dot.setAttribute('r', '3.5');
    dot.setAttribute('fill', '#ffb454');
    const tip = document.createElementNS(ns, 'title');
    tip.textContent = `${label}: ${v.toFixed(2)}`;
    dot.appendChild(tip);
    svg.appendChild(dot);
  });
  scores.forEach(([label], i) => {
    const [x, y] = point(i, 1.22);
    const text = document.createElementNS(ns, 'text');
    text.setAttribute('x', String(x));
    text.setAttribute('y', String(y + 4));
    text.setAttribute('text-anchor', 'middle');
    text.setAttribute('fill', '#93a7ba');
    text.setAttribute('font-size', '13');
    text.textContent = label;
    svg.appendChild(text);
  });
  return svg;
}

function renderDetail(row) {
  const back = el('a', 'back', '← Back to the board');
  back.href = '#/';
  root.appendChild(back);

  const head = el('div', 'detail-head');
  const h1 = el('h1', null, `${row.name}`);
  head.appendChild(h1);
  head.appendChild(el('div', 'detail-conclusion', detailConclusion(row)));
  const tags = el('div', 'tags');
  tags.appendChild(el('span', 'tag hot', `Rank #${row.rank} of ${DATA.board_size}`));
  tags.appendChild(el('span', 'tag', row.category || 'Uncategorised'));
  tags.appendChild(el('span', 'tag', 'Pre-token'));
  tags.appendChild(el('span', 'tag', row.on_watchlist ? 'Official watchlist' : 'Radar find'));
  head.appendChild(tags);
  root.appendChild(head);

  const grid = el('div', 'detail-grid');
  const main = document.createElement('div');

  const breakdown = el('div', 'card');
  breakdown.appendChild(el('h2', null, 'How this implied value is calculated'));
  const mult = el('div', 'multiply');
  const factor = (value, label) => {
    const f = el('span', 'factor');
    f.appendChild(el('b', null, value));
    f.appendChild(el('span', null, label));
    return f;
  };
  mult.appendChild(factor(fmtUsd(row.tvl_usd), 'TVL'));
  mult.appendChild(el('span', 'op', '×'));
  mult.appendChild(factor('0.25', 'base'));
  mult.appendChild(el('span', 'op', '×'));
  // Factors print bare, six decimals: the × between them is the operator,
  // so a × inside a factor would print the multiplication twice.
  mult.appendChild(factor(row.growth_multiplier.toFixed(6), 'growth'));
  mult.appendChild(el('span', 'op', '×'));
  mult.appendChild(factor(row.maturity_multiplier.toFixed(6), 'maturity'));
  mult.appendChild(el('span', 'op', '×'));
  mult.appendChild(factor(row.category_multiplier.toFixed(6), 'category'));
  mult.appendChild(el('span', 'op', '×'));
  mult.appendChild(factor(row.chain_multiplier.toFixed(6), 'chains'));
  mult.appendChild(el('span', 'op', '='));
  mult.appendChild(el('span', 'equals', fmtUsd(row.implied_value_usd)));
  breakdown.appendChild(mult);
  const exact = el('div', 'exact-line');
  exact.append('Exact model output: ');
  exact.appendChild(el('b', null, fmtFull(row.implied_value_usd)));
  exact.append(' (factors printed to six decimals; product rounded to whole dollars)');
  breakdown.appendChild(exact);
  const notes = el('ul', 'factor-notes');
  notes.appendChild(el('li', null, `TVL is the snapshot’s own figure: ${fmtFull(row.tvl_usd)} as of ${DATA.as_of}.`));
  notes.appendChild(el('li', null, row.change_7d === null
    ? 'Growth: no 7-day reading in the snapshot, so the factor is a neutral ×1.00 — no bonus, no penalty.'
    : `Growth: TVL changed ${fmtPct(row.change_7d)} over 7 days, clamped to −60%…+120% and weighted 0.5.`));
  notes.appendChild(el('li', null, row.age_unknown
    ? 'Maturity: listing date unknown, costed at a cautious 365 days inside the model; the row itself stays “age unknown”.'
    : `Maturity: tracked for ${row.age_days} days of the 1,095-day ramp from ×0.60 to ×1.00.`));
  notes.appendChild(el('li', null, `Category: ${row.category || 'uncategorised'} — ${CATEGORY_WHY[row.category] || 'left at the neutral ×1.00; only the named categories carry an adjustment'}.`));
  notes.appendChild(el('li', null, row.chains.length >= 2
    ? `Chains: live on ${row.chains.length} chains (${row.chains.join(', ')}), which earns the ×1.05 multi-chain factor.`
    : row.chains.length === 1
      ? 'Chains: single-chain in the snapshot, so no multi-chain factor.'
      : 'Chains: no chain recorded in the snapshot, so no multi-chain factor.'));
  breakdown.appendChild(notes);
  main.appendChild(breakdown);

  const farm = el('div', 'card');
  farm.style.marginTop = '20px';
  farm.appendChild(el('h2', null, `Farm plan — ${difficulty(row).toLowerCase()} difficulty`));
  const ol = el('ol', 'farm');
  for (const step of row.farm_steps) ol.appendChild(el('li', null, step));
  farm.appendChild(ol);
  main.appendChild(farm);
  grid.appendChild(main);

  const side = document.createElement('div');
  const radarCard = el('div', 'card radar-box');
  radarCard.appendChild(radarSvg(row));
  radarCard.appendChild(el('div', 'radar-note', 'Illustrative shape only — relative standing on six axes. It plays no part in the ranking.'));
  side.appendChild(radarCard);
  const facts = el('div', 'card');
  facts.style.marginTop = '20px';
  facts.appendChild(el('h2', null, 'The snapshot’s own record'));
  const dl = el('dl', 'kv');
  const pair = (k, v) => {
    dl.appendChild(el('dt', null, k));
    dl.appendChild(el('dd', null, v));
  };
  pair('Slug', row.slug);
  pair('Category', row.category || '—');
  pair('Chains', row.chains.join(', ') || '—');
  pair('TVL', fmtFull(row.tvl_usd));
  pair('7-day change', row.change_7d === null ? '— (no observation)' : fmtPct(row.change_7d));
  pair('Token market cap', row.mcap_usd === null ? 'none — pre-token' : fmtFull(row.mcap_usd));
  pair('Tracked since', row.listed_at || 'unknown');
  pair('Age at snapshot', row.age_unknown ? 'unknown (model assumes 365d)' : `${row.age_days} days`);
  facts.appendChild(dl);
  side.appendChild(facts);
  grid.appendChild(side);
  root.appendChild(grid);
}

/* ------------------------------------------------------------------- init */

function render(keepScroll) {
  const y = window.scrollY;
  root.textContent = '';
  root.setAttribute('aria-busy', 'false');
  const route = parseHash();
  if (route.view === 'detail') {
    const row = bySlug(route.slug);
    if (row) renderDetail(row);
    else renderBoard({ cat: '', chain: '', band: '', watch: false });
  } else {
    renderBoard(route);
  }
  window.scrollTo(0, keepScroll ? y : 0);
}

window.addEventListener('hashchange', () => { render(keepScrollOnce); keepScrollOnce = false; });
render();
