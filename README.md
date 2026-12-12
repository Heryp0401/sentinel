# 🐈‍⬛ SENTINEL — Autonomous Rug-Radar Agent for Solana

**New Solana tokens rug every day. Humans can't patrol 24/7. Sentinel can.**

Sentinel is **security infrastructure for Solana agents** — the pre-trade safety layer other agents call via MCP before they swap. It patrols Solana's long tail — new and trending pools — runs due diligence on every token, and issues a grounded verdict: **CLEAR / WATCH / AVOID**. Then it does what no other scanner does: **it grades its own verdicts** against what actually happened +1h / +6h / +24h later, and publishes its accuracy.

Built for the **Superteam × CoinGecko Long Tail hackathon (AI Agents track)**.

![Zero dependencies](https://img.shields.io/badge/dependencies-0-14f195) ![Node](https://img.shields.io/badge/node-%E2%89%A520-9945ff) ![License](https://img.shields.io/badge/license-MIT-blue) ![Track](https://img.shields.io/badge/track-AI%20Agents-ffb020)

## Contents
- [Live patrol results](#live-patrol-results--2026-12-12-coingecko-analyst-trending-solana-pools) · [Run it](#run-it-zero-dependencies-node--20) · [Analytics console](#analytics-console-depth-upgrade) · [Accuracy dashboard](#accuracy-dashboard) · [How it works](#how-it-works) · [CoinGecko API](#how-coingecko-api-is-used) · [Solana](#how-solana-is-used) · [Architecture](#architecture) · [Judging criteria](#how-sentinel-maps-to-the-judging-criteria) · [Screenshots & demo](#screenshots--demo) · [Safety & honesty](#safety--honesty)

**Live demo:** https://heryp0401.github.io/sentinel/ · **Repo:** https://github.com/Heryp0401/sentinel · **Demo video (77s):** https://heryp0401.github.io/sentinel/demo.mp4

> **One-liner:** For Solana trading agents that can't watch every launch, Sentinel is the autonomous security layer that due-diligences new tokens 24/7, issues CLEAR / WATCH / AVOID verdicts grounded in CoinGecko data, and publishes its own graded track record.

## Live patrol results — 2026-12-12 (CoinGecko Analyst, trending Solana pools)

Real verdicts from Sentinel's first live patrol. The Pages demo embeds this as its primary feed, labeled **LIVE snapshot 2026-12-12**; fictional demo fixtures are shown separately below it.

| Token | Verdict | Risk | Evidence |
|---|---|---|---|
| Punch / SOL | CLEAR | 6 | GT Score 84.3 · top-10 holders 16.0% · reserve $355k |
| PENGUIN / SOL | WATCH | 21 | GT 68.1 · top-10 43.7% · reserve $124k · concentration high |
| MOONCAT / WBTC | WATCH | 16 | GT 61.6 · top-10 33.1% · reserve $42k · young pool |
| QEPE / WBTC | CLEAR | 12 | GT 74.5 · top-10 30.5% · reserve $47k |
| TWO / SOL | CLEAR | 6 | GT 81.8 · top-10 16.4% · reserve $94k |
| CALYPSO / ANT | CLEAR | 10 | GT 69.9 · top-10 17.8% · reserve $104k · young pool |
| PUNCH / STONK | WATCH | 25 | GT 49.7 · top-10 59.4% · reserve $20k · concentration high |
| LDR / SOL | CLEAR | 12 | GT 65.8 · top-10 29.1% · reserve $24k |
| SI / NVDAx | CLEAR | 6 | GT 78.7 · top-10 19.3% · reserve $468k |

6 CLEAR / 3 WATCH / 0 AVOID on the trending feed — Sentinel doesn't cry wolf; the AVOID and hard-reject behaviour is demonstrated on the labeled demo fixtures. Fields not fetched in that patrol are shown as — in the demo, never invented.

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

The console is an analytical instrument, not a card feed — all charts hand-rolled canvas, zero libraries:

- **Market context** — verdict-distribution donut, risk-score histogram, patrol telemetry (mean risk/confidence, hard-reject count, median liquidity).
- **Agent decision trace** — animated step-by-step replay per token: DISCOVER → SCREEN → EVIDENCE (endpoint by endpoint) → SCORE → VERDICT → LEDGER.
- **6-axis risk radar** on every card and dossier: authority / concentration / liquidity / pool age / flow-wash / data-gaps, computed from the verdict engine's flag weights (`breakdown` in `src/score.mjs`).
- **Holder bubble map** (Bubblemaps-style) — bubbles sized by supply share (whale, top 2–10, 11–20, 21–40, rest, pool), dashed links flag equal-sized bags as a possible coordinated cluster. Basis note in UI: CoinGecko distribution can include pool/CEX wallets, so concentration is scored as reported, never silently pool-excluded.
- **Holder distribution bar** (top-10 / 11–20 / 21–40 / rest) and **exit-slippage curve** ($100/$1k/$10k, constant-product model) in every dossier.
- **Tape badge** — Accumulating / Distributing / Balanced from buy/sell *counts* (tape counts beat dollar volume, which wash trading fakes).
- **Token comparison** — two tokens side by side: radar overlay + per-metric winner table.
- **Ledger analytics** — graded-outcome bars per verdict and accuracy-by-verdict-type chart; WATCH is intentionally ungraded.

`public/index.html` and the GitHub Pages build stay in sync via `node scripts/build-pages.mjs` (injects `docs/snapshot.json`).

## Accuracy dashboard

The console's decision-ledger section is Sentinel's public scoreboard:

- **Verdict breakdown (live patrol 2026-12-12):** 6 CLEAR · 3 WATCH · 0 AVOID across 9 trending Solana tokens. Demo fixtures (labeled): 3 CLEAR · 2 WATCH · 5 AVOID, including 3 hard-reject honeypots.
- **Graded outcomes:** every verdict is re-checked at +1h/+6h/+24h. AVOID is correct only if price fell ≥30% or liquidity ≥40%; CLEAR only if it held; WATCH is ungraded. Demo ledger: 4/4 graded correct (simulated outcomes, marked `(demo)`).
- **Confidence calibration:** confidence reflects data completeness, not certainty. Live verdicts scored 0.36–0.55 confidence because that patrol fetched trending pools + token info only; a full patrol (holders, trades, GoPlus) raises confidence toward 1.0. Low-confidence CLEARs are still floored by missing-data rules — unknown never reads as safe. As graded outcomes accumulate, verdict bands should be recalibrated against the ledger, not vibes.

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

- **Web console** (`npm start`): market-context analytics, decision trace replay, patrol feed with mini radars + tape badges, dossiers with bubble map/radar/slippage curve, token comparison, ledger analytics.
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
public/index.html  console UI
tests/             scoring + patrol/ledger + GoPlus mapping tests
data/ledger.json   decision ledger (created at runtime, gitignored)
```

## How Sentinel maps to the judging criteria

| Criterion | Where to see it |
|---|---|
| Usefulness | Rug avoidance is Solana's #1 retail pain; verdict + exit-slippage answers "can I sell?" before buying |
| CoinGecko data at work | Discovery, evidence and outcome grading all run on CoinGecko endpoints (table above); every number tagged with its source endpoint in the dossier |
| Execution | Zero dependencies, 2-command run, demo mode without a key, tests green, MCP + CLI + console all working |
| Solana integration | Solana onchain data end-to-end; risk model built on Solana mechanics (mint/freeze authority, Token-2022 extensions via GoPlus, SPL holder concentration, AMM exit liquidity) |
| Design & demo | Console leads with self-graded accuracy; 3-min demo script below; hard-rejects and confidence visible on every card |
| Autonomous + grounded (track lens) | Patrol loop runs unattended (`patrol:watch`); deterministic scoring, every flag cites its evidence number, unknown data floors at WATCH instead of CLEAR |

## Screenshots & demo

**Live demo:** https://heryp0401.github.io/sentinel/ — primary feed is the **LIVE snapshot 2026-12-12** above; demo fixtures/ledger are labeled as such below it. Run locally with `COINGECKO_API_KEY` for continuous live patrol.

**Demo video (77s):** [docs/demo.mp4](docs/demo.mp4)

![Market context — verdict donut and risk histogram](docs/screenshots/01-hero.png)
![Patrol feed — mini risk radars and tape badges](docs/screenshots/02-patrol-feed.png)
![Token dossier — holder bubble map and risk radar](docs/screenshots/03-dossier-hard-reject.png)
![Ledger analytics, comparison overlay and decision trace](docs/screenshots/04-ledger-mcp.png)

_Cards rendered from real patrol verdict data (Punch CLEAR risk 6, PENGUIN WATCH risk 21, live 2026-12-12) and the labeled demo snapshot. The live console itself renders the same analytics interactively._

## Demo script (≤3 min)

1. **0:00–0:15** — Problem: Solana's long tail rugs daily; nobody can watch every launch.
2. **0:15–1:45** — Live patrol: Sentinel scans new pools, flags a real AVOID token, dossier shows the evidence (live mint authority, 71% top-10, $1k exit loses 30%+).
3. **1:45–2:30** — Ledger: past verdicts vs outcomes, accuracy on screen.
4. **2:30–3:00** — Another agent calls `sentinel_verdict` via MCP before swapping. CoinGecko data in, grounded verdict out.

## MCP API — tool schemas & examples

`npm run mcp` serves JSON-RPC 2.0 over stdio. Tools:

| Tool | Input schema | Returns |
|---|---|---|
| `sentinel_scan` | `{ limit?: number }` (default 12) | `{ mode, verdicts[] }` — mint, symbol, verdict, risk, flag codes, evidence, sources |
| `sentinel_verdict` | `{ mint: string }` (required, base58 32–44) | `{ mode, evidence, verdict, risk, confidence, hardRejects, flags, exitSlippage, breakdown }` |
| `sentinel_ledger` | `{}` | `{ mode, accuracy {graded, correct, pct, byVerdict}, entries[] }` |

Example call:
```json
{"jsonrpc":"2.0","id":1,"method":"tools/call","params":{"name":"sentinel_verdict","arguments":{"mint":"EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"}}}
```
Example response (abridged, demo mode):
```json
{"mode":"demo","verdict":"WATCH","risk":29,"confidence":0.09,"hardRejects":[],"flags":[{"code":"INSUFFICIENT_DATA"}]}
```

## Security, performance & error handling

- **Security:** API key server-side only (`.env`, gitignored); mint params validated against base58 before reaching any API path; `nosniff`/`no-referrer` headers; no key or secret in client, repo, or logs.
- **Performance:** zero dependencies; 60s TTL response cache + stale-on-error; static Pages demo; hand-rolled canvas charts (no chart library payload).
- **Error handling:** 429/5xx retried with exponential backoff (0.5s, 1s); malformed API payloads fall back to labeled demo data; a failed patrol serves the last good patrol labeled **STALE**; missing fields render `—` and floor verdicts at WATCH — unknown is never safe.
- **Testing:** `npm test` covers scoring, patrol/ledger grading, GoPlus mapping, alerts, and edge cases (malformed payloads, missing fields, mint validation, backoff/cache).

## Roadmap (post-hackathon)

1. **Continuous public ledger** — hosted patrol publishing graded accuracy daily; confidence bands recalibrated against real outcomes.
2. **Pre-trade guardrail SDK** — one-line check for Solana trading agents/wallets, paid per call (x402-style) over MCP.
3. **Deployer reputation graph** — link serial rug deployers across launches (cluster/bundle signals already collected).
4. **Alerts** — Telegram/Discord AVOID alerts (formatter shipped) + webhook for agent frameworks.
5. **Multi-chain long tail** — same verdict engine on Base/BSC via CoinGecko onchain networks.

## Safety & honesty

- API key lives only in `.env` (gitignored), never in client code or repo.
- Demo mode is labeled everywhere it appears; simulated outcomes are marked `(demo)`.
- Verdicts are risk signals, not financial advice. A CLEAR token can still go to zero.
