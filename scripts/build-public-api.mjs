// Public accuracy API: static JSON published with the demo so judges and
// other agents can verify the track record without trusting the UI.
// Writes docs/accuracy.json, docs/ledger.json, docs/verdicts.json.
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { accuracyReport } from '../src/grade.mjs';

const SCHEMA = 'sentinel-public-api/1';
const hash = o => createHash('sha256').update(JSON.stringify(o)).digest('hex').slice(0, 16);

export function writePublicApi(snap) {
  const generatedAt = new Date().toISOString();
  const entries = snap.snap.ledger.entries;
  const verdicts = (snap.live.universeAll || snap.live.patrol.verdicts).map(v => ({
    mint: v.mint, symbol: v.symbol, name: v.name, source: v.source,
    verdict: v.verdict, risk: v.risk, confidence: v.confidence,
    hardRejects: v.hardRejects, flags: (v.flags || []).map(f => f.code),
    priceUsd: v.evidence?.priceUsd ?? null, reserveUsd: v.evidence?.reserveUsd ?? null,
    at: v.at, evidenceHash: hash({ mint: v.mint, risk: v.risk, flags: v.flags }),
  }));
  const meta = { schema: SCHEMA, generatedAt, patrolAt: snap.live.patrol.at,
    cadence: 'regenerated each refresh-live patrol; generatedAt is the honesty stamp',
    attribution: 'Data by CoinGecko; verdicts/scores/accuracy are Sentinel computation' };
  const write = (name, body) =>
    writeFileSync(new URL(`../docs/${name}`, import.meta.url), JSON.stringify({ ...meta, ...body }, null, 1));
  write('verdicts.json', { count: verdicts.length, verdicts });
  write('ledger.json', { count: entries.length, entries: entries.map(e => ({
    mint: e.mint, symbol: e.symbol, verdict: e.verdict, risk: e.risk, at: e.at,
    real: !!e.real, baselinePriceUsd: e.grading?.baselinePriceUsd ?? e.evidence?.priceUsd ?? null,
    baselineReserveUsd: e.grading?.baselineReserveUsd ?? e.evidence?.reserveUsd ?? null,
    outcomes: e.outcomes || {},
  })) });
  write('accuracy.json', accuracyReport(entries));
  return { verdicts: verdicts.length, entries: entries.length };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const snap = JSON.parse(readFileSync(new URL('../docs/snapshot.json', import.meta.url), 'utf8'));
  console.log('public API JSON written:', writePublicApi(snap));
}
