// Edge cases: malformed payloads, missing fields, mint validation, backoff cache.
import assert from 'node:assert';
import { CoinGeckoClient } from '../src/coingecko.mjs';
import { scoreToken } from '../src/score.mjs';
import { MINT_RE } from '../src/server.mjs';

// mint validation
assert.ok(MINT_RE.test('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v'));
assert.ok(!MINT_RE.test('../../etc/passwd'));
assert.ok(!MINT_RE.test('short'));
assert.ok(!MINT_RE.test('0OIl'.repeat(10))); // non-base58 chars

// scoring survives empty / malformed evidence, never CLEAR on no data
for (const ev of [{}, { priceUsd: 'x' }, { top10HolderPct: NaN }, null].filter(Boolean)) {
  const s = scoreToken(ev);
  assert.notEqual(s.verdict, 'CLEAR', 'missing data must not read safe');
  assert.ok(s.risk >= 0 && s.risk <= 100);
}

// client: malformed discovery payload -> demo fallback, not crash
const c = new CoinGeckoClient('test-key');
c.newPools = async () => ({ data: 'not-an-array' });
c.trendingPools = async () => ({});
const pools = await c.discoverPools(3);
assert.equal(pools.length, 3);
assert.equal(c.mode, 'demo-fallback');

// client: 429 then success via backoff; second call served from cache
let calls = 0;
globalThis.fetch = async () => {
  calls++;
  if (calls === 1) return { ok: false, status: 429 };
  return { ok: true, status: 200, json: async () => ({ ok: calls }) };
};
const c2 = new CoinGeckoClient('k');
assert.deepEqual(await c2.get('/x'), { ok: 2 });
assert.deepEqual(await c2.get('/x'), { ok: 2 }); // cached, no new fetch
assert.equal(calls, 2);
console.log('edge tests ok');
