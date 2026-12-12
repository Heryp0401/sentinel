#!/usr/bin/env python3
"""Regenerate submission screenshot cards from docs/snapshot.json (real patrol data).

Cards are rendered data cards, NOT screen captures — labeled as such on every card.
Usage: python3 scripts/make-submission-assets.py [--video-frames DIR]
"""
import json, math, os, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), "..")
SNAP = json.load(open(os.path.join(ROOT, "docs/snapshot.json")))
LIVE = SNAP["live"]["patrol"]["verdicts"]
DEMO = SNAP["snap"]["patrol"]["verdicts"]
W, H = 1280, 720
BG, PANEL, LINE = (8, 9, 10), (16, 17, 18), (42, 43, 46)
TXT, MUT, DIM = (240, 240, 242), (168, 170, 176), (110, 112, 118)
VIO, GRN, AMB, RED = (139, 124, 255), (63, 185, 127), (217, 164, 65), (229, 83, 107)
VCOL = {"CLEAR": GRN, "WATCH": AMB, "AVOID": RED}
F = "/usr/share/fonts/truetype/noto/"
def font(sz, bold=False, mono=False):
    p = F + ("NotoSansMono-" + ("Bold" if bold else "Regular") + ".ttf" if mono
             else "NotoSans-" + ("Bold" if bold else "Regular") + ".ttf")
    return ImageFont.truetype(p, sz)

def base(eyebrow, title, sub):
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    d.ellipse([-220, -320, 520, 420], fill=(24, 20, 48))  # violet ambient glow
    d.rounded_rectangle([48, 40, W - 48, H - 40], 20, fill=PANEL, outline=LINE, width=1)
    d.text((84, 66), eyebrow.upper(), font=font(15, True), fill=VIO)
    d.text((84, 92), title, font=font(40, True), fill=TXT)
    d.text((84, 142), sub, font=font(18), fill=MUT)
    d.text((84, H - 74), "Rendered data card (not a screen capture) · Data provided by CoinGecko · "
           "Verdicts are Sentinel's own computation · Not financial advice", font=font(13), fill=DIM)
    return im, d

def pill(d, x, y, verdict, risk=None):
    label = verdict + (f" {risk}" if risk is not None else "")
    w = d.textlength(label, font=font(15, True)) + 26
    c = VCOL[verdict]
    d.rounded_rectangle([x, y, x + w, y + 30], 15, outline=c, width=1,
                        fill=tuple(int(v * .16) for v in c))
    d.text((x + 13, y + 6), label, font=font(15, True), fill=c)
    return w

def money(v):
    if v is None: return "—"
    return f"${v/1e6:.2f}M" if v >= 1e6 else f"${v/1e3:.0f}k" if v >= 1e3 else f"${v:.0f}"

def row(d, x, y, w, v, note=""):
    d.rounded_rectangle([x, y, x + w, y + 52], 10, fill=(22, 23, 25), outline=LINE)
    name = v["name"] if v["name"].isascii() else "Punch (JP) / SOL"  # katakana name, transliterated for card font
    d.text((x + 16, y + 8), name, font=font(18, True), fill=TXT)
    src = "new pool" if v.get("source") == "new_pools" else "trending" if v.get("source") else "demo"
    d.text((x + 16, y + 31), f"{src} · liq {money(v['evidence'].get('reserveUsd'))} {note}",
           font=font(13), fill=MUT)
    pill(d, x + w - 128, y + 11, v["verdict"], v["risk"])

# ---- 01 hero / patrol universe ----
def card01():
    im, d = base("Sentinel · Live snapshot 2026-12-12",
                 "39 Solana tokens judged. 0 cleared.",
                 "19 trending + 20 new pools (deduped by mint) · 0 CLEAR / 35 WATCH / 4 AVOID · no live hard-rejects")
    stats = [("39", "live tokens"), ("35", "WATCH"), ("4", "AVOID"), ("9", "rich holder evidence")]
    for i, (n, lab) in enumerate(stats):
        x = 84 + i * 278
        d.rounded_rectangle([x, 196, x + 256, 300], 14, fill=(22, 23, 25), outline=LINE)
        d.text((x + 20, 212), n, font=font(46, True), fill=[TXT, AMB, RED, VIO][i])
        d.text((x + 20, 268), lab, font=font(15), fill=MUT)
    d.text((84, 326), "Why nothing cleared: LP lock/burn unverified on all 39 · wash / volume-liquidity flags · "
           "30 of 39 scored from pool fields only (unknown ≠ safe).", font=font(16), fill=MUT)
    safest = sorted(LIVE, key=lambda v: v["risk"])[:3]
    riskiest = sorted(LIVE, key=lambda v: -v["risk"])[:3]
    d.text((84, 362), "SAFEST IN UNIVERSE", font=font(14, True), fill=GRN)
    d.text((668, 362), "RISKIEST IN UNIVERSE", font=font(14, True), fill=RED)
    for i, v in enumerate(safest): row(d, 84, 390 + i * 64, 528, v)
    for i, v in enumerate(riskiest): row(d, 668, 390 + i * 64, 528, v)
    return im

# ---- 02 Watch view ----
def card02():
    im, d = base("Watch view · alerts · leaderboard · watchlist",
                 "What needs your eyes",
                 "Alerts = AVOID + hard-rejects (demo labeled) · leaderboard = live universe only · watchlist in localStorage")
    d.text((84, 192), "ALERTS — LIVE AVOID", font=font(14, True), fill=RED)
    avoids = sorted([v for v in LIVE if v["verdict"] == "AVOID"], key=lambda v: -v["risk"])
    for i, v in enumerate(avoids):
        top = max(v["flags"], key=lambda f: f["weight"])["code"] if v["flags"] else ""
        row(d, 84, 220 + i * 64, 680, v, note=f"· top flag {top}")
    d.text((84, 486), "Demo hard-rejects (freeze authority, Token-2022 traps) appear here too, tagged DEMO.",
           font=font(15), fill=MUT)
    d.text((84, 514), "Star any row to watchlist it persists in this browser; nothing leaves the device.",
           font=font(15), fill=MUT)
    d.text((800, 192), "LEADERBOARD — SAFEST 5", font=font(14, True), fill=GRN)
    for i, v in enumerate(sorted(LIVE, key=lambda v: (v["risk"], -v["confidence"]))[:5]):
        y = 220 + i * 64
        d.rounded_rectangle([800, y, 1196, y + 52], 10, fill=(22, 23, 25), outline=LINE)
        d.text((816, y + 14), f"{i+1}  {v['name']}", font=font(17, True), fill=TXT)
        pill(d, 1068, y + 11, v["verdict"], v["risk"])
    return im

# ---- 03 dossier (live AVOID with rich evidence) ----
def card03():
    v = next(x for x in LIVE if x["name"] == "PUNCH / STONK")
    e = v["evidence"]
    im, d = base("Token dossier · trending pool · rich evidence",
                 "PUNCH / STONK — AVOID, risk 47",
                 f"Top-10 holders {e['top10HolderPct']:.1f}% · GT Score {e['gtScore']} · reserve {money(e['reserveUsd'])} · "
                 "time-travel: WATCH 25 -> AVOID 47")
    # derived price path (log), reconstructed from window % changes — labeled derived
    price = e["priceUsd"]; wins = [("h24", "-24h"), ("h6", "-6h"), ("h1", "-1h"),
                                    ("m30", "-30m"), ("m15", "-15m"), ("m5", "-5m")]
    pts = [(lab, price / (1 + e["windows"][k]["priceChangePct"] / 100)) for k, lab in wins] + [("now", price)]
    x0, y0, x1, y1 = 84, 220, 640, 470
    d.rounded_rectangle([x0, y0, x1, y1], 14, fill=(22, 23, 25), outline=LINE)
    d.text((x0 + 18, y0 + 14), "DERIVED PRICE (LOG) — NOT CANDLES", font=font(14, True), fill=AMB)
    d.text((x0 + 18, y0 + 38), "Reconstructed: price / (1 + window % change), m5–h24", font=font(13), fill=MUT)
    vals = [math.log10(p) for _, p in pts]; lo, hi = min(vals), max(vals)
    xy = [(x0 + 40 + i * (x1 - x0 - 80) / (len(pts) - 1),
           y1 - 52 - (val - lo) / ((hi - lo) or 1) * (y1 - y0 - 140)) for i, val in enumerate(vals)]
    d.line(xy, fill=RED, width=3)
    for (lab, _), (x, y) in zip(pts, xy):
        d.ellipse([x - 4, y - 4, x + 4, y + 4], fill=TXT)
        d.text((x - 14, y1 - 36), lab, font=font(13), fill=MUT)
    # liquidity depth: value retained per exit size (constant-product)
    x0, x1 = 676, 1196
    d.rounded_rectangle([x0, y0, x1, y1], 14, fill=(22, 23, 25), outline=LINE)
    d.text((x0 + 18, y0 + 14), "LIQUIDITY DEPTH — VALUE KEPT ON EXIT", font=font(14, True), fill=VIO)
    for i, size in enumerate([100, 500, 1000, 5000, 10000, 50000]):
        keep = 1 - size / (e["reserveUsd"] / 2 + size); y = y0 + 58 + i * 32
        d.text((x0 + 18, y), money(size), font=font(14), fill=MUT)
        bw = (x1 - x0 - 210) * keep
        d.rounded_rectangle([x0 + 92, y + 2, x0 + 92 + max(bw, 4), y + 18], 4,
                            fill=GRN if keep >= .95 else AMB if keep >= .85 else RED)
        d.text((x0 + 100 + bw, y), f"{keep*100:.1f}% kept", font=font(14, True), fill=TXT)
    d.text((84, 492), "Insider/cluster: top-10 59.4% = insider-grade concentration; equal-sized bags linked dashed in bubble map.",
           font=font(15), fill=MUT)
    d.text((84, 522), "Flags: " + " · ".join(f"{f['code']} +{f['weight']}" for f in v["flags"]),
           font=font(15), fill=MUT)
    d.text((84, 552), "Mint search validates base58 (decodes to 32 bytes); static Pages build never invents a verdict "
           "for unscanned mints.", font=font(15), fill=MUT)
    return im

# ---- 04 ledger / MCP ----
def card04():
    im, d = base("Decision ledger · self-grading · MCP",
                 "Sentinel grades its own calls",
                 "Outcomes re-checked +1h / +6h / +24h · AVOID correct only if price -30% or liquidity -40% · WATCH ungraded")
    d.rounded_rectangle([84, 196, 640, 420], 14, fill=(22, 23, 25), outline=LINE)
    d.text((108, 216), "DEMO LEDGER (SIMULATED, LABELED)", font=font(14, True), fill=AMB)
    d.text((108, 250), "4 / 4 graded correct (demo)", font=font(34, True), fill=TXT)
    d.text((108, 302), "CLEAR 2/2 · AVOID 2/2 · WATCH intentionally ungraded", font=font(16), fill=MUT)
    d.text((108, 336), "Live accuracy accrues as the 39 snapshot verdicts", font=font(16), fill=MUT)
    d.text((108, 362), "mature through their outcome windows. Accuracy is", font=font(16), fill=MUT)
    d.text((108, 388), "computed from the ledger — never hardcoded.", font=font(16), fill=MUT)
    d.rounded_rectangle([676, 196, 1196, 420], 14, fill=(22, 23, 25), outline=LINE)
    d.text((700, 216), "MCP — OTHER AGENTS ASK BEFORE THEY SWAP", font=font(14, True), fill=VIO)
    for i, t in enumerate(["sentinel_scan     patrol universe + verdicts",
                           "sentinel_verdict  one mint -> grounded verdict",
                           "sentinel_ledger   graded accuracy + entries"]):
        d.text((700, 262 + i * 40), t, font=font(16, mono=True), fill=TXT)
    d.text((700, 392), "npm run mcp · JSON-RPC 2.0 over stdio", font=font(15), fill=MUT)
    d.text((84, 452), "Zero npm dependencies · GSAP vendored locally (73 KB, no CDN) · charts hand-rolled canvas "
           "(ECharts skipped: ~489 KB payload).", font=font(16), fill=MUT)
    d.text((84, 484), "Demo fixtures (labeled): 3 CLEAR / 2 WATCH / 5 AVOID incl. 3 hard-reject honeypots — "
           "they demonstrate behaviour the live snapshot didn't produce.", font=font(16), fill=MUT)
    d.text((84, 516), "Judge path: Patrol table > dossier > Watch alerts > Trace > Ledger (keys 1–6, Cmd-K).",
           font=font(16), fill=MUT)
    return im

def title_card():
    im, d = base("Superteam × CoinGecko Long Tail · AI Agents track",
                 "SENTINEL", "Autonomous rug-radar agent for Solana — know if it's a rug, before you swap.")
    d.text((84, 300), "39 live tokens judged · CLEAR / WATCH / AVOID with evidence · grades itself in public",
           font=font(22, True), fill=TXT)
    d.text((84, 352), "heryp0401.github.io/sentinel · github.com/Heryp0401/sentinel", font=font(18), fill=VIO)
    return im

def closing_card():
    im, d = base("Sentinel", "Unknown is never safe.",
                 "Missing data floors verdicts at WATCH · derived charts labeled derived · demo data labeled demo.")
    d.text((84, 300), "Run it:  npm start   ·   npm run patrol:watch   ·   npm run mcp", font=font(22, True), fill=TXT)
    d.text((84, 352), "Data provided by CoinGecko. Verdicts are Sentinel's own computation. Not financial advice.",
           font=font(17), fill=MUT)
    return im

if __name__ == "__main__":
    out = os.path.join(ROOT, "docs/screenshots"); os.makedirs(out, exist_ok=True)
    cards = {"01-hero.png": card01(), "02-watch-view.png": card02(),
             "03-dossier-avoid.png": card03(), "04-ledger-mcp.png": card04()}
    for name, im in cards.items():
        im.save(os.path.join(out, name)); print("wrote", name, im.size)
    if "--video-frames" in sys.argv:
        vf = sys.argv[sys.argv.index("--video-frames") + 1]; os.makedirs(vf, exist_ok=True)
        frames = [title_card(), cards["01-hero.png"], cards["02-watch-view.png"],
                  cards["03-dossier-avoid.png"], cards["04-ledger-mcp.png"], closing_card()]
        for i, im in enumerate(frames):
            im.save(os.path.join(vf, f"frame{i}.png")); print("frame", i)
