// Auto-fresh live snapshot pipeline (free, key stays in Secure Vault).
//   node scripts/refresh-live.mjs [--ohlcv-top 25]
// Steps: fetch trending + new + top pools (by 24h volume) via the
// custom.coingecko helper -> expand universe (dedupe by mint, wrapped SOL
// excluded) -> deepen (token info for all, OHLCV top pools, rescore,
// real-ledger seed) -> rebuild GitHub Pages. Commit/push is left to the
// operator so a refresh is always reviewable before it goes public.
// Cadence guidance: Analyst plan = 500k credits/month, 500 RPM. One refresh
// costs ~3 list calls + 1 info call per new mint (cached) + OHLCV for
// uncached top pools; hourly refresh is comfortably inside limits.
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { homedir } from 'node:os';

const HELPER = `${homedir()}/workspace/custom-connectors/custom.coingecko/bin/cg.py`;
const root = new URL('..', import.meta.url).pathname;
const ohlcvTop = process.argv[process.argv.indexOf('--ohlcv-top') + 1] || '25';
const lists = [
  ['trending_pools', '/onchain/networks/solana/trending_pools'],
  ['new_pools', '/onchain/networks/solana/new_pools'],
  ['top_pools', '/onchain/networks/solana/pools?sort=h24_volume_usd_desc&page=1'],
];
const args = [];
for (const [label, path] of lists) {
  const out = execFileSync('python3', [HELPER, path], { encoding: 'utf8', maxBuffer: 16 * 1024 * 1024 });
  const j = JSON.parse(out);
  if (!Array.isArray(j.data) || !j.data.length) throw new Error(`${label}: empty response`);
  const file = `/tmp/cg-refresh-${label}.json`;
  writeFileSync(file, out);
  args.push(`${label}=${file}`);
  console.log(`${label}: ${j.data.length} pools`);
}
const run = (script, extra = []) =>
  execFileSync('node', [`${root}scripts/${script}`, ...extra], { stdio: 'inherit' });
run('expand-snapshot.mjs', args);
run('deepen-snapshot.mjs', ['--ohlcv-top', String(ohlcvTop)]);
run('build-pages.mjs');
console.log('refresh complete — review git diff, then commit + push to publish.');
