# Ideas considered — maximal expansion

Implemented (free, evidence-backed):
- Deployer reputation from shared `developer_address` within the observed universe (mean risk, AVOID count, siblings) — explicitly not a global history.
- Similar-token comparables ranked by shared CoinGecko categories, then market-cap proximity.
- Category heatmap (mean risk by category, click-to-filter).
- Risk timeline (earlier patrol → now + candle window + ledger rechecks).
- Export/share verdict card (PNG download + Web Share/clipboard text).
- Keyboard shortcuts help (`?`), threshold settings lens (localStorage, display re-banding only; hard-rejects always AVOID, ledger keeps engine verdicts).
- Multi-timeframe momentum (m5→h24 recency-weighted score, wash caveat shown).
- Liquidity migration read (launchpad graduation + migrated pool + reserve change between patrols).
- Social/X/Telegram/website links from token info, with impersonation warning.
- Audit log (coverage counts, seed time, lens, watchlist) in Market view.
- Real hourly OHLCV candles for top pools by reserve; derived path retained and labeled elsewhere.
- Real pending ledger seed with baselines + pre-registered grading rules.
- Auto-fresh pipeline: `node scripts/refresh-live.mjs` (trending + new + top pools → expand → deepen → build Pages).

Considered, not implemented (honest reasons):
- Wallet funding-graph cluster linkage: not in CoinGecko data; fabricating it would violate the grounding rule. Holder bands + bundle flags only.
- WebSocket streaming tape: Analyst plan supports it, but the static Pages demo cannot hold a key; local patrol already covers continuous mode. Credit-burn risk documented in PREPARATION.md.
- Onchain program / paid guardrail SDK: beyond free-only constraint and hackathon scope; roadmap item.
- Global deployer history across all launches: would need an indexer; universe-local reputation is the honest subset.
- Community/social sentiment scoring: X links are shown, sentiment is not scored — no free, reliable source, and sentiment is easily botted.
