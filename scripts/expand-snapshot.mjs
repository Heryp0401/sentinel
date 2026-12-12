// Expand live patrol universe from fetched CoinGecko pool payloads.
// Usage: node scripts/expand-snapshot.mjs trending_pools=/tmp/t.json new_pools=/tmp/n.json top_pools=/tmp/top.json
// (legacy two-positional-arg form still works)
// Preserves rich token-info evidence already in docs/snapshot.json for known
// tokens; scores every other pool from pool fields only, unknowns stay unknown.
import { readFileSync, writeFileSync } from 'node:fs';
import { scoreToken } from '../src/score.mjs';

const args = process.argv.slice(2);
const lists = args.every(a => a.includes('='))
  ? args.map(a => { const i = a.indexOf('='); return [a.slice(0, i), a.slice(i + 1)]; })
  : [['trending_pools', args[0]], ['new_pools', args[1]]];
if (!lists.length || lists.some(([, p]) => !p)) { console.error('usage: expand-snapshot.mjs <label=path>...'); process.exit(1); }
const snapUrl = new URL('../docs/snapshot.json', import.meta.url);
const snap = JSON.parse(readFileSync(snapUrl, 'utf8'));
const old = snap.live.patrol.verdicts;
const oldByMint = Object.fromEntries(old.map(v => [v.mint, v]));
const EXCLUDE_MINTS = new Set(['So11111111111111111111111111111111111111112']); // wrapped SOL: not a long-tail launch
const num = v => v == null ? null : Number(v);
const WINDOWS = ['m5', 'm15', 'm30', 'h1', 'h6', 'h24'];

function poolEvidence(a, source) {
  const e = {
    priceUsd: num(a.base_token_price_usd),
    marketCapUsd: num(a.market_cap_usd) ?? num(a.fdv_usd),
    marketCapIsFdv: a.market_cap_usd == null && a.fdv_usd != null ? true : undefined,
    fdvUsd: num(a.fdv_usd),
    reserveUsd: num(a.reserve_in_usd),
    poolAddress: a.address,
    poolCreatedAt: a.pool_created_at,
    lpStatus: 'unknown',
    sources: [source],
    windows: {},
  };
  for (const w of WINDOWS) {
    const t = a.transactions?.[w] || {};
    e.windows[w] = {
      priceChangePct: num(a.price_change_percentage?.[w]),
      volumeUsd: num(a.volume_usd?.[w]),
      buys: t.buys ?? null, sells: t.sells ?? null,
      buyers: t.buyers ?? null, sellers: t.sellers ?? null,
      uniqueTraders: t.unique_traders ?? null,
    };
  }
  const h1 = e.windows.h1, h24 = e.windows.h24;
  Object.assign(e, {
    volume1hUsd: h1.volumeUsd, volume24hUsd: h24.volumeUsd,
    buys1h: h1.buys, sells1h: h1.sells, buyers1h: h1.buyers, sellers1h: h1.sellers,
    uniqueTraders1h: h1.uniqueTraders, priceChange1hPct: h1.priceChangePct,
    buys24h: h24.buys, sells24h: h24.sells, buyers24h: h24.buyers, sellers24h: h24.sellers,
    uniqueTraders24h: h24.uniqueTraders, priceChange24hPct: h24.priceChangePct,
  });
  return e;
}

function verdictFromPool(item, kind, at) {
  const a = item.attributes;
  const mint = item.relationships.base_token.data.id.replace(/^solana_/, '');
  const dex = item.relationships?.dex?.data?.id || 'solana';
  const name = a.name;
  const symbol = name.split('/')[0].trim().replace(/^\$/, '');
  const ageH = a.pool_created_at ? Math.max(0, (Date.parse(at) - Date.parse(a.pool_created_at)) / 36e5) : null;
  const prev = oldByMint[item.relationships.base_token.data.id.replace(/^solana_/, '')];
  const fresh = poolEvidence(a, `CoinGecko Analyst API — ${kind} (fetched ${new Date().toISOString().slice(0,10)})`);
  // Rich token-info evidence (holders/authorities/GT) survives; pool fields refresh.
  const evidence = prev ? { ...prev.evidence, ...fresh,
    top10HolderPct: prev.evidence.top10HolderPct, gtScore: prev.evidence.gtScore,
    holderCount: prev.evidence.holderCount, holderDistribution: prev.evidence.holderDistribution,
    mintAuthority: prev.evidence.mintAuthority, freezeAuthority: prev.evidence.freezeAuthority,
    sources: [...new Set([...(prev.evidence.sources || []), ...fresh.sources])],
  } : fresh;
  evidence.poolAgeHours = ageH;
  const tape = evidence.windows.h24;
  const scored = scoreToken({
    ...evidence, symbol, name,
    uniqueTraderRatio: tape.uniqueTraders != null && (tape.buyers + tape.sellers) > 0
      ? Math.min(1, tape.uniqueTraders / (tape.buyers + tape.sellers)) : undefined,
  });
  return {
    id: `live-20261212-${mint.slice(0, 8)}`, at, mode: 'live', source: kind,
    mint, name, symbol, dex,
    verdict: scored.verdict, risk: scored.risk, confidence: scored.confidence,
    hardRejects: scored.hardRejects, flags: scored.flags, breakdown: scored.breakdown, assetClass: scored.assetClass,
    exitSlippage: scored.exitSlippage, evidence,
    history: prev ? {
      earlierAt: prev.at, nowAt: at,
      earlier: { priceChange1hPct: prev.evidence.priceChange1hPct ?? null, volume1hUsd: prev.evidence.volume1hUsd ?? null,
        buys1h: prev.evidence.buys1h ?? null, sells1h: prev.evidence.sells1h ?? null,
        uniqueTraders1h: prev.evidence.uniqueTraders1h ?? null, reserveUsd: prev.evidence.reserveUsd ?? null,
        risk: prev.risk, verdict: prev.verdict },
      now: { priceChange1hPct: evidence.priceChange1hPct, volume1hUsd: evidence.volume1hUsd,
        buys1h: evidence.buys1h, sells1h: evidence.sells1h,
        uniqueTraders1h: evidence.uniqueTraders1h, reserveUsd: evidence.reserveUsd,
        risk: scored.risk, verdict: scored.verdict },
    } : null,
  };
}

const at = new Date().toISOString(); // patrol refresh time
const seen = new Set(); const verdicts = [];
for (const [kind, path] of lists) {
  const items = JSON.parse(readFileSync(path, 'utf8')).data;
  for (const item of items) {
    const rawId = item.relationships.base_token.data.id;
    // Megafilter/search ignore the network filter and leak ETH/BSC/Base pools
    // (ids prefixed eth_/bsc_/base_). Solana-only universe: require solana_ prefix.
    if (!rawId.startsWith('solana_')) continue;
    const mint = rawId.replace(/^solana_/, '');
    if (seen.has(mint) || EXCLUDE_MINTS.has(mint)) continue; // dedupe by mint; skip wrapped SOL
    seen.add(mint);
    verdicts.push(verdictFromPool(item, kind, at));
  }
}
// Full scored universe stays in snapshot + public API; UI patrol tier is
// capped (trending+new first, then highest 24h volume) for page weight.
const UI_CAP = 400;
const uiVerdicts = verdicts.length <= UI_CAP ? verdicts : [
  ...verdicts.filter(v => v.source === 'trending_pools' || v.source === 'new_pools'),
  ...verdicts.filter(v => v.source !== 'trending_pools' && v.source !== 'new_pools')
    .sort((a, b) => (b.evidence.volume24hUsd || 0) - (a.evidence.volume24hUsd || 0)),
].slice(0, UI_CAP);
snap.live.universeAll = verdicts;
snap.live.patrol = { ...snap.live.patrol, at, verdicts: uiVerdicts,
  snapshotLabel: 'LIVE snapshot ' + at.slice(0,10),
  universe: { scoredTotal: verdicts.length, uiTier: uiVerdicts.length, trending: verdicts.filter(v => v.source === 'trending_pools').length,
    newPools: verdicts.filter(v => v.source === 'new_pools').length,
    topPools: verdicts.filter(v => v.source === 'top_pools').length, total: verdicts.length } };
snap.live.note = `Live patrol universe: ${verdicts.length} unique Solana tokens (trending + new + top pools by 24h volume, deduped by mint, wrapped SOL excluded), CoinGecko Analyst fetched ${at}. Run scripts/deepen-snapshot.mjs for holder/authority/GT + OHLCV enrichment; unknowns labeled.`;
writeFileSync(snapUrl, JSON.stringify(snap, null, 1));
const counts = {};
verdicts.forEach(v => counts[v.verdict] = (counts[v.verdict] || 0) + 1);
console.log(`patrol universe: ${verdicts.length} scored, ${uiVerdicts.length} UI tier`, counts,
  'hardRejects:', verdicts.filter(v => v.hardRejects.length).length);
verdicts.forEach(v => console.log(v.source.padEnd(14), v.name.padEnd(22), v.verdict.padEnd(5), 'risk', v.risk, 'conf', v.confidence));
