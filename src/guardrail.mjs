// MCP guardrail policy profiles — pre-trade safety layer other agents call.
// Advises allow/warn/block with reason codes; never executes trades.
import { createHash } from 'node:crypto';

export const PROFILES = {
  conservative: { maxRisk: 14, minConfidence: 0.7, maxSlippage: 0.01, allowWatch: false },
  balanced:     { maxRisk: 44, minConfidence: 0.5, maxSlippage: 0.02, allowWatch: true },
  degen:        { maxRisk: 69, minConfidence: 0.3, maxSlippage: 0.05, allowWatch: true },
};

// Constant-product slippage fraction for a trade of $x against reserve $R
// (reserve = total pool USD; one side ≈ R/2). Model, labeled as such.
export const modelSlippage = (x, reserveUsd) =>
  (!reserveUsd || reserveUsd <= 0 || x <= 0) ? null : x / (reserveUsd / 2 + x);

// Largest $ position whose modeled slippage stays ≤ cap.
export const maxPositionForSlippage = (reserveUsd, cap) =>
  (!reserveUsd || reserveUsd <= 0 || cap <= 0 || cap >= 1) ? null
    : Math.floor((cap * reserveUsd / 2) / (1 - cap));

export function guardrail(verdict, { profile = 'balanced', amountUsd = null } = {}) {
  const p = PROFILES[profile] || PROFILES.balanced;
  const reasons = [];
  let decision = 'allow';
  const block = r => { decision = 'block'; reasons.push(r); };
  const warn = r => { if (decision === 'allow') decision = 'warn'; reasons.push(r); };

  if (verdict.hardRejects?.length) block('HARD_REJECT:' + verdict.hardRejects.join(','));
  if (verdict.verdict === 'AVOID') block('VERDICT_AVOID');
  else if (verdict.verdict === 'WATCH' && !p.allowWatch) block('VERDICT_WATCH_NOT_ALLOWED');
  else if (verdict.verdict === 'WATCH') warn('VERDICT_WATCH');
  if (verdict.risk > p.maxRisk) block(`RISK_${verdict.risk}_ABOVE_${profile.toUpperCase()}_MAX_${p.maxRisk}`);
  if ((verdict.confidence ?? 0) < p.minConfidence)
    warn(`CONFIDENCE_${Math.round((verdict.confidence ?? 0) * 100)}PCT_BELOW_${Math.round(p.minConfidence * 100)}PCT_DATA_INCOMPLETE`);

  const reserve = verdict.evidence?.reserveUsd ?? null;
  const slip = amountUsd ? modelSlippage(amountUsd, reserve) : null;
  if (amountUsd && slip == null) warn('EXIT_DEPTH_UNKNOWN_RESERVE_MISSING');
  else if (slip != null && slip > p.maxSlippage)
    (slip > p.maxSlippage * 3 ? block : warn)(
      `MODELED_SLIPPAGE_${(slip * 100).toFixed(2)}PCT_ABOVE_${(p.maxSlippage * 100).toFixed(0)}PCT_CAP`);

  const payload = {
    mint: verdict.mint, symbol: verdict.symbol, verdict: verdict.verdict,
    risk: verdict.risk, confidence: verdict.confidence ?? null,
    profile, decision, reasons,
    amountUsd, modeledSlippagePct: slip == null ? null : +(slip * 100).toFixed(3),
    maxPositionUsd: maxPositionForSlippage(reserve, p.maxSlippage),
    reserveUsd: reserve, at: new Date().toISOString(),
    model: 'constant-product on reported reserve; advice only, never executes',
  };
  payload.evidenceHash = createHash('sha256')
    .update(JSON.stringify({ ...payload, evidenceHash: undefined })).digest('hex').slice(0, 16);
  return payload;
}
