import assert from 'node:assert';
import { mapGoPlus, goPlusSecurity } from '../src/goplus.mjs';
import { scoreToken } from '../src/score.mjs';

// Shape verified live 2026-12-12 (wSOL): clean authorities, no fee/hook.
const clean = mapGoPlus({
  mintable: { authority: [], status: '0' }, freezable: { authority: [], status: '0' },
  non_transferable: 0, default_account_state: '1', transfer_fee: {}, transfer_hook: [],
  balance_mutable_authority: { authority: [], status: '0' }, closable: { authority: [], status: '0' },
  metadata_mutable: { status: '1' }, trusted_token: 1,
});
assert.equal(clean.mintAuthority, null);
assert.equal(clean.freezeAuthority, null);
assert.equal(clean.nonTransferable, false);
assert.equal(clean.defaultFrozen, false);
assert.equal(clean.transferHook, false);
assert.equal(clean.transferFeePct, 0);

// Honeypot shape: every confiscation switch on.
const honeypot = mapGoPlus({
  mintable: { status: '1' }, freezable: { status: '1' }, non_transferable: 1,
  default_account_state: '2', transfer_fee: { transfer_fee_basis_points: 1200 },
  transfer_hook: ['HookProgram1111111111111111111111111111111'],
  balance_mutable_authority: { status: '1' },
});
assert.equal(honeypot.transferFeePct, 12);
assert.equal(honeypot.defaultFrozen, true);
const v = scoreToken({ reserveUsd: 500000, top10HolderPct: 10, gtScore: 80, marketCapUsd: 5000000, volume24hUsd: 100000, buys24h: 100, sells24h: 90, holderCount: 5000, poolAgeHours: 500, ...honeypot });
assert.equal(v.verdict, 'AVOID');
assert.ok(v.hardRejects.includes('BALANCE_MUTABLE_AUTHORITY'));
assert.ok(v.hardRejects.includes('TRANSFER_FEE_CONFISCATORY'));

// Failure = {} (unknown, never clean); garbage = {}.
assert.deepEqual(mapGoPlus(null), {});
assert.deepEqual(await goPlusSecurity('X', async () => { throw new Error('down'); }), {});
assert.deepEqual(await goPlusSecurity('X', async () => ({ ok: false, status: 500 })), {});
console.log('goplus tests OK');
