import assert from 'node:assert';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { CoinGeckoClient } from '../src/coingecko.mjs';
import { runPatrol, recheckOutcomes, computeAccuracy, gradeOutcome, seedDemoLedger, loadLedger } from '../src/patrol.mjs';

const ledgerPath = `${mkdtempSync(`${tmpdir()}/sentinel-`)}/ledger.json`;
const client = new CoinGeckoClient(null); // demo mode, no key
assert.equal(client.mode, 'demo');

seedDemoLedger(ledgerPath);
const seeded = loadLedger(ledgerPath);
assert.equal(seeded.entries.length, 5);
const acc = computeAccuracy(seeded);
assert.equal(acc.graded, 4);
assert.equal(acc.correct, 4, JSON.stringify(acc));

const { verdicts } = await runPatrol(client, { ledgerPath });
assert.equal(verdicts.length, 10);
assert.ok(verdicts.some(v => v.verdict === 'AVOID'));
assert.ok(verdicts.some(v => v.verdict === 'CLEAR'));
assert.ok(verdicts.every(v => v.sources.length && v.evidence.priceUsd !== null));
assert.ok(verdicts.some(v => v.symbol === 'YVAULT' && v.verdict === 'AVOID' && v.hardRejects.includes('PERMANENT_DELEGATE')));
assert.ok(verdicts.some(v => v.symbol === 'JUST' && v.verdict === 'WATCH' && v.flags.some(f => f.code === 'INSUFFICIENT_DATA')));
assert.ok(verdicts.every(v => typeof v.confidence === 'number'));

// Outcome grading logic
assert.equal(gradeOutcome('AVOID', -55, -10), true);
assert.equal(gradeOutcome('AVOID', 12, 5), false);
assert.equal(gradeOutcome('CLEAR', -5, 2), true);
assert.equal(gradeOutcome('CLEAR', -60, -50), false);
assert.equal(gradeOutcome('WATCH', -60, -50), null);

const { updated } = await recheckOutcomes(client, { ledgerPath, now: Date.now() + 25 * 36e5 });
assert.ok(updated > 0);
console.log('patrol tests OK', { verdicts: verdicts.length, accuracy: acc.pct + '%', outcomesUpdated: updated });
