// Self-grading: grade matured real ledger entries against the latest
// observed patrol snapshot. Pre-registered rules; outcomes append-only
// (an existing outcome window is never overwritten). Counts only below
// n=30 graded — never a percentage on tiny n.
export const WINDOWS = [['h1', 1], ['h6', 6], ['h24', 24]];
const HOUR = 36e5;

export function gradeOutcome(verdict, priceChangePct, liquidityChangePct) {
  if (verdict === 'WATCH') return null; // ungraded by design
  const bled = priceChangePct <= -30 || liquidityChangePct <= -40;
  return verdict === 'AVOID' ? bled : !bled;
}

// entries: real ledger entries with grading baselines.
// latestByMint: Map mint -> {priceUsd, reserveUsd} from newest patrol.
export function gradeEntries(entries, latestByMint, now = Date.now()) {
  let graded = 0;
  for (const e of entries) {
    if (!e.real) continue;
    const cur = latestByMint.get(e.mint);
    if (!cur) continue;
    const baseP = e.grading?.baselinePriceUsd ?? e.evidence?.priceUsd;
    const baseR = e.grading?.baselineReserveUsd ?? e.evidence?.reserveUsd;
    e.outcomes ??= {};
    for (const [label, hours] of WINDOWS) {
      if (e.outcomes[label]) continue;                       // immutable
      if (now - new Date(e.at).getTime() < hours * HOUR) continue; // immature
      if (baseP == null || cur.priceUsd == null || baseP <= 0) continue;
      const priceChangePct = +((cur.priceUsd - baseP) / baseP * 100).toFixed(2);
      const liquidityChangePct = (baseR && cur.reserveUsd != null)
        ? +((cur.reserveUsd - baseR) / baseR * 100).toFixed(2) : 0;
      e.outcomes[label] = {
        at: new Date(now).toISOString(), priceChangePct, liquidityChangePct,
        correct: gradeOutcome(e.verdict, priceChangePct, liquidityChangePct),
        simulated: false,
      };
      graded++;
    }
  }
  return graded;
}

const tally = list => {
  const g = list.filter(x => x.correct !== null && x.correct !== undefined);
  return { graded: g.length, correct: g.filter(x => x.correct).length,
           pct: g.length >= 30 ? +(g.filter(x => x.correct).length / g.length * 100).toFixed(1) : null,
           note: g.length < 30 ? 'counts only — percentage suppressed below n=30' : undefined };
};

export function accuracyReport(entries) {
  const real = entries.filter(e => e.real);
  const latest = real.map(e => ({ e, o: e.outcomes?.h24 || e.outcomes?.h6 || e.outcomes?.h1 }))
    .filter(x => x.o);
  const by = keyFn => {
    const groups = {};
    for (const { e, o } of latest) (groups[keyFn(e)] ??= []).push(o);
    return Object.fromEntries(Object.entries(groups).map(([k, v]) => [k, tally(v)]));
  };
  const byFlag = {};
  for (const { e, o } of latest)
    for (const f of e.flags || []) (byFlag[f.code] ??= []).push(o);
  return {
    realEntries: real.length,
    realPending: real.filter(e => !(e.outcomes?.h1)).length,
    overall: tally(latest.map(x => x.o)),
    byVerdict: by(e => e.verdict),
    byRiskBand: by(e => e.risk < 15 ? '0-14' : e.risk < 45 ? '15-44' : e.risk < 70 ? '45-69' : '70-100'),
    byFlag: Object.fromEntries(Object.entries(byFlag)
      .filter(([, v]) => v.length >= 3).map(([k, v]) => [k, tally(v)])),
    rules: 'AVOID correct iff price ≤−30% or liquidity ≤−40% vs baseline; CLEAR iff neither; WATCH ungraded. Rechecks +1h/+6h/+24h.',
  };
}
