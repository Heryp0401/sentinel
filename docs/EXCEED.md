# Exceed the references — differentiators they lack

Status 2026-12-12: P0/P1 executed — self-grading automation
(scripts/grade-ledger.mjs + src/grade.mjs), MCP guardrail policy profiles
(src/guardrail.mjs, sentinel_guardrail), public accuracy API
(docs/accuracy.json · ledger.json · verdicts.json), pre-trade simulation
slider in dossier. Remaining: calibration visibility (needs graded
entries), deployer graph view, alert webhooks. Free-only constraint throughout: no paid APIs, no wallet funding, no
staking/volume requirements. Honesty rule throughout: never fabricate data
CoinGecko does not expose (wallet funding graph, sentiment); label demo vs
real everywhere.

References studied: DexScreener (dense terminal), Bubblemaps (holder bubble
map), RugCheck (verdict-first score), Linear (restraint/editorial), Raycast
(Cmd-K craft). Parity today ~90% signature capability (docs/PARITY.md).
Parity is the floor. This document is the ceiling: capabilities none of the
five references offer, where Sentinel can be the reference instead.

## Why these win with judges

Hackathon lens: usefulness, CoinGecko data at work, execution, Solana,
design/demo; track lens: acts reliably on its own, answers grounded in data.
References are tools a human operates. Sentinel's exceed-layer makes it an
agent other agents and traders can trust programmatically — proof, not
claims. That is the gap no reference fills.

---

## 1. Self-grading public ledger (already seeded — deepen it)

**What references lack:** DexScreener/Bubblemaps/RugCheck show a score now;
none publish whether yesterday's score was right. No reference grades itself
in public with pre-registered rules.

**Sentinel today:** 56 real pending entries, baselines, grading rules shown
in UI (+1h/+6h/+24h; AVOID correct iff price ≤−30% or liquidity ≤−40%;
CLEAR iff held; WATCH ungraded); demo accuracy kept separate and labeled.

**Exceed step:** automated recheck job in the refresh pipeline grades matured
entries, appends outcomes immutably, publishes accuracy by verdict, by risk
band, and by flag (which flags actually predict rugs). Add Brier score /
calibration curve once ≥30 graded entries exist; before that show counts
only, never a percentage on tiny n.

**Feasibility (free):** refresh pipeline already fetches prices/reserves;
grading is arithmetic on stored baselines. No new API cost beyond patrol.
**Effort:** S. **Priority:** P0 — this is the credibility moat.
**Risk:** honest accuracy may be <100%; publish anyway, that is the point.

## 2. Agent MCP guardrail — pre-trade safety layer other agents call

**What references lack:** all five are human UIs. None expose a
machine-callable "should my agent swap this?" verdict with evidence.

**Sentinel today:** MCP tools `sentinel_scan`, `sentinel_verdict`,
`sentinel_ledger`; framing as pre-trade safety layer.

**Exceed step:** policy profiles (conservative / balanced / degen) mapping
verdict+risk+confidence+exit-slippage to allow / warn / block with reason
codes; max-position sizing from liquidity depth (e.g. cap trade so modeled
slippage ≤2%); signed verdict payload (timestamp, mint, risk, evidence
hash) so a calling agent can log why it acted; example agent loop in README
(scan → guardrail → swap-or-skip) runnable in demo mode.

**Feasibility (free):** pure logic on existing scoring; no chain writes, no
funds. **Effort:** M. **Priority:** P0 — direct answer to track lens
"acts reliably on its own".
**Risk:** must never auto-execute trades; guardrail advises, agent decides.

## 3. Verdict calibration made visible

**What references lack:** RugCheck/Bubblemaps scores are opaque numbers;
users cannot see what a 44 means, how often 44s rug, or what would flip it.

**Sentinel today:** 6-axis breakdown, confidence = data completeness,
what-flips tiles, calibration explained under the feed.

**Exceed step:** per-token "what flips this verdict" quantified (e.g.
"top-10 43.7%→<25% moves WATCH→CLEAR"), risk-band outcome table from the
ledger (once graded), flag precision table (freeze-authority flag: n, rug
rate), and a calibration strip in Market view. Confidence split into
completeness vs agreement (axes pointing same way).

**Feasibility (free):** arithmetic on existing fields + ledger outcomes.
**Effort:** S–M. **Priority:** P1 (P0 once ledger has graded entries).
**Risk:** small-n statistics — show n everywhere, suppress rates below n=10.

## 4. Cross-token deployer graph (universe-local, honest)

**What references lack:** Bubblemaps maps holders within one token;
RugCheck insiders within one token. None connect the same deployer across
launches to show serial-rug patterns in one view.

**Sentinel today:** deployer reputation within observed universe (shared
`developer_address`, mean risk, AVOID count, siblings), explicitly not
global history.

**Exceed step:** deployer view: every observed launch by that deployer on a
timeline with verdicts/outcomes, sibling-token table, "serial deployer"
badge when ≥3 launches with ≥2 AVOID, and new-launch alert when a known
bad deployer ships again (feeds §6). Grow the universe each patrol so the
graph compounds — the longer Sentinel patrols, the smarter it gets, which
no static reference page can claim.

**Feasibility (free):** `developer_address` already in token info cache;
graph is joins over stored snapshots. Global history would need an indexer —
explicitly out of scope, never implied.
**Effort:** M. **Priority:** P1.
**Risk:** deployer ≠ scammer (launchpads share addresses); label
"observed launches", show evidence, never accuse.

## 5. Pre-trade simulation — "what happens if I buy $X?"

**What references lack:** DexScreener shows price; RugCheck shows risk;
neither simulates *your* trade: entry slippage, exit slippage after a
−30%/−50% move, and whether you can exit at all if liquidity halves.

**Sentinel today:** exit-slippage curve ($100/$1k/$10k constant-product),
liquidity-depth bars.

**Exceed step:** interactive simulator in dossier: amount slider → entry
impact, tokens received, break-even move needed, exit proceeds under
scenarios (flat / −30% / −50% / liquidity −50%), and a plain verdict
("exiting $1,000 costs 16.9% today; if liquidity halves, 31% — position
too big for this pool"). Constant-product math labeled as model, pool-type
caveat (CLMM/DLMM depth differs) shown.

**Feasibility (free):** math on reserve data already fetched.
**Effort:** S. **Priority:** P1 — high judge/demo value, very visual.
**Risk:** model ≠ execution; label clearly, no profit promises.

## 6. Alert webhooks + watchlist triggers

**What references lack:** DexScreener alerts are price alerts inside its
app; none push *risk-change* alerts (verdict flip, freeze authority
appears, liquidity drain, known deployer launches) to your own endpoint.

**Sentinel today:** alerts feed in Watch view, watchlist with localStorage.

**Exceed step:** webhook config (URL + events) fired by the patrol pipeline
on verdict flip / hard-reject / liquidity −40% / deployer relaunch;
Telegram/Discord message formatters already exist (`src/alert.mjs`) — wire
them to the same events; alert history with delivery status in audit log.
Static Pages demo shows config + simulated test payload, labeled; local
patrol mode actually sends.

**Feasibility (free):** outbound POST from local patrol; no paid service.
**Effort:** M. **Priority:** P2.
**Risk:** user-supplied URLs = SSRF surface in any hosted mode; local-only
sending, URL validation, no credentials in payload.

## 7. Public accuracy API

**What references lack:** no reference lets third parties query its track
record. Trust is asserted, never served as data.

**Sentinel today:** ledger in UI + `sentinel_ledger` MCP tool.

**Exceed step:** static JSON endpoints published with the demo
(`/accuracy.json`, `/ledger.json`, `/verdicts.json`) regenerated each
refresh: graded outcomes, accuracy by band/flag, current verdicts with
timestamps and evidence hashes. Other agents/judges can verify without
trusting the UI. Versioned schema documented in README.

**Feasibility (free):** files generated by existing pipeline, hosted on
Pages. **Effort:** S. **Priority:** P1 — cheap, unique, judge-visible.
**Risk:** stale if pipeline stops; embed generated-at + cadence honestly.

---

## Priority order

| # | Differentiator | Effort | Judge impact | Depends on |
|---|----------------|--------|--------------|------------|
| 1 | Self-grading ledger automation | S | Very high | refresh pipeline (exists) |
| 2 | MCP guardrail policy profiles | M | Very high | scoring (exists) |
| 7 | Public accuracy API (static JSON) | S | High | ledger seed (exists) |
| 5 | Pre-trade simulation | S | High | reserve data (exists) |
| 3 | Calibration visibility | S–M | High | graded ledger entries |
| 4 | Deployer graph view | M | Medium-high | token-info cache (exists) |
| 6 | Alert webhooks | M | Medium | patrol events |

Sequence: 1 → 7 → 2 → 5 → 4 → 3 → 6. Each step ships independently,
keeps honesty labels, and never blocks the others.

## Explicitly not pursued (and why)

- Wallet funding-graph cluster detection: not in CoinGecko data; faking it
  breaks grounding. Holder bands + bundle flags only.
- Second-by-second streaming tape on Pages: key cannot live in static
  demo; local patrol is the continuous mode.
- Onchain program / paid SDK: free-only constraint; roadmap after hackathon.
- Sentiment scoring: no free reliable source, easily botted.
- Global deployer history: needs indexer; universe-local only, labeled.

## Definition of "exceed"

Sentinel exceeds the references when a judge can say: "DexScreener shows me
the market, Bubblemaps shows me holders, RugCheck gives me a score — but
Sentinel patrols on its own, tells my agent whether to swap, simulates my
exit, and publishes whether it was right." Every item above serves that
sentence; anything that doesn't is parity work, not exceed work.

## Data scale pull (2026-12-12)
Paginated CoinGecko Analyst: trending 12p, new 12p, top-volume 20p,
megafilter 12p, search 5 queries × 3p, 5 dexes × 5p = 96 calls, 0 failures,
1,125 unique mints (1,124 scored after wrapped-SOL exclusion):
45 CLEAR / 624 WATCH / 455 AVOID. Console tier: top 400; full universe in
verdicts.json. Enrichment: token-info 311/400 console tier, holder
distribution 191, GT 302, authorities 261, OHLCV candles 77 pools,
recent-trades summary 19/20 top pools. Honest scale vs DexScreener:
DexScreener indexes millions of pairs across chains with streaming;
Sentinel's 1,124 is one deep patrol sweep, not an index — depth of
judgment per token, not breadth of listing, is the differentiator.
