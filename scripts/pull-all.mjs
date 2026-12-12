// Pull ALL CoinGecko Solana data possible within Analyst limits
// (500k credits/mo, 500 rpm): paginate trending/new/top-volume/megafilter/
// search/dex pools, dedupe by mint, score everything, cache raw pages.
// Token-info/OHLCV/trades enrichment is prioritized in deepen-snapshot.mjs.
// Usage: node scripts/pull-all.mjs [--pages 12]
import { execFile } from 'node:child_process';
import { writeFileSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { promisify } from 'node:util';

const run = promisify(execFile);
const HELPER = `${homedir()}/workspace/custom-connectors/custom.coingecko/bin/cg.py`;
const PAGES = Number(process.argv[process.argv.indexOf('--pages') + 1]) || 12;
let calls = 0, failures = 0;

async function fetchJson(path) {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      calls++;
      const { stdout } = await run('python3', [HELPER, path], { maxBuffer: 32 * 1024 * 1024 });
      const j = JSON.parse(stdout);
      if (Array.isArray(j?.data)) return j.data;
      throw new Error('no data array');
    } catch (e) {
      if (attempt === 2) { failures++; console.log('FAIL', path, String(e.message).slice(0, 120)); return []; }
      await new Promise(r => setTimeout(r, 800 * (attempt + 1)));
    }
  }
}
async function paginate(label, makePath, pages) {
  const all = [];
  for (let p = 1; p <= pages; p += 4) {           // 4 concurrent, well under 500rpm
    const batch = await Promise.all(
      Array.from({ length: Math.min(4, pages - p + 1) }, (_, i) => fetchJson(makePath(p + i))));
    for (const items of batch) all.push(...items);
    if (batch.some(b => b.length < 20)) break;     // exhausted
  }
  console.log(`${label}: ${all.length} pools`);
  return all;
}

const sources = {};
sources.trending_pools = await paginate('trending', p => `/onchain/networks/solana/trending_pools?page=${p}`, PAGES);
sources.new_pools = await paginate('new', p => `/onchain/networks/solana/new_pools?page=${p}`, PAGES);
sources.top_pools = await paginate('top-volume', p => `/onchain/networks/solana/pools?page=${p}&sort=h24_volume_usd_desc`, PAGES + 8);
sources.megafilter = await paginate('megafilter', p => `/onchain/pools/megafilter?network=solana&page=${p}`, PAGES);
for (const q of ['pump', 'ai', 'cat', 'dog', 'sol']) {
  const items = await paginate(`search:${q}`, p => `/onchain/search/pools?query=${q}&network=solana&page=${p}`, 3);
  (sources.search_pools ??= []).push(...items);
}
for (const dex of ['raydium', 'orca', 'pumpswap', 'meteora', 'raydium-clmm']) {
  const items = await paginate(`dex:${dex}`, p => `/onchain/networks/solana/dexes/${dex}/pools?page=${p}`, 5);
  (sources.dex_pools ??= []).push(...items);
}

mkdirSync('/tmp/cg-pull', { recursive: true });
const mints = new Set();
for (const [label, items] of Object.entries(sources)) {
  writeFileSync(`/tmp/cg-pull/${label}.json`, JSON.stringify({ data: items }));
  for (const it of items) { const id = it.relationships.base_token.data.id; if (id.startsWith('solana_')) mints.add(id.replace(/^solana_/, '')); } // megafilter leaks other chains
}
console.log(`API calls: ${calls}, failures: ${failures}, unique mints: ${mints.size}`);
writeFileSync('/tmp/cg-pull/stats.json', JSON.stringify({ calls, failures, uniqueMints: mints.size,
  perSource: Object.fromEntries(Object.entries(sources).map(([k, v]) => [k, v.length])) }, null, 1));
