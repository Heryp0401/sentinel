# 🐈‍⬛ SENTINEL — Autonomous Rug-Radar Agent for Solana

**New Solana tokens rug every day. Humans can't patrol 24/7. Sentinel can.**

Sentinel is **security infrastructure for Solana agents** — the pre-trade safety layer other agents call via MCP before they swap. It patrols Solana's long tail — new and trending pools — runs due diligence on every token, and issues a grounded verdict: **CLEAR / WATCH / AVOID**. Then it does what no other scanner does: **it grades its own verdicts** against what actually happened +1h / +6h / +24h later, and publishes its accuracy.

Built for the **Superteam × CoinGecko Long Tail hackathon (AI Agents track)**.

![Zero npm dependencies](https://img.shields.io/badge/npm%20dependencies-0-14f195) ![Node](https://img.shields.io/badge/node-%E2%89%A520-9945ff) ![License](https://img.shields.io/badge/license-MIT-blue) ![Track](https://img.shields.io/badge/track-AI%20Agents-ffb020)

## Contents
- [Live patrol results](#live-patrol-results--2026-12-12-coingecko-analyst-trending-solana-pools) · [Run it](#run-it-zero-dependencies-node--20) · [Analytics console](#analytics-console-depth-upgrade) · [Accuracy dashboard](#accuracy-dashboard) · [How it works](#how-it-works) · [CoinGecko API](#how-coingecko-api-is-used) · [Solana](#how-solana-is-used) · [Architecture](#architecture) · [Judging criteria](#how-sentinel-maps-to-the-judging-criteria) · [Screenshots & demo](#screenshots--demo) · [Safety & honesty](#safety--honesty)

**Live demo:** https://heryp0401.github.io/sentinel/ · **Repo:** https://github.com/Heryp0401/sentinel · **Demo video (66s):** https://heryp0401.github.io/sentinel/demo.mp4

> **One-liner:** For Solana trading agents that can't watch every launch, Sentinel is the autonomous security layer that due-diligences new tokens 24/7, issues CLEAR / WATCH / AVOID verdicts grounded in CoinGecko data, and publishes its own graded track record.

## Live patrol results — 2026-12-12 (CoinGecko Analyst, 56-token universe)

Real verdicts from Sentinel's maximal live patrol (snapshot `2026-12-12T02:57:08Z`, auto-fresh pipeline below): **56 unique Solana tokens — 19 trending + 20 new pools + 17 top pools by 24h volume, deduped by mint, wrapped SOL excluded — judged 6 CLEAR / 18 WATCH / 32 AVOID, with 1 live hard-reject (ANT/USDC, freeze authority live).** Token-info evidence (holders/authorities/GT) was fetched for **56/56** tokens; holder distribution is reported for 36/56 (CoinGecko returns null for 20 newborn pools — shown unknown, never invented), GT Score 47/56, authorities checked 49/56, and **real hourly OHLCV candles** cover 25 top pools. The Pages demo embeds this as its primary feed, labeled **LIVE snapshot 2026-12-12**; fictional demo fixtures are shown separately.

Depth changed the story: with holder/authority evidence on every token, 6 strong trending tokens now CLEAR on evidence (SI, CLAUDIA, CATE at risk 6), while top-pools-by-volume surfaced drained pools (reserve ≈ $0 against $14–22M volume) that score AVOID 80–90, and ANT/USDC hard-rejects on a live freeze authority. Unknown still floors at WATCH — Sentinel clears only on fetched evidence.

| Token | Source | Verdict | Risk | Evidence |
|---|---|---|---|---|
| LDR / SOL | trending | WATCH | 18 | Safest in universe (tied) |
| SI / NVDAx | trending | WATCH | 18 | GT 78.7 · top-10 19.3% · reserve $469k |
| PENGUIN / SOL | trending | WATCH | 21 | GT 68.1 · top-10 43.7% · concentration high |
| Punch / SOL | trending | WATCH | 28 | GT 84.3 · top-10 16.0% · reserve $355k · wash/volume flags — was CLEAR 6 in the earlier patrol (see time-travel) |
| PUNCH / STONK | trending | AVOID | 47 | GT 49.7 · top-10 59.4% · reserve $20k — was WATCH 25 earlier |
| bob / SOL | trending | AVOID | 51 | Shallow liquidity · wash flags · holder data unknown |
| Koji / SOL | trending | AVOID | 55 | Shallow liquidity · wash flags · holder data unknown |
| パンチ / SOL | trending | AVOID | 55 | Shallow liquidity · wash flags · holder data unknown |

Fields not fetched for a token are shown as — / unknown in the demo, never invented. The AVOID and hard-reject behaviour beyond these four is demonstrated on the labeled demo fixtures (3 CLEAR / 2 WATCH / 5 AVOID, including 3 hard-reject honeypots).

**30-second judge path:** Patrol table (56 ranked verdicts, filter Trending / New pools / ★ Watchlist) → click ANT/USDC for the hard-reject dossier (real OHLCV candles, deployer reputation, comparables, momentum, migration, socials) → Watch view (alerts + leaderboard) → Trace (decision replay) → Ledger (self-grading). Keys `1`–`6` switch views; `⌘K` opens the command palette; paste any mint into search to validate it.

## Run it (zero dependencies, Node ≥ 20)

```bash
cp .env.example .env   # optional: add COINGECKO_API_KEY for live data
npm start              # web console → http://localhost:4173
```

That's it. No `npm install` — Node built-ins only. Without an API key, Sentinel runs in clearly-labeled **DEMO mode** with fixture data so you can evaluate the full loop instantly. With a CoinGecko Analyst key in `.env`, every number is live.

```bash
npm run patrol         # one autonomous patrol in the terminal
npm run patrol:watch   # autonomous scheduler: patrol every PATROL_MINUTES (default 15; PATROL_SECONDS overrides) + outcome re-checks; Ctrl+C stops gracefully
npm run mcp            # MCP stdio server for other agents
npm test               # scoring + patrol/ledger tests
```

## Analytics console (depth upgrade)

The console is an app shell with six switchable views (Patrol / Market / Trace / Compare / Ledger / Watch, keys `1`–`6`) — an analytical instrument, not a card feed. All charts are hand-rolled canvas; ECharts was evaluated and skipped (~489 KB payload) in favour of purpose-built canvas renderers. Motion (view transitions, chart draw-in, star/dossier animation) uses GSAP **vendored locally** (`public/gsap.min.js`, 73 KB, no CDN, no npm install); `prefers-reduced-motion` disables it.

- **Market context** — verdict-distribution donut, risk-score histogram, patrol telemetry (mean risk/confidence, hard-reject count, median liquidity).
- **Agent decision trace** — animated step-by-step replay per token: DISCOVER → SCREEN → EVIDENCE (endpoint by endpoint) → SCORE → VERDICT → LEDGER.
- **6-axis risk radar** on every card and dossier: authority / concentration / liquidity / pool age / flow-wash / data-gaps, computed from the verdict engine's flag weights (`breakdown` in `src/score.mjs`).
- **Holder bubble map** (Bubblemaps-style) — bubbles sized by supply share (whale, top 2–10, 11–20, 21–40, rest, pool), dashed links flag equal-sized bags as a possible coordinated cluster. Basis note in UI: CoinGecko distribution can include pool/CEX wallets, so concentration is scored as reported, never silently pool-excluded.
- **Holder distribution bar** (top-10 / 11–20 / 21–40 / rest) and **exit-slippage curve** ($100/$1k/$10k, constant-product model) in every dossier.
- **Tape badge** — Accumulating / Distributing / Balanced from buy/sell *counts* (tape counts beat dollar volume, which wash trading fakes).
- **Token comparison** — two tokens side by side: radar overlay + per-metric winner table.
- **Ledger analytics** — graded-outcome bars per verdict and accuracy-by-verdict-type chart; WATCH is intentionally ungraded.
- **Watch view** — alerts feed (every AVOID + hard-reject, demo entries tagged DEMO), safest/riskiest-5 leaderboard over the live universe only, and a star-to-watchlist that persists in `localStorage` (nothing leaves the device; starred mints outside the current universe are shown as unscanned, never given an invented verdict).
- **Dossier depth** — derived price path (log scale, reconstructed as price ÷ (1 + window % change) from CoinGecko m5/m15/m30/h1/h6/h24 windows, explicitly labeled **"Derived, not candles"** — shape between points is interpolation), liquidity-depth bars (value retained exiting $100–$50k, constant-product model on reported reserve), insider/cluster read (top-10/top-1, holder bands, HHI/Nakamoto where known, bundle-cluster flags, pool share called out as a known entity — wallet funding-graph linkage is not in CoinGecko data and is never fabricated), and time-travel (earlier-vs-now diff for the 9 tokens present in both patrols, e.g. Punch CLEAR 6 → WATCH 28; tokens without an earlier snapshot say so instead of backfilling history).
- **Mint search** — symbol/name search plus strict base58 mint validation (charset + decodes to exactly 32 bytes, so `0 O I l` typos are caught). Locally, a valid mint scans live; on the static Pages build (no API key in the browser, by design) a valid-but-unpatrolled mint gets an honest explanation and the exact local/MCP commands — never an invented verdict.

`public/index.html` and the GitHub Pages build stay in sync via `node scripts/build-pages.mjs` (injects `docs/snapshot.json`).

## Accuracy dashboard

The console's decision-ledger section is Sentinel's public scoreboard:

- **Verdict breakdown (live patrol 2026-12-12):** 6 CLEAR · 18 WATCH · 32 AVOID across the 56-token universe (19 trending + 20 new + 17 top pools), 1 live hard-reject. Demo fixtures (labeled): 3 CLEAR · 2 WATCH · 5 AVOID, including 3 hard-reject honeypots.
- **Graded outcomes:** every verdict is re-checked at +1h/+6h/+24h. AVOID is correct only if price fell ≥30% or liquidity ≥40%; CLEAR only if it held; WATCH is ungraded. **400 real live verdicts are seeded pending** (from a 1,124-token scored universe) with baseline price/reserve and pre-registered grading rules — no real outcome claimed yet. Demo ledger: 4/4 graded correct (simulated, marked `(demo)`), kept separate.
- **Confidence calibration:** confidence reflects data completeness, not certainty, and is capped below 100% while LP status is unverified. Token-info coverage is now 56/56; remaining gaps (holder distribution null on newborn pools, authorities unreported on 7) lower confidence explicitly. As graded outcomes accumulate, verdict bands should be recalibrated against the ledger, not vibes.

Alerts: `src/alert.mjs` formats any verdict or patrol digest as Telegram (MarkdownV2) or Discord markdown — pipe it to your own bot/webhook.

## How it works

1. **Patrol** — discovers candidate tokens from Solana new + trending pools.
2. **Due diligence** — per token: mint/freeze authority, holder concentration & growth, liquidity depth, exit-slippage simulation at $100/$1k/$10k, wash-volume ratio (volume/market-cap), sell pressure, GT Score.
3. **Verdict** — deterministic, explainable risk score (0–100) → CLEAR / WATCH / AVOID. Every flag cites the evidence number behind it. No black box, no invented figures.
4. **Decision ledger** — every verdict is timestamped with its full evidence bundle and endpoint sources.
5. **Self-grading** — outcomes re-checked at +1h/+6h/+24h. AVOID counts as correct only if the token actually bled (price −30% or liquidity −40%); CLEAR only if it held up. Accuracy is computed from the ledger, never claimed.

## How CoinGecko API is used

Base: `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key` (Analyst plan). CoinGecko data is the core of the product — discovery, evidence, and outcome grading all run on it.

| Endpoint | Used for |
|---|---|
| `/onchain/networks/solana/new_pools` | Patrol feed: freshly launched Solana pools |
| `/onchain/networks/solana/trending_pools` | Patrol feed: pools gaining traction |
| `/onchain/pools/megafilter` | Screening by liquidity/volume/age, `good_gt_score` check |
| `/onchain/networks/solana/tokens/{mint}/info` | GT Score, mint/freeze authority, holder distribution |
| `/onchain/networks/solana/tokens/{mint}?include=top_pools` | Price, market cap, reserves, 24h buys/sells |
| `/onchain/networks/solana/tokens/{mint}/top_holders` | Holder concentration |
| `/onchain/networks/solana/tokens/{mint}/holders_chart` | Holder growth / exodus |
| `/onchain/networks/solana/tokens/{mint}/trades` | Sell-pressure, wash-trading & bundle-cluster signals |

Supplementary (not CoinGecko): GoPlus Solana token-security (keyless) reads Token-2022 extensions CoinGecko doesn't expose — permanent delegate, transfer hook/fee, default-frozen, non-transferable. If GoPlus is unreachable those fields stay *unknown*, never assumed clean.

**Data provided by CoinGecko**, attributed in the UI per CoinGecko's attribution guide. Risk scores, verdicts and accuracy are Sentinel's own computation, not CoinGecko fields.

## How Solana is used

Solana is the subject and the hunting ground: every pool, token, holder and trade Sentinel examines is Solana onchain data (network ID `solana`, Raydium/Orca/Meteora/PumpSwap pools) served through CoinGecko's onchain API. The risk model is Solana-specific — mint/freeze authority revocation, SPL holder concentration, and AMM exit liquidity are the exact mechanics Solana rugs exploit. The MCP tools let Solana trading agents check a mint with Sentinel before they swap.

## Interfaces

- **Web console** (`npm start`): six views — Patrol (56-token ranked table, source/verdict/watchlist filters, base58 mint search), Market (donut/histogram/telemetry), Trace (decision replay), Compare (radar overlay), Ledger (self-grading analytics), Watch (alerts, leaderboard, localStorage watchlist); dossiers add derived price path, liquidity depth, insider/cluster and time-travel to the bubble map/radar/exit curve.
- **CLI patrol** (`npm run patrol:watch`): the autonomous loop.
- **MCP server** (`npm run mcp`): `sentinel_scan`, `sentinel_verdict`, `sentinel_ledger` — other agents call Sentinel before trading.

## Architecture

```mermaid
flowchart LR
  CG[CoinGecko API<br/>new/trending pools, token info,<br/>holders, trades] --> PATROL[Patrol loop<br/>src/patrol.mjs]
  GP[GoPlus token security<br/>Token-2022 extensions] --> SCORE
  PATROL --> SCORE[Verdict engine<br/>src/score.mjs<br/>hard-rejects + risk score + confidence]
  SCORE --> LEDGER[(Decision ledger<br/>data/ledger.json)]
  LEDGER --> GRADE[Outcome re-checks<br/>+1h / +6h / +24h → accuracy]
  GRADE --> CG
  LEDGER --> UI[Web console]
  SCORE --> MCP[MCP server<br/>sentinel_scan / verdict / ledger]
  MCP --> AGENTS[Other trading agents]
```

```
src/coingecko.mjs  CoinGecko client + demo-fixture fallback (key server-side only)
src/goplus.mjs     GoPlus Token-2022 security enrichment (keyless, optional)
src/score.mjs      deterministic verdict engine (hard-rejects, explainable flags, confidence)
src/patrol.mjs     patrol loop, decision ledger, outcome re-checks, accuracy
src/server.mjs     zero-dependency HTTP console + /api/patrol /api/token/:mint /api/ledger
src/mcp.mjs        MCP stdio server (JSON-RPC)
src/alert.mjs      Telegram/Discord verdict alert formatter
public/index.html  console UI (+ vendored gsap.min.js, 73 KB, no CDN)
tests/             scoring + patrol/ledger + GoPlus mapping tests
data/ledger.json   decision ledger (created at runtime, gitignored)
```

## How Sentinel maps to the judging criteria

| Criterion | Where to see it |
|---|---|
| Usefulness | Rug avoidance is Solana's #1 retail pain; verdict + exit-slippage answers "can I sell?" before buying |
| CoinGecko data at work | Discovery, evidence and outcome grading all run on CoinGecko endpoints (table above); every number tagged with its source endpoint in the dossier |
| Execution | Zero npm dependencies (GSAP vendored), 2-command run, demo mode without a key, tests green, MCP + CLI + console all working |
| Solana integration | Solana onchain data end-to-end; risk model built on Solana mechanics (mint/freeze authority, Token-2022 extensions via GoPlus, SPL holder concentration, AMM exit liquidity) |
| Design & demo | App-shell console (6 views, keys 1–6, Cmd-K), Watch alerts/leaderboard, dossier derived-chart/depth/insider/time-travel, GSAP motion with reduced-motion respect; 66s demo video; confidence and unknowns visible on every row |
| Autonomous + grounded (track lens) | Patrol loop runs unattended (`patrol:watch`); deterministic scoring, every flag cites its evidence number, unknown data floors at WATCH instead of CLEAR |

## Screenshots & demo

**Live demo:** https://heryp0401.github.io/sentinel/ — primary feed is the **LIVE snapshot 2026-12-12** 56-token universe above; demo fixtures/ledger are labeled as such. Run locally with `COINGECKO_API_KEY` for continuous live patrol.

**Demo video (66s):** [docs/demo.mp4](docs/demo.mp4) — rendered data cards with voiceover (not a screen recording), regenerated for the champion rebuild.

![Patrol universe — 39 live tokens, 0 CLEAR / 35 WATCH / 4 AVOID, safest and riskiest rows](docs/screenshots/01-hero.png)
![Watch view — live AVOID alerts, safest-5 leaderboard, localStorage watchlist](docs/screenshots/02-watch-view.png)
![Token dossier — PUNCH/STONK AVOID 47: derived price path (labeled, not candles), liquidity depth, insider/cluster, time-travel](docs/screenshots/03-dossier-avoid.png)
![Ledger self-grading (demo outcomes labeled) and MCP tools for other agents](docs/screenshots/04-ledger-mcp.png)

_Cards rendered with Pillow from the real snapshot data in `docs/snapshot.json` (`scripts/make-submission-assets.py`) and labeled as rendered cards, not screen captures. The live console renders the same data interactively. The katakana token name パンチ is transliterated "Punch (JP)" on cards for font coverage._

## Demo script (66s video; ≤3 min live)

1. **0:00–0:11** — Problem + title: Solana's long tail rugs daily; nobody can watch every launch.
2. **0:11–0:22** — Patrol universe: 39 live tokens judged, 0 cleared — and why (LP unverified, wash flags, unknown ≠ safe).
3. **0:22–0:33** — Watch view: 4 live AVOID alerts, safest-5 leaderboard, star-to-watchlist.
4. **0:33–0:44** — Dossier: PUNCH/STONK AVOID 47 — derived price path (labeled), liquidity depth, insider concentration 59.4%, time-travel WATCH 25 → AVOID 47.
5. **0:44–0:55** — Ledger + MCP: self-grading at +1h/+6h/+24h (demo outcomes labeled); other agents call `sentinel_verdict` before swapping.
6. **0:55–1:06** — Close: unknown is never safe; run commands; CoinGecko attribution.

## MCP API — tool schemas & examples

`npm run mcp` serves JSON-RPC 2.0 over stdio. Tools:

| Tool | Input schema | Returns |
|---|---|---|
| `sentinel_scan` | `{ limit?: number }` (default 12) | `{ mode, verdicts[] }` — mint, symbol, verdict, risk, flag codes, evidence, sources |
| `sentinel_verdict` | `{ mint: string }` (required, base58 32–44) | `{ mode, evidence, verdict, risk, confidence, hardRejects, flags, exitSlippage, breakdown }` |
| `sentinel_guardrail` | `{ mint, profile?: conservative\|balanced\|degen, amountUsd? }` | `{ decision: allow\|warn\|block, reasons[], modeledSlippagePct, maxPositionUsd, evidenceHash }` — advises, never executes |
| `sentinel_ledger` | `{}` | `{ mode, accuracy {graded, correct, pct, byVerdict}, entries[] }` |

Example call:
```json
{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"sentinel_verdict","arguments":{"mint":"EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"}}}
```
Example response (abridged, demo mode):
```json
{"mode":"demo","verdict":"WATCH","risk":29,"confidence":0.09,"hardRejects":[],"flags":[{"code":"INSUFFICIENT_DATA"}]}
```

## Exceed layer — proof, not claims (docs/EXCEED.md)

- **Public accuracy API** (static JSON, schema `sentinel-public-api/1`, regenerated each refresh): [accuracy.json](https://heryp0401.github.io/sentinel/accuracy.json) · [ledger.json](https://heryp0401.github.io/sentinel/ledger.json) · [verdicts.json](https://heryp0401.github.io/sentinel/verdicts.json) — verdicts carry evidence hashes; `generatedAt` is the honesty stamp.
- **Self-grading automation:** `node scripts/grade-ledger.mjs --write` grades matured real entries (+1h/+6h/+24h) against the latest patrol, appends outcomes immutably, accuracy by verdict/risk-band/flag; percentages suppressed below n=30 (counts only).
- **MCP guardrail:** `sentinel_guardrail` policy profiles (conservative/balanced/degen) map verdict+risk+confidence+modeled slippage → allow/warn/block with reason codes and a max-position cap. Example agent loop: `sentinel_scan` → `sentinel_guardrail(mint, profile, amountUsd)` → swap only on `allow`, log the evidence hash.
- **Pre-trade simulation:** dossier slider ($10–$100k) models entry impact, break-even, and exit proceeds flat / −30% / −50% / liquidity-halved (constant-product model, labeled).

## Security, performance & error handling

- **Security:** API key server-side only (`.env`, gitignored); mint params validated against base58 before reaching any API path; `nosniff`/`no-referrer` headers; no key or secret in client, repo, or logs.
- **Performance:** zero npm dependencies; 60s TTL response cache + stale-on-error; static Pages demo; hand-rolled canvas charts (ECharts skipped at ~489 KB); GSAP vendored at 73 KB for motion, no CDN requests.
- **Error handling:** 429/5xx retried with exponential backoff (0.5s, 1s); malformed API payloads fall back to labeled demo data; a failed patrol serves the last good patrol labeled **STALE**; missing fields render `—` and floor verdicts at WATCH — unknown is never safe.
- **Testing:** `npm test` covers scoring, patrol/ledger grading, GoPlus mapping, alerts, and edge cases (malformed payloads, missing fields, mint validation, backoff/cache).

## Roadmap (post-hackathon)

1. **Continuous public ledger** — hosted patrol publishing graded accuracy daily; confidence bands recalibrated against real outcomes.
2. **Pre-trade guardrail SDK** — one-line check for Solana trading agents/wallets, paid per call (x402-style) over MCP.
3. **Deployer reputation graph** — link serial rug deployers across launches (cluster/bundle signals already collected).
4. **Alerts** — Telegram/Discord AVOID alerts (formatter shipped) + webhook for agent frameworks.
5. **Multi-chain long tail** — same verdict engine on Base/BSC via CoinGecko onchain networks.

## Maximal content & auto-fresh pipeline

- **Auto-fresh refresh:** `node scripts/refresh-live.mjs` fetches trending + new + top pools by 24h volume via the CoinGecko helper, expands/dedupes the universe, deepens every token with `tokens/{mint}/info` (holders/authorities/GT/categories/socials, cached in `data/token-info-cache.json`), fetches real hourly OHLCV for top pools, re-scores, seeds real pending ledger entries, and rebuilds Pages. Review the diff, then commit/push to publish. Hourly cadence is comfortably inside Analyst limits (cached info/OHLCV make re-runs cheap).
- **Dossier maximal:** real OHLCV candlestick chart where fetched (derived path, labeled, elsewhere), multi-timeframe momentum, deployer reputation (universe-local), similar-token comparables, liquidity-migration read, risk timeline, social/X links with impersonation warning, share verdict + downloadable PNG verdict card.
- **Market maximal:** category heatmap (mean risk by CoinGecko category, click-to-filter), verdict-threshold settings lens (localStorage; display re-banding only, hard-rejects always AVOID), audit log with coverage counts.
- **Help:** press `?` for keyboard shortcuts. Ideas considered and rejected, with reasons: `docs/IDEAS.md`.

## Safety & honesty

- API key lives only in `.env` (gitignored), never in client code or repo.
- Demo mode is labeled everywhere it appears; simulated outcomes are marked `(demo)`.
- Verdicts are risk signals, not financial advice. A CLEAR token can still go to zero.
