# Sentinel Design System

Premium dev-tool grammar (Linear / Vercel / Raycast) for the interface,
Tufte's data-ink principles for the charts. The audience is judges and
traders/agents who read dense data fast: chrome stays sparse, content
stays dense, and every visual choice either carries information or is
removed.

## 1. Typography

- **Stack:** Inter-like system stack (`Inter, -apple-system, "Segoe UI",
  Roboto, …`) — zero webfont payload, native rendering everywhere.
- **Scale:** 1.25 ratio — 12 / 13 / 14 / 15 / 20 / 32, with 36 for the
  single hero statistic. Nothing outside the scale.
- **Headings:** negative tracking (−0.02em to −0.03em), weight 600–650,
  sentence case. No letter-spaced all-caps display type.
- **Data rows:** 13px dense rows; numbers use `tabular-nums` so columns
  align and values don't jitter when they update.
- **Mono:** mint addresses, endpoint names, keyboard hints, evidence
  sources (`ui-monospace / SF Mono / JetBrains Mono`).

## 2. Color

- **Near-monochrome canvas:** `#0a0a0b` background, `#111113` panels.
  Hierarchy comes from opacity (92% / 55% / 38% white) and weight,
  not from more hues.
- **Hairlines, not shadows:** `1px rgba(255,255,255,.08)` borders.
  The only shadows in the product are under true overlays (modal,
  tooltip, palette), where elevation is real.
- **One accent:** violet `#8b5cf6`, used for the primary action, focus
  rings, links' underline offset state, and the trace's active node.
- **Semantic color only:** green/amber/red appear exclusively for
  CLEAR/WATCH/AVOID and signed values. If it's colored, it means
  something. Decorative gradients were removed.

## 3. Motion

| Kind | Duration | Curve |
|---|---|---|
| Micro (hover, press) | 150ms | `cubic-bezier(.25,.1,.25,1)` |
| Layout (cards in, bars) | 200ms | same |
| Modal / palette | 240ms | spring `cubic-bezier(.34,1.56,.64,1)` |
| List stagger | 40ms per card | capped at 320ms |

- Skeleton shimmer while the patrol loads; content never pops in
  without a placeholder of the same shape.
- `prefers-reduced-motion` disables all animation and transitions.

## 4. Dataviz integrity (Tufte)

- **Data-ink maximized:** 4px risk bars, hairline gridlines, no 3D,
  no chart borders, no decorative fills. Radar fill is 27% alpha so
  the shape reads without shouting.
- **Direct labels over legends:** donut segments are labeled inline
  with counts and percentages; histogram bins carry their counts;
  slippage points are labeled at the point; bubble labels sit on or
  beside their bubbles with leader lines. Legends remain only where
  direct labeling would collide (comparison overlay, verdict bands).
- **Honest axes:** risk histogram bins are uniform 0–100 with the
  CLEAR/WATCH/AVOID thresholds at their true positions; the slippage
  curve is the actual constant-product model, labeled as a model;
  outcome bars are diverging around a true zero line.
- **Colorblind-safe:** verdicts are never color alone — every badge
  carries an icon and text (`✓ CLEAR`, `! WATCH`, `✕ AVOID`), tape
  badges carry ▲/▼/◆ plus buy/sell counts, and signed values carry
  +/−. The palette separates by lightness as well as hue.
- **Unknown is shown, not hidden:** missing evidence renders as `—`
  or an explicit "unknown" note. A chart with no data says so in
  words instead of drawing an empty axis.

## 5. Density & reading order

Inverted pyramid: verdict and accuracy first (hero stats), then
market context, then the agent's reasoning (trace), then the feed,
then comparison, then the ledger. Within a card: name → verdict →
risk → evidence grid → flags. Chrome (headers, buttons, badges) is
small and quiet; the data is the loudest thing on the page.

## 6. Cmd-K command palette

Keyboard-first, Raycast-style: `⌘K` / `Ctrl-K` opens a palette that
searches every token (by name, symbol, verdict) and every action
(run patrol, replay trace, jump to section). Arrow keys navigate,
Enter runs, Esc closes. A visible `Search ⌘K` button keeps it
discoverable for mouse users and judges who don't know the shortcut.

## References

- Linear design system & changelog (density, hairlines, motion).
- Vercel Geist (monochrome canvas, type scale, focus states).
- Raycast (command palette grammar, keyboard-first actions).
- Edward Tufte, *The Visual Display of Quantitative Information*
  (data-ink ratio, chartjunk, direct labeling).
- Bubblemaps (holder-cluster visualization conventions).
