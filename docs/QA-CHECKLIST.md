# Rehearsal / QA checklist — Long Tail AI Agents submission

One-shot submission: verify every line before spending the credit.

## Listing requirements
- [x] Working build, not slides/mockup — console, CLI patrol, MCP server all run (`npm start`, `npm run patrol`, `npm run mcp`)
- [x] CoinGecko API is core — discovery, evidence, outcome grading (README endpoint table)
- [x] Solana used — Solana onchain data end-to-end, network `solana`
- [x] Built during hackathon — all code written 2026-12-12, git history shows it
- [x] Public GitHub repo — https://github.com/Heryp0401/sentinel
- [x] Live demo link — https://heryp0401.github.io/sentinel/ (HTTP 200 verified)
- [x] Demo video ≤3 min — docs/demo.mp4 regenerated for champion rebuild: ffprobe 66.000s, h264 1280×720 + aac (existing voiceover.mp3, 56.68s), 1,387,612 bytes; published copy updates on next push to https://heryp0401.github.io/sentinel/demo.mp4
- [x] README: setup steps (<5 commands, zero npm dependencies; GSAP vendored 73,357 bytes in public/ + docs/, no CDN)
- [x] README: `.env.example` present, no real key
- [x] README: "How CoinGecko API is used" section with endpoint table
- [x] README: "How Solana is used" section
- [x] README: 2–4 screenshots (4 embedded, docs/screenshots/: 01-hero, 02-watch-view, 03-dossier-avoid, 04-ledger-mcp — all 1280×720, regenerated with Pillow from docs/snapshot.json via scripts/make-submission-assets.py, labeled rendered cards)
- [x] CoinGecko attribution in UI + README + video cards ("Data provided by CoinGecko")
- [x] Scores/verdicts labeled as Sentinel's own computation, not CoinGecko fields
- [x] No leaked API key — key only in gitignored `.env`; repo grep clean (see QA below)
- [x] Not a reskinned builder-kit recipe — original concept (rug-radar + self-grading ledger), original code
- [x] One project, one track — AI Agents only
- [x] Demo data labeled everywhere; simulated outcomes marked `(demo)`
- [x] Live evidence included — LIVE snapshot 2026-12-12 patrol, 39 tokens (19 trending + 20 new pools, deduped by mint; 0 CLEAR / 35 WATCH / 4 AVOID, 0 live hard-rejects — verified by counting docs/snapshot.json) as Pages primary feed + README table

## Technical QA (run before submit)
- [x] `npm test` green — re-run 2026-12-12 after champion rebuild (alert/edge/goplus/patrol/score/breakdown suites all OK, exit 0)
- [x] Fresh clone in /tmp: `npm test` + `npm run patrol` work with no install
- [x] Pages demo 200 and video 200
- [x] `git ls-files | grep -E '^\.env$'` empty; secret-pattern grep over README/docs/public/scripts clean (re-run 2026-12-12)
- [x] `PATROL_SECONDS=2 node src/patrol.mjs --watch` ticks and Ctrl+C stops gracefully
- [ ] Submission text pasted from docs/SUBMISSION.md, links clicked through once
- [ ] X build-in-public post: draft only until explicit approval to post

## Known limitations (honest)
- Pages demo is a labeled live snapshot (39 tokens, 2026-12-12), not continuous live data (continuous patrol needs local run with Analyst key); static build cannot scan arbitrary mints — valid base58 mints outside the universe get an explanation + local/MCP commands, never an invented verdict.
- Only 9/39 live tokens have rich holder/authority evidence (confidence 1.0); 30 are pool-field scores at 0.45–0.55 with INSUFFICIENT_DATA. LP lock/burn unverified on all 39 — a major reason 0 tokens cleared. No live hard-rejects; hard-reject behaviour shown on labeled demo fixtures.
- Dossier price path is derived from window % changes (labeled "Derived, not candles"), not tick/candle history. Insider/cluster = holder bands + bundle flags only, no wallet funding-graph. Time-travel only for the 9 twice-observed mints.
- Screenshots/video are rendered Pillow data cards from docs/snapshot.json, not screen recordings; video reuses the existing voiceover.mp3 under new cards (voiceover predates the 39-token rebuild — card text carries the current numbers; re-record if narration must match exactly). Katakana パンチ transliterated "Punch (JP)" on cards.
- Demo ledger outcomes are simulated and marked; live accuracy accrues as outcome re-checks grade real verdicts.

## Final elevation (2026-12-12)
- [x] Live cards/dossier: price, mcap/FDV, volume 1h/24h, 1h tape badge, unique traders, price change — all from the same live patrol payload
- [x] Design system: spacing scale, hover elevation, animated risk bars, radar draw-in, trace reveal, modal animation, reduced-motion respected
- [x] 30-second judge path: hero one-liner, How-it-works 3-step strip, verdict glossary tooltips
- [x] Security: mint validation, key server-side only, security headers
- [x] Performance/error handling: TTL cache, backoff retry, stale-labeled fallback, malformed-payload demo fallback
- [x] MCP schemas + example call/response, roadmap, judge FAQ documented

## Champion rebuild sync (2026-12-12)
- [x] 39-token universe everywhere: README live table + judge path, SUBMISSION proof paragraph, DESIGN, screenshot cards, video cards — counts verified against docs/snapshot.json (19 trending + 20 new, 0/35/4, conf 1.0×9 / 0.55×26 / 0.45×4, history ×9)
- [x] Watch view documented (alerts / leaderboard live-only / localStorage watchlist) in README, SUBMISSION, DESIGN, card 02
- [x] Dossier derived chart labeled, liquidity depth, insider/cluster, time-travel documented in README, SUBMISSION honesty notes, DESIGN, card 03
- [x] Mint search base58 (32-byte decode) + static-build unscanned-mint behaviour documented
- [x] GSAP vendored (73,357 B ×2, no CDN) and ECharts skipped (~489 KB, hand-rolled canvas) documented; "zero dependencies" corrected to "zero npm dependencies" in synced docs
- [x] Screenshots regenerated (4 × 1280×720 PNG, Pillow, scripts/make-submission-assets.py); old 02-patrol-feed/03-dossier-hard-reject removed, README captions/links verified present on disk
- [x] Demo video regenerated ≤90s: 66.000s ffprobe-verified, 1280×720 h264+aac, existing voiceover reused
- [ ] Push + verify Pages demo/video/screenshots live (not pushed in this sync — needs approval)
