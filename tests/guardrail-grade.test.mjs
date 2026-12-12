import assert from 'node:assert';
import { guardrail, maxPositionForSlippage, modelSlippage } from '../src/guardrail.mjs';
import { gradeEntries, gradeOutcome, accuracyReport } from '../src/grade.mjs';

const clear = { mint: 'M1', symbol: 'OK', verdict: 'CLEAR', risk: 6, confidence: 0.88, hardRejects: [], evidence: { reserveUsd: 700000 } };
assert.equal(guardrail(clear, { profile: 'conservative', amountUsd: 1000 }).decision, 'allow');
assert.equal(guardrail({ ...clear, verdict: 'AVOID', risk: 80 }).decision, 'block');
assert.equal(guardrail({ ...clear, hardRejects: ['FREEZE_AUTHORITY_LIVE'] }).decision, 'block');
assert.equal(guardrail({ ...clear, verdict: 'WATCH', risk: 20 }, { profile: 'conservative' }).decision, 'block');
assert.equal(guardrail({ ...clear, verdict: 'WATCH', risk: 20 }, { profile: 'balanced' }).decision, 'warn');
// oversized trade into thin pool blocks/warns with sizing cap
const thin = guardrail({ ...clear, evidence: { reserveUsd: 10000 } }, { amountUsd: 5000 });
assert.notEqual(thin.decision, 'allow');
assert.ok(thin.maxPositionUsd < 5000 && thin.evidenceHash.length === 16);
assert.ok(Math.abs(modelSlippage(maxPositionForSlippage(100000, 0.02), 100000) - 0.02) < 0.001);

assert.equal(gradeOutcome('AVOID', -35, 0), true);
assert.equal(gradeOutcome('AVOID', -5, -10), false);
assert.equal(gradeOutcome('CLEAR', -5, -10), true);
assert.equal(gradeOutcome('WATCH', -90, -90), null);

const past = Date.now() - 25 * 36e5;
const entries = [{ real: true, mint: 'M1', symbol: 'OK', verdict: 'AVOID', risk: 80,
  at: new Date(past).toISOString(), flags: [{ code: 'LP_UNKNOWN' }],
  grading: { baselinePriceUsd: 1, baselineReserveUsd: 100000 }, outcomes: {} }];
const latest = new Map([['M1', { priceUsd: 0.5, reserveUsd: 50000 }]]);
assert.equal(gradeEntries(entries, latest), 3);
assert.equal(entries[0].outcomes.h24.correct, true);
assert.equal(gradeEntries(entries, latest), 0); // immutable, no re-grade
const rep = accuracyReport(entries);
assert.equal(rep.overall.graded, 1);
assert.equal(rep.overall.pct, null); // suppressed below n=30
console.log('guardrail-grade tests ok');
