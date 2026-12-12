import assert from 'node:assert';
import { scoreToken, exitSlippage } from '../src/score.mjs';

const base = { mintAuthority: null, freezeAuthority: null, top10HolderPct: 12, reserveUsd: 2_000_000, marketCapUsd: 50_000_000, volume24hUsd: 5_000_000, buys24h: 500, sells24h: 480, gtScore: 85, holderChange7dPct: 4, poolAgeHours: 24 * 180, holderCount: 20000, lpStatus: 'burned' };

// Clean established token
const clean = scoreToken(base);
assert.equal(clean.verdict, 'CLEAR', JSON.stringify(clean));
assert.ok(clean.confidence < 1 && clean.confidence >= 0.9, 'confidence never 100%');
assert.deepEqual(clean.hardRejects, []);

// Classic rug setup
const rug = scoreToken({ mintAuthority: 'CreatorWallet', freezeAuthority: 'CreatorWallet', top10HolderPct: 72, reserveUsd: 8_000, marketCapUsd: 120_000, volume24hUsd: 900_000, buys24h: 60, sells24h: 140, gtScore: 22, holderChange7dPct: -35 });
assert.equal(rug.verdict, 'AVOID');
assert.ok(rug.risk >= 80, `risk=${rug.risk}`);
assert.ok(rug.flags.length >= 6);
assert.ok(rug.hardRejects.includes('FREEZE_AUTHORITY_LIVE'));

// Mixed
const mixed = scoreToken({ mintAuthority: null, freezeAuthority: null, top10HolderPct: 45, reserveUsd: 60_000, marketCapUsd: 800_000, volume24hUsd: 400_000, buys24h: 100, sells24h: 90, gtScore: 55, holderChange7dPct: 0 });
assert.equal(mixed.verdict, 'WATCH', JSON.stringify(mixed));

// Hard rejects: each honeypot switch forces AVOID even on an otherwise clean token
for (const [patch, code] of [
  [{ freezeAuthority: 'OpsWallet' }, 'FREEZE_AUTHORITY_LIVE'],
  [{ permanentDelegate: 'DelegateWallet' }, 'PERMANENT_DELEGATE'],
  [{ nonTransferable: true }, 'NON_TRANSFERABLE'],
  [{ defaultFrozen: true }, 'DEFAULT_FROZEN'],
  [{ transferHook: 'HookProgram' }, 'TRANSFER_HOOK'],
  [{ transferFeePct: 12 }, 'TRANSFER_FEE_CONFISCATORY'],
]) {
  // young/small token: established-asset branch must not rescue a honeypot
  const r = scoreToken({ ...base, holderCount: 5000, poolAgeHours: 24 * 30, ...patch });
  assert.equal(r.verdict, 'AVOID', `${code}: ${JSON.stringify(r)}`);
  assert.ok(r.hardRejects.includes(code), code);
}
// Transfer fee at exactly 5% is not a hard reject; >1% still flags
assert.equal(scoreToken({ ...base, transferFeePct: 5 }).hardRejects.length, 0);
assert.ok(scoreToken({ ...base, transferFeePct: 3 }).flags.some(f => f.code === 'TRANSFER_FEE_HIGH'));

// Mint authority alone: heavy but not auto-reject; combined with other risk: hard reject
const mintOnly = scoreToken({ ...base, holderCount: 5000, poolAgeHours: 24 * 30, mintAuthority: 'CreatorWallet' });
assert.equal(mintOnly.hardRejects.length, 0);
assert.equal(mintOnly.verdict, 'WATCH');
const mintCompound = scoreToken({ ...base, holderCount: 5000, poolAgeHours: 24 * 30, mintAuthority: 'CreatorWallet', top10HolderPct: 65 });
assert.equal(mintCompound.verdict, 'AVOID');
assert.ok(mintCompound.hardRejects.includes('MINT_AUTHORITY_COMPOUND'));

// Insufficient data floors at WATCH with low confidence — unknown != safe
const newborn = scoreToken({ priceUsd: 0.001, poolAgeHours: 0.2 });
assert.equal(newborn.verdict, 'WATCH', JSON.stringify(newborn));
assert.ok(newborn.flags.some(f => f.code === 'INSUFFICIENT_DATA'));
assert.ok(newborn.confidence < 0.3, `confidence=${newborn.confidence}`);
// One missing core input does not floor, but lowers confidence
const partial = scoreToken({ ...base, gtScore: null });
assert.equal(partial.verdict, 'CLEAR');
assert.ok(partial.confidence <= 0.7, 'missing core caps confidence');

// Liquidity quality: LP status, liq/mcap, pool age
assert.ok(scoreToken({ ...base, lpStatus: 'deployer_held' }).flags.some(f => f.code === 'LP_DEPLOYER_HELD' && f.weight === 20));
assert.ok(scoreToken({ ...base, lpStatus: 'short_lock' }).flags.some(f => f.code === 'LP_SHORT_LOCK' && f.weight === 10));
assert.ok(scoreToken({ ...base, lpStatus: 'unknown' }).flags.some(f => f.code === 'LP_UNKNOWN' && f.weight === 3));
assert.equal(scoreToken({ ...base, lpStatus: 'long_lock' }).flags.some(f => f.code.startsWith('LP_')), false);
assert.ok(scoreToken({ ...base, reserveUsd: 500_000 }).flags.some(f => f.code === 'LIQ_MCAP_CRITICAL')); // 1% of mcap
assert.ok(scoreToken({ ...base, poolAgeHours: 0.5 }).flags.some(f => f.code === 'POOL_NEWBORN' && f.weight === 7));
assert.ok(scoreToken({ ...base, poolAgeHours: 12 }).flags.some(f => f.code === 'POOL_YOUNG' && f.weight === 2));

// Distribution depth: top-1, HHI (both scales), Nakamoto
assert.ok(scoreToken({ ...base, top1HolderPct: 24 }).flags.some(f => f.code === 'TOP1_WHALE' && f.weight === 15));
assert.ok(scoreToken({ ...base, top1HolderPct: 12 }).flags.some(f => f.code === 'TOP1_ELEVATED' && f.weight === 8));
assert.ok(scoreToken({ ...base, hhi: 0.31 }).flags.some(f => f.code === 'HHI_VERY_HIGH'));
assert.ok(scoreToken({ ...base, hhi: 3100 }).flags.some(f => f.code === 'HHI_VERY_HIGH'));
assert.ok(scoreToken({ ...base, nakamoto: 2 }).flags.some(f => f.code === 'NAKAMOTO_LOW' && f.weight === 10));

// Flow signals: vol/liq, unique traders, same-slot bundle
assert.ok(scoreToken({ ...base, volume24hUsd: 60_000_000 }).flags.some(f => f.code === 'VOL_LIQ_MANUFACTURED'));
assert.ok(scoreToken({ ...base, uniqueTraderRatio: 0.2 }).flags.some(f => f.code === 'UNIQUE_TRADERS_LOW'));
assert.ok(scoreToken({ ...base, uniqueTraderRatio: 0.1 }).flags.some(f => f.code === 'UNIQUE_TRADERS_VERY_LOW'));
assert.ok(scoreToken({ ...base, sameSlotBuyCluster: 4 }).flags.some(f => f.code === 'BUNDLE_SUSPECT' && f.weight === 15));
assert.ok(scoreToken({ ...base, sameSlotBuyCluster: 7 }).flags.some(f => f.code === 'BUNDLE_CLUSTER' && f.weight === 20));

assert.ok(exitSlippage(2_000_000, 1000) < 0.01);
assert.ok(exitSlippage(8_000, 1000) > 0.15);
console.log('score tests OK', { clean: clean.risk, mixed: mixed.risk, rug: rug.risk, newborn: newborn.verdict, confidence: newborn.confidence });

// Breakdown axes: honeypot maxes authority, newborn has data gaps
const honey = scoreToken({ mintAuthority: null, freezeAuthority: 'x', top10HolderPct: 10, reserveUsd: 1e6, gtScore: 80 });
assert.equal(honey.breakdown.authority, 100);
assert.ok(honey.breakdown.concentration < 30);
const nb = scoreToken({ poolAgeHours: 0.2, lpStatus: 'unknown' });
assert.ok(nb.breakdown.dataGaps >= 50, JSON.stringify(nb.breakdown));
assert.ok(nb.breakdown.age >= 50);
for (const v of Object.values(clean.breakdown)) assert.ok(v >= 0 && v <= 100);
console.log('breakdown tests OK', honey.breakdown, nb.breakdown);

// Asset-class branch: issuer-controlled established assets are not honeypots
const eurc = scoreToken({ ...base, symbol:'EURC', description:'Euro Coin is a stablecoin issued by Circle, 100% backed by euros.',
  priceUsd:1.08, marketCapUsd:521e6, holderCount:64971, freezeAuthority:'Circle', mintAuthority:'Circle', top10HolderPct:72 });
assert.equal(eurc.assetClass.kind, 'stablecoin');
assert.deepEqual(eurc.hardRejects, [], 'EURC freeze authority must not hard-reject');
assert.ok(eurc.flags.some(f => f.code === 'ISSUER_FREEZE_AUTHORITY'));
assert.notEqual(eurc.verdict, 'AVOID', JSON.stringify(eurc));
const msol = scoreToken({ ...base, symbol:'mSOL', description:'Marinade is a Liquid staking protocol built on Solana.',
  priceUsd:82, marketCapUsd:126e6, holderCount:132595, mintAuthority:'Marinade', top10HolderPct:31 });
assert.equal(msol.assetClass.kind, 'lst');
assert.deepEqual(msol.hardRejects, []);
const xstock = scoreToken({ ...base, symbol:'SPCXx', description:'xStocks - Tokenized Equities backed by real-world equities.',
  holderCount:71467, freezeAuthority:'Issuer', mintAuthority:'Issuer', top10HolderPct:65 });
assert.equal(xstock.assetClass.kind, 'tokenized');
assert.deepEqual(xstock.hardRejects, []);
const blue = scoreToken({ ...base, symbol:'ORCA', description:'Orca is a DEX on Solana.',
  marketCapUsd:63e6, holderCount:82945, poolAgeHours:24*400, mintAuthority:'Orca', top10HolderPct:68 });
assert.equal(blue.assetClass.kind, 'bluechip');
assert.deepEqual(blue.hardRejects, []);
// Impersonator: same words, no scale -> still a honeypot hard-reject
const fake = scoreToken({ ...base, symbol:'EURC', description:'Euro Coin is a stablecoin issued by Circle.',
  priceUsd:1.0, marketCapUsd:40000, holderCount:120, freezeAuthority:'Scammer', mintAuthority:'Scammer' });
assert.equal(fake.assetClass, null);
assert.ok(fake.hardRejects.includes('FREEZE_AUTHORITY_LIVE'));
// GT flag detail is rounded, never a raw float
const lowGt = scoreToken({ ...base, gtScore: 19.74025974025974 });
assert.ok(lowGt.flags.some(f => f.code === 'LOW_GT_SCORE' && f.detail === 'GT Score 20'), JSON.stringify(lowGt.flags));
console.log('asset-class tests OK', { eurc: eurc.risk, msol: msol.risk, xstock: xstock.risk, blue: blue.risk });
