#!/usr/bin/env python3
"""Regenerate submission cards from docs/data.json (canonical Sentinel v2 dataset).

Cards are rendered data cards, NOT screen captures — labeled as such on every card.
Usage: python3 scripts/make-submission-assets.py [--video-frames DIR]
"""
import json, os, sys
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.join(os.path.dirname(__file__), "..")
DATA = json.load(open(os.path.join(ROOT, "docs/data.json")))
TOKENS = DATA["tokens"]
DEN = DATA["denominators"]
COV = DATA.get("coverage") or {}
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

def safe(s, fallback="token"):
    s = "".join(c if 32 <= ord(c) < 127 else " " for c in str(s or "")).strip()
    return " ".join(s.split()) or fallback

def base(eyebrow, title, sub):
    im = Image.new("RGB", (W, H), BG); d = ImageDraw.Draw(im)
    d.ellipse([-220, -320, 520, 420], fill=(24, 20, 48))
    d.rounded_rectangle([48, 40, W - 48, H - 40], 20, fill=PANEL, outline=LINE, width=1)
    d.text((84, 66), eyebrow.upper(), font=font(15, True), fill=VIO)
    d.text((84, 92), title, font=font(40, True), fill=TXT)
    d.text((84, 142), sub, font=font(18), fill=MUT)
    d.text((84, H - 74), "Rendered data card (not a screen capture) · Data by CoinGecko API · "
           "Verdicts are Sentinel computation · Not financial advice", font=font(13), fill=DIM)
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
    return f"${v/1e9:.2f}B" if v >= 1e9 else f"${v/1e6:.2f}M" if v >= 1e6 else \
           f"${v/1e3:.0f}k" if v >= 1e3 else f"${v:.0f}"

def disp(t):
    sym = safe(t.get("symbol"))
    return sym if sym != "token" else "mint " + t["mint"][:4] + "..." + t["mint"][-4:]

def row(d, x, y, w, t, note=""):
    d.rounded_rectangle([x, y, x + w, y + 52], 10, fill=(22, 23, 25), outline=LINE)
    d.text((x + 16, y + 8), (disp(t) + " / SOL")[:34], font=font(18, True), fill=TXT)
    src = safe(t.get("source") or "patrol").replace("_", " ")
    d.text((x + 16, y + 31), f"{src} · reserve {money(t.get('reserve'))} {note}"[:64],
           font=font(13), fill=MUT)
    pill(d, x + w - 128, y + 11, t["verdict"], t["risk"])

def card01():
    c, u = DEN["console"], DEN["universe"]["n"]
    im, d = base(f"Sentinel v2 · patrol {DATA.get('patrolAt','')[:10]}",
                 f"{u:,} Solana tokens scored.",
                 f"{c['n']} enriched console tokens · {c['CLEAR']} CLEAR / {c['WATCH']} WATCH / "
                 f"{c['AVOID']} AVOID · {c['hard']} hard reject(s)")
    stats = [(f"{u:,}", "scored universe"), (str(c["CLEAR"]), "CLEAR"),
             (str(c["AVOID"]), "AVOID"),
             (str(COV.get("holderDistribution", "—")), "holder distributions")]
    for i, (n, lab) in enumerate(stats):
        x = 84 + i * 278
        d.rounded_rectangle([x, 196, x + 256, 300], 14, fill=(22, 23, 25), outline=LINE)
        d.text((x + 20, 212), n, font=font(46, True), fill=[TXT, GRN, RED, VIO][i])
        d.text((x + 20, 268), lab, font=font(15), fill=MUT)
    d.text((84, 326), "One canonical dataset feeds table, ticker, dossier, ledger and public API — "
           "one risk number per token, everywhere.", font=font(16), fill=MUT)
    safest = sorted(TOKENS, key=lambda t: t["risk"])[:3]
    riskiest = sorted(TOKENS, key=lambda t: -t["risk"])[:3]
    d.text((84, 362), "SAFEST IN CONSOLE", font=font(14, True), fill=GRN)
    d.text((668, 362), "RISKIEST IN CONSOLE", font=font(14, True), fill=RED)
    for i, t in enumerate(safest): row(d, 84, 390 + i * 64, 528, t)
    for i, t in enumerate(riskiest): row(d, 668, 390 + i * 64, 528, t)
    return im

def card02():
    im, d = base("Watch view · alerts · leaderboard · watchlist",
                 "What needs your eyes",
                 "Alerts surface hard rejects and AVOID verdicts · leaderboard ranks the live console")
    d.text((84, 192), "HIGHEST-RISK ALERTS", font=font(14, True), fill=RED)
    avoids = sorted([t for t in TOKENS if t["verdict"] == "AVOID"], key=lambda t: -t["risk"])[:4]
    for i, t in enumerate(avoids):
        top = max(t["flags"], key=lambda f: f["weight"])["code"] if t.get("flags") else ""
        row(d, 84, 220 + i * 64, 680, t, note=f"· top flag {top}")
    d.text((84, 486), "Impersonation, depeg, mcap-sanity and new-pool floors are calibrated flags,",
           font=font(15), fill=MUT)
    d.text((84, 514), "not silent score tweaks — every flag carries a plain-English detail.",
           font=font(15), fill=MUT)
    d.text((800, 192), "LEADERBOARD — SAFEST 5", font=font(14, True), fill=GRN)
    for i, t in enumerate(sorted(TOKENS, key=lambda t: (t["risk"], -t["confidence"]))[:5]):
        y = 220 + i * 64
        d.rounded_rectangle([800, y, 1196, y + 52], 10, fill=(22, 23, 25), outline=LINE)
        d.text((816, y + 14), f"{i+1}  {disp(t)[:18]}", font=font(17, True), fill=TXT)
        pill(d, 1068, y + 11, t["verdict"], t["risk"])
    return im

def card03():
    # Richest-evidence AVOID: holder distribution + flags, ascii symbol preferred.
    cand = [t for t in TOKENS if t["verdict"] == "AVOID" and t.get("dist") and t.get("flags")]
    t = max(cand, key=lambda x: x["risk"]) if cand else max(TOKENS, key=lambda x: x["risk"])
    top10 = f"{t['top10']:.1f}%" if t.get("top10") is not None else "unknown"
    gt = t.get("gt") if t.get("gt") is not None else "unknown"
    im, d = base("Token dossier · verdict-first · evidence",
                 f"{disp(t)[:24]} — {t['verdict']}, risk {t['risk']}",
                 f"Top-10 holders {top10} · GT Score {gt} · reserve {money(t.get('reserve'))} · "
                 f"confidence {round(t['confidence']*100)}% (completeness, not safety)")
    x0, y0, x1, y1 = 84, 220, 640, 470
    d.rounded_rectangle([x0, y0, x1, y1], 14, fill=(22, 23, 25), outline=LINE)
    d.text((x0 + 18, y0 + 14), "RISK BREAKDOWN (0-100 PER AXIS)", font=font(14, True), fill=AMB)
    bd = t.get("breakdown") or {}
    for i, (k, v) in enumerate(list(bd.items())[:6]):
        y = y0 + 52 + i * 32
        d.text((x0 + 18, y), safe(k), font=font(14), fill=MUT)
        bw = (x1 - x0 - 210) * max(0, min(100, v or 0)) / 100
        d.rounded_rectangle([x0 + 150, y + 2, x0 + 150 + max(bw, 4), y + 18], 4,
                            fill=GRN if (v or 0) < 25 else AMB if (v or 0) < 60 else RED)
        d.text((x0 + 158 + bw, y), str(v), font=font(14, True), fill=TXT)
    x0, x1 = 676, 1196
    d.rounded_rectangle([x0, y0, x1, y1], 14, fill=(22, 23, 25), outline=LINE)
    d.text((x0 + 18, y0 + 14), "EXIT SLIPPAGE — MODELLED LOSS", font=font(14, True), fill=VIO)
    slip = t.get("exitSlippage") or {}
    for i, (lab, key) in enumerate([("$100 exit", "k100"), ("$1k exit", "k1k"), ("$10k exit", "k10k")]):
        v = slip.get(key); y = y0 + 58 + i * 44
        d.text((x0 + 18, y), lab, font=font(15), fill=MUT)
        txt = f"{v*100:.1f}% lost" if v is not None else "unknown"
        d.text((x0 + 180, y), txt, font=font(16, True), fill=TXT)
    d.text((x0 + 18, y0 + 200), "Pre-trade simulation in the console models", font=font(14), fill=MUT)
    d.text((x0 + 18, y0 + 224), "entry impact and exit scenarios before you swap.", font=font(14), fill=MUT)
    flags = " · ".join(f"{f['code']} +{f['weight']}" for f in (t.get("flags") or [])[:5])
    d.text((84, 492), ("Flags: " + flags)[:118], font=font(15), fill=MUT)
    d.text((84, 522), "Unknown fields stay labeled unknown — never assumed clean, never invented.",
           font=font(15), fill=MUT)
    d.text((84, 552), f"Mint {t['mint'][:6]}...{t['mint'][-6:]} · source {safe(t.get('source'))} · "
           f"dex {safe(t.get('dex'))}", font=font(15), fill=MUT)
    return im

def card04():
    led, acc = DEN["ledger"], DATA.get("accuracy") or {}
    im, d = base("Decision ledger · self-grading · MCP guardrail",
                 "Sentinel grades its own calls",
                 "Rechecks +1h / +6h / +24h · AVOID correct only if price -30% or liquidity -40%")
    d.rounded_rectangle([84, 196, 640, 420], 14, fill=(22, 23, 25), outline=LINE)
    d.text((108, 216), "REAL PENDING LEDGER", font=font(14, True), fill=AMB)
    d.text((108, 250), f"{led['real']} real · {led['demo']} demo (labeled)", font=font(32, True), fill=TXT)
    d.text((108, 302), f"Graded so far: {acc.get('graded', 0)} — no accuracy % below n=30.",
           font=font(16), fill=MUT)
    d.text((108, 336), "Seeded verdicts keep their original call;", font=font(16), fill=MUT)
    d.text((108, 362), "current risk is shown separately. Drift is", font=font(16), fill=MUT)
    d.text((108, 388), "labeled, never silently rewritten.", font=font(16), fill=MUT)
    d.rounded_rectangle([676, 196, 1196, 420], 14, fill=(22, 23, 25), outline=LINE)
    d.text((700, 216), "MCP — AGENTS ASK BEFORE THEY SWAP", font=font(14, True), fill=VIO)
    for i, t in enumerate(["sentinel_scan       patrol universe + verdicts",
                           "sentinel_verdict    one mint -> grounded verdict",
                           "sentinel_guardrail  allow / warn / block + max size",
                           "sentinel_ledger     graded accuracy + entries"]):
        d.text((700, 256 + i * 36), t, font=font(15, mono=True), fill=TXT)
    d.text((700, 392), "Public API: accuracy.json · ledger.json · verdicts.json", font=font(15), fill=MUT)
    d.text((84, 452), "Vite + TypeScript + GSAP + ECharts console, rebuilt from zero on one canonical dataset.",
           font=font(16), fill=MUT)
    d.text((84, 484), "Asset-class branch: stablecoins / LSTs / tokenized equities are not false hard-rejects;",
           font=font(16), fill=MUT)
    d.text((84, 516), "impostor symbols without the real footprint get IMPERSONATION_RISK instead.",
           font=font(16), fill=MUT)
    return im

def title_card():
    u = DEN["universe"]["n"]
    im, d = base("Superteam x CoinGecko Long Tail · AI Agents track",
                 "SENTINEL", "Autonomous rug-radar agent for Solana — know if it's a rug, before you swap.")
    d.text((84, 300), f"{u:,} tokens scored · CLEAR / WATCH / AVOID with evidence · grades itself in public",
           font=font(22, True), fill=TXT)
    d.text((84, 352), "heryp0401.github.io/sentinel · github.com/Heryp0401/sentinel", font=font(18), fill=VIO)
    return im

def closing_card():
    im, d = base("Sentinel", "Unknown is never safe.",
                 "Missing data floors verdicts · demo data labeled demo · accuracy suppressed below n=30.")
    d.text((84, 300), "Run it:  npm start   ·   npm run patrol:watch   ·   npm run mcp", font=font(22, True), fill=TXT)
    d.text((84, 352), "Data by CoinGecko API. Verdicts are Sentinel computation. Not financial advice.",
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
