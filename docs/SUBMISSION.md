# Superteam submission draft — CoinGecko Long Tail, AI Agents track

## Title
SENTINEL — Autonomous Rug-Radar Agent for Solana

## One-liner
For Solana trading agents that can't watch every launch, Sentinel is the autonomous security layer that runs due diligence on new tokens issues CLEAR / WATCH / AVOID verdicts grounded in CoinGecko data, and publishes its own ledger for grading as outcomes mature.

## Links
- Live demo: https://heryp0401.github.io/sentinel/
- GitHub repo: https://github.com/Heryp0401/sentinel
- Demo video: https://heryp0401.github.io/sentinel/demo.mp4
- Public API: https://heryp0401.github.io/sentinel/accuracy.json · https://heryp0401.github.io/sentinel/ledger.json · https://heryp0401.github.io/sentinel/verdicts.json

## Description
New Solana tokens rug every day. Humans can't patrol 24/7. Sentinel can.

Sentinel is an autonomous agent that patrols Solana's long tail through the CoinGecko API — trending, new and top-volume pools across DEXes, megafilter and search — scores **1,000+ tokens per patrol** (deduped by mint), and issues a grounded verdict per token: **CLEAR / WATCH / AVOID**. The ~400-token enriched tier (token info, holder distribution, authorities, GT Score, real hourly OHLCV candles where fetched) is browsable in the v2 console. Then Sentinel does what no other scanner does: **it grades its own verdicts** against what actually happened +1h / +6h / +24h later, under pre-registered rules, and publishes the ledger and accuracy API. No accuracy percentage is shown below n=30 graded — counts only.

Every verdict is deterministic and explainable, and every surface reads **one canonical dataset**, so a token has exactly one risk number everywhere — table, ticker, radar, dossier, ledger and API. Hard rejects veto honeypot-class mechanics (live freeze authority, Token-2022 traps). An **asset-class branch** scores stablecoins, liquid-staking tokens, established assets and tokenized equities for counterparty/peg risk instead of falsely hard-rejecting issuer authorities — while small pools wearing a famous ticker without its reserve/market-cap footprint are flagged **impersonation risk** and never inherit that cap. Depegged USD stablecoins, duplicate tickers, market-cap figures that contradict pool liquidity, holder concentration, wash flow and exit slippage are all flagged with evidence. A pool minutes old can never CLEAR. Confidence measures data completeness only, capped below 100%; unknown fields stay labeled unknown, never assumed clean.

Three interfaces: the v2 analytics console (Patrol with clickable radar blips and a paginated 50/page table, Market segments + threshold lens, Trace decision replay on a fixed 0–50 normalized axis scale summing to final risk, Compare with human-labeled risk-axes radar, Watch alerts/leaderboards/watchlist, self-grading Ledger, Method — keys 1–7, ⌘K, mobile responsive), a CLI patrol loop that runs unattended, and an MCP server whose `sentinel_guardrail` maps verdict + risk + confidence + exit slippage to allow / warn / block with reason codes and a max position sized from pool depth, so other trading agents check a mint before they swap. Sentinel advises; it never executes trades or touches funds.

## How it maps to the judging criteria
- **Usefulness:** Rug avoidance is A core Solana retail risk. The verdict plus pre-trade exit simulation answers "can I actually sell this?" before buying.
- **CoinGecko data at work:** Discovery (trending/new/top-volume pools, megafilter, search), evidence (token info, holders, authorities, GT Score, OHLCV, trades) and outcome grading all run on CoinGecko endpoints. Data by CoinGecko API, attributed in the UI; scores and verdicts are Sentinel's own computation.
- **Execution:** Agent core zero npm dependencies; v2 console Vite + TypeScript + GSAP + ECharts on one canonical dataset; tests cover denominators, calibration, impersonation/depeg, minutes-old floor, mcap sanity and name masking; public accuracy/ledger/verdicts API.
- **Solana integration:** Solana onchain data end-to-end; the risk model is built on Solana mechanics — mint/freeze authority revocation, SPL/Token-2022 extensions, holder concentration, AMM exit liquidity.
- **Design & demo:** App-shell terminal, seven views, radar-sweep signature with clickable blips, verdict-first dossiers with real candles and holder bubble maps, GSAP motion with reduced-motion respect, honest denominators and patrol age everywhere.
- **Autonomous + grounded (track lens):** The patrol loop runs unattended and grades itself; scoring is deterministic, every flag cites its evidence, missing data reduces confidence instead of defaulting to safe.

## How CoinGecko API is used
Base `https://pro-api.coingecko.com/api/v3`, Analyst plan, key server-side only. Endpoints: Solana `trending_pools`, `new_pools`, top-volume pools across DEXes, megafilter, search (universe), `tokens/{mint}/info` (GT Score, mint/freeze authority, holder distribution), hourly OHLCV (real candles), trades (flow/wash). Supplementary GoPlus Solana token-security (keyless) for Token-2022 extensions; if unreachable those fields stay unknown, never assumed clean.

## How Solana is used
Solana is the subject and the hunting ground: every pool, token, holder and trade Sentinel examines is Solana onchain data (Raydium/Orca/Meteora/PumpSwap pools) served through CoinGecko's onchain API. The risk model targets the exact mechanics Solana rugs exploit, and the MCP guardrail lets Solana trading agents consult Sentinel before swapping.

## What was built during the hackathon
Everything: the verdict engine (hard rejects, asset-class branch, impersonation/depeg/mcap-sanity calibration, explainable flags, confidence), CoinGecko patrol pipeline over a 1,000+ token universe, autonomous patrol loop, decision ledger with +1h/+6h/+24h self-grading and public API, MCP guardrail, the v2 console rebuilt from zero on one canonical dataset, GitHub Pages live demo, screenshots, demo video, and the test suite. Built 2026-12-12 for the Long Tail hackathon; no pre-existing project was reused.

## Honesty notes
- Snapshot patrol, not second-by-second streaming. Universe size changes between patrols as pools launch, drain, leave trending/new/top-volume pages and dedupe by mint; denominators and patrol age are labeled in the UI.
- The static Pages build cannot scan arbitrary mints (no API key in the browser, by design) — a mint outside the patrol universe gets an honest no-verdict, never an invented one.
- Missing holder/authority/OHLCV data renders as unknown and lowers confidence. LP lock/burn is unverified where CoinGecko does not report it.
- No wallet funding-graph: CoinGecko does not expose it, so Sentinel does not draw one.
- Demo fixtures and demo ledger entries are fictional and labeled; simulated outcomes are marked `(demo)` and excluded from accuracy.
- Token names are display-masked for profanity/slurs; mint identity is untouched.
- Screenshots/video rendered data cards are labeled as cards, not screen recordings.
- Verdicts are risk signals, not financial advice. A CLEAR token can still go to zero.

## Judge Q&A prep (FAQ)
- **Is the accuracy real?** Real entries grade at +1h/+6h/+24h under pre-registered rules; percentage suppressed below n=30. Demo outcomes are simulated, labeled and excluded.
- **Why is a stablecoin not hard-rejected for freeze authority?** Asset-class branch: issuer authorities are by design; residual risk is counterparty/peg, and depegs are flagged. Impostor tickers without the footprint get no such pass.
- **Why can't a brand-new pool CLEAR?** Minutes-old pools have no track record; floored at WATCH until they age.
- **Why does the universe count change?** Pools launch, drain and dedupe hourly; the UI shows patrol timestamp and labeled denominators.
- **What if CoinGecko is down?** Backoff, stale-on-error cache, then labeled demo fallback — never unlabeled fake data.
- **How is this not a reskinned recipe?** Original concept and code: autonomous patrol + asset-class/impersonation calibration + self-grading public ledger + MCP guardrail.
- **Is my API key safe?** Server-side only, gitignored `.env`, never in client/repo/logs.
- **What does CLEAR guarantee?** Nothing — no major rug mechanics in current evidence. Not financial advice.

## Build-in-public X post (DRAFT — do not post without approval)

Built SENTINEL for the @coingecko_api × @superteam Long Tail hackathon (AI Agents track)

An autonomous rug-radar agent for Solana:
• Patrols 1,000+ long-tail tokens per sweep via CoinGecko
• CLEAR / WATCH / AVOID verdicts, one canonical dataset
• Impersonation, depeg and mcap-sanity calibration
• Grades its own calls +1h/+6h/+24h, publishes accuracy
• MCP guardrail so other agents check before swapping

Live demo: https://heryp0401.github.io/sentinel/
Repo: https://github.com/Heryp0401/sentinel

Data by CoinGecko API. Verdicts are Sentinel's own computation. Not financial advice.
