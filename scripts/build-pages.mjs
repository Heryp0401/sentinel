// Builds docs/index.html (GitHub Pages) from public/index.html + docs/snapshot.json
// so both consoles stay in sync. Also writes the public default (no snapshot).
// Usage: node scripts/build-pages.mjs
import { readFileSync, writeFileSync, copyFileSync } from 'node:fs';
import { DEMO_TOKENS } from '../src/fixtures.mjs';

const template = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const { live, snap } = JSON.parse(readFileSync(new URL('../docs/snapshot.json', import.meta.url), 'utf8'));

const AXIS_CODES = {
  authority: ['FREEZE_AUTHORITY_LIVE','PERMANENT_DELEGATE','NON_TRANSFERABLE','DEFAULT_FROZEN','TRANSFER_HOOK','BALANCE_MUTABLE_AUTHORITY','TRANSFER_FEE_CONFISCATORY','TRANSFER_FEE_HIGH','MINT_AUTHORITY_LIVE','MINT_AUTHORITY_COMPOUND','CLOSABLE_MINT','METADATA_MUTABLE'],
  concentration: ['HOLDER_CONCENTRATION_EXTREME','HOLDER_CONCENTRATION_HIGH','HOLDER_CONCENTRATION_ELEVATED','TOP1_WHALE','TOP1_ELEVATED','HHI_VERY_HIGH','HHI_HIGH','NAKAMOTO_LOW','NAKAMOTO_MODERATE'],
  liquidity: ['THIN_LIQUIDITY','SHALLOW_LIQUIDITY','LP_SHORT_LOCK','LP_DEPLOYER_HELD','LP_UNKNOWN','LIQ_MCAP_CRITICAL','LIQ_MCAP_THIN'],
  age: ['POOL_NEWBORN','POOL_YOUNG'],
  flow: ['WASH_VOLUME_SUSPECT','VOLUME_ELEVATED','VOL_LIQ_MANUFACTURED','VOL_LIQ_ELEVATED','UNIQUE_TRADERS_VERY_LOW','UNIQUE_TRADERS_LOW','BUNDLE_CLUSTER','BUNDLE_SUSPECT','SELL_PRESSURE','LOW_GT_SCORE','HOLDERS_LEAVING','PRICE_CRASH_1H','PRICE_DROP_1H','FLOW_THIN'],
  dataGaps: ['INSUFFICIENT_DATA'],
};
const CAPS = { authority: 50, concentration: 50, liquidity: 40, age: 12, flow: 45, dataGaps: 20 };
function breakdownOf(v) {
  const out = {};
  for (const [axis, codes] of Object.entries(AXIS_CODES)) {
    let sum = (v.flags || []).filter(f => codes.includes(f.code)).reduce((a, f) => a + f.weight, 0);
    if (axis === 'dataGaps') sum += Math.round((1 - (v.confidence ?? 0)) * 10);
    out[axis] = Math.min(100, Math.round(sum / CAPS[axis] * 100));
  }
  return out;
}
const fixtureByMint = Object.fromEntries(DEMO_TOKENS.map(t => [t.mint, t]));
function enrich(v) {
  v.breakdown = breakdownOf(v);
  const fx = fixtureByMint[v.mint];
  if (fx?.holderDistribution && v.evidence) v.evidence.holderDistribution = fx.holderDistribution;
  // Demo rows: fill any missing evidence fields from the labeled fixtures.
  if (fx && v.evidence) for (const k of ['priceChange1hPct','priceChange24hPct','volume1hUsd','buys1h','sells1h','buyers1h','sellers1h','buyers24h','sellers24h','uniqueTraders1h','uniqueTraders24h','fdvUsd'])
    if (v.evidence[k] == null && fx[k] != null) v.evidence[k] = fx[k];
  // Live holderDistribution comes from snapshot.json evidence (fetched patrol); never overwrite it.
  return v;
}
live.patrol.verdicts.forEach(enrich);
snap.patrol.verdicts.forEach(enrich);
snap.ledger.entries.forEach(enrich);

const { universeAll, ...liveUi } = live; // full universe served via verdicts.json, not inlined
const injected = `const LIVE_SNAPSHOT=${JSON.stringify(liveUi)};\nconst SNAPSHOT=${JSON.stringify(snap)};`;
writeFileSync(new URL('../docs/index.html', import.meta.url),
  template.replace('/*__PAGES_SNAPSHOT__*/', injected));
copyFileSync(new URL('../public/gsap.min.js', import.meta.url), new URL('../docs/gsap.min.js', import.meta.url));
const { writePublicApi } = await import('./build-public-api.mjs');
console.log('public API JSON:', writePublicApi(JSON.parse(readFileSync(new URL('../docs/snapshot.json', import.meta.url), 'utf8'))));
console.log('docs/index.html built from public/index.html + snapshot.json');
