import assert from 'node:assert';
import { formatAlert, formatPatrolDigest } from '../src/alert.mjs';

const avoid = { name: 'SafeMoonSol', symbol: 'SAFESOL', mint: 'DemoAvoid5555', verdict: 'AVOID', risk: 100, confidence: 1,
  hardRejects: ['FREEZE_AUTHORITY_LIVE'], exitSlippage: { usd1000: 0.17 },
  flags: [{ code: 'FREEZE_AUTHORITY_LIVE', detail: 'Creator can freeze holder wallets' }] };
const clear = { name: 'Punch / SOL', symbol: 'PUNCH', mint: 'LIVE-PUNCH-SOL', verdict: 'CLEAR', risk: 6, confidence: 0.55,
  hardRejects: [], exitSlippage: { usd1000: 0.0056 }, flags: [{ code: 'LP_UNKNOWN', detail: 'LP lock/burn status unverified' }] };

const tg = formatAlert(avoid);
assert.ok(tg.includes('🔴') && tg.includes('HARD REJECT') && tg.includes('Data provided by CoinGecko'), tg);
const dc = formatAlert(clear, { platform: 'discord' });
assert.ok(dc.includes('🟢') && dc.includes('**SENTINEL CLEAR**') && dc.includes('risk'.toLowerCase()) || dc.includes('Risk'), dc);
const digest = formatPatrolDigest([avoid, clear]);
assert.ok(digest.includes('2 tokens') && digest.includes('1 AVOID') && !digest.includes('Punch'), digest); // digest alerts only non-CLEAR
console.log('alert tests OK');
