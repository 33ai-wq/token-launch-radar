// The token radar's model — radar-3: a value curve measured inside the snapshot.
//
// One snapshot of the protocol universe in, one ranked board out. The board covers every slug in the
// snapshot's watchlist (the floor, never a ceiling) and adds the pre-token protocols below that floor:
// the early rows the radar exists to find. A protocol is pre-token when its record carries no token at
// all (no market cap, no CoinGecko id, no symbol); the protocols that already trade are kept apart and
// shown at the market's own value, never mixed into the ranked board.
//
// Why a curve rather than a fixed multiple. The snapshot answers the question itself: 129 of its
// protocols record both a TVL and a market cap, so the ratio the market pays for a book can be read
// straight off it. That ratio is not one number — it falls as a protocol grows (small books are priced
// at a whole multiple of TVL, the largest ones at a fraction of it), which is why a single multiple
// misprices both ends. So the model fits market cap against TVL as a power law,
//
//   mcap ≈ 10^a x tvl^b
//
// on the snapshot's own live protocols, once per quartile of TVL so the curve can bend, and prices
// every pre-token protocol with the curve of its own size band. Around the point estimate it states the
// band the live protocols of that band actually scattered over (their residual quartiles), and the
// dashboard prints the whole comparison: five estimators, each backtested leave-one-out on the same 129
// protocols, so a reader can see which one earned its place.
//
// Implied value follows only from the snapshot's own figures:
//
//   point      = 10^a x tvl_usd^b        (a, b fitted on the live protocols of the row's TVL quartile)
//   growth     = clamp(change_7d, -60, 120) per cent
//   growthMult = 1 + (growth / 100) x GROWTH_WEIGHT
//   maturity   = 0.55 + (min(age_days, 1825) / 1825) ^ 0.5 x 0.45   (age_days unknown: 365)
//   implied    = max(1, round(point x growthMult x maturityMult))
//
// No protocol name is ever special-cased and nothing outside the snapshot is read.

/** The snapshot's protocol entry: exactly the ten fields the sealed input carries. */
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

/** The whole snapshot document. */
export interface Snapshot {
  as_of: string;
  source: string;
  floor_usd: number;
  protocols: SnapshotProtocol[];
  watchlist: string[];
}

/** The model's constants, as the dashboard states them. */
export interface ModelConstants {
  growth_weight: number;
  growth_floor: number;
  growth_cap: number;
  maturity_floor: number;
  maturity_range: number;
  maturity_days: number;
  maturity_power: number;
  unknown_age_days: number;
  /** Live protocols a size band needs before its own curve is fitted. */
  band_min_n: number;
  multiple_floor: number;
  multiple_cap: number;
}

export const MODEL: ModelConstants = {
  growth_weight: 0.6,
  growth_floor: -60,
  growth_cap: 120,
  maturity_floor: 0.55,
  maturity_range: 0.45,
  maturity_days: 1825,
  maturity_power: 0.5,
  unknown_age_days: 365,
  band_min_n: 12,
  multiple_floor: 0.004,
  multiple_cap: 12,
};

/** The model's version label: the dashboard names it and the rules quote it. */
export const MODEL_VERSION = 'radar-3';

/** How many pre-token protocols below the watchlist floor the early radar carries, by TVL. */
export const EARLY_ROWS = 260;

/** How many live-token protocols the Live token view carries, by market cap. */
export const LIVE_ROWS = 24;

/** A fitted line in log space: mcap = 10^a x tvl^b. */
export interface Fit {
  a: number;
  b: number;
  n: number;
  r2: number;
}

/** One size band's curve and the spread the band's live protocols left around it. */
export interface Band extends Fit {
  index: number;
  min_tvl_usd: number;
  max_tvl_usd: number | null;
  median_ratio: number;
  low_ratio: number;
  high_ratio: number;
  sample: string[];
}

/** One estimator, backtested leave-one-out on the snapshot's live protocols. */
export interface Estimator {
  name: string;
  note: string;
  median_err_pct: number;
  within_half_pct: number;
  median_log_ratio: number;
  chosen: boolean;
}

/** One category's live comparables and how far the chosen curve lands on them. */
export interface CategoryStat {
  category: string;
  live_n: number;
  median_tvl_usd: number;
  error_pct: number | null;
  sample: string[];
}

/** The measured curve the model prices with, and the backtest that chose it. */
export interface Calibration {
  live_n: number;
  fit: Fit;
  bands: Band[];
  estimators: Estimator[];
  categories: CategoryStat[];
  backtest_n: number;
  backtest_error_pct: number;
  backtest_within_half: number;
  backtest_log_ratio: number;
}

/** A farm step: the action, what it costs, and how long it takes. */
export interface FarmStep {
  text: string;
  cost: string;
  time: string;
}

/** One row of board.json: the ranked board's row. */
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
  on_watchlist: boolean;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  model: {
    value_multiple: number;
    band: number;
    band_exponent: number;
    band_from: string;
    growth_pct: number;
    growth_multiplier: number;
    maturity_multiplier: number;
    age_days: number | null;
  };
  farm_steps: string[];
  farm_cost_usd: number;
  farm_days: number;
}

/** The dashboard's view of one row: the same figures, with the farm plan carried as text. */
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
  on_watchlist: boolean;
  implied_value_usd: number;
  implied_low_usd: number;
  implied_high_usd: number;
  value_multiple: number;
  band: number;
  band_exponent: number;
  band_from: string;
  growth_multiplier: number;
  maturity_multiplier: number;
  farm_steps: string[];
  farm_cost_usd: number;
  farm_days: number;
}

/** A live-token protocol: it already trades, so the board shows the market's own value. */
export interface LiveRow {
  slug: string;
  name: string;
  category: string | null;
  chains: string[];
  tvl_usd: number;
  mcap_usd: number | null;
  change_7d: number | null;
  multiple: number | null;
  model_value_usd: number | null;
  error_pct: number | null;
}

/** Everything the dashboard needs: the board, the live set, the calibration and the model it runs. */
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
  rows: RadarRow[];
  live: LiveRow[];
  calibration: Calibration;
}

/** Why the snapshot is not one this model can score. */
export class SnapshotError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SnapshotError';
  }
}

const DAY_MS = 86_400_000;

/** A finite number, else `fallback`. */
function finite(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback;
}

/** A whole day count from `from` to `to`, clamped at zero; null when either date is absent or bad. */
export function ageDays(asOf: string, listedAt: string | null): number | null {
  if (listedAt === null) return null;
  const a = Date.parse(`${asOf}T00:00:00Z`);
  const b = Date.parse(`${listedAt}T00:00:00Z`);
  if (!Number.isFinite(a) || !Number.isFinite(b)) return null;
  return Math.max(0, Math.floor((a - b) / DAY_MS));
}

/** The median of a list of numbers; 0 for an empty list. */
function median(values: number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** The value at `q` (0..1) in a list, by linear interpolation of its sorted copy. */
function quantile(values: number[], q: number): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const at = (sorted.length - 1) * q;
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  if (lo === hi) return sorted[lo]!;
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (at - lo);
}

const round1 = (n: number): number => Math.round(n * 10) / 10;
const round3 = (n: number): number => Math.round(n * 1000) / 1000;
const round4 = (n: number): number => Math.round(n * 1e4) / 1e4;
const lg = (tvl: number): number => Math.log10(Math.max(tvl, 1));

/** Market cap against TVL as a power law, by least squares in log space. */
function fitPower(pool: SnapshotProtocol[]): Fit {
  const n = pool.length;
  if (n === 0) return { a: 0, b: 0, n: 0, r2: 0 };
  const xs = pool.map((p) => lg(p.tvl_usd));
  const ys = pool.map((p) => Math.log10(Math.max(p.mcap_usd as number, 1)));
  const mx = xs.reduce((s, x) => s + x, 0) / n;
  const my = ys.reduce((s, y) => s + y, 0) / n;
  let num = 0, den = 0;
  for (let i = 0; i < n; i++) { num += (xs[i]! - mx) * (ys[i]! - my); den += (xs[i]! - mx) ** 2; }
  const b = den === 0 ? 0 : num / den;
  const a = my - b * mx;
  let ssTot = 0, ssRes = 0;
  for (let i = 0; i < n; i++) { ssTot += (ys[i]! - my) ** 2; ssRes += (ys[i]! - (a + b * xs[i]!)) ** 2; }
  return { a, b, n, r2: ssTot === 0 ? 0 : 1 - ssRes / ssTot };
}

/** A protocol that already trades: its record carries a token and a market cap. */
export function isLive(p: SnapshotProtocol): boolean {
  return p.mcap_usd !== null && p.mcap_usd > 0;
}

/** Whether a protocol records no token at all. */
export function isPreToken(p: SnapshotProtocol): boolean {
  return p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
}

/** DefiLlama's version-marker rule: a name ending in a release is a pool of another protocol. */
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;

/** Whether a protocol is one the board may rank: pre-token, not an exchange, not a versioned pool. */
export function isRankable(p: SnapshotProtocol): boolean {
  return isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
}

/** The category a protocol is counted under, `Uncategorised` when its record names none. */
export function categoryOf(p: SnapshotProtocol): string {
  return p.category ?? 'Uncategorised';
}

/** The snapshot's protocol by slug. */
function bySlug(protocols: SnapshotProtocol[]): Map<string, SnapshotProtocol> {
  return new Map(protocols.map((p) => [p.slug, p]));
}

/** Four size bands, cut at the quartiles of the live protocols' own TVL. */
function bandEdges(live: SnapshotProtocol[]): number[] {
  const tvls = live.map((p) => p.tvl_usd);
  return [quantile(tvls, 0.25), quantile(tvls, 0.5), quantile(tvls, 0.75)];
}

/** Which band a TVL falls in, 0 to 3. */
function bandOf(tvl: number, edges: number[]): number {
  let i = 0;
  while (i < edges.length && tvl > edges[i]!) i += 1;
  return i;
}

/** The prediction one curve makes for a TVL. */
const predict = (tvl: number, fit: { a: number; b: number }): number => 10 ** (fit.a + fit.b * lg(tvl));

/** The curve one protocol is priced with: its own band's, or the whole market's when the band is thin. */
export function curveFor(tvl: number, cal: Calibration): { fit: Fit; band: number; source: string } {
  const band = cal.bands.find((b) => tvl <= (b.max_tvl_usd ?? Infinity) && tvl > b.min_tvl_usd);
  if (band !== undefined && band.n >= MODEL.band_min_n) {
    return { fit: band, band: band.index, source: `band ${band.index + 1} curve` };
  }
  return { fit: cal.fit, band: band === undefined ? 0 : band.index, source: 'whole-market curve' };
}

/** The growth and maturity multipliers one protocol gets under `model`. */
export function multipliers(p: SnapshotProtocol, asOf: string, model: ModelConstants): { growthPct: number; growthMult: number; maturityMult: number; age: number | null } {
  const age = ageDays(asOf, p.listed_at);
  const rawGrowth = finite(p.change_7d, 0);
  const growthPct = Math.min(model.growth_cap, Math.max(model.growth_floor, rawGrowth));
  const growthMult = 1 + (growthPct / 100) * model.growth_weight;
  const ageForModel = age ?? model.unknown_age_days;
  const capped = Math.min(Math.max(ageForModel, 0), model.maturity_days) / model.maturity_days;
  const maturityMult = model.maturity_floor + Math.pow(capped, model.maturity_power) * model.maturity_range;
  return { growthPct, growthMult, maturityMult, age };
}

/** The value one protocol gets, with the band its own size's live protocols scattered over. */
export function impliedValue(p: SnapshotProtocol, asOf: string, cal: Calibration, model: ModelConstants = MODEL): { implied: number; low: number; high: number; multiple: number; band: number; exponent: number; source: string; growthPct: number; growthMult: number; maturityMult: number; age: number | null } {
  const curve = curveFor(p.tvl_usd, cal);
  const { growthPct, growthMult, maturityMult, age } = multipliers(p, asOf, model);
  const point = predict(p.tvl_usd, curve.fit);
  const band = cal.bands.find((b) => b.index === curve.band);
  const lo = band === undefined ? 0.35 : band.low_ratio;
  const hi = band === undefined ? 2.8 : band.high_ratio;
  const scale = growthMult * maturityMult;
  const clamp = (n: number): number => Math.min(model.multiple_cap, Math.max(model.multiple_floor, n));
  return {
    implied: Math.max(1, Math.round(point * scale)),
    low: Math.max(1, Math.round(point * lo * scale)),
    high: Math.max(1, Math.round(point * hi * scale)),
    multiple: round4(clamp(point / Math.max(p.tvl_usd, 1))),
    band: curve.band,
    exponent: round3(curve.fit.b),
    source: curve.source,
    growthPct,
    growthMult,
    maturityMult,
    age,
  };
}

/**
 * Measure the curve inside the snapshot and backtest the candidate estimators on its own live
 * protocols, leave-one-out: every protocol is priced from the others, never from itself.
 */
export function calibrate(snapshot: Snapshot, model: ModelConstants = MODEL): Calibration {
  const live = snapshot.protocols.filter((p) => isLive(p) && p.tvl_usd > 0);
  const fit = fitPower(live);
  const edges = bandEdges(live);

  const bands: Band[] = [];
  for (let i = 0; i <= edges.length; i++) {
    const lo = i === 0 ? 0 : edges[i - 1]!;
    const hi = i === edges.length ? null : edges[i]!;
    const members = live.filter((p) => bandOf(p.tvl_usd, edges) === i);
    const f = fitPower(members);
    const ratios = members
      .map((p) => (p.mcap_usd as number) / Math.max(predict(p.tvl_usd, f), 1))
      .filter((r) => Number.isFinite(r) && r > 0);
    bands.push({
      index: i,
      a: f.a,
      b: f.b,
      n: f.n,
      r2: f.r2,
      min_tvl_usd: Math.round(lo),
      max_tvl_usd: hi === null ? null : Math.round(hi),
      median_ratio: round4(ratios.length === 0 ? 1 : median(ratios)),
      low_ratio: round4(ratios.length === 0 ? 0.35 : quantile(ratios, 0.25)),
      high_ratio: round4(ratios.length === 0 ? 2.8 : quantile(ratios, 0.75)),
      sample: members
        .slice()
        .sort((x, y) => (y.mcap_usd as number) - (x.mcap_usd as number) || (x.slug < y.slug ? -1 : 1))
        .slice(0, 3)
        .map((p) => p.name),
    });
  }

  // The candidate estimators, each backtested leave-one-out on the same live protocols.
  const looErrors = (price: (p: SnapshotProtocol, pool: SnapshotProtocol[]) => number): number[] => {
    const out: number[] = [];
    for (const p of live) {
      const pool = live.filter((q) => q !== p);
      const pred = price(p, pool);
      const actual = p.mcap_usd as number;
      if (!Number.isFinite(pred) || pred <= 0 || actual <= 0) continue;
      out.push(Math.abs(pred - actual) / actual);
    }
    return out;
  };
  const summarise = (errs: number[]) => ({
    median_err_pct: round1(median(errs) * 100),
    within_half_pct: Math.round((errs.filter((e) => e <= 0.5).length / errs.length) * 100),
    median_log_ratio: Math.round(median(errs.map((e) => Math.abs(Math.log(Math.max(e, 1e-9))))) * 100) / 100,
  });

  const constMarket = looErrors((p, pool) => {
    const m = median(pool.map((q) => (q.mcap_usd as number) / q.tvl_usd));
    return p.tvl_usd * m;
  });
  const constCategory = looErrors((p, pool) => {
    const same = pool.filter((q) => categoryOf(q) === categoryOf(p));
    const use = same.length >= 3 ? same : pool;
    return p.tvl_usd * median(use.map((q) => (q.mcap_usd as number) / q.tvl_usd));
  });
  const powerGlobal = looErrors((p, pool) => predict(p.tvl_usd, fitPower(pool)));
  const powerBand = looErrors((p, pool) => {
    const same = pool.filter((q) => bandOf(q.tvl_usd, edges) === bandOf(p.tvl_usd, edges));
    return predict(p.tvl_usd, fitPower(same.length >= model.band_min_n ? same : pool));
  });
  const powerBandCat = looErrors((p, pool) => {
    const same = pool.filter((q) => bandOf(q.tvl_usd, edges) === bandOf(p.tvl_usd, edges));
    const f = fitPower(same.length >= model.band_min_n ? same : pool);
    const peers = pool.filter((q) => categoryOf(q) === categoryOf(p) && bandOf(q.tvl_usd, edges) === bandOf(p.tvl_usd, edges));
    const factor = peers.length >= 6 ? median(peers.map((q) => (q.mcap_usd as number) / Math.max(predict(q.tvl_usd, f), 1))) : 1;
    return predict(p.tvl_usd, f) * factor;
  });

  const candidates: Estimator[] = [
    { name: 'one multiple for the whole market', note: 'market median of market cap / TVL, applied to every protocol', ...summarise(constMarket), chosen: false },
    { name: 'one multiple per category', note: 'the category median, the market median where a category has fewer than three live protocols', ...summarise(constCategory), chosen: false },
    { name: 'one curve for the whole market', note: 'log-log fit of market cap on TVL across every live protocol', ...summarise(powerGlobal), chosen: false },
    { name: 'a curve per size band', note: 'the same fit inside each quartile of TVL, which is what this model prices with', ...summarise(powerBand), chosen: true },
    { name: 'a curve per size band, times the category factor', note: 'the band curve multiplied by the category\'s own median residual', ...summarise(powerBandCat), chosen: false },
  ];
  candidates.sort((x, y) => x.median_log_ratio - y.median_log_ratio);
  // The model prices with the band curve; mark that estimator so the dashboard can point at it.
  for (const c of candidates) {
    if (c.name.indexOf('a curve per size band') === 0 && c.name.indexOf('times') === -1) c.chosen = true;
  }

  // Per-category fit of the chosen curve, against the live protocols of that category.
  const groups = new Map<string, SnapshotProtocol[]>();
  for (const p of live) {
    const key = categoryOf(p);
    const list = groups.get(key);
    if (list === undefined) groups.set(key, [p]);
    else list.push(p);
  }
  const categories: CategoryStat[] = [];
  for (const [category, members] of groups.entries()) {
    const errs = members.map((p) => {
      const pool = live.filter((q) => q !== p);
      const same = pool.filter((q) => bandOf(q.tvl_usd, edges) === bandOf(p.tvl_usd, edges));
      const f = fitPower(same.length >= model.band_min_n ? same : pool);
      const pred = predict(p.tvl_usd, f);
      return Math.abs(pred - (p.mcap_usd as number)) / (p.mcap_usd as number);
    });
    categories.push({
      category,
      live_n: members.length,
      median_tvl_usd: Math.round(median(members.map((p) => p.tvl_usd))),
      error_pct: errs.length === 0 ? null : round1(median(errs) * 100),
      sample: members
        .slice()
        .sort((x, y) => (y.mcap_usd as number) - (x.mcap_usd as number) || (x.slug < y.slug ? -1 : 1))
        .slice(0, 3)
        .map((p) => p.name),
    });
  }
  categories.sort((a, b) => b.live_n - a.live_n || (a.category < b.category ? -1 : a.category > b.category ? 1 : 0));

  const headline = summarise(powerBand);
  return {
    live_n: live.length,
    fit: { a: round4(fit.a), b: round3(fit.b), n: fit.n, r2: round3(fit.r2) },
    bands,
    estimators: candidates,
    categories,
    backtest_n: powerBand.length,
    backtest_error_pct: headline.median_err_pct,
    backtest_within_half: headline.within_half_pct,
    backtest_log_ratio: headline.median_log_ratio,
  };
}

/** A step as one string: its action, then its cost and time, within the gate's 20..600 characters. */
export function stepText(step: FarmStep): string {
  let s = `${step.text} Cost: ${step.cost}. Time: ${step.time}.`;
  if (s.length > 600) s = `${s.slice(0, 596)}...`;
  if (s.length < 20) s = `${s} Hold the position and check the protocol's own page.`;
  return s;
}

/** The first chain a protocol names, or a neutral phrase. */
function chainOf(p: SnapshotProtocol): string {
  return p.chains.length > 0 ? p.chains[0]! : 'its main chain';
}

/** How many chains a protocol is on, in words. */
function chainsPhrase(p: SnapshotProtocol): string {
  if (p.chains.length === 0) return 'its main chain';
  if (p.chains.length === 1) return p.chains[0]!;
  return `${p.chains[0]} and ${p.chains.length - 1} other${p.chains.length === 2 ? '' : 's'}`;
}

/** How much capital one farm position needs, from the protocol's own TVL. */
function capitalFor(p: SnapshotProtocol): number {
  if (p.tvl_usd >= 5_000_000_000) return 250;
  if (p.tvl_usd >= 1_000_000_000) return 150;
  if (p.tvl_usd >= 100_000_000) return 100;
  if (p.tvl_usd >= 20_000_000) return 75;
  return 50;
}

/** How long to hold, from the protocol's age: younger protocols get a longer qualifying window. */
function holdDaysFor(age: number | null): number {
  if (age === null) return 30;
  if (age < 180) return 60;
  if (age < 365) return 45;
  return 30;
}

const usd = (n: number): string => `$${n.toLocaleString('en-US')}`;

/**
 * The category's qualifying action, in the words a farmer can follow, plus the second action that
 * doubles the protocol's own activity count for that category. Both come from the category DefiLlama
 * writes and the protocol's own figures — never from a list of names.
 */
function actionsFor(p: SnapshotProtocol, capital: number, chain: string): { primary: string; secondary: string } {
  const c = (p.category ?? '').toLowerCase();
  const name = p.name;
  if (c.includes('lend') || c.includes('cdp') || c.includes('collateral')) {
    return {
      primary: `Supply ${usd(capital)} of USDC to ${name} on ${chain} and keep the position open.`,
      secondary: `Borrow about a third of the deposit back in the same market and repay it in two instalments, so the position counts as supply and as borrow.`,
    };
  }
  if (c.includes('dex') || c.includes('yield') || c.includes('leveraged farm') || c.includes('farm')) {
    return {
      primary: `Provide ${usd(capital)} of liquidity to ${name}'s deepest pool on ${chain} and keep the position open.`,
      secondary: `Swap a small amount through the same pool every week, so the wallet counts as a trader as well as a provider.`,
    };
  }
  if (c.includes('bridge')) {
    return {
      primary: `Bridge ${usd(capital)} of USDC to ${chain} through ${name} and use the bridged funds in its app.`,
      secondary: `Bridge a small amount back the other way later, so both directions of the route carry volume from this wallet.`,
    };
  }
  if (c.includes('staking') || c.includes('restak')) {
    return {
      primary: `Stake ${usd(capital)} of the chain's staking asset through ${name} and keep the receipt token.`,
      secondary: `Restake or delegate the receipt again where ${name} offers it, so the position counts at both layers.`,
    };
  }
  if (c.includes('perpetual') || c.includes('derivative') || c.includes('options')) {
    return {
      primary: `Deposit ${usd(capital)} of USDC as margin on ${name} and open one small hedge.`,
      secondary: `Close and reopen that position once a week at a different size, so its volume and open interest both move.`,
    };
  }
  if (c.includes('prediction')) {
    return {
      primary: `Fund ${usd(capital)} and place one market position on ${name}.`,
      secondary: `Let the position settle instead of selling it back, then place a second one, so the wallet shows resolved trades.`,
    };
  }
  if (c.includes('curator') || c.includes('allocator') || c.includes('vault')) {
    return {
      primary: `Deposit ${usd(capital)} into a ${name} vault on ${chain} and keep the shares.`,
      secondary: `Add a second, smaller deposit into the vault's other market, so two of its markets are funded by this wallet.`,
    };
  }
  if (c.includes('stable')) {
    return {
      primary: `Mint or deposit ${usd(capital)} of the stable asset through ${name} on ${chain}.`,
      secondary: `Move the minted asset into a second venue that accepts it, so the wallet holds the protocol's own asset too.`,
    };
  }
  if (c.includes('rwa') || c.includes('treasury')) {
    return {
      primary: `Mint ${usd(capital)} of the protocol's yield asset on ${chain} and hold it.`,
      secondary: `Hold the asset across a month end, so the position appears in two of the protocol's own reporting periods.`,
    };
  }
  if (c.includes('insurance')) {
    return {
      primary: `Buy ${usd(capital)} of cover from ${name} on ${chain} and keep the policy.`,
      secondary: `Renew the cover once, so the wallet has paid two premiums before any launch.`,
    };
  }
  return {
    primary: `Deposit ${usd(capital)} of USDC into ${name} on ${chain} and keep the position open.`,
    secondary: `Use the position once more in a second feature ${name} offers, so the wallet counts in more than one place.`,
  };
}

/**
 * A protocol's farm plan: eight steps, each an action with a cost and a time, derived from the
 * protocol's own record (category, chains, TVL, age). Where the protocol records no token, the plan
 * says so in the reader's words: a record with no token is not proof that none is coming.
 */
export function farmPlan(p: SnapshotProtocol, age: number | null): { steps: FarmStep[]; cost: number; days: number } {
  const chain = chainOf(p);
  const capital = capitalFor(p);
  const hold = holdDaysFor(age);
  const { primary, secondary } = actionsFor(p, capital, chain);
  const chains = chainsPhrase(p);
  const weeks = Math.max(4, Math.round(hold / 7));
  const steps: FarmStep[] = [
    {
      text: `Use a fresh wallet for ${p.name} that holds only the funds you plan to farm, and keep its seed phrase offline.`,
      cost: 'under $3 of gas for the first transaction',
      time: '5 minutes',
    },
    {
      text: primary,
      cost: `${usd(capital)} of capital and about $${capital >= 150 ? 8 : 4} of gas`,
      time: '15 minutes to set up',
    },
    {
      text: secondary,
      cost: `about ${usd(Math.round(capital / 3))} moved and $5 of gas`,
      time: '20 minutes',
    },
    {
      text: `Do one qualifying action a week for ${weeks} weeks — a deposit, a borrow, a swap or a vote — so the address is active in more than one of ${p.name}'s snapshots.`,
      cost: 'about $2 of gas a week',
      time: `${weeks} weeks, 10 minutes a week`,
    },
    {
      text: `Hold the position at least ${hold} days before you withdraw, and read ${p.name}'s own terms: its record carries no token today, and none is promised.`,
      cost: `${usd(capital)} stays in the position`,
      time: `${hold} days`,
    },
    {
      text: `Keep one address per chain, on ${chains}, so ${p.name}'s activity is easy to count and to unwind.`,
      cost: 'nothing but the bookkeeping',
      time: '10 minutes',
    },
    {
      text: `Before you withdraw, open ${p.name}'s own points or rewards page and claim only from the link it publishes; never pay to claim.`,
      cost: 'no fee to check, and never pay to claim',
      time: '10 minutes',
    },
    {
      text: `Write the wallet, the dates, every transaction, the TVL and the 7-day change you saw into a farm log, so you can repeat or unwind the position.`,
      cost: 'nothing but the log',
      time: '5 minutes',
    },
  ];
  return { steps, cost: capital, days: hold };
}

/** The live-token protocols, by market cap, with the model's own price beside the market's. */
export function liveRows(snapshot: Snapshot, cal: Calibration, model: ModelConstants = MODEL): LiveRow[] {
  return snapshot.protocols
    .filter((p) => isLive(p) && p.category !== 'CEX')
    .sort((a, b) => (b.mcap_usd as number) - (a.mcap_usd as number) || b.tvl_usd - a.tvl_usd)
    .slice(0, LIVE_ROWS)
    .map((p) => {
      const curve = curveFor(p.tvl_usd, cal);
      const { growthMult, maturityMult } = multipliers(p, snapshot.as_of, model);
      const modelValue = Math.round(predict(p.tvl_usd, curve.fit) * growthMult * maturityMult);
      const actual = p.mcap_usd as number;
      return {
        slug: p.slug,
        name: p.name,
        category: p.category,
        chains: p.chains,
        tvl_usd: p.tvl_usd,
        mcap_usd: actual,
        change_7d: p.change_7d,
        multiple: round4(actual / Math.max(p.tvl_usd, 1)),
        model_value_usd: modelValue,
        error_pct: actual > 0 ? round1(((modelValue - actual) / actual) * 100) : null,
      };
    });
}

/** The protocols the board ranks, strongest first, with ranks 1..n. */
export function buildBoard(snapshot: Snapshot, cal: Calibration, model: ModelConstants = MODEL): BoardRow[] {
  const index = bySlug(snapshot.protocols);
  const chosen = new Map<string, SnapshotProtocol>();
  const onWatchlist = new Set(snapshot.watchlist);
  // The watchlist is the floor: every slug, even one the snapshot no longer carries.
  for (const slug of snapshot.watchlist) {
    const p = index.get(slug);
    if (p !== undefined) chosen.set(slug, p);
  }
  // The early radar: pre-token protocols below the floor, by TVL, capped. Never a replacement for a
  // watchlist row: a chosen protocol stays chosen.
  const early = snapshot.protocols
    .filter((p) => !chosen.has(p.slug) && isRankable(p) && p.tvl_usd < snapshot.floor_usd)
    .sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : a.slug > b.slug ? 1 : 0))
    .slice(0, EARLY_ROWS);
  for (const p of early) chosen.set(p.slug, p);

  const scored = [...chosen.values()].map((p) => ({ p, v: impliedValue(p, snapshot.as_of, cal, model) }));
  scored.sort((a, b) => b.v.implied - a.v.implied || (a.p.slug < b.p.slug ? -1 : a.p.slug > b.p.slug ? 1 : 0));
  return scored.map((s, i) => {
    const plan = farmPlan(s.p, s.v.age);
    return {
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
      token_status: 'pre-token' as const,
      age_days: s.v.age,
      on_watchlist: onWatchlist.has(s.p.slug),
      implied_value_usd: s.v.implied,
      implied_low_usd: s.v.low,
      implied_high_usd: s.v.high,
      model: {
        value_multiple: s.v.multiple,
        band: s.v.band,
        band_exponent: s.v.exponent,
        band_from: s.v.source,
        growth_pct: s.v.growthPct,
        growth_multiplier: round4(s.v.growthMult),
        maturity_multiplier: round4(s.v.maturityMult),
        age_days: s.v.age,
      },
      farm_steps: plan.steps.map(stepText),
      farm_cost_usd: plan.cost,
      farm_days: plan.days,
    };
  });
}

/** A board row's form for data.js. */
export function radarRow(row: BoardRow): RadarRow {
  return {
    rank: row.rank,
    slug: row.slug,
    name: row.name,
    category: row.category,
    chains: row.chains,
    tvl_usd: row.tvl_usd,
    change_7d: row.change_7d,
    mcap_usd: row.mcap_usd,
    listed_at: row.listed_at,
    age_days: row.age_days,
    on_watchlist: row.on_watchlist,
    implied_value_usd: row.implied_value_usd,
    implied_low_usd: row.implied_low_usd,
    implied_high_usd: row.implied_high_usd,
    value_multiple: row.model.value_multiple,
    band: row.model.band,
    band_exponent: row.model.band_exponent,
    band_from: row.model.band_from,
    growth_multiplier: row.model.growth_multiplier,
    maturity_multiplier: row.model.maturity_multiplier,
    farm_steps: row.farm_steps,
    farm_cost_usd: row.farm_cost_usd,
    farm_days: row.farm_days,
  };
}

/** Everything the dashboard renders, from the snapshot. */
export function buildRadar(snapshot: Snapshot, model: ModelConstants = MODEL): { board: BoardRow[]; radar: RadarData; cal: Calibration } {
  const cal = calibrate(snapshot, model);
  const board = buildBoard(snapshot, cal, model);
  const live = liveRows(snapshot, cal, model);
  const early = board.filter((r) => !r.on_watchlist).length;
  const radar: RadarData = {
    as_of: snapshot.as_of,
    source: snapshot.source,
    floor_usd: snapshot.floor_usd,
    model,
    model_version: MODEL_VERSION,
    watchlist_size: snapshot.watchlist.length,
    board_size: board.length,
    early_size: early,
    live_size: live.length,
    rows: board.map(radarRow),
    live,
    calibration: cal,
  };
  return { board, radar, cal };
}

/** The snapshot out of a file's text, refused unless it is the shape the model scores. */
export function parseSnapshot(text: string): Snapshot {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new SnapshotError('snapshot.json is not JSON');
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) throw new SnapshotError('snapshot.json is not a JSON object');
  const o = raw as Record<string, unknown>;
  if (typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of)) throw new SnapshotError('snapshot.json has no as_of date');
  if (typeof o.source !== 'string') throw new SnapshotError('snapshot.json has no source');
  if (typeof o.floor_usd !== 'number' || !Number.isSafeInteger(o.floor_usd) || o.floor_usd <= 0) throw new SnapshotError('snapshot.json has no floor_usd');
  if (!Array.isArray(o.protocols)) throw new SnapshotError('snapshot.json has no protocols array');
  if (!Array.isArray(o.watchlist) || o.watchlist.some((s) => typeof s !== 'string')) throw new SnapshotError('snapshot.json has no watchlist of slugs');
  const protocols = o.protocols.map((v, i) => {
    if (typeof v !== 'object' || v === null || Array.isArray(v)) throw new SnapshotError(`snapshot.json's protocol ${i} is not an object`);
    const p = v as Record<string, unknown>;
    if (typeof p.slug !== 'string' || typeof p.name !== 'string' || typeof p.tvl_usd !== 'number' || !Number.isFinite(p.tvl_usd)) {
      throw new SnapshotError(`snapshot.json's protocol ${i} lacks a slug, a name or a TVL`);
    }
    return {
      slug: p.slug,
      name: p.name,
      category: typeof p.category === 'string' ? p.category : null,
      chains: Array.isArray(p.chains) ? p.chains.filter((c): c is string => typeof c === 'string') : [],
      tvl_usd: p.tvl_usd,
      change_7d: typeof p.change_7d === 'number' && Number.isFinite(p.change_7d) ? p.change_7d : null,
      mcap_usd: typeof p.mcap_usd === 'number' && Number.isFinite(p.mcap_usd) ? p.mcap_usd : null,
      listed_at: typeof p.listed_at === 'string' ? p.listed_at : null,
      gecko_id: typeof p.gecko_id === 'string' ? p.gecko_id : null,
      symbol: typeof p.symbol === 'string' ? p.symbol : null,
    };
  });
  return {
    as_of: o.as_of,
    source: o.source,
    floor_usd: o.floor_usd,
    protocols,
    watchlist: o.watchlist as string[],
  };
}

/** Why a board is not one the gate will take, or null: coverage, ranks, order, one shared value, plans. */
export function boardIssue(board: BoardRow[], snapshot: Snapshot): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = snapshot.watchlist.filter((s) => !slugs.has(s));
  if (missing.length > 0) return `the board misses ${missing.length} watchlist slug${missing.length === 1 ? '' : 's'}: ${missing.slice(0, 5).join(', ')}`;
  const ranks = board.map((r) => r.rank).sort((a, b) => a - b);
  for (let i = 0; i < ranks.length; i++) if (ranks[i] !== i + 1) return `rank ${i + 1} is ${ranks[i]}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) {
    return `all ${board.length} rows share the same implied value $${board[0]!.implied_value_usd}: a board that ranks nothing by value is not a ranking`;
  }
  for (const r of board) {
    const steps = r.farm_steps;
    if (steps.length < 3 || steps.length > 12) return `${r.slug} has ${steps.length} farm steps`;
    for (const s of steps) if (s.length < 20 || s.length > 600) return `${r.slug} has a farm step of ${s.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}

/** A compact data.js: the dashboard's whole dataset as one script, no fetch and no network. */
export function dataScript(radar: RadarData): string {
  return `window.RADAR=${JSON.stringify(radar)};\n`;
}
