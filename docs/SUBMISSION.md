# Superteam submission draft — CoinGecko Long Tail, AI Agents track

## Title
SENTINEL — Autonomous Rug-Radar Agent for Solana

## One-liner
For Solana trading agents that can't watch every launch, Sentinel is the autonomous security layer that due-diligences new tokens 24/7, issues CLEAR / WATCH / AVOID verdicts grounded in CoinGecko data, and publishes its own graded track record.

## Links
- Live demo: https://heryp0401.github.io/sentinel/
- GitHub repo: https://github.com/Heryp0401/sentinel
- Demo video (66s): https://heryp0401.github.io/sentinel/demo.mp4

## Description
New Solana tokens rug every day. Humans can't patrol 24/7. Sentinel can.

Sentinel is an autonomous agent that patrols Solana's long tail — new and trending pools from the CoinGecko API — runs due diligence on every token, and issues a grounded verdict: **CLEAR / WATCH / AVOID**. Then it does what no other scanner does: **it grades its own verdicts** against what actually happened +1h / +6h / +24h later, and publishes its accuracy in a public decision ledger.

Every verdict is deterministic and explainable: mint/freeze authority, Token-2022 extension traps (permanent delegate, transfer hook/fee, default-frozen, non-transferable — via GoPlus, since CoinGecko doesn't expose them), holder concentration (top-1/top-10, HHI, Nakamoto coefficient), liquidity depth with exit-slippage simulation at $100/$1k/$10k, LP lock/burn status, wash-volume and bundle-cluster signals, GT Score, and a confidence score. Honeypot-class findings are hard-rejects. Unknown data floors the verdict at WATCH — unknown is never treated as safe. Every flag cites the evidence number behind it, tagged with its source endpoint. No black box, no invented figures.

**Proof it works on live data:** Sentinel's expanded live patrol (2026-12-12, CoinGecko Analyst API) judged **39 unique Solana tokens — 19 trending pools + 20 new pools, deduped by mint — at 0 CLEAR / 35 WATCH / 4 AVOID, no live hard-rejects.** Nothing cleared because LP lock/burn was unverified on all 39 pools, wash-volume / volume-vs-liquidity flags fired across the trending set, every new pool was newborn, and 30 of 39 were scored from pool fields only (confidence 0.45–0.55, explicit INSUFFICIENT_DATA flag; the 9 with rich holder/authority evidence scored confidence 1.0). Unknown floors at WATCH — Sentinel clears nothing on missing evidence. All 20 new pools landed WATCH (15 at risk 44, one point below AVOID); the 4 AVOID verdicts (PUNCH/STONK 47 with top-10 holders at 59.4%, bob 51, Koji 55, パンチ 55) all came from trending pools. Time-travel across the day's two patrols shows the engine moving with evidence: Punch/SOL CLEAR 6 → WATCH 28 as wash flags fired, PUNCH/STONK WATCH 25 → AVOID 47. The live demo embeds this snapshot as its primary feed. Fictional demo fixtures — clearly labeled — demonstrate hard-reject behaviour and the self-grading ledger.

Three interfaces: an app-shell analytics console with six switchable views (Patrol 39-token ranked table with source/verdict/watchlist filters and strict base58 mint search, Market donut/histogram/telemetry, animated decision Trace, Compare radar overlay, Ledger self-grading analytics, and a Watch view with AVOID/hard-reject alerts, safest/riskiest leaderboard and a localStorage watchlist), a CLI patrol loop that runs unattended, and an MCP server (`sentinel_scan`, `sentinel_verdict`, `sentinel_ledger`) so other trading agents can check a mint with Sentinel before they swap. Every dossier adds a derived price path (log scale, reconstructed from CoinGecko window % changes and labeled "Derived, not candles"), liquidity-depth bars ($100–$50k exit value retained), an insider/cluster read (holder bands + bundle flags; no fabricated wallet linkage), and earlier-vs-now time-travel where two patrols observed the same mint. Charts are hand-rolled canvas (ECharts skipped, ~489 KB payload); motion uses GSAP vendored locally (73 KB, no CDN). Zero npm dependencies — fresh clone runs with two commands, and a clearly-labeled demo mode works without an API key. Judge path: Patrol table → PUNCH/STONK dossier → Watch alerts → Trace → Ledger (keys 1–6, Cmd-K).

## How it maps to the judging criteria
- **Usefulness:** Rug avoidance is Solana's #1 retail pain. The verdict plus exit-slippage simulation answers "can I actually sell this?" before buying.
- **CoinGecko data at work:** Discovery (new/trending pools, megafilter), evidence (token info, top pools, top holders, holders chart, trades), and outcome grading all run on CoinGecko endpoints. Every number in the dossier is tagged with its source endpoint. Data provided by CoinGecko, attributed in the UI; scores and verdicts are Sentinel's own computation.
- **Execution:** Zero npm dependencies (GSAP vendored, charts hand-rolled canvas after skipping ECharts' ~489 KB), 2-command run, tests green, fresh-clone verified, console + CLI + MCP all working, 39-token live patrol proven against the Analyst API.
- **Solana integration:** Solana onchain data end-to-end (network `solana`); the risk model is built on Solana mechanics — mint/freeze authority revocation, SPL/Token-2022 extensions, holder concentration, AMM exit liquidity.
- **Design & demo:** App-shell console, six views (Patrol/Market/Trace/Compare/Ledger/Watch), keys 1–6 + Cmd-K, GSAP motion with reduced-motion respect; dossier derived price path (labeled), liquidity depth, insider/cluster, time-travel; confidence and unknowns on every row; 66-second demo video with voiceover.
- **Autonomous + grounded (track lens):** The patrol loop runs unattended and grades itself; scoring is deterministic, every flag cites its evidence, and missing data reduces confidence instead of defaulting to safe.

## How CoinGecko API is used
Base `https://pro-api.coingecko.com/api/v3`, Analyst plan, key server-side only. Endpoints: `/onchain/networks/solana/new_pools` and `/trending_pools` (patrol feed), `/onchain/pools/megafilter` (screening), `/onchain/networks/solana/tokens/{mint}/info` (GT Score, mint/freeze authority, holder distribution), `/tokens/{mint}?include=top_pools` (price, market cap, reserves, buys/sells), `/top_holders`, `/holders_chart`, `/trades` (concentration, holder growth, wash/bundle signals). Supplementary: GoPlus Solana token-security (keyless) for Token-2022 extensions; if unreachable those fields stay unknown, never assumed clean.

## How Solana is used
Solana is the subject and the hunting ground: every pool, token, holder and trade Sentinel examines is Solana onchain data (Raydium/Orca/Meteora/PumpSwap pools) served through CoinGecko's onchain API. The risk model targets the exact mechanics Solana rugs exploit, and the MCP tools let Solana trading agents consult Sentinel before swapping.

## What was built during the hackathon
Everything: the verdict engine (hard-rejects, explainable flags, confidence), CoinGecko client with demo-fixture fallback, GoPlus Token-2022 enrichment, autonomous patrol loop, decision ledger with +1h/+6h/+24h self-grading, web console, MCP server, GitHub Pages live demo with embedded live snapshot, screenshots, demo video, and the test suite. Built 2026-12-12 for the Long Tail hackathon; no pre-existing project was reused.

## Honesty notes
- The Pages demo's primary feed is a labeled LIVE snapshot from 2026-12-12 (39 tokens); continuous live patrol runs locally with an Analyst key. The static build cannot scan arbitrary mints (no API key in the browser, by design) — a valid base58 mint outside the universe gets an explanation and local/MCP commands, never an invented verdict.
- Only 9 of 39 live tokens carry rich holder/authority evidence; the other 30 are pool-field scores at confidence 0.45–0.55 with INSUFFICIENT_DATA flags. LP lock/burn was unverified on all 39, which is a major reason nothing cleared. No live hard-rejects occurred; hard-reject behaviour is shown on labeled demo fixtures.
- The dossier price path is derived (window-change reconstruction, log scale), labeled "Derived, not candles" in the UI; interpolation between points is not tick history. Insider/cluster reads use reported holder bands + bundle flags only — wallet funding-graph linkage is not in CoinGecko data and is never fabricated. Time-travel exists only for the 9 tokens observed in both patrols; the rest say so explicitly.
- Screenshots and the demo video are rendered data cards (Pillow, from `docs/snapshot.json`) with voiceover, labeled as cards — not screen recordings. The katakana name パンチ is transliterated "Punch (JP)" on cards for font coverage.
- Demo fixtures and the demo ledger are fictional and labeled everywhere they appear; simulated outcomes are marked `(demo)`.
- Verdicts are risk signals, not financial advice. A CLEAR token can still go to zero.

## Judge Q&A prep (FAQ)

- **Is the accuracy real?** The demo ledger is simulated and labeled; live verdicts grade at +1h/+6h/+24h as windows mature. Accuracy is computed by `computeAccuracy`, never hardcoded.
- **Why did nothing clear, and why is confidence 45–55% on most tokens?** Confidence = data completeness. 9 tokens have rich holder/authority evidence (confidence 1.0); 30 were scored from pool fields only (0.45–0.55, INSUFFICIENT_DATA). LP status was unverified on all 39 and wash/volume flags fired widely, so every token floored at WATCH or worse. That is the model working as designed: unknown is never safe.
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

Live patrol: 39 tokens judged (19 trending + 20 new pools) — 0 CLEAR / 35 WATCH / 4 AVOID. Nothing cleared on missing evidence; PUNCH/STONK flagged AVOID with top-10 holders at 59.4%.

Live demo: https://heryp0401.github.io/sentinel/
Repo: https://github.com/Heryp0401/sentinel

Data provided by CoinGecko. Verdicts are Sentinel's own computation. Not financial advice.
