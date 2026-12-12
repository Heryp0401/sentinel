// Sentinel patrol: scan Solana's long tail, score every token, write verdicts
// to a decision ledger, then re-check past verdicts against outcomes.
// The agent grades its own homework — accuracy is computed, not claimed.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CoinGeckoClient } from './coingecko.mjs';
import { scoreToken } from './score.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
export const LEDGER_PATH = process.env.SENTINEL_LEDGER || `${ROOT}/data/ledger.json`;
const HOUR = 36e5;

export function loadLedger(path = LEDGER_PATH) {
  if (!existsSync(path)) return { entries: [] };
  try { return JSON.parse(readFileSync(path, 'utf8')); } catch { return { entries: [] }; }
}
export function saveLedger(ledger, path = LEDGER_PATH) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(ledger, null, 2));
}

export async function runPatrol(client = new CoinGeckoClient(), { limit = 12, ledgerPath = LEDGER_PATH } = {}) {
  const candidates = await client.discoverPools(limit);
  const verdicts = [];
  for (const c of candidates) {
    const ev = await client.tokenEvidence(c.mint, c);
    const s = scoreToken(ev);
    verdicts.push({
      id: `${Date.now()}-${ev.mint.slice(0, 8)}`,
      at: new Date().toISOString(), mode: client.mode,
      mint: ev.mint, name: ev.name, symbol: ev.symbol, dex: ev.dex || null,
      verdict: s.verdict, risk: s.risk, confidence: s.confidence, hardRejects: s.hardRejects, flags: s.flags, exitSlippage: s.exitSlippage, breakdown: s.breakdown, assetClass: s.assetClass,
      evidence: {
        priceUsd: ev.priceUsd ?? null, marketCapUsd: ev.marketCapUsd ?? null,
        reserveUsd: ev.reserveUsd ?? null, volume24hUsd: ev.volume24hUsd ?? null,
        buys24h: ev.buys24h ?? null, sells24h: ev.sells24h ?? null,
        fdvUsd: ev.fdvUsd ?? null, marketCapIsFdv: ev.marketCapIsFdv ?? null,
        volume1hUsd: ev.volume1hUsd ?? null,
        buys1h: ev.buys1h ?? null, sells1h: ev.sells1h ?? null,
        buyers1h: ev.buyers1h ?? null, sellers1h: ev.sellers1h ?? null,
        uniqueTraders1h: ev.uniqueTraders1h ?? null, uniqueTraders24h: ev.uniqueTraders24h ?? null,
        priceChange1hPct: ev.priceChange1hPct ?? null, priceChange24hPct: ev.priceChange24hPct ?? null,
        mintAuthority: ev.mintAuthority ?? null, freezeAuthority: ev.freezeAuthority ?? null,
        top10HolderPct: ev.top10HolderPct ?? null, gtScore: ev.gtScore ?? null,
        holderCount: ev.holderCount ?? null, holderChange7dPct: ev.holderChange7dPct ?? null,
        poolAgeHours: ev.poolAgeHours ?? null, lpStatus: ev.lpStatus ?? null,
        top1HolderPct: ev.top1HolderPct ?? null, hhi: ev.hhi ?? null, nakamoto: ev.nakamoto ?? null,
        uniqueTraderRatio: ev.uniqueTraderRatio ?? null, sameSlotBuyCluster: ev.sameSlotBuyCluster ?? null,
        permanentDelegate: ev.permanentDelegate ?? null, transferFeePct: ev.transferFeePct ?? null,
        holderDistribution: ev.holderDistribution ?? null,
      },
      sources: ev.sources || [], outcomes: {},
    });
  }
  verdicts.sort((a, b) => b.risk - a.risk);
  const ledger = loadLedger(ledgerPath);
  ledger.entries.push(...verdicts);
  saveLedger(ledger, ledgerPath);
  return { mode: client.mode, at: new Date().toISOString(), verdicts };
}

/** Grade one verdict against later market reality. */
export function gradeOutcome(verdict, priceChangePct, liquidityChangePct) {
  const bled = priceChangePct <= -30 || liquidityChangePct <= -40;
  if (verdict === 'AVOID') return bled;          // correct if it actually bled
  if (verdict === 'CLEAR') return !bled;         // correct if it held up
  return null;                                    // WATCH is not graded
}

export async function recheckOutcomes(client = new CoinGeckoClient(), { ledgerPath = LEDGER_PATH, now = Date.now() } = {}) {
  const ledger = loadLedger(ledgerPath);
  let updated = 0;
  for (const e of ledger.entries) {
    for (const [label, hours] of [['h1', 1], ['h6', 6], ['h24', 24]]) {
      if (e.outcomes[label] || now - new Date(e.at) < hours * HOUR) continue;
      let priceChangePct, liquidityChangePct, simulated = false;
      if (client.mode === 'live') {
        const ev = await client.tokenEvidence(e.mint);
        priceChangePct = e.evidence.priceUsd ? ((ev.priceUsd - e.evidence.priceUsd) / e.evidence.priceUsd) * 100 : 0;
        liquidityChangePct = e.evidence.reserveUsd ? ((ev.reserveUsd - e.evidence.reserveUsd) / e.evidence.reserveUsd) * 100 : 0;
      } else {
        // Demo mode: deterministic simulated drift from risk, labeled as such.
        simulated = true;
        const drift = (50 - e.risk) * (hours / 24);
        priceChangePct = Math.round(drift * 10) / 10;
        liquidityChangePct = Math.round(drift * 0.8 * 10) / 10;
      }
      e.outcomes[label] = {
        at: new Date(now).toISOString(), priceChangePct, liquidityChangePct,
        correct: gradeOutcome(e.verdict, priceChangePct, liquidityChangePct), simulated,
      };
      updated++;
    }
  }
  saveLedger(ledger, ledgerPath);
  return { updated, accuracy: computeAccuracy(ledger) };
}

export function computeAccuracy(ledger) {
  let graded = 0, correct = 0;
  const byVerdict = { CLEAR: { graded: 0, correct: 0 }, AVOID: { graded: 0, correct: 0 } };
  for (const e of ledger.entries) {
    const o = e.outcomes?.h24 || e.outcomes?.h6 || e.outcomes?.h1;
    if (!o || o.correct === null || o.correct === undefined) continue;
    graded++; if (o.correct) correct++;
    if (byVerdict[e.verdict]) { byVerdict[e.verdict].graded++; if (o.correct) byVerdict[e.verdict].correct++; }
  }
  return { graded, correct, pct: graded ? Math.round((correct / graded) * 1000) / 10 : null, byVerdict };
}

/** Seed a labeled demo history so the ledger/accuracy UI is alive without a key. */
export function seedDemoLedger(ledgerPath = LEDGER_PATH) {
  const ledger = loadLedger(ledgerPath);
  if (ledger.entries.length) return ledger;
  const past = Date.now() - 26 * HOUR;
  const seeds = [
    ['DemoAvoid5555555555555555555555555555555555', 'SafeMoonSol', 'SAFESOL', 'AVOID', 100, -71.2, -83.5],
    ['DemoAvoid6666666666666666666666666666666666', 'ElonCatAI', 'ECAI', 'AVOID', 78, -44.8, -52.1],
    ['DemoClear1111111111111111111111111111111111', 'Harbor Protocol', 'HARBOR', 'CLEAR', 0, 4.6, 2.1],
    ['DemoClear8888888888888888888888888888888888', 'Driftwood DAO', 'DRIFTW', 'CLEAR', 0, -3.2, 0.8],
    ['DemoWatch3333333333333333333333333333333333', 'MoonFerret', 'FERRET', 'WATCH', 21, 18.9, 9.4],
  ];
  ledger.entries = seeds.map(([mint, name, symbol, verdict, risk, p, l], i) => ({
    id: `demo-seed-${i}`, at: new Date(past + i * HOUR).toISOString(), mode: 'demo',
    mint, name, symbol, verdict, risk, flags: [], evidence: {}, sources: ['demo-fixture'],
    outcomes: { h24: { at: new Date(past + (24 + i) * HOUR).toISOString(), priceChangePct: p, liquidityChangePct: l, correct: gradeOutcome(verdict, p, l), simulated: true } },
  }));
  saveLedger(ledger, ledgerPath);
  return ledger;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const client = new CoinGeckoClient();
  seedDemoLedger();
  const { mode, verdicts } = await runPatrol(client);
  const { accuracy } = await recheckOutcomes(client);
  console.log(`SENTINEL patrol (${mode}) — ${verdicts.length} tokens scanned`);
  for (const v of verdicts) console.log(`  [${v.verdict.padEnd(5)} risk ${String(v.risk).padStart(3)}] ${v.symbol} — ${v.flags.map(f => f.code).join(', ') || 'no flags'}`);
  console.log(`Ledger accuracy: ${accuracy.correct}/${accuracy.graded} graded verdicts correct (${accuracy.pct ?? '—'}%)`);
  if (process.argv.includes('--watch')) {
    // Autonomous scheduler: PATROL_MINUTES (default 15) or PATROL_SECONDS override.
    const intervalMs = process.env.PATROL_SECONDS
      ? Number(process.env.PATROL_SECONDS) * 1000
      : Number(process.env.PATROL_MINUTES || 15) * 60000;
    console.log(`Watch mode: patrolling every ${intervalMs / 1000}s. Ctrl+C to stop.`);
    let running = false, stopped = false;
    const tick = async () => {
      if (running || stopped) return; // never overlap patrols
      running = true;
      try {
        const { verdicts } = await runPatrol(client);
        const { accuracy } = await recheckOutcomes(client);
        console.log(`[${new Date().toISOString()}] patrol done — ${verdicts.length} verdicts, accuracy ${accuracy.correct}/${accuracy.graded}`);
      } catch (e) { console.error(`[${new Date().toISOString()}] patrol error: ${e.message}`); }
      running = false;
    };
    const timer = setInterval(tick, intervalMs);
    const stop = (sig) => {
      if (stopped) return; stopped = true;
      clearInterval(timer);
      console.log(`\n${sig} received — Sentinel standing down gracefully. Ledger saved.`);
      process.exit(0);
    };
    process.on('SIGINT', () => stop('SIGINT'));
    process.on('SIGTERM', () => stop('SIGTERM'));
  }
}
