# Superteam submission draft — CoinGecko Long Tail, AI Agents track

## Title
SENTINEL — Autonomous Rug-Radar Agent for Solana

## One-liner
For Solana trading agents that can't watch every launch, Sentinel is the autonomous security layer that due-diligences new tokens 24/7, issues CLEAR / WATCH / AVOID verdicts grounded in CoinGecko data, and publishes its own graded track record.

## Links
- Live demo: https://heryp0401.github.io/sentinel/
- GitHub repo: https://github.com/Heryp0401/sentinel
- Demo video (77s): https://heryp0401.github.io/sentinel/demo.mp4

## Description
New Solana tokens rug every day. Humans can't patrol 24/7. Sentinel can.

Sentinel is an autonomous agent that patrols Solana's long tail — new and trending pools from the CoinGecko API — runs due diligence on every token, and issues a grounded verdict: **CLEAR / WATCH / AVOID**. Then it does what no other scanner does: **it grades its own verdicts** against what actually happened +1h / +6h / +24h later, and publishes its accuracy in a public decision ledger.

Every verdict is deterministic and explainable: mint/freeze authority, Token-2022 extension traps (permanent delegate, transfer hook/fee, default-frozen, non-transferable — via GoPlus, since CoinGecko doesn't expose them), holder concentration (top-1/top-10, HHI, Nakamoto coefficient), liquidity depth with exit-slippage simulation at $100/$1k/$10k, LP lock/burn status, wash-volume and bundle-cluster signals, GT Score, and a confidence score. Honeypot-class findings are hard-rejects. Unknown data floors the verdict at WATCH — unknown is never treated as safe. Every flag cites the evidence number behind it, tagged with its source endpoint. No black box, no invented figures.

**Proof it works on live data:** Sentinel's first live patrol (2026-12-12, CoinGecko Analyst API, trending Solana pools) judged 9 tokens — 6 CLEAR, 3 WATCH, 0 AVOID. Punch/SOL came back CLEAR risk 6 (GT Score 84.3, top-10 holders 16.0%, $355k reserve); PENGUIN/SOL and PUNCH/STONK were flagged WATCH for holder concentration. The live demo embeds this snapshot as its primary feed. Fictional demo fixtures — clearly labeled — demonstrate the AVOID/hard-reject behaviour and the self-grading ledger.

Three interfaces: an analytics console (market-context donut/histogram, animated decision trace, 6-axis risk radars, holder bubble maps, exit-slippage curves, tape badges, token comparison, ledger analytics), a CLI patrol loop that runs unattended, and an MCP server (`sentinel_scan`, `sentinel_verdict`, `sentinel_ledger`) so other trading agents can check a mint with Sentinel before they swap. Zero dependencies — fresh clone runs with two commands, and a clearly-labeled demo mode works without an API key.

## How it maps to the judging criteria
- **Usefulness:** Rug avoidance is Solana's #1 retail pain. The verdict plus exit-slippage simulation answers "can I actually sell this?" before buying.
- **CoinGecko data at work:** Discovery (new/trending pools, megafilter), evidence (token info, top pools, top holders, holders chart, trades), and outcome grading all run on CoinGecko endpoints. Every number in the dossier is tagged with its source endpoint. Data provided by CoinGecko, attributed in the UI; scores and verdicts are Sentinel's own computation.
- **Execution:** Zero dependencies, 2-command run, tests green, fresh-clone verified, console + CLI + MCP all working, live patrol proven against the Analyst API.
- **Solana integration:** Solana onchain data end-to-end (network `solana`); the risk model is built on Solana mechanics — mint/freeze authority revocation, SPL/Token-2022 extensions, holder concentration, AMM exit liquidity.
- **Design & demo:** Analytics console — market context, decision-trace replay, risk radars, bubble maps, comparison overlay, ledger analytics; hard-rejects and confidence on every card; 77-second demo video with voiceover.
- **Autonomous + grounded (track lens):** The patrol loop runs unattended and grades itself; scoring is deterministic, every flag cites its evidence, and missing data reduces confidence instead of defaulting to safe.

## How CoinGecko API is used
Base `https://pro-api.coingecko.com/api/v3`, Analyst plan, key server-side only. Endpoints: `/onchain/networks/solana/new_pools` and `/trending_pools` (patrol feed), `/onchain/pools/megafilter` (screening), `/onchain/networks/solana/tokens/{mint}/info` (GT Score, mint/freeze authority, holder distribution), `/tokens/{mint}?include=top_pools` (price, market cap, reserves, buys/sells), `/top_holders`, `/holders_chart`, `/trades` (concentration, holder growth, wash/bundle signals). Supplementary: GoPlus Solana token-security (keyless) for Token-2022 extensions; if unreachable those fields stay unknown, never assumed clean.

## How Solana is used
Solana is the subject and the hunting ground: every pool, token, holder and trade Sentinel examines is Solana onchain data (Raydium/Orca/Meteora/PumpSwap pools) served through CoinGecko's onchain API. The risk model targets the exact mechanics Solana rugs exploit, and the MCP tools let Solana trading agents consult Sentinel before swapping.

## What was built during the hackathon
Everything: the verdict engine (hard-rejects, explainable flags, confidence), CoinGecko client with demo-fixture fallback, GoPlus Token-2022 enrichment, autonomous patrol loop, decision ledger with +1h/+6h/+24h self-grading, web console, MCP server, GitHub Pages live demo with embedded live snapshot, screenshots, demo video, and the test suite. Built 2026-12-12 for the Long Tail hackathon; no pre-existing project was reused.

## Honesty notes
- The Pages demo's primary feed is a labeled LIVE snapshot from 2026-12-12; continuous live patrol runs locally with an Analyst key.
- Demo fixtures and the demo ledger are fictional and labeled everywhere they appear; simulated outcomes are marked `(demo)`.
- Verdicts are risk signals, not financial advice. A CLEAR token can still go to zero.

## Judge Q&A prep (FAQ)

- **Is the accuracy real?** The demo ledger is simulated and labeled; live verdicts grade at +1h/+6h/+24h as windows mature. Accuracy is computed by `computeAccuracy`, never hardcoded.
- **Why is confidence only 36–55% live?** Confidence = data completeness. The snapshot patrol used trending + token-info; full patrols add top holders, trades and GoPlus, raising it. Low confidence floors verdicts at WATCH.
- **What if CoinGecko is down?** Backoff retry, then stale-on-error cache, then labeled demo fallback — the console never shows a dead screen or unlabeled fake data.
- **How is this not a reskinned recipe?** Original concept and code: autonomous patrol + hard-reject Token-2022 model + self-grading decision ledger + MCP guardrail interface.
- **Can other agents actually use it?** Yes — MCP stdio server with three documented tools; schemas and example call/response in README.
- **Is my API key safe?** Server-side only, gitignored `.env`, never in client/repo/logs; mint input validated base58.
- **What does CLEAR guarantee?** Nothing — it means no major rug mechanics in the evidence. Not financial advice, stated in UI.

## Build-in-public X post (DRAFT — do not post without approval)

🐈‍⬛ Built SENTINEL for the @coingecko_api × @superteam Long Tail hackathon (AI Agents track)

An autonomous rug-radar agent for Solana:
• Patrols new + trending pools 24/7
• CLEAR / WATCH / AVOID verdicts grounded in CoinGecko data
• Hard-rejects honeypots (freeze authority, Token-2022 traps)
• Grades its own calls +1h/+6h/+24h and publishes accuracy
• MCP tools so other agents can check a mint before swapping

First live patrol: 9 trending tokens judged, Punch/SOL CLEAR risk 6, PENGUIN flagged WATCH for holder concentration.

Live demo: https://heryp0401.github.io/sentinel/
Repo: https://github.com/Heryp0401/sentinel

Data provided by CoinGecko. Verdicts are Sentinel's own computation. Not financial advice.
