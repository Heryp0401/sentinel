# Sentinel Design — V2 Visual Identity

Redesigned 2026-12-12 after the owner judged V1 ugly. V1 layered a
Linear-style skin over a card grid; V2 rebuilds the identity from a deep
study of five references, operated live.

## Reference study (what each actually teaches)

| Reference | Pole | Lesson taken |
|---|---|---|
| DexScreener | crypto-native dense terminal | Ranked 44px table rows are the product. Avatar + name/meta, right-aligned tabular numbers, semantic green/red only. Density is credibility. |
| Bubblemaps | signature visualization | One ownable visual (bubble cluster map) carries the brand. Dark canvas, data is the imagery. |
| RugCheck | single-job entry | One job, one field: paste token → verdict. No dashboard tour before value. |
| Linear | maturity | Near-black `#08090A`, white/gray hierarchy, hairline borders at white 8%, one accent used sparingly, white pill CTA, editorial headline, uppercase micro labels, 1120px container, 8px grid. |
| Raycast | maturity + interaction | Cmd-K as signature interaction; glass surfaces; real product UI as imagery, never stock decoration. |

**Synthesis: calm shell, dense data.** Linear/Raycast maturity wraps a
DexScreener-grade terminal. The shell whispers; the table does the work.

## Immature patterns explicitly removed

Multi-hue gradients everywhere, ALL-CAPS display type, emoji/mascot
gamification, competing accent colors, card grids with equal visual
weight, decorative shadows, legend-hunting charts.

## Ownable assets

1. **Signature visualization** — 6-axis risk radar + holder bubble map.
   No competitor pairs both.
2. **Signature interaction** — Cmd-K command palette (search tokens and
   actions, keyboard-first), plus search-first hero field.
3. **Single-job entry** — paste symbol/name/mint → verdict dossier
   (RugCheck pattern), trending chips for zero-typing entry.

## System

- **Canvas** `#08090A`; panels `#101112`–`#1A1B1C`; hairlines
  `rgba(255,255,255,.08)`; hierarchy via white opacity 94/56/38%.
- **One accent** violet `#8B7CFF` (focus, active trace node, slippage
  curve, eyebrow labels). Semantic green `#3FB97F` / amber `#D9A441` /
  red `#E5536B` only for verdicts and signed data. White pill = primary CTA.
- **Type** Inter system stack; hero 64px/1.02/−.04em editorial, left-aligned;
  section 24px; data 13px tabular; uppercase micro labels 11px/.09em;
  mono for mints/endpoints/kbd.
- **Layout** 1120px container, 8px grid, radius 12–20px, sticky glass nav
  (blur+saturate) with section anchors.
- **Patrol = table, not cards.** 44px ranked rows: avatar initials
  (muted monochrome), name/meta, verdict pill (icon+text, never color
  alone), risk bar+number, price, 1h %, liquidity, mcap, top-10, tape,
  GT, confidence. Sortable headers, verdict filter pills.
- **Dossier = right-rail terminal panel** (580px, full height, spring
  slide-in), not a centered modal. Verdict line first, then radar,
  bubble map, exit curve, evidence, why, trace.
- **Market context = bento** (donut / histogram / telemetry), then
  how-it-works, trace, comparison, ledger.
- **Motion** 150ms micro, 200ms layout, spring overlays
  `cubic-bezier(.34,1.4,.64,1)`; `prefers-reduced-motion` respected.
- **Dataviz (Tufte)** direct labels, honest axes, data-ink maximized,
  unknown data shown as `—` with explicit notes, never hidden or invented.
- **Honesty** live vs demo always labeled; scores labeled as Sentinel's
  computation; CoinGecko attribution in footer and dossier.

## Audience

Primary: CoinGecko/Superteam judges (30-second path: hero → search/table
→ dossier → ledger). Secondary: Solana traders and agents (MCP).
Not simplified for non-crypto lay users; depth retained, glossary provided.

## WOW upgrade — app shell, live feel, motion (2026-12-12)

User feedback: comfortable but not wow; no visible animation or live feel;
endless scroll fatigue. Response, keeping the calm-shell/dense-data system:

- **App shell, not a long page**: fixed left rail (Patrol / Market / Trace /
  Compare / Ledger), one active view at a time, keyboard 1–5, hash routing,
  mobile bottom nav. The judge never scrolls through everything.
- **Live feel**: pulsing LIVE/SNAPSHOT pill (honest label), ticking relative
  freshness ("patrolled 12m 4s ago"), next-patrol countdown on the 15-minute
  cadence, scrolling verdict ticker, row flash + stagger on patrol refresh,
  count-up stats.
- **Signature visual**: hero radar-sweep canvas — rotating sweep, verdict-
  colored blips that flare with labels as the sweep passes. One disciplined
  violet accent, ambient glow, glass depth layers.
- **Motion**: hero entrance stagger, view transitions, chart draw-in
  (donut/histogram/radar), dossier spring, hover micro-interactions.
  `prefers-reduced-motion` disables all of it (static radar, instant numbers).
- **Completeness**: demo fixtures now carry full 1h-window fields (labeled
  demo) so no empty cells sit next to rich live rows; live/demo feed toggle
  inside Patrol instead of a second long section.

## Champion rebuild — Watch view, dossier depth, payload discipline (2026-12-12)

- **Sixth view: Watch** (key `6`, alert-count badge on the rail): alerts feed
  (AVOID + hard-rejects, demo tagged), safest/riskiest-5 leaderboard over the
  live universe only, star-to-watchlist persisted in localStorage. Patrol
  table gains source filters (Trending / New pools / ★ Watchlist) over the
  39-token universe (19 trending + 20 new pools, deduped by mint).
- **Dossier depth, honesty-labeled**: derived price path (log, reconstructed
  from m5–h24 window % changes, "Derived, not candles" note in amber),
  liquidity-depth retained-value bars ($100–$50k), insider/cluster read
  (bands + bundle flags, pool share as known entity, no fabricated funding
  graph), time-travel earlier-vs-now for the 9 twice-observed mints with an
  explicit no-history state for the rest.
- **Mint search**: strict base58 validation (decodes to 32 bytes); static
  Pages build explains unscanned mints instead of inventing verdicts.
- **Payload discipline**: ECharts evaluated and skipped (~489 KB); all charts
  hand-rolled canvas. GSAP vendored locally (73 KB, `gsap.min.js` in both
  `public/` and `docs/`, no CDN) for view/chart/star motion;
  `prefers-reduced-motion` disables it. Zero npm dependencies retained.
- **Verdict distribution as design input**: the 39-token snapshot is
  0 CLEAR / 35 WATCH / 4 AVOID, so amber/red carry the patrol view and the
  "why nothing cleared" explanation is part of the interface, not hidden.
