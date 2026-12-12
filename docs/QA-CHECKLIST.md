# Rehearsal / QA checklist — Long Tail AI Agents submission

One-shot submission: verify every line before spending the credit.

## Listing requirements
- [x] Working build, not slides/mockup — console, CLI patrol, MCP server all run (`npm start`, `npm run patrol`, `npm run mcp`)
- [x] CoinGecko API is core — discovery, evidence, outcome grading (README endpoint table)
- [x] Solana used — Solana onchain data end-to-end, network `solana`
- [x] Built during hackathon — all code written 2026-12-12, git history shows it
- [x] Public GitHub repo — https://github.com/Heryp0401/sentinel
- [x] Live demo link — https://heryp0401.github.io/sentinel/ (HTTP 200 verified)
- [x] Demo video ≤3 min — docs/demo.mp4, 77s, 1280×720, also at https://heryp0401.github.io/sentinel/demo.mp4
- [x] README: setup steps (<5 commands, zero dependencies)
- [x] README: `.env.example` present, no real key
- [x] README: "How CoinGecko API is used" section with endpoint table
- [x] README: "How Solana is used" section
- [x] README: 2–4 screenshots (4 embedded, docs/screenshots/)
- [x] CoinGecko attribution in UI + README + video cards ("Data provided by CoinGecko")
- [x] Scores/verdicts labeled as Sentinel's own computation, not CoinGecko fields
- [x] No leaked API key — key only in gitignored `.env`; repo grep clean (see QA below)
- [x] Not a reskinned builder-kit recipe — original concept (rug-radar + self-grading ledger), original code
- [x] One project, one track — AI Agents only
- [x] Demo data labeled everywhere; simulated outcomes marked `(demo)`
- [x] Live evidence included — LIVE snapshot 2026-12-12 patrol (9 tokens) as Pages primary feed + README table

## Technical QA (run before submit)
- [x] `npm test` green (score, patrol, goplus, alert, edge suites — malformed payloads, mint validation, backoff/cache)
- [x] Fresh clone in /tmp: `npm test` + `npm run patrol` work with no install
- [x] Pages demo 200 and video 200
- [x] `git ls-files | grep -E '^\.env$'` empty; secret-pattern grep clean
- [x] `PATROL_SECONDS=2 node src/patrol.mjs --watch` ticks and Ctrl+C stops gracefully
- [ ] Submission text pasted from docs/SUBMISSION.md, links clicked through once
- [ ] X build-in-public post: draft only until explicit approval to post

## Known limitations (honest)
- Pages demo is a labeled live snapshot, not continuous live data (continuous patrol needs local run with Analyst key).
- Screenshots/video are rendered cards with real verdict data, not screen recordings; video carries voiceover + captions.
- Demo ledger outcomes are simulated and marked; live accuracy accrues as outcome re-checks grade real verdicts.

## Final elevation (2026-12-12)
- [x] Live cards/dossier: price, mcap/FDV, volume 1h/24h, 1h tape badge, unique traders, price change — all from the same live patrol payload
- [x] Design system: spacing scale, hover elevation, animated risk bars, radar draw-in, trace reveal, modal animation, reduced-motion respected
- [x] 30-second judge path: hero one-liner, How-it-works 3-step strip, verdict glossary tooltips
- [x] Security: mint validation, key server-side only, security headers
- [x] Performance/error handling: TTL cache, backoff retry, stale-labeled fallback, malformed-payload demo fallback
- [x] MCP schemas + example call/response, roadmap, judge FAQ documented
