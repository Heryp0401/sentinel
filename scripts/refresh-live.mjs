// Auto-fresh live snapshot pipeline (free, key stays in Secure Vault).
//   node scripts/refresh-live.mjs [--ohlcv-top 25]
// Steps: pull-all (paginated trending/new/top/megafilter/search/dex — the
// full ~1,000-token universe; the old 3-list version collapsed it to ~57)
// -> expand -> grade matured ledger windows against fresh prices -> deepen
// (enrich + seed new ledger cohort, prior real entries preserved) -> v2
// build-data -> copy data.json into docs/. NEVER run build-pages.mjs here:
// it overwrites the champion v2 docs/index.html with the old v1 console.
// Guardrail: aborts nonzero if the universe or real ledger shrinks
// materially, so an hourly job can never publish a collapsed snapshot.
// Commit/push is left to the operator so a refresh is always reviewable.
// Cadence guidance: Analyst plan = 500k credits/month, 500 RPM; hourly
// pull-all + cached token-info is comfortably inside limits.
import { execFileSync } from 'node:child_process';
import { readFileSync, copyFileSync } from 'node:fs';

const root = new URL('..', import.meta.url).pathname;
const ohlcvTop = process.argv[process.argv.indexOf('--ohlcv-top') + 1] || '25';
const snapPath = `${root}docs/snapshot.json`;
const counts = () => {
  const s = JSON.parse(readFileSync(snapPath, 'utf8'));
  return {
    universe: s.live.universeAll?.length ?? s.live.patrol.verdicts.length,
    uiTier: s.live.patrol.verdicts.length,
    realLedger: (s.snap.ledger.entries || []).filter(e => e.real).length,
    patrolAt: s.live.patrol.at,
  };
};
const before = counts();
console.log('before:', before);

const run = (script, extra = []) =>
  execFileSync('node', [`${root}scripts/${script}`, ...extra], { stdio: 'inherit' });

run('pull-all.mjs');
run('expand-snapshot.mjs', [
  'trending_pools=/tmp/cg-pull/trending_pools.json',
  'new_pools=/tmp/cg-pull/new_pools.json',
  'top_pools=/tmp/cg-pull/top_pools.json',
  'megafilter=/tmp/cg-pull/megafilter.json',
  'search_pools=/tmp/cg-pull/search_pools.json',
  'dex_pools=/tmp/cg-pull/dex_pools.json',
]);
const mid = counts();
console.log('after expand:', mid);
if (mid.universe < before.universe * 0.8 || mid.uiTier < 300) {
  console.error(`GUARDRAIL ABORT: universe ${before.universe} -> ${mid.universe}, UI tier ${mid.uiTier}. ` +
    'Do NOT publish; restore with: git checkout -- docs data');
  process.exit(2);
}
run('grade-ledger.mjs', ['--write']); // grade +1h/+6h/+24h vs fresh prices first
run('deepen-snapshot.mjs', ['--ohlcv-top', String(ohlcvTop)]);
const after = counts();
console.log('after deepen:', after);
if (after.realLedger < before.realLedger) {
  console.error(`GUARDRAIL ABORT: real ledger shrank ${before.realLedger} -> ${after.realLedger}. ` +
    'Do NOT publish; restore with: git checkout -- docs data');
  process.exit(2);
}
execFileSync('node', [`${root}v2/scripts/build-data.mjs`], { stdio: 'inherit' });
copyFileSync(`${root}v2/public/data.json`, `${root}docs/data.json`);
console.log('refresh complete — review git diff, then commit + push to publish.');
