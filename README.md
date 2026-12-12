# SENTINEL — Autonomous Rug-Radar Agent for Solana

**New Solana tokens rug every day. Humans can't patrol 24/7. Sentinel can.**

Sentinel is **security infrastructure for Solana agents** — the pre-trade safety
layer other agents call via MCP before they swap. It patrols Solana's long
tail through the CoinGecko API, scores the tokens its patrol finds, issues a grounded
verdict (**CLEAR / WATCH / AVOID**), and then does what no other scanner does:
**it grades its own verdicts** against what actually happened +1h / +6h / +24h
later, and publishes the result.

Built for the **Superteam × CoinGecko Long Tail hackathon (AI Agents track)**.

**Live demo:** https://heryp0401.github.io/sentinel/ ·
**Repo:** https://github.com/Heryp0401/sentinel ·
**Demo video:** https://heryp0401.github.io/sentinel/demo.mp4 ·
**Public API:** [accuracy.json](https://heryp0401.github.io/sentinel/accuracy.json) ·
[ledger.json](https://heryp0401.github.io/sentinel/ledger.json) ·
[verdicts.json](https://heryp0401.github.io/sentinel/verdicts.json)

> **One-liner:** For Solana trading agents that can't watch every launch,
> Sentinel is the autonomous security layer that runs due diligence on new tokens
> issues CLEAR / WATCH / AVOID verdicts grounded in CoinGecko data, and
> publishes its own ledger for grading as outcomes mature.

## Live patrol (v2 console)

The v2 console was rebuilt from zero (Vite + TypeScript + GSAP + ECharts) on
**one canonical dataset**: table, ticker, radar, dossier, ledger and public
API all read the same risk number per token — by construction, not by sync.

- **1,000+ tokens scored** per patrol across trending, new and top-volume
  Solana pools, megafilter, search and multiple DEXes, deduped by mint; the
  ~400-token enriched tier (token info, holders, authorities, GT score, real
  hourly OHLCV candles where fetched) is browsable in the console.
- Universe size **changes between patrols** as pools launch, drain, drop out
  of trending/new/top-volume pages and dedupe — the UI labels every
  denominator and shows patrol age instead of hiding it.
- **Asset-class branch:** stablecoins, liquid-staking tokens, established
  assets and tokenized equities carry issuer mint/freeze authorities by
  design, so they are scored for counterparty/peg risk instead of being
  falsely hard-rejected — while small pools wearing a famous ticker without
  the reserve/market-cap footprint are flagged **impersonation risk** and
  never inherit the asset-class cap.
- **Calibration floors:** a pool minutes old can never CLEAR (floored at
  WATCH until it has a track record); depegged USD stablecoins are flagged;
  duplicate tickers are labeled (the mint is the identity, not the symbol);
  market-cap figures that contradict pool liquidity are flagged as sanity
  failures instead of being trusted.
- Confidence = **data completeness, not safety**, capped below 100%.
  Unknown fields render as unknown — never invented, never assumed clean.

**30-second judge path:** Patrol feed → click any token for the verdict-first
dossier (real candles, holder bubble map, pre-trade simulation, comparables,
evidence trace) → Watch (alerts + leaderboards) → Trace (decision replay) →
Compare → Ledger (self-grading) → Method. Keys `1`–`7` switch views, `⌘K`
searches, `?` lists shortcuts, radar blips are clickable.

## Console views

- **Patrol** — radar-sweep hero with clickable verdict blips, live ticker,
  search by symbol/name/mint, paginated sortable table (50/page) with
  verdict/source/watchlist filters.
- **Market** — verdict donut, risk histogram, clickable segments
  (hard rejects, impersonation, age/liquidity/concentration bands),
  verdict-threshold lens, coverage honesty panel.
- **Trace** — one decision replayed end to end: evidence stages fetched vs
  unknown, every flag with its weight, per-axis risk contribution on a fixed
  0–40 scale, ledger drift labeled.
- **Compare** — two tokens head to head: human-labeled risk-axes radar
  overlay (Authority, Holder concentration, Liquidity depth, Pool age,
  Flow/wash, Data gaps) plus a per-metric winner table; mints shown beside
  every symbol so duplicate tickers cannot impersonate each other.
- **Watch** — hard-reject/extreme-risk alerts, localStorage watchlist,
  safest-with-liquidity and riskiest leaderboards.
- **Ledger** — pre-registered grading rules, real pending entries separated
  from labeled demo entries, drift between seed call and current score shown
  (original call immutable), no accuracy percentage below n=30 graded.
- **Method** — scoring model, CoinGecko data use, MCP guardrail, honest limits.

Motion uses GSAP with `prefers-reduced-motion` respected; hero stats count up
and land on the exact canonical values. Layout is responsive down to mobile
(bottom nav, condensed table, full-width dossier).

## Run it

Agent core (zero npm dependencies, Node ≥ 20):

```bash
cp .env.example .env   # optional: add COINGECKO_API_KEY for live data
npm start              # web console → http://localhost:4173
npm run patrol         # one autonomous patrol in the terminal
npm run patrol:watch   # scheduler: patrol + outcome re-checks
npm run mcp            # MCP stdio server for other agents
npm test               # scoring + patrol/ledger tests
```

Without an API key, Sentinel runs in clearly-labeled **DEMO mode** with
fixture data. With a CoinGecko Analyst key in `.env` (server-side only,
gitignored), every number is live.

v2 console:

```bash
cd v2
node scripts/build-data.mjs   # canonical dataset from the patrol pipeline
npx vite build                # static build → dist/ (deployed to ../docs/)
node tests/data.test.mjs      # denominator / calibration / masking tests
```

## How CoinGecko API is used

Base `https://pro-api.coingecko.com/api/v3`, Analyst plan, key server-side
only — never in the browser, repo or logs. Endpoints: Solana
`trending_pools`, `new_pools` and top-volume pools across DEXes (discovery),
megafilter and search (universe expansion), `tokens/{mint}/info` (GT Score,
mint/freeze authority, holder distribution), hourly OHLCV (real candles),
and trades (flow/wash signals). Data by CoinGecko API, attributed in the UI;
verdicts, scores and accuracy are Sentinel computation.

## How Solana is used

Solana is the subject and the hunting ground: every pool, token, holder and
trade Sentinel examines is Solana onchain data (Raydium / Orca / Meteora /
PumpSwap pools) served through CoinGecko's onchain API. The risk model
targets the exact mechanics Solana rugs exploit — mint/freeze authority,
Token-2022 extension traps, holder concentration, AMM exit liquidity — and
the MCP guardrail lets Solana trading agents consult Sentinel before swapping.

## MCP guardrail

Other agents call `sentinel_guardrail` before swapping: policy profiles
(conservative / balanced / degen) map verdict + risk + confidence + exit
slippage to **allow / warn / block** with reason codes and a max position
sized from pool depth. Sentinel advises; it never executes trades or touches
funds. `sentinel_scan`, `sentinel_verdict` and `sentinel_ledger` expose the
patrol, per-mint verdicts and the decision ledger.

## Safety & honesty

- Snapshot patrol, not second-by-second streaming; patrol age is displayed.
- No wallet funding-graph — CoinGecko does not expose it, so Sentinel does
  not draw one. Holder bands are reported data, labeled as such.
- Ledger outcomes grade at +1h/+6h/+24h under pre-registered rules; no
  accuracy claim is made on tiny samples (percentage suppressed below n=30).
- Demo fixtures and demo ledger entries are fictional and labeled everywhere.
- Token names are display-masked for profanity/slurs; mint identity is
  untouched.
- Verdicts are risk signals, not financial advice. A CLEAR token can still
  go to zero.

## Screenshots & demo

Screenshots live in `docs/screenshots/` and the demo video at
https://heryp0401.github.io/sentinel/demo.mp4. Rendered data cards are
labeled as cards, not screen recordings.

## License

MIT
