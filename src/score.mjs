// Sentinel verdict engine — deterministic, grounded, explainable.
// Every input number comes from a CoinGecko API call; the score is ours.
// Verdicts: CLEAR (no major flags) / WATCH (mixed) / AVOID (rug-risk).
// Hard-reject switches (honeypot mechanics) force AVOID regardless of score.
// Unknown data is never assumed clean: missing core inputs floor at WATCH.

export function exitSlippage(reserveUsd, sellUsd) {
  // Constant-product approximation: fraction of value lost selling into pool.
  if (!reserveUsd || reserveUsd <= 0) return 1;
  const half = reserveUsd / 2; // one side of pool
  return sellUsd / (half + sellUsd);
}

const present = v => v !== null && v !== undefined;

// --- Asset-class branch -----------------------------------------------------
// Issuer-controlled established assets (regulated stablecoins, LSTs,
// tokenized equities, blue-chip protocol tokens) legitimately carry live
// mint/freeze authorities for compliance/issuance. Treating Circle's EURC
// freeze authority as a memecoin honeypot is a false positive. Classification
// requires BOTH textual evidence (CoinGecko description/categories) AND scale
// (holders/market cap/age), so a fresh impersonator named "EURC" cannot qualify.
export function classifyAsset(t) {
  const text = [t.description || '', ...(t.categories || []), ...(t.websites || [])].join(' ').toLowerCase();
  const holders = t.holderCount ?? 0, mcap = t.marketCapUsd ?? 0, reserve = t.reserveUsd ?? 0;
  const ageDays = (t.poolAgeHours ?? 0) / 24, price = t.priceUsd ?? null;
  const ev = [];
  if (/stablecoin/.test(text) && price !== null && price >= 0.8 && price <= 1.3 && mcap >= 5e6 && holders >= 5000) {
    ev.push('description: stablecoin', `price $${price.toFixed(3)} at peg`, `${holders.toLocaleString()} holders`, `mcap $${Math.round(mcap/1e6)}M`);
    return { kind: 'stablecoin', label: 'Stablecoin (issuer-controlled)', evidence: ev };
  }
  if (/liquid staking/.test(text) && holders >= 5000 && (mcap >= 5e6 || reserve >= 1e5)) {
    ev.push('description: liquid staking', `${holders.toLocaleString()} holders`, `mcap $${Math.round(mcap/1e6)}M`);
    return { kind: 'lst', label: 'Liquid staking token', evidence: ev };
  }
  if (/tokenized (equit|securit|stock|leveraged)|xstocks|backpack securities/.test(text) && holders >= 5000) {
    ev.push('description: tokenized equity/security', `${holders.toLocaleString()} holders`);
    return { kind: 'tokenized', label: 'Tokenized equity/security (issuer-controlled)', evidence: ev };
  }
  if (holders >= 25000 && ageDays >= 180 && (mcap >= 2e7 || reserve >= 1e6)) {
    ev.push(`${holders.toLocaleString()} holders`, `pool age ${Math.round(ageDays)}d`, mcap >= 2e7 ? `mcap $${Math.round(mcap/1e6)}M` : `reserve $${(reserve/1e6).toFixed(1)}M`);
    return { kind: 'bluechip', label: 'Established blue-chip', evidence: ev };
  }
  return null;
}


export function scoreToken(t) {
  const flags = [];
  const hardRejects = [];
  let risk = 0; // 0 safe .. 100 rug-risk
  const assetClass = classifyAsset(t);
  const established = !!assetClass;
  // Concentration/GT/liq-mcap signals are structurally distorted for issuer
  // assets (treasury/pool/CEX wallets dominate top-10; one pool vs total mcap).
  const damp = w => established ? Math.ceil(w / 2) : w;
  const add = (code, detail, weight) => { risk += weight; flags.push({ code, detail, weight }); };
  const hard = (code, detail, weight) => { hardRejects.push(code); add(code, detail, weight); };

  // --- 1. Hard-reject honeypot switches (Token-2022 extensions + freeze) ---
  // These let a creator block or confiscate sells; no other signal can offset.
  if (t.freezeAuthority && established) add('ISSUER_FREEZE_AUTHORITY', `Issuer freeze authority live — expected compliance control for ${assetClass.label.toLowerCase()} (${assetClass.evidence.join('; ')}); counterparty risk, not a honeypot`, 8);
  else if (t.freezeAuthority) hard('FREEZE_AUTHORITY_LIVE', 'Creator can freeze holder wallets — classic Solana honeypot', 50);
  if (t.permanentDelegate) hard('PERMANENT_DELEGATE', 'Permanent delegate can move/burn tokens from any holder account', 50);
  if (t.nonTransferable) hard('NON_TRANSFERABLE', 'Token cannot be transferred — holders can never sell', 50);
  if (t.defaultFrozen) hard('DEFAULT_FROZEN', 'New holder accounts start frozen', 50);
  if (t.transferHook) hard('TRANSFER_HOOK', 'Creator program runs on every transfer and can reject sells', 50);
  if (t.balanceMutableAuthority) hard('BALANCE_MUTABLE_AUTHORITY', 'Authority can rewrite holder balances directly', 50);
  if (t.closable) add('CLOSABLE_MINT', 'Mint account can be closed by its authority', 10);
  if (t.metadataMutable) add('METADATA_MUTABLE', 'Token name/logo can be swapped after launch (impersonation risk)', 5);
  if (present(t.transferFeePct) && t.transferFeePct > 5) {
    hard('TRANSFER_FEE_CONFISCATORY', `Transfer fee ${t.transferFeePct}% on every move`, 50);
  } else if (present(t.transferFeePct) && t.transferFeePct > 1) {
    add('TRANSFER_FEE_HIGH', `Transfer fee ${t.transferFeePct}% on every move`, 10);
  }

  // Mint authority: heavy weight, auto-reject only when combined with other risk.
  if (t.mintAuthority && established) add('ISSUER_MINT_AUTHORITY', `Issuer mint authority live — issuance/redemption control for ${assetClass.label.toLowerCase()} (${assetClass.evidence.join('; ')})`, 6);
  else if (t.mintAuthority) add('MINT_AUTHORITY_LIVE', 'Creator can still mint new supply and dilute holders', 25);

  // --- Distribution depth ---
  const top10 = t.top10HolderPct ?? null;
  if (top10 !== null) {
    if (top10 >= 60) add('HOLDER_CONCENTRATION_EXTREME', `Top 10 holders own ${top10.toFixed(1)}%${established?' (includes issuer/pool/CEX wallets)':''}`, damp(20));
    else if (top10 >= 40) add('HOLDER_CONCENTRATION_HIGH', `Top 10 holders own ${top10.toFixed(1)}%${established?' (includes issuer/pool/CEX wallets)':''}`, damp(15));
    else if (top10 >= 25) add('HOLDER_CONCENTRATION_ELEVATED', `Top 10 holders own ${top10.toFixed(1)}%`, damp(6));
  }
  if (present(t.top1HolderPct)) {
    if (t.top1HolderPct > 20) add('TOP1_WHALE', `Single wallet holds ${t.top1HolderPct.toFixed(1)}% of supply`, damp(15));
    else if (t.top1HolderPct >= 10) add('TOP1_ELEVATED', `Single wallet holds ${t.top1HolderPct.toFixed(1)}% of supply`, damp(8));
  }
  if (present(t.hhi)) {
    const hhi = t.hhi > 1 ? t.hhi / 10000 : t.hhi; // accept 0-1 or 0-10000 scale
    if (hhi > 0.25) add('HHI_VERY_HIGH', `Holder HHI ${hhi.toFixed(3)} — supply dominated by few wallets`, 12);
    else if (hhi > 0.15) add('HHI_HIGH', `Holder HHI ${hhi.toFixed(3)}`, 6);
  }
  if (present(t.nakamoto)) {
    if (t.nakamoto <= 3) add('NAKAMOTO_LOW', `Only ${t.nakamoto} wallet(s) needed to control >50% of supply`, 10);
    else if (t.nakamoto <= 5) add('NAKAMOTO_MODERATE', `${t.nakamoto} wallets control >50% of supply`, 5);
  }

  // --- Liquidity quality ---
  const slip1k = present(t.reserveUsd) ? exitSlippage(t.reserveUsd, 1000) : null;
  if (slip1k !== null) {
    if (slip1k >= 0.3) add('THIN_LIQUIDITY', `Selling $1k loses ~${(slip1k * 100).toFixed(0)}% to slippage (reserve $${Math.round(t.reserveUsd)})`, Math.min(20, Math.round(10 + slip1k * 14)));
    else if (slip1k >= 0.1) add('SHALLOW_LIQUIDITY', `Selling $1k loses ~${(slip1k * 100).toFixed(0)}% to slippage`, 8);
  }
  const LP_WEIGHTS = { burned: 0, long_lock: 0, short_lock: 10, deployer_held: 20, unknown: 3 }; // unknown = unverified, not guilty
  if (present(t.lpStatus) && t.lpStatus in LP_WEIGHTS && LP_WEIGHTS[t.lpStatus] > 0) {
    const detail = {
      short_lock: 'LP locked only short-term — protection expires soon',
      deployer_held: 'LP tokens held unlocked by deployer — pool can be pulled',
      unknown: 'LP lock/burn status unverified',
    }[t.lpStatus];
    add(`LP_${t.lpStatus.toUpperCase()}`, detail, LP_WEIGHTS[t.lpStatus]);
  }
  if (present(t.reserveUsd) && t.marketCapUsd > 0) {
    const liqMcap = t.reserveUsd / t.marketCapUsd;
    const deepPool = t.reserveUsd >= 250000; // absolute depth is a real exit even at thin ratio
    if (liqMcap < 0.03) add('LIQ_MCAP_CRITICAL', `Liquidity in this pool is ${(liqMcap * 100).toFixed(1)}% of market cap${established?' (single pool vs total mcap)':' — paper mcap, no real exit'}`, established ? 3 : deepPool ? 6 : 12);
    else if (liqMcap < 0.10) add('LIQ_MCAP_THIN', `Liquidity is ${(liqMcap * 100).toFixed(1)}% of market cap`, established ? 2 : deepPool ? 3 : 6);
  }
  if (present(t.poolAgeHours)) {
    if (t.poolAgeHours < 1) add('POOL_NEWBORN', `Pool is ${Math.round(t.poolAgeHours * 60)} min old — fraud pools often die within the hour`, Math.round(9 - t.poolAgeHours * 5)); // 9 at birth -> 4 at 1h
    else if (t.poolAgeHours < 24) add('POOL_YOUNG', `Pool is ${t.poolAgeHours.toFixed(1)}h old`, t.poolAgeHours < 6 ? 4 : 2);
  }

  // --- Flow signals ---
  const volMcap = t.marketCapUsd > 0 && present(t.volume24hUsd) ? t.volume24hUsd / t.marketCapUsd : null;
  if (volMcap !== null) {
    if (volMcap >= 8) add('WASH_VOLUME_SUSPECT', `24h volume is ${volMcap.toFixed(1)}x market cap`, 8);
    else if (volMcap >= 4) add('VOLUME_ELEVATED', `24h volume is ${volMcap.toFixed(1)}x market cap`, 4);
    else if (volMcap >= 2) add('VOLUME_ELEVATED', `24h volume is ${volMcap.toFixed(1)}x market cap`, 2);
  }
  if (present(t.volume24hUsd) && t.reserveUsd > 0) {
    const volLiq = t.volume24hUsd / t.reserveUsd;
    if (volLiq > 25) add('VOL_LIQ_MANUFACTURED', `24h volume is ${volLiq.toFixed(1)}x pool liquidity — manufactured flow`, 10);
    else if (volLiq > 12) add('VOL_LIQ_ELEVATED', `24h volume is ${volLiq.toFixed(1)}x pool liquidity`, 5);
    else if (volLiq > 6) add('VOL_LIQ_ELEVATED', `24h volume is ${volLiq.toFixed(1)}x pool liquidity`, 2);
  }
  if (present(t.uniqueTraderRatio)) {
    if (t.uniqueTraderRatio < 0.15) add('UNIQUE_TRADERS_VERY_LOW', `Unique-trader ratio ${t.uniqueTraderRatio.toFixed(2)} — same wallets round-tripping`, 12);
    else if (t.uniqueTraderRatio < 0.3) add('UNIQUE_TRADERS_LOW', `Unique-trader ratio ${t.uniqueTraderRatio.toFixed(2)} — wash-trading signature`, 8);
  }
  if (present(t.sameSlotBuyCluster)) {
    if (t.sameSlotBuyCluster >= 5) add('BUNDLE_CLUSTER', `${t.sameSlotBuyCluster} wallets bought in the same slot — coordinated bundle`, 20);
    else if (t.sameSlotBuyCluster >= 3) add('BUNDLE_SUSPECT', `${t.sameSlotBuyCluster} wallets bought in the same slot`, 15);
  }

  const buys = t.buys24h ?? null, sells = t.sells24h ?? null;
  if (present(buys) && present(sells) && buys + sells >= 50 && sells / (buys + sells) >= 0.65) {
    add('SELL_PRESSURE', `${sells} sells vs ${buys} buys in 24h`, 8);
  }

  if (present(t.priceChange1hPct)) {
    if (t.priceChange1hPct <= -50) add('PRICE_CRASH_1H', `Price ${t.priceChange1hPct.toFixed(0)}% in 1h — exit stampede or rug in progress`, 7);
    else if (t.priceChange1hPct <= -30) add('PRICE_DROP_1H', `Price ${t.priceChange1hPct.toFixed(0)}% in 1h`, 4);
  }
  if (present(buys) && present(sells) && buys + sells > 0 && buys + sells < 20)
    add('FLOW_THIN', `Only ${buys + sells} trades in 24h — no real market yet`, 4);
  if (present(t.holderCount) && t.holderCount < 100)
    add('HOLDER_COUNT_LOW', `Only ${t.holderCount} holders`, 5);
  if (present(t.gtScore) && t.gtScore < 40) add('LOW_GT_SCORE', `GT Score ${Math.round(t.gtScore)}`, damp(10));

  if (present(t.holderChange7dPct) && t.holderChange7dPct <= -20) {
    add('HOLDERS_LEAVING', `Holders ${t.holderChange7dPct.toFixed(0)}% in 7d`, 8);
  }

  // Mint authority combined with substantial other risk = hard reject.
  if (!established && t.mintAuthority && risk - 25 >= 20 && !hardRejects.length) {
    hardRejects.push('MINT_AUTHORITY_COMPOUND');
    flags.push({ code: 'MINT_AUTHORITY_COMPOUND', detail: 'Live mint authority combined with other major risk flags', weight: 0 });
  }

  // --- Unknown-data handling + confidence ---
  const core = { reserveUsd: t.reserveUsd, top10HolderPct: t.top10HolderPct, gtScore: t.gtScore };
  const missingCore = Object.entries(core).filter(([, v]) => !present(v)).map(([k]) => k);
  const tracked = ['reserveUsd', 'top10HolderPct', 'gtScore', 'marketCapUsd', 'volume24hUsd',
    'buys24h', 'sells24h', 'mintAuthority', 'freezeAuthority', 'poolAgeHours', 'holderCount'];
  // Authority fields: null = verified revoked (known), undefined = unknown.
  const known = tracked.filter(k => k in t && (k.endsWith('Authority') ? t[k] !== undefined : present(t[k]))).length;
  let confidence = known / tracked.length;
  confidence = Math.min(confidence, 0.95); // never 100%: LP/goplus/etc always partly unverified
  if (t.lpStatus === 'unknown' || !present(t.lpStatus)) confidence = Math.min(confidence, 0.88);
  if (missingCore.length) confidence = Math.min(confidence, 0.7);
  confidence = Math.round(confidence * 100) / 100;

  let insufficient = false;
  if (missingCore.length >= 2) {
    insufficient = true;
    add('INSUFFICIENT_DATA', `Core inputs missing (${missingCore.join(', ')}) — unknown is not safe`, 6 + missingCore.length * 4);
  }

  risk = Math.min(100, risk);
  let verdict = risk >= 45 ? 'AVOID' : risk >= 15 ? 'WATCH' : 'CLEAR';
  if (hardRejects.length) verdict = 'AVOID';
  if (insufficient && verdict === 'CLEAR') verdict = 'WATCH';

  // --- Risk breakdown: 6 radar axes, each normalized 0-100 ---
  const AXES = {
    authority:     { cap: 50, codes: ['ISSUER_FREEZE_AUTHORITY','ISSUER_MINT_AUTHORITY','FREEZE_AUTHORITY_LIVE','PERMANENT_DELEGATE','NON_TRANSFERABLE','DEFAULT_FROZEN','TRANSFER_HOOK','BALANCE_MUTABLE_AUTHORITY','TRANSFER_FEE_CONFISCATORY','TRANSFER_FEE_HIGH','MINT_AUTHORITY_LIVE','MINT_AUTHORITY_COMPOUND','CLOSABLE_MINT','METADATA_MUTABLE'] },
    concentration: { cap: 50, codes: ['HOLDER_COUNT_LOW','HOLDER_CONCENTRATION_EXTREME','HOLDER_CONCENTRATION_HIGH','HOLDER_CONCENTRATION_ELEVATED','TOP1_WHALE','TOP1_ELEVATED','HHI_VERY_HIGH','HHI_HIGH','NAKAMOTO_LOW','NAKAMOTO_MODERATE'] },
    liquidity:     { cap: 40, codes: ['THIN_LIQUIDITY','SHALLOW_LIQUIDITY','LP_SHORT_LOCK','LP_DEPLOYER_HELD','LP_UNKNOWN','LIQ_MCAP_CRITICAL','LIQ_MCAP_THIN'] },
    age:           { cap: 12, codes: ['POOL_NEWBORN','POOL_YOUNG'] },
    flow:          { cap: 45, codes: ['WASH_VOLUME_SUSPECT','VOLUME_ELEVATED','VOL_LIQ_MANUFACTURED','VOL_LIQ_ELEVATED','UNIQUE_TRADERS_VERY_LOW','UNIQUE_TRADERS_LOW','BUNDLE_CLUSTER','BUNDLE_SUSPECT','SELL_PRESSURE','LOW_GT_SCORE','HOLDERS_LEAVING','PRICE_CRASH_1H','PRICE_DROP_1H','FLOW_THIN'] },
    dataGaps:      { cap: 20, codes: ['INSUFFICIENT_DATA'] },
  };
  const breakdown = {};
  for (const [axis, { cap, codes }] of Object.entries(AXES)) {
    let sum = flags.filter(f => codes.includes(f.code)).reduce((a, f) => a + f.weight, 0);
    if (axis === 'dataGaps') sum += Math.round((1 - confidence) * 10); // completeness gap
    breakdown[axis] = Math.min(100, Math.round((sum / cap) * 100));
  }

  return {
    risk, verdict, flags, confidence, hardRejects, breakdown, assetClass,
    exitSlippage: {
      usd100: exitSlippage(t.reserveUsd, 100),
      usd1000: slip1k ?? 1,
      usd10000: exitSlippage(t.reserveUsd, 10000),
    },
  };
}
