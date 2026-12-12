// GoPlus Solana token-security enrichment (keyless public API).
// Fills Sentinel's Token-2022 blind spot: CoinGecko only exposes mint/freeze
// authority and is_honeypot:"unknown" on Solana. GoPlus reads the mint's
// extensions directly. Optional + defensive: any failure leaves fields
// undefined — unknown is never assumed clean (score.mjs floors accordingly).
//
// Verified live 2026-12-12 against wSOL + a PumpSwap token. Response shape:
// { code:1, result:{ <mint>:{ mintable:{status:"0"|"1",authority:[]},
//   freezable:{...}, non_transferable:0|1, default_account_state:"1"
//   (1=initialized, 2=frozen), transfer_fee:{}, transfer_hook:[],
//   balance_mutable_authority:{status}, closable:{status},
//   metadata_mutable:{status}, trusted_token:0|1, holder_count, dex:[...] } } }

const BASE = 'https://api.gopluslabs.io/api/v1/solana/token_security';

const statusOn = v => {
  if (v === null || v === undefined) return undefined;
  if (typeof v === 'object') {
    if ('status' in v) return String(v.status) === '1' ? true : String(v.status) === '0' ? false : undefined;
    return undefined;
  }
  return String(v) === '1' ? true : String(v) === '0' ? false : undefined;
};

/** Map a GoPlus result entry into score.mjs inputs. Pure + testable. */
export function mapGoPlus(r) {
  if (!r || typeof r !== 'object') return {};
  const out = {};
  const mintable = statusOn(r.mintable);
  if (mintable !== undefined) out.mintAuthority = mintable ? 'live' : null;
  const freezable = statusOn(r.freezable);
  if (freezable !== undefined) out.freezeAuthority = freezable ? 'live' : null;
  const nonTransferable = statusOn(r.non_transferable);
  if (nonTransferable !== undefined) out.nonTransferable = nonTransferable;
  // default_account_state: "2" = frozen (Token-2022 DefaultAccountState)
  if (r.default_account_state !== undefined && r.default_account_state !== null) {
    out.defaultFrozen = String(r.default_account_state) === '2';
  }
  // transfer_hook: array of hook program ids, or {status}
  if (Array.isArray(r.transfer_hook)) out.transferHook = r.transfer_hook.length > 0;
  else { const h = statusOn(r.transfer_hook); if (h !== undefined) out.transferHook = h; }
  // transfer_fee: {} when none; otherwise {fee_rate / transfer_fee_basis_points...}
  const fee = r.transfer_fee;
  if (fee && typeof fee === 'object' && Object.keys(fee).length) {
    const bps = Number(fee.transfer_fee_basis_points ?? fee.fee_basis_points ?? fee.basis_points);
    const rate = Number(fee.fee_rate ?? fee.rate ?? fee.transfer_fee_rate);
    if (Number.isFinite(bps)) out.transferFeePct = bps / 100;
    else if (Number.isFinite(rate)) out.transferFeePct = rate <= 1 ? rate * 100 : rate;
    // Fee extension present but rate unreadable: flag presence via hook-like risk.
    else out.transferFeePct = undefined;
  } else if (fee && typeof fee === 'object') {
    out.transferFeePct = 0;
  }
  // Permanent delegate may appear under several names across API versions;
  // balance-mutable authority is its confiscation-grade cousin.
  const delegate = statusOn(r.permanent_delegate ?? r.permanent_delegate_authority);
  if (delegate !== undefined) out.permanentDelegate = delegate;
  const balanceMutable = statusOn(r.balance_mutable_authority);
  if (balanceMutable !== undefined) out.balanceMutableAuthority = balanceMutable;
  const closable = statusOn(r.closable);
  if (closable !== undefined) out.closable = closable;
  const metadataMutable = statusOn(r.metadata_mutable);
  if (metadataMutable !== undefined) out.metadataMutable = metadataMutable;
  if (r.trusted_token !== undefined) out.trustedToken = String(r.trusted_token) === '1';
  return out;
}

/** Fetch + map GoPlus security for one mint. Returns {} on any failure. */
export async function goPlusSecurity(mint, fetchFn = fetch) {
  try {
    const res = await fetchFn(`${BASE}?contract_addresses=${encodeURIComponent(mint)}`, {
      headers: { accept: 'application/json' },
      signal: AbortSignal.timeout(10000),
    });
    if (!res.ok) return {};
    const data = await res.json();
    const entry = data?.result?.[mint] ?? Object.values(data?.result || {})[0];
    return mapGoPlus(entry);
  } catch {
    return {}; // enrichment is optional; absence stays unknown, never clean
  }
}
