# SENTINEL Deep Knowledge — Rug/Scam Detection Science + CoinGecko API Depth

Researched 2026-12-12. Purpose: ground Sentinel's verdict engine in how Solana rugs actually work, what production scanners (RugCheck, GoPlus, Birdeye-style tools) measure, the math of exit liquidity, and the exact CoinGecko onchain API surface. Ends with concrete, ranked improvements to `src/score.mjs` (not edited here).

---

## 1. Rug pull typologies on Solana

A rug is a **control problem**: someone keeps a switch that can empty the market, block selling, dilute supply, or exit ahead of you. The two questions that cover most of it: *who holds the money, and who can stop you from selling?* Chainalysis estimated 3.59% of newly launched tokens in 2024 showed rug-linked patterns; a study of 117 manually verified Solana rug tokens found the recurring patterns are liquidity withdrawal, freeze-authority abuse, and pump-and-dump. Solidus Labs found 93% of Raydium pools showed soft-rug characteristics and 71% of fraudulent pools netted gains for creators. Fraudulent pools often live less than an hour — speed of detection is the whole game, which is exactly Sentinel's patrol premise.

### 1.1 Hard rugs (technical switches)

| Type | Mechanism | Fingerprint before the dump |
|---|---|---|
| **Liquidity pull** | Creator withdraws most/all of the pool; holders can't sell. Doesn't need to drain 100% — partial pulls strand holders at catastrophic slippage. | LP tokens held by deployer wallet, unlocked; liquidity dropping sharply after launch; low reserve vs market cap. |
| **Mint dilution** | Live mint authority prints new supply and sells into the pool, diluting everyone to zero without touching LP. | `mint_authority != null`. Pump.fun nulls it by default; direct Raydium/custom launches may not. |
| **Freeze honeypot** | Live freeze authority freezes buyer token accounts; buys keep working, chart looks alive, early buyers already locked in. This is *the* Solana honeypot — no custom code needed. | `freeze_authority != null`. |
| **Token-2022 extension traps** | Permanent delegate can move/burn tokens from any holder account. Transfer hook runs creator-chosen program on every transfer and can reject sells. Transfer fee (bps, mutable by its authority) can be raised to confiscatory levels. Default account state = frozen freezes every new account. Non-transferable = can't move at all. Balance-mutable/closable authorities can edit or force-close holder accounts. Pausable extension can halt all transfers. | Mint owned by Token-2022 program (`TokenzQd...`) with any of: permanentDelegate, transferHook, transferFee (esp. high or mutable), defaultFrozen, nonTransferable, pausable, balanceMutable, closable. |
| **Mutable metadata bait** | Update authority swaps name/logo/description after launch (impersonation, or hiding a dead token behind a trending ticker). | `isMutable` metadata. Weaker signal alone; compounds others. |

### 1.2 Soft rugs (economic, technically "legal")

| Type | Mechanism | Fingerprint |
|---|---|---|
| **Bundler / sniper cluster dump** | Creator buys large supply share in the launch block through dozens of fresh wallets (Jito bundles), holder list looks distributed, one entity dumps on retail. Bubblemaps exposed a case: SOL distributed to 162 wallets that bought half the supply at launch. Pine Analytics: 15,000+ SOL extracted across 15,000+ launches by 4,600 sniper wallets at 87% profitability. | Many top holders bought in same slot/block, similar amounts, funded from same source minutes before launch; fresh-wallet share high; 5–10 wallets sniping in same block. |
| **Wallet splitting / insider networks** | Supply spread across 100+ controlled wallets (typically ≥0.5% each) to inflate holder count (RugCheck "transfer networks"); or wallets trading back and forth to fake volume ("trade networks"). | Holder count high but top-40 share still extreme; clustered funding sources; round-trip trades between same wallet pairs. |
| **Wash trading / fake volume** | Self-trading to hit trending lists and lure real buyers. | Volume many times liquidity; volume rising without new unique holders; trades almost all buys; same few wallets, round sizes. Example tell: $8K liquidity, $500K volume, 60 holders = manufactured. |
| **Coordinated pump-and-dump** | Insiders promote (often impersonating a known project), sell first into demand. | Volume from related wallets, then creator-linked selling; creator wallet selling early. |
| **Serial launcher** | Same creator deploys token after token, each dying. | Creator history: ≥5 / ≥10 prior tokens, prior rugged tokens, very fresh creator wallet. |

### 1.3 Launchpad mechanics that change the risk baseline

- **Pump.fun bonding curve:** 1B supply, ~793M on curve, graduation at ~85 SOL net buying (~410 SOL mcap, ~$69k). Graduation rate only ~0.2–5%. On graduation, liquidity migrates to PumpSwap and **initial LP tokens are burned** — pool drain is blocked, but insider selling is not. Mint authority is null by default. So for graduated pump tokens, authority/LP checks pass by construction; the residual risk is bundles + concentration + soft dump. Sentinel must not over-credit "LP burned" on PumpSwap or under-weight cluster signals there.
- **Pre-graduation curve tokens** have no LP to pull; risk is creator/dev-buy dump into the curve and bundle control. CoinGecko token info exposes `launchpad_details.graduation_percentage` for these.
- **Raydium/other direct launches:** LP lock/burn is a real variable. Burned > locked (lock is temporary; a lock expiring tomorrow protects almost nothing) > unlocked in deployer wallet (classic rug setup).

### 1.4 LP lock/burn verification

- RugCheck reads lock state directly from locker program accounts; a lock only counts if the holding program is identifiable. Locked liquidity is the **heaviest single factor** in RugCheck's score.
- Verification ladder: (1) LP burned (sent to uncontrollable address / burned share `lp_burned/lp_supply`) — permanent. (2) LP locked in recognized locker with unlock date far out — temporary commitment, discount by time-to-unlock. (3) LP in deployer/unknown wallet — assume pullable.
- CLMM/DLMM caveat: concentrated-liquidity positions (Orca Whirlpool, Raydium CLMM, Meteora DLMM) aren't fungible LP tokens the same way; "unlocked" noise is common and scanners soften this for established tokens. Position can also be withdrawn or moved out of range, silently removing depth.
- Vesting vaults (e.g. Metaplex Genesis) hold locked supply that must be attributed as locked, not counted as an anonymous whale.

---

## 2. What production scanners measure (quantitative signals & thresholds)

### 2.1 RugCheck
- 20+ onchain signals; raw score + normalized 0–100 (lower = safer). Bands: raw <1,000 / normalized <~21 = Good; 1,000–5,000 / ~21–40 = Warning; >5,000 / >~40 = Danger.
- Heaviest factor: locked liquidity. Then mint/freeze authority, mutable metadata, holder concentration, insider networks (trade + transfer), creator history.
- Framing: three questions — who controls the token, who holds it, can you sell it. Sentinel's dossier should use the same three-question structure; judges/traders already think this way.

### 2.2 GoPlus (Solana token security API, beta)
- One response: mintable, freezable, closable, mutable metadata, transfer fee/hook, default-frozen, non-transferable, balance-mutable authority, top-10 holders, top-10 LP holders, LP lock status, flagged (malicious) creator.
- Free tier 150k compute units/month; keyless endpoint exists: `https://api.gopluslabs.io/api/v1/solana/token_security?contract_addresses=<MINT>` — fields `freezable.status`, `mintable.status`, `balance_mutable_authority`, `closable`, `transfer_fee`, `transfer_hook`, `holders`, `dex`.
- Gap: no bundle/sniper/dev-history checks. That's Sentinel's differentiation lane if we add cluster signals.
- **Strategic note:** GoPlus is a legitimate *additional* data source (hackathon rules allow other APIs; CoinGecko must be core). Using it for Token-2022 extensions fills Sentinel's biggest current blind spot, since CoinGecko token info only gives mint/freeze + `is_honeypot: "unknown"` on Solana.

### 2.3 Birdeye / DexScreener / GeckoTerminal-style market signals
- Liquidity (reserve USD), FDV/mcap, volume windows (5m/1h/6h/24h), buy/sell counts per window, price change windows, pool age, holder count, top-holder %, unique traders.
- GT Score (GeckoTerminal trust score, in CoinGecko token info): composite 0–100 with sub-scores `pool`, `transaction`, `creation`, `info`, `holders`. Example: established token 72.7 (pool 77, tx 64, creation 100, info 100, holders 81); fresh launchpad token 33.5 (pool 28, creation 0, holders 40). Sub-scores are more informative than the headline — `creation: 0` and low `pool` are early-life risk markers.

### 2.4 Composite scoring patterns from other scanners
- Category-weighted models are common, e.g. Authority 35pts (mint 15, freeze 15, metadata 5) / Liquidity 25 (pool exists 5, LP burned-or-locked 12, depth >$1k 8) / Distribution 20 (top holder <20%, top-10 <50%, holder count) / rest activity+social.
- Deduction models with hard rejects: mint −25, freeze −20, mutable metadata −10; hard reject on nonTransferable, permanentDelegate, no sell quote (honeypot-like), roundtrip loss >15%/>30%, known rugged flag.
- Maturity dampening: established (mcap ≥$50M, age ≥90d, holders ≥50k, authorities revoked) and mature (≥$10M, ≥30d, ≥10k holders) tiers soften noisy heuristics (liq/mcap, CLMM lock noise, mutable metadata) — but hard rejects still win. Stablecoins legitimately keep mint/freeze; whitelists exist for this.
- Missing data stays *unknown*, never assumed clean. Sentinel currently treats missing inputs as zero risk — a real flaw (see §6).

### 2.5 Threshold cheat-sheet (consensus across tools)

| Signal | Healthy | Watch | Danger |
|---|---|---|---|
| Mint authority | revoked | — | live (hard flag; whitelist stables) |
| Freeze authority | revoked | — | live (hard flag) |
| Top-1 holder (ex-pool) | <10% | 10–20% | >20% |
| Top-10 holders (ex-pool) | <30% | 30–50% | 50–80% high, >80% extreme |
| LP burned/locked share | burned or >80% locked long | partial/short lock | unlocked in deployer wallet |
| Liquidity depth | >$50k reserve | $10–50k | <$1k extreme impact; <$10k thin |
| Liq / mcap | >10% | 3–10% | <3% on young token |
| Vol24h / mcap | 0.1–1x | 1–2x | >5x wash suspect (young pools legitimately >1) |
| Vol24h / liquidity | <2x | 2–5x | >10x manufactured |
| Sell share of txns | 40–60% | 60–65% | >65% sustained = exit in progress |
| Fresh wallets (<7d) among holders | <20% | 20–40% | >40%; very-fresh (<24h) >20% extreme |
| Same-slot buys | 1–2 | — | 3+ unique wallets same slot = bundle flag; 5–10 same block = coordinated |
| Holder count | >1,000 | 200–1,000 | <100 with high volume |
| Pool age | >7d | 1–7d | <1h (fraud pools often die <1h) |
| Roundtrip (buy+sell) loss | <5% | 5–15% | >15% bad, >30% honeypot-like |
| GT Score | >70 | 40–70 | <40; creation sub-score 0 = newborn |

---

## 3. Exit-liquidity / slippage math

### 3.1 Constant product (Raydium v4, PumpSwap)
Pool reserves `(x, y)`, `x*y=k`. Selling Δy tokens:
- SOL received `= x·Δy/(y+Δy)`; effective price `= x/(y+Δy)`; spot `= x/y`.
- **Price impact fraction `= Δy/(y+Δy)`** — trade size over (reserve + trade size). Rule of thumb: impact ≈ 2 × (trade value / pool TVL).
- Sentinel's `exitSlippage(reserveUsd, sellUsd) = sell/(reserve/2 + sell)` is exactly this with the quote side = reserve/2. Correct for balanced CP pools. Caveats:
  - Reserve USD from APIs is total both-sides; halving assumes balanced value (true at spot for CP). For imbalanced/stable pairs it misstates.
  - It ignores DEX fees (Raydium 0.25%, Orca 0.30%, Meteora 0.1–2% dynamic, Pump.fun curve 1%, PumpSwap dynamic ~0.3–1.25%) and Token-2022 transfer fees. Roundtrip cost = entry impact + exit impact + 2×fee + priority/MEV.
  - Multi-pool reality: Jupiter routes across pools, so true exit is better than single-pool math when several pools exist. Single-pool is the conservative bound — fine for a risk verdict, label it as such.

### 3.2 Concentrated liquidity (Orca Whirlpool, Raydium CLMM, Meteora DLMM)
- Liquidity active only in price ranges/bins. Inside the active range, slippage is *lower* than CP by a concentration factor (typical 5–50x for managed positions); crossing tick/bin boundaries into sparse ranges, slippage jumps discontinuously.
- Reserve USD overstates exit depth for CLMM: TVL includes out-of-range liquidity that does nothing for a seller now. A pool can show $500k reserve and still gap 40% on a $5k sell if bins below spot are empty — and LPs can withdraw/move range at will, so depth is revocable in a way burned CP LP is not.
- Practical approach without tick data: keep CP formula as baseline, add a DEX-type adjustment (CLMM/DLMM pools get an uncertainty haircut on effective reserve, e.g. ×0.5), and where possible validate with a real quote (Jupiter quote API at $100/$1k/$10k — measures actual routed exit, catches honeypot-like no-sell-route too).

### 3.3 What to report
- Exit loss at $100 / $1k / $10k (already in score.mjs) + **max sell size for ≤5% impact** (`sell = 0.05/0.95 × reserve/2 ≈ 2.6% of reserve`) — a single intuitive "how much can actually leave" number.
- Liq/mcap ratio: paper mcap vs real exit. $1M mcap on $8k reserve means the mcap is fiction; only ~$400 exits within 5%.

---

## 4. Holder distribution statistics

- **Top-N share** (ex-pool, ex-bonding-curve, ex-locker/vesting, ex-CEX): the workhorse. CoinGecko's `distribution_percentage` includes *all* wallet types (CEX, treasury, pools) — Sentinel must note this inflates top-10 for legit tokens and can mask bundle control for scam ones. Thresholds in §2.5 assume ex-pool; raw CoinGecko top-10 needs a higher tolerance or adjustment.
- **HHI** `= Σ sᵢ²` (shares as fractions; ×10,000 scale common): <0.01 diversified, 0.01–0.15 moderate, 0.15–0.25 high, >0.25 very high (0–1 scale). Dominated by largest holders — sharper whale detector than Gini. Computable from CoinGecko top_holders list (partial HHI over top holders is a lower bound — still useful).
- **Gini** `= Σ(2i−N−1)·b₍ᵢ₎/(N·Σb)` sorted ascending: <0.6 well distributed, 0.6–0.8 moderate/typical established, 0.8–0.95 common for new tokens, >0.95 extreme. Needs all holders for accuracy; top-100 approximation skews. Less discriminating than HHI for rug risk because every memecoin is unequal.
- **Nakamoto coefficient**: min wallets to exceed 50% supply. 1 = single point of failure, 2–4 high risk, 5–10 moderate, >10 healthier. Cheap to compute from top_holders, very explainable in UI ("3 wallets can crash this token").
- **Fresh-wallet share**: % holders with wallet age <7d (>40% warn), <24h (>20% extreme); avg SOL balance <0.5 also flagged. Needs wallet-age data (trades/top_traders timestamps are a proxy).
- **Cluster/bundle metrics**: same-slot buy groups (3+ unique wallets in one ~400ms slot), buys within 5 min of first tx (insider), shared funder wallets, similar-amount top holders, creator in top-20, cluster share ≥15%.

---

## 5. CoinGecko onchain API depth

### 5.1 Plan limits (Analyst — hackathon key)
- 500,000 call credits/month, **500 requests/minute** per key, 10 API keys, 10 WebSocket connections, exclusive onchain endpoints (megafilter, top traders, wallet data), ~12y history. Normally $129/mo; free for hackathon until 31 Dec 2026.
- 1 credit per REST call regardless of response size. WebSocket metered ~0.1 credit/response, up to 100 subscriptions/channel/socket, server ping every 10s; WS is beta, excluded from SLA. Webhooks not in hackathon access.
- Budget math for Sentinel: patrol every 5 min × (2 feed calls + ~8 tokens × 4 calls) ≈ 34 calls/cycle ≈ 9,800/day ≈ 294k/month — inside 500k but not by a lot. Cache token info (holders data updates slowly), batch with `tokens/multi` and simple-price (up to 100 addresses/request on Analyst+), and use megafilter to pre-screen before deep-diving. 429 = back off, don't hammer.
- Auth: base `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`. Demo tier uses `api.coingecko.com` + `x-cg-demo-api-key`, 30/min, 10k/month.

### 5.2 Endpoint response shapes (JSON:API style: `data.attributes`, `included`, `relationships`)

- **`GET /onchain/networks/solana/tokens/{address}/info`** — metadata + trust: `gt_score` (float), `gt_score_details {pool, transaction, creation, info, holders}`, `gt_verified`, `holders {count, distribution_percentage {top_10, 11_20, 21_40, rest} (strings, % of total supply, ALL wallet types), last_updated}`, `mint_authority`, `freeze_authority` (null = revoked), `is_honeypot` ("unknown" on Solana — do not rely on it), `launchpad_details {graduation_percentage}` for bonding-curve tokens, `is_nsfw`. Holders data is Beta; metadata unvetted unless `gt_verified`. Note distribution keys differ per chain (Solana: top_10/11_20/21_40/rest).
- **`GET /onchain/networks/solana/tokens/{address}?include=top_pools`** — market: price, FDV, mcap, volume windows, total reserve; included pools with `reserve_in_usd`, `pool_created_at`, buy/sell counts and volume per window (m5/h1/h6/h24), price-change % per window, DEX relationship.
- **`GET /onchain/networks/solana/new_pools` / `trending_pools`** — pool lists, paginated, `include=base_token,quote_token,dex`. New pools = patrol feed; expect indexer lag of minutes on fresh mints (holders/liquidity appear after metadata).
- **`GET /onchain/pools/megafilter`** (Analyst+) — screen by network, liquidity, volume, age, `checks=good_gt_score`. `no_honeypot` check unsupported on Solana.
- **`GET /onchain/networks/solana/tokens/{address}/top_holders`** (Analyst+) — holder list with balances/shares → HHI, Nakamoto, top-1.
- **`.../holders_chart`** (Analyst+) — holder count history (7d/30d change).
- **`.../trades`** (paid) — recent trades: tx hash, wallet, buy/sell, amount, USD value, timestamp → sell pressure, wash patterns (same wallet both sides, round sizes), same-slot clusters, unique traders.
- **`.../top_traders`** (Analyst+, beta; tokens created after 1 Sep 2023, excl. stables/wrapped) — most profitable wallets + realized PnL → insider extraction signal.
- **`GET /onchain/networks/solana/pools/{pool}/ohlcv/{timeframe}`** — candles down to 1s (paid) → volatility, dump pattern, liquidity/price divergence.
- **Wallet endpoints** (Analyst+): `/onchain/wallets/{addr}/balances?networks=solana` (top-50 holdings; null `value_usd` = unpriceable/look-alike), `/pnl`, `/networks/solana/wallets/{addr}/trades`, `/transfers`.
- **WebSocket** (Analyst+): onchain trade/price streaming channels — could power a live "rug in progress" alert (liquidity cliff / sell cascade) in the console; beta, so build REST fallback.

### 5.3 Data-quality gotchas
- Fresh mints: indexers lag minutes; missing holders/liquidity ≠ zero risk — mark unknown, re-check next patrol.
- `distribution_percentage` includes pools/CEX/treasury — top-10 overstated for legit tokens, understated danger when bundle wallets sit in 11–40 band (watch `11_20`+`21_40` share: high mid-band = splitting signature).
- GT Score is a trust composite, not a rug probability; creation/info sub-scores reward age and metadata completeness, which scammers can fake cheaply. Use sub-scores, don't double-count with our own authority/holder flags (GT holders sub-score already embeds concentration).
- Prices/reserves are pool-derived; a single thin pool makes mcap/volume trivially manipulable.

---

## 6. Concrete improvements to `src/score.mjs` (ranked)

Current engine: mint 25, freeze 25, top10 tiers (60/40/25 → 20/15/6), slippage@1k tiers (30%/10% → 15/8), vol/mcap (5x/2x → 10/5), sell pressure ≥65% → 8, GT<40 → 10, holders −20%/7d → 8. Verdict AVOID ≥45, WATCH ≥15.

### Top 5
1. **Hard-reject rules + Token-2022 extension signals.** Freeze live, permanent delegate, non-transferable, default-frozen, transfer hook, or transfer fee >5% should force AVOID regardless of total (today freeze alone = 25 = only WATCH — a honeypot can pass as WATCH; mint+freeze = 50 barely AVOID). Source extensions via GoPlus Solana endpoint or Solana RPC mint parse; CoinGecko alone can't see them. Also add mutable-metadata +5–10.
2. **Unknown-data handling + confidence score.** Missing top10/reserve/GT currently scores 0 risk → newborn tokens with no indexed data verdict CLEAR, the most dangerous failure mode. Track which inputs were present; if core inputs missing, verdict floor = WATCH with `INSUFFICIENT_DATA` flag, and emit `confidence: 0–1`. Judges will test a fresh mint; "unknown ≠ safe" is professional credibility.
3. **Liquidity quality block: LP lock/burn + liq/mcap + pool age.** Locked liquidity is RugCheck's heaviest factor and Sentinel ignores it entirely. Add: LP unlocked & deployer-held +20, partial/short lock +10, burned/long-locked 0 (PumpSwap graduated = burned by construction, don't double-reward); liq/mcap <3% +12, <10% +6; pool age <1h +8, <24h +4 (fraud pools die <1h; age is free from `pool_created_at`). This also fixes over-reliance on absolute slippage for tiny-mcap tokens.
4. **Distribution depth: top-1, HHI/Nakamoto, mid-band splitting.** Add top-1 holder >20% +15 / >10% +8 (single-wallet dump is distinct from top-10); HHI >0.25 +12 / >0.15 +6 and Nakamoto ≤3 +10 from top_holders; splitting signature: (11_20 + 21_40) share > top_10 share or >35% combined +8 — catches bundle distribution that top-10 misses. Adjust top-10 thresholds for CoinGecko's includes-pools basis (danger ≥50 ex-pool ≈ ≥60 raw is roughly right; keep, but label basis in evidence).
5. **Wash/bundle flow signals from trades.** Vol/liquidity >10x +12 / >5x +6 (stronger than vol/mcap for young tokens); unique-trader ratio (unique wallets / txns <0.3 +8); same-slot buy clusters ≥3 wallets +15, ≥5 +20 (bundle fingerprint); buys-within-5-min-of-launch share of supply >20% +12; roundtrip-loss estimate (entry+exit impact+fees) >30% +15. These need the trades endpoint already in the client plan.

### Further improvements
6. **Maturity dampening + whitelist:** established/mature tiers (mcap/age/holders/authorities) scale soft-flag weights ×0.5; known stablecoins/wrapped exempt from authority flags. Prevents absurd AVOID on USDC-like tokens during demo.
7. **GT sub-scores instead of headline:** `creation` = 0 → newborn +6; `pool` <30 +8; drop headline GT<40 to +6 to avoid double-counting holder/authority signals already scored.
8. **Sell-pressure refinement:** weight by USD volume not txn count; require both count share ≥65% *and* sell-volume share ≥60%; add 1h window (exit in progress now) vs 24h (history). Add price/liquidity divergence: price −30%+ in 1h with reserve −20%+ = rug-in-progress, force AVOID + alert.
9. **Creator/top-trader extraction:** creator wallet sold >50% of holdings or in top sellers +12; top-5 traders' realized PnL concentration (insiders already extracted > pool reserve) +10; serial launcher (creator ≥5 prior tokens) +10 if data available.
10. **Verdict calibration:** with hard rejects + new blocks, re-tune bands (AVOID ≥50, WATCH ≥20 suggested) and validate against ledger outcomes — the outcome tracker is the calibration dataset; publish precision/recall of AVOID calls in README. Also emit per-flag `evidence: {value, threshold, source}` so UI shows grounded numbers, and a `maxExitUsdAt5Pct` figure from §3.3.

---

## Sources
- https://solanacompass.com/projects/rugcheck
- https://stakepoint.io/blog/rugcheck-explained-locked-supply-solana-token-score
- https://www.jump2coin.com/blog/solana-rug-check-guide
- https://realorrug.app/how-we-score
- https://dev.to/mrvlyouknowwho/freeze-authority-is-the-solana-honeypot-how-to-check-any-spl-token-in-10-seconds-free-no-wallet-15h4
- https://www.walletmaster.tools/blog/best-solana-rug-checkers/
- https://manhourplan.com/guides/solana-token-honeypot-check/
- https://www.solanatracker.io/blog/what-is-rug-pull-crypto
- https://madeonsol.com/blog/how-to-spot-and-avoid-rug-pulls-on-solana
- https://solanatokenscanner.com/learn/how-to-spot-a-rug-pull-on-solana
- https://memeassist.com/learn/how-to-spot-a-solana-rug-pull
- https://alphio.ai/de/skills/slippage-modeling
- https://lobehub.com/skills/agiprolabs-claude-trading-skills-lp-math
- https://screenerbot.io/blog/how-dex-prices-work-amm-formulas-explained
- https://goldrush.mintlify.dev/docs/goldrush-foundational-api/guides/token-holders-goldrush-vs-etherscan
- https://www.holdtech.fun/docs
- https://defi-intel.com/guides/how-to-analyze-token-holder-distribution-2026-guide/
- https://www.datawallet.com/crypto/what-is-pump-fun
- https://gamma.app/docs/PumpSwap-Overview-Architecture-Token-Graduation-and-Dynamic-Fee-S-6t37651b0uogn4j
- https://docs.coingecko.com/demo/reference/token-info-contract-address
- https://www.coingecko.com/en/api/acquisition/entry-plans?locale=pl
- https://www.codex.io/blog/coingecko-api-performance-pillar-latency-throughput-and-scaling-workarounds-for
- https://www.spark.money/tools/crypto-data-api-comparison
