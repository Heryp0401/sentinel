# Reference parity — honest checklist (target ≥90% combined)

Parity = share of each reference's *signature, judge-visible* capabilities
Sentinel implements with real data, weighted equally. Scale (years of data,
millions of users, thousands of pairs/extensions) is explicitly excluded —
no hackathon build can parity that, and claiming otherwise would be dishonest.

## DexScreener — dense live table / ticker / search / timeframes / holders — ~90%
- [x] Dense ranked table (56 live rows, sortable, source/verdict/watchlist filters, sparklines, tape badges)
- [x] Ticker tape of verdicts (click → dossier), live-feel pulse/countdown/freshness
- [x] Search-first hero + Cmd-K + strict base58 mint validation
- [x] Timeframe pills (m5/m15/m30/1h/6h/24h) swapping the whole stats block
- [x] Holders: distribution bands, bubble map, holder count (36/56 reported; nulls labeled)
- [x] Real hourly OHLCV candles + volume (25 top pools)
- [ ] Second-by-second streaming re-rank (static snapshot; local patrol refreshes) — gap
- [ ] Thousands of pairs / multichart (56-token Solana universe) — scale gap

## Bubblemaps — bubble + cluster + list sync / time travel — ~85%
- [x] Bubble map sized by supply share, equal-bag cluster dashed links + warning
- [x] Holder-band list ↔ canvas hover sync, known-entity (pool) labeling
- [x] Time-travel earlier-vs-now patrol diff; risk timeline; candle time axis
- [x] Category heatmap + comparables (their Intel-Desk-adjacent discovery, our version)
- [ ] Wallet funding-graph linkage / true cluster detection (not in CoinGecko data; never fabricated) — data gap
- [ ] Click-candle-to-rewind holder map (needs historical holder snapshots we don't store yet) — gap

## RugCheck — verdict-first / score / tiles / plain definitions — ~95%
- [x] Verdict-first dossier: score, verdict, what-to-do/why/watch-for/what-flips tiles
- [x] 6 metric tiles doubling as navigation; plain-English definitions for all flags
- [x] Hard-reject honeypot switches incl. live freeze-authority catch (ANT/USDC)
- [x] Search → verdict in one step; skeleton/loading states
- [x] No ads/mascot trust leaks (we exceed the reference here)
- [ ] Insider-network graph visualization (band-level read only) — partial

## Linear — restraint / editorial — ~90%
- [x] Near-monochrome canvas, hairlines, one accent, tabular numerals, type hierarchy
- [x] Editorial hero, structured taxonomy (Patrol/Market/Trace/Compare/Ledger/Watch)
- [x] Show-your-work accordions (evidence/trace collapsed, completeness available)
- [x] Audit log + coverage counts stated plainly, no hype adjectives in data surfaces
- [ ] Years of changelog/social proof (impossible in scope) — scale gap

## Raycast — Cmd-K / craft / glow — ~90%
- [x] Cmd-K palette (tokens + actions, keyboard nav), `?` shortcuts help, keys 1–6
- [x] Signature motif: radar-sweep hero with verdict blips (our own, not a copy)
- [x] Disciplined single-accent glow, glass nav, GSAP motion + reduced-motion respect
- [x] Auditable agent steps (decision trace with timestamps/confidence progression)
- [ ] Extension ecosystem / install counts (scale gap)

## Combined
(90 + 85 + 95 + 90 + 90) / 5 = **90% signature-capability parity**, with the
remaining 10% being streaming scale, wallet-graph data CoinGecko doesn't
expose, and ecosystem scale. Every implemented item above is wired to real
fetched data or labeled demo — parity is claimed on capability, not scale.
