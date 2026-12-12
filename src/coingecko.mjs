// CoinGecko API client (Analyst plan). Server-side only; key from env.
// Without a key (or on API failure) falls back to clearly-labeled demo fixtures
// so the agent always runs — judges never hit a dead screen.
import { readFileSync, existsSync } from 'node:fs';
import { DEMO_TOKENS, demoEvidence } from './fixtures.mjs';
import { goPlusSecurity } from './goplus.mjs';

export function loadEnv(path = '.env') {
  if (!existsSync(path)) return;
  for (const line of readFileSync(path, 'utf8').split('\n')) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
loadEnv();

const BASE = 'https://pro-api.coingecko.com/api/v3';
const num = v => (v === null || v === undefined || v === '' ? null : Number(v));

export class CoinGeckoClient {
  constructor(apiKey = process.env.COINGECKO_API_KEY) {
    this.apiKey = apiKey || null;
    this.mode = this.apiKey ? 'live' : 'demo';
  }

  async get(path) {
    if (!this.apiKey) throw new Error('no-key');
    const res = await fetch(`${BASE}${path}`, {
      headers: { 'x-cg-pro-api-key': this.apiKey, accept: 'application/json' },
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`CoinGecko ${path} -> HTTP ${res.status}`);
    return res.json();
  }

  // Raw endpoint wrappers (documented in README endpoint table)
  newPools()        { return this.get('/onchain/networks/solana/new_pools?include=base_token,dex'); }
  trendingPools()   { return this.get('/onchain/networks/solana/trending_pools?include=base_token,dex'); }
  megafilter()      { return this.get('/onchain/pools/megafilter?networks=solana&checks=good_gt_score&sort=h24_volume_usd_desc'); }
  tokenInfo(mint)   { return this.get(`/onchain/networks/solana/tokens/${mint}/info`); }
  token(mint)       { return this.get(`/onchain/networks/solana/tokens/${mint}?include=top_pools`); }
  topHolders(mint)  { return this.get(`/onchain/networks/solana/tokens/${mint}/top_holders`); }
  holdersChart(mint){ return this.get(`/onchain/networks/solana/tokens/${mint}/holders_chart?days=30`); }
  trades(mint)      { return this.get(`/onchain/networks/solana/tokens/${mint}/trades`); }

  /** Discover candidate tokens from new + trending Solana pools. */
  async discoverPools(limit = 12) {
    if (this.mode === 'demo') return DEMO_TOKENS.slice(0, limit).map(t => ({ mint: t.mint, name: t.name, symbol: t.symbol, mode: 'demo' }));
    try {
      const [fresh, trending] = await Promise.allSettled([this.newPools(), this.trendingPools()]);
      const pools = [];
      for (const r of [fresh, trending]) if (r.status === 'fulfilled') pools.push(...(r.value.data || []));
      const seen = new Map();
      for (const p of pools) {
        const rel = p.relationships?.base_token?.data?.id || '';
        const mint = rel.replace(/^solana_/, '');
        if (!mint || seen.has(mint)) continue;
        const a = p.attributes || {};
        seen.set(mint, {
          mint, poolAddress: a.address, name: a.name?.split(' / ')[0] || mint.slice(0, 6),
          symbol: a.name?.split(' / ')[0] || '', priceUsd: num(a.base_token_price_usd),
          reserveUsd: num(a.reserve_in_usd), marketCapUsd: num(a.market_cap_usd ?? a.fdv_usd),
          volume24hUsd: num(a.volume_usd?.h24), buys24h: a.transactions?.h24?.buys ?? null,
          sells24h: a.transactions?.h24?.sells ?? null,
          poolAgeHours: a.pool_created_at ? (Date.now() - new Date(a.pool_created_at)) / 36e5 : null,
          mode: 'live',
        });
        if (seen.size >= limit) break;
      }
      if (!seen.size) throw new Error('no pools returned');
      return [...seen.values()];
    } catch (e) {
      this.mode = 'demo-fallback'; this.fallbackReason = String(e.message || e);
      return DEMO_TOKENS.slice(0, limit).map(t => ({ mint: t.mint, name: t.name, symbol: t.symbol, mode: 'demo' }));
    }
  }

  /** Full evidence bundle for one token — every number tagged with its endpoint. */
  async tokenEvidence(mint, hint = {}) {
    if (this.mode !== 'live') return demoEvidence(mint);
    const sources = [];
    const ev = { mint, mode: 'live', ...hint };
    const calls = [
      ['/onchain/networks/solana/tokens/{mint}/info', () => this.tokenInfo(mint)],
      ['/onchain/networks/solana/tokens/{mint}?include=top_pools', () => this.token(mint)],
      ['/onchain/networks/solana/tokens/{mint}/top_holders', () => this.topHolders(mint)],
      ['/onchain/networks/solana/tokens/{mint}/holders_chart', () => this.holdersChart(mint)],
      ['/onchain/networks/solana/tokens/{mint}/trades', () => this.trades(mint)],
    ];
    const results = await Promise.allSettled(calls.map(([, fn]) => fn()));
    results.forEach((r, i) => { if (r.status === 'fulfilled') sources.push(calls[i][0]); });

    const info = results[0].status === 'fulfilled' ? results[0].value.data?.attributes : null;
    if (info) {
      ev.name = info.name || ev.name; ev.symbol = info.symbol || ev.symbol;
      ev.gtScore = num(info.gt_score);
      ev.mintAuthority = info.mint_authority === 'yes' ? 'live' : info.mint_authority === 'no' ? null : (info.mint_authority || null); // live API: 'yes'/'no'
      ev.freezeAuthority = info.freeze_authority === 'yes' ? 'live' : info.freeze_authority === 'no' ? null : (info.freeze_authority || null);
      ev.holderCount = info.holders?.count ?? null;
      ev.top10HolderPct = num(info.holders?.distribution_percentage?.top_10);
      const dp = info.holders?.distribution_percentage;
      ev.holderDistribution = dp ? { top10: num(dp.top_10), band11_20: num(dp['11_20']), band21_40: num(dp['21_40']), rest: num(dp.rest) } : null;
    }
    const tok = results[1].status === 'fulfilled' ? results[1].value : null;
    if (tok?.data?.attributes) {
      const a = tok.data.attributes;
      ev.name = a.name || ev.name; ev.symbol = a.symbol || ev.symbol;
      ev.priceUsd = num(a.price_usd) ?? ev.priceUsd;
      ev.marketCapUsd = num(a.market_cap_usd ?? a.fdv_usd) ?? ev.marketCapUsd;
      ev.reserveUsd = num(a.total_reserve_in_usd) ?? ev.reserveUsd;
      ev.volume24hUsd = num(a.volume_usd?.h24) ?? ev.volume24hUsd;
    }
    const topPool = tok?.included?.find(x => x.type === 'pool')?.attributes;
    if (topPool) {
      ev.reserveUsd = num(topPool.reserve_in_usd) ?? ev.reserveUsd;
      ev.buys24h = topPool.transactions?.h24?.buys ?? ev.buys24h;
      ev.sells24h = topPool.transactions?.h24?.sells ?? ev.sells24h;
      ev.poolAddress = topPool.address || ev.poolAddress;
      if (topPool.pool_created_at) ev.poolAgeHours = (Date.now() - new Date(topPool.pool_created_at)) / 36e5;
    }
    // CoinGecko cannot verify LP lock/burn; lpStatus stays 'unknown' (scored,
    // not assumed clean). Token-2022 extension risks come from GoPlus below.
    ev.lpStatus = ev.lpStatus ?? 'unknown';
    const gp = await goPlusSecurity(mint);
    if (Object.keys(gp).length) {
      // GoPlus reads the mint directly, so its authority verdicts win;
      // extension fields fill Sentinel's honeypot blind spot.
      Object.assign(ev, gp);
      sources.push('goplus:solana/token_security');
    }
    const holders = results[2].status === 'fulfilled' ? results[2].value.data : null;
    if (Array.isArray(holders) && holders.length) {
      const shares = holders.map(h => num(h.attributes?.percentage)).filter(v => v !== null).sort((a, b) => b - a);
      if (shares.length) {
        if (ev.top10HolderPct == null) ev.top10HolderPct = shares.slice(0, 10).reduce((s, v) => s + v, 0);
        ev.top1HolderPct = shares[0];
        ev.hhi = shares.reduce((s, v) => s + (v / 100) ** 2, 0); // partial HHI (lower bound)
        let cum = 0, nak = 0;
        for (const v of shares) { cum += v; nak++; if (cum > 50) break; }
        if (cum > 50) ev.nakamoto = nak;
      }
    }
    const tradeList = results[4].status === 'fulfilled' ? results[4].value.data : null;
    if (Array.isArray(tradeList) && tradeList.length) {
      const wallets = new Set(), buySlots = new Map();
      for (const tr of tradeList) {
        const a = tr.attributes || {};
        const wallet = a.tx_from_address || a.wallet_address || a.from_address;
        if (wallet) wallets.add(wallet);
        const isBuy = (a.kind || a.type || '').toLowerCase().includes('buy');
        const slot = a.block_number ?? a.slot ?? (a.block_timestamp ? Math.floor(new Date(a.block_timestamp) / 1000) : null);
        if (isBuy && slot !== null && wallet) {
          if (!buySlots.has(slot)) buySlots.set(slot, new Set());
          buySlots.get(slot).add(wallet);
        }
      }
      if (wallets.size) ev.uniqueTraderRatio = wallets.size / tradeList.length;
      if (buySlots.size) ev.sameSlotBuyCluster = Math.max(...[...buySlots.values()].map(s => s.size));
    }
    const chart = results[3].status === 'fulfilled' ? results[3].value.data?.attributes?.holders_chart : null;
    if (Array.isArray(chart) && chart.length >= 2) {
      const first = chart[0], last = chart[chart.length - 1];
      const f = Array.isArray(first) ? first[1] : first.count, l = Array.isArray(last) ? last[1] : last.count;
      if (f > 0) ev.holderChange7dPct = ((l - f) / f) * 100;
    }
    ev.sources = sources;
    return ev;
  }
}
