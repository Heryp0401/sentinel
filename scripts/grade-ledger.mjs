// Self-grading automation: grade matured REAL ledger entries in
// docs/snapshot.json against the latest patrol snapshot in the same file,
// append outcomes immutably, regenerate public accuracy API JSON.
// Usage: node scripts/grade-ledger.mjs [--write]   (default: dry-run report)
import { readFileSync, writeFileSync } from 'node:fs';
import { gradeEntries, accuracyReport } from '../src/grade.mjs';
import { writePublicApi } from './build-public-api.mjs';

const snapUrl = new URL('../docs/snapshot.json', import.meta.url);
const snap = JSON.parse(readFileSync(snapUrl, 'utf8'));
const latestByMint = new Map(snap.live.patrol.verdicts.map(v =>
  [v.mint, { priceUsd: v.evidence?.priceUsd ?? null, reserveUsd: v.evidence?.reserveUsd ?? null }]));

const entries = snap.snap.ledger.entries;
const graded = gradeEntries(entries, latestByMint);
const report = accuracyReport(entries);
console.log(`graded ${graded} newly-matured window(s); real entries ${report.realEntries}, pending ${report.realPending}`);
console.log(JSON.stringify(report.overall));

if (process.argv.includes('--write')) {
  writeFileSync(snapUrl, JSON.stringify(snap, null, 1));
  writePublicApi(snap);
  console.log('snapshot + public API JSON updated (run build-pages.mjs next)');
} else {
  console.log('dry-run — pass --write to persist');
}
