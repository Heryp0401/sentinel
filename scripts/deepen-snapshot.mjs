// Deepen the live snapshot with per-token CoinGecko evidence.
// Fetches tokens/{mint}/info for every live token (holders, authorities,
// GT Score) and hourly OHLCV for the top pools by reserve, via the
// custom.coingecko helper (key stays in Secure Vault, never printed).
// Raw responses are cached in data/token-info-cache.json so re-runs are
// cheap and auditable; verdicts are re-scored with the real engine and
// current verdicts are seeded into the ledger as REAL pending entries.
// Usage: node scripts/deepen-snapshot.mjs [--ohlcv-top 20]
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { scoreToken } from '../src/score.mjs';

const HELPER = `${homedir()}/workspace/custom-connectors/custom.coingecko/bin/cg.py`;
const snapUrl = new URL('../docs/snapshot.json', import.meta.url);
const cacheUrl = new URL('../data/token-info-cache.json', import.meta.url);
const ohlcvTop = Number(process.argv[process.argv.indexOf('--ohlcv-top') + 1]) || 20;
const infoTop = Number(process.argv[process.argv.indexOf('--info-top') + 1]) || 0; // 0 = all UI tier
const sleep = ms => new Promise(r => setTimeout(r, ms));
const num = v => (v == null || v === '' ? null : Number(v));

function fetchJson(path) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const out = execFileSync('python3', [HELPER, path], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
      const j = JSON.parse(out);
      if (j?.data) return j;
      throw new Error('no data field');
    } catch (e) {
      if (attempt === 2) throw e;
    }
  }
}

const snap = JSON.parse(readFileSync(snapUrl, 'utf8'));
const verdicts = snap.live.patrol.verdicts;
mkdirSync(new URL('../data/', import.meta.url), { recursive: true });
const cache = existsSync(cacheUrl)
  ? JSON.parse(readFileSync(cacheUrl, 'utf8'))
  : { fetchedAt: null, info: {}, ohlcv: {}, failures: {} };
const fetchedAt = new Date().toISOString();

// --- 1. token info for every live token -----------------------------------
let infoOk = 0, infoFail = 0;
const infoTargets = infoTop
  ? [...verdicts].sort((a, b) => (b.evidence.volume24hUsd || 0) - (a.evidence.volume24hUsd || 0)).slice(0, infoTop)
  : verdicts;
for (const v of infoTargets) {
  if (!cache.info[v.mint]) {
    try {
      const j = fetchJson(`/onchain/networks/solana/tokens/${v.mint}/info`);
      cache.info[v.mint] = j.data.attributes;
      delete cache.failures[`info:${v.mint}`];
    } catch (e) {
      cache.failures[`info:${v.mint}`] = String(e.message || e).slice(0, 200);
    }
    await sleep(120);
  }
  if (cache.info[v.mint]) infoOk++; else infoFail++;
}
console.log(`token info: ${infoOk}/${infoTargets.length} targets ok, ${infoFail} failed (universe ${verdicts.length})`);

// --- 2. OHLCV for top pools by reserve ------------------------------------
const byReserve = [...verdicts].sort((a, b) => (b.evidence.reserveUsd || 0) - (a.evidence.reserveUsd || 0));
const ohlcvTargets = byReserve.slice(0, ohlcvTop).filter(v => v.evidence.poolAddress);
let ohlcvOk = 0;
for (const v of ohlcvTargets) {
  const pool = v.evidence.poolAddress;
  if (!cache.ohlcv[pool]) {
    try {
      const j = fetchJson(`/onchain/networks/solana/pools/${pool}/ohlcv/hour?aggregate=1&limit=24`);
      const list = j.data?.attributes?.ohlcv_list;
      if (!Array.isArray(list) || !list.length) throw new Error('empty ohlcv_list');
      cache.ohlcv[pool] = list;
      delete cache.failures[`ohlcv:${pool}`];
    } catch (e) {
      cache.failures[`ohlcv:${pool}`] = String(e.message || e).slice(0, 200);
    }
    await sleep(350);
  }
  if (cache.ohlcv[pool]) ohlcvOk++;
}
console.log(`ohlcv: ${ohlcvOk}/${ohlcvTargets.length} top pools ok`);
cache.fetchedAt = fetchedAt;
writeFileSync(cacheUrl, JSON.stringify(cache, null, 1));

// --- 3. merge + rescore -----------------------------------------------------
const auth = v => (v === 'yes' ? 'live' : v === 'no' ? null : undefined);
for (const v of verdicts) {
  const e = v.evidence, info = cache.info[v.mint];
  if (info) {
    const dp = info.holders?.distribution_percentage;
    e.gtScore = num(info.gt_score) ?? e.gtScore ?? null;
    e.gtScoreDetails = info.gt_score_details || null;
    e.gtVerified = info.gt_verified ?? null;
    e.categories = info.categories || null;
    e.holderCount = info.holders?.count ?? null; // null in API = unknown, never carry stale
    e.holdersUpdatedAt = info.holders?.last_updated || null;
    if (dp) {
      e.top10HolderPct = num(dp.top_10);
      e.holderDistribution = { top10: num(dp.top_10), band11_20: num(dp['11_20']), band21_40: num(dp['21_40']), rest: num(dp.rest) };
    }
    const ma = auth(info.mint_authority), fa = auth(info.freeze_authority);
    e.authoritiesKnown = ma !== undefined && fa !== undefined;
    e.mintAuthority = ma ?? null; e.freezeAuthority = fa ?? null;
    if (!dp) { e.top10HolderPct = null; e.holderDistribution = null; }
    e.isHoneypot = info.is_honeypot ?? null; // 'unknown' on Solana — labeled, never assumed
    e.developerAddress = info.developer_address || null;
    e.developerHoldingPct = num(info.developer_holding_percentage);
    e.imageUrl = info.image_url || null;
    e.twitterHandle = info.twitter_handle || null;
    e.telegramHandle = info.telegram_handle || null;
    e.websites = info.websites || [];
    e.description = info.description ? String(info.description).slice(0, 400) : null;
    e.launchpad = info.launchpad_details || null;
    e.infoFetchedAt = fetchedAt;
    e.sources = [...new Set([...(e.sources || []),
      `CoinGecko Analyst API — tokens/{mint}/info (fetched ${fetchedAt.slice(0, 10)}, all live tokens)`])];
  }
  const candles = cache.ohlcv[e.poolAddress];
  if (candles?.length) {
    // API returns newest-first [ts, open, high, low, close, volume]; store oldest-first.
    e.ohlcv1h = [...candles].sort((a, b) => a[0] - b[0])
      .map(c => ({ t: c[0], o: c[1], h: c[2], l: c[3], c: c[4], v: c[5] }));
    e.ohlcvSource = 'CoinGecko Analyst API — pools/{pool}/ohlcv/hour?aggregate=1&limit=24 (real candles)';
  }
  const tape = e.windows?.h24 || {};
  const scored = scoreToken({
    ...e, symbol: v.symbol, name: v.name,
    // API null authority = unknown (undefined for scorer), not revoked.
    mintAuthority: e.authoritiesKnown ? e.mintAuthority : undefined,
    freezeAuthority: e.authoritiesKnown ? e.freezeAuthority : undefined,
    uniqueTraderRatio: tape.uniqueTraders != null && (tape.buyers + tape.sellers) > 0
      ? Math.min(1, tape.uniqueTraders / (tape.buyers + tape.sellers)) : undefined,
  });
  Object.assign(v, {
    verdict: scored.verdict, risk: scored.risk, confidence: scored.confidence,
    hardRejects: scored.hardRejects, flags: scored.flags,
    breakdown: scored.breakdown, exitSlippage: scored.exitSlippage,
    assetClass: scored.assetClass,
  });
}
const counts = {};
verdicts.forEach(v => counts[v.verdict] = (counts[v.verdict] || 0) + 1);
const coverage = {
  tokens: verdicts.length,
  tokenInfo: verdicts.filter(v => v.evidence.infoFetchedAt).length,
  holderDistribution: verdicts.filter(v => v.evidence.holderDistribution).length,
  gtScore: verdicts.filter(v => v.evidence.gtScore != null).length,
  authoritiesChecked: verdicts.filter(v => v.evidence.authoritiesKnown).length,
  ohlcvCandles: verdicts.filter(v => v.evidence.ohlcv1h?.length).length,
  hardRejects: verdicts.filter(v => v.hardRejects.length).length,
};
snap.live.coverage = { ...coverage, fetchedAt,
  scoredUniverse: snap.live.universeAll?.length ?? verdicts.length };
// Sync enriched UI-tier verdicts back into the full scored universe.
if (snap.live.universeAll) {
  const byMint = Object.fromEntries(verdicts.map(v => [v.mint, v]));
  snap.live.universeAll = snap.live.universeAll.map(v => byMint[v.mint] || v);
}
snap.live.note = `Live patrol universe: ${verdicts.length} unique Solana tokens (trending + new pools, deduped by mint). ` +
  `Token-info evidence (holders/authorities/GT) fetched for ${coverage.tokenInfo}/${coverage.tokens} live tokens ${fetchedAt}; ` +
  `real hourly OHLCV candles for ${coverage.ohlcvCandles} top pools. Unknowns stay labeled unknown.`;
console.log('coverage', coverage, counts);

// --- 4. real ledger seed: current verdicts as pending real entries ---------
// Grading rules (src/patrol.mjs gradeOutcome): re-check +1h/+6h/+24h;
// AVOID correct iff price <=-30% or liquidity <=-40%; CLEAR correct iff it
// held; WATCH ungraded. Demo entries stay separate and labeled.
const seedAt = fetchedAt;
const realEntries = verdicts.map(v => ({
  id: `real-${seedAt.slice(0, 10).replaceAll('-', '')}-${v.mint.slice(0, 8)}`,
  at: seedAt, mode: 'live', real: true, status: 'pending',
  mint: v.mint, name: v.name, symbol: v.symbol, dex: v.dex,
  verdict: v.verdict, risk: v.risk, confidence: v.confidence,
  hardRejects: v.hardRejects, flags: v.flags, exitSlippage: v.exitSlippage, assetClass: v.assetClass ?? null,
  evidence: {
    priceUsd: v.evidence.priceUsd, reserveUsd: v.evidence.reserveUsd,
    marketCapUsd: v.evidence.marketCapUsd, top10HolderPct: v.evidence.top10HolderPct ?? null,
    gtScore: v.evidence.gtScore ?? null, holderCount: v.evidence.holderCount ?? null,
    mintAuthority: v.evidence.mintAuthority ?? null, freezeAuthority: v.evidence.freezeAuthority ?? null,
    poolAddress: v.evidence.poolAddress,
  },
  sources: v.evidence.sources || [],
  grading: {
    recheckHours: [1, 6, 24],
    rule: 'AVOID correct iff price <=-30% or liquidity <=-40% at recheck; CLEAR correct iff it held; WATCH ungraded (wait signal, not a bet)',
    baselinePriceUsd: v.evidence.priceUsd, baselineReserveUsd: v.evidence.reserveUsd,
  },
  outcomes: {},
}));
// Preserve prior REAL entries across patrols: replacing them each refresh
// would wipe pending +6h/+24h grading. Seed only mints with no real entry
// in the last 24h, so hourly patrols don't duplicate the same cohort.
const priorReal = (snap.snap.ledger.entries || []).filter(e => e.real);
const recentMints = new Set(priorReal
  .filter(e => Date.parse(seedAt) - Date.parse(e.at) < 24 * 36e5)
  .map(e => e.mint));
const newSeeds = realEntries.filter(e => !recentMints.has(e.mint));
const allReal = [...priorReal, ...newSeeds];
const demoEntries = (snap.snap.ledger.entries || []).filter(e => e.mode === 'demo');
const gradedDemo = demoEntries.filter(e => {
  const o = e.outcomes?.h24 || e.outcomes?.h6 || e.outcomes?.h1;
  return o && o.correct != null;
});
const byVerdict = { CLEAR: { graded: 0, correct: 0 }, AVOID: { graded: 0, correct: 0 } };
for (const e of gradedDemo) {
  const o = e.outcomes?.h24 || e.outcomes?.h6 || e.outcomes?.h1;
  if (byVerdict[e.verdict]) { byVerdict[e.verdict].graded++; if (o.correct) byVerdict[e.verdict].correct++; }
}
snap.snap.ledger = {
  entries: [...allReal, ...demoEntries],
  real: {
    seededAt: seedAt, total: allReal.length, newSeeds: newSeeds.length,
    pending: allReal.filter(e => !e.outcomes?.h1).length,
    graded: allReal.filter(e => e.outcomes?.h1 || e.outcomes?.h6 || e.outcomes?.h24).length,
    note: 'Real live verdicts preserved across patrols; outcomes append at +1h/+6h/+24h rechecks, never overwritten.',
  },
  accuracy: {
    graded: gradedDemo.length,
    correct: gradedDemo.filter(e => (e.outcomes?.h24 || e.outcomes?.h6 || e.outcomes?.h1).correct).length,
    pct: gradedDemo.length ? Math.round(gradedDemo.filter(e => (e.outcomes?.h24 || e.outcomes?.h6 || e.outcomes?.h1).correct).length / gradedDemo.length * 1000) / 10 : null,
    byVerdict, scope: 'demo-only (simulated outcomes, labeled); real entries pending',
  },
};
console.log(`ledger: ${allReal.length} real (${newSeeds.length} new seeds, ${priorReal.length} preserved) + ${demoEntries.length} demo entries`);
writeFileSync(snapUrl, JSON.stringify(snap, null, 1));
console.log('snapshot updated');
