#!/usr/bin/env python3
"""Sentinel world-class motion-graphics demo (not a slideshow).
Real data from docs/data.json. Pillow frames -> ffmpeg pipe, 1280x720 30fps.
Scenes: radar sweep / ticker+count-up / patrol table / dossier reveal /
verdict flips / self-grading ledger / MCP guardrail / end card.
"""
import json, math, random, subprocess, sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
D = json.load(open(ROOT/"docs/data.json"))
TOK = D["tokens"]; DEN = D["denominators"]; COV = D["coverage"]; ACC = D["accuracy"]
W,H,FPS,DUR = 1280,720,30,68.0
BG=(5,8,7); PANEL=(10,15,13); LINE=(38,52,46); TXT=(232,242,238); MUT=(139,158,149)
MINT=(61,255,176); AMBER=(255,190,72); CORAL=(255,92,92); BLUE=(96,200,255)
VC={"CLEAR":MINT,"WATCH":AMBER,"AVOID":CORAL}
FD="/usr/share/fonts/truetype/"
def F(name,size):
    p={"b":FD+"noto/NotoSans-Bold.ttf","r":FD+"noto/NotoSans-Regular.ttf",
       "m":FD+"noto/NotoSansMono-Regular.ttf","mb":FD+"noto/NotoSansMono-Bold.ttf"}[name]
    try: return ImageFont.truetype(p,size)
    except: return ImageFont.truetype(FD+"dejavu/DejaVuSans-Bold.ttf",size)
random.seed(7)
def clamp(x,a=0,b=1): return max(a,min(b,x))
def ease(x): x=clamp(x); return 1-(1-x)**3
def easeio(x): x=clamp(x); return x*x*(3-2*x)
def lerp(a,b,x): return a+(b-a)*x
def money(v):
    if v is None: return "—"
    if abs(v)>=1e9: return f"${v/1e9:.2f}B"
    if abs(v)>=1e6: return f"${v/1e6:.2f}M"
    if abs(v)>=1e3: return f"${v/1e3:.1f}K"
    return f"${v:.2f}"
def price(v):
    if not v: return "—"
    return f"${v:.4f}" if v<1 else f"${v:,.2f}"
def rr(d,box,r,fill=None,outline=None,width=1):
    box=list(box); box[2]=max(box[2],box[0]+2); box[3]=max(box[3],box[1]+2)
    if box[2]-box[0]<14 or box[3]-box[1]<14:
        d.rectangle(box,fill=fill,outline=outline,width=width); return
    d.rounded_rectangle(box,radius=max(0,int(min(r,(box[2]-box[0])/2-1,(box[3]-box[1])/2-1))),fill=fill,outline=outline,width=width)
def text(d,xy,s,font,fill=TXT,anchor="la",spacing=4):
    d.text(xy,s,font=font,fill=fill,anchor=anchor,spacing=spacing)
def tw(d,s,font): return d.textlength(s,font=font)
def pill(d,x,y,label,color,alpha=1):
    f=F("mb",15); w=tw(d,label,f)+26
    rr(d,[x,y,x+w,y+30],15,fill=tuple(int(c*.16) for c in color),outline=color)
    text(d,(x+w/2,y+15),label,f,color,"mm"); return w
def header(d,t,kicker,title):
    a=ease(t/.7)
    text(d,(64,44),kicker,F("mb",14),MINT)
    text(d,(64,68),title,F("b",40),TXT)
    d.line([64,124,64+220*a,124],fill=MINT,width=3)
    text(d,(1216,48),"SENTINEL",F("mb",15),MUT,"ra")
    text(d,(1216,72),"Data by CoinGecko API",F("m",12),MUT,"ra")
def caption(d,s):
    f=F("b",21); w=min(1120,tw(d,s,f)+44)
    rr(d,[(W-w)/2,648,(W+w)/2,696],12,fill=(0,0,0),outline=LINE)
    text(d,(W/2,672),s,f,TXT,"mm")
def bg_grid(img):
    d=ImageDraw.Draw(img,"RGBA")
    for x in range(0,W,64): d.line([x,0,x,H],fill=(13,20,17))
    for y in range(0,H,64): d.line([0,y,W,y],fill=(13,20,17))
    # vignette glow top-left
    glow=Image.new("RGBA",(W,H),(0,0,0,0)); gd=ImageDraw.Draw(glow)
    gd.ellipse([-350,-350,550,450],fill=(61,255,176,26))
    img.alpha_composite(glow.filter(ImageFilter.GaussianBlur(90)))
    return img
_BASE=None
def base():
    global _BASE
    if _BASE is None: _BASE=bg_grid(Image.new('RGBA',(W,H),BG+(255,)))
    return _BASE.copy()

# ---------- Scene 1: radar ----------
blips=[]
for i,tok in enumerate(TOK[:400]):
    ang=random.uniform(0,2*math.pi); rad=math.sqrt(random.random())*.94
    blips.append((ang,rad,tok))
def scene_radar(t):
    img=base(); d=ImageDraw.Draw(img,"RGBA")
    cx,cy,R=880,360,285
    for r in (.25,.5,.75,1.0):
        d.ellipse([cx-R*r,cy-R*r,cx+R*r,cy+R*r],outline=(24,72,52),width=1)
    for k in range(12):
        a=k*math.pi/6; d.line([cx,cy,cx+R*math.cos(a),cy+R*math.sin(a)],fill=(18,52,38))
    sweep=(t*0.9)%(2*math.pi)
    for i in range(34):
        a=sweep-i*0.028; al=int(52*(1-i/34))
        d.line([cx,cy,cx+R*math.cos(a),cy+R*math.sin(a)],fill=(int(5+al*.22),int(8+al*1.4),int(7+al*.85)),width=2)
    for ang,rad,tok in blips:
        diff=(sweep-ang)%(2*math.pi); glow=max(0,1-diff/1.6)
        x,y=cx+R*rad*math.cos(ang),cy+R*rad*math.sin(ang)
        c=VC[tok["verdict"]]; s=2+3*glow
        if glow>.7: d.ellipse([x-s*1.8,y-s*1.8,x+s*1.8,y+s*1.8],fill=tuple(int(v*.28) for v in c))
        d.ellipse([x-s/2,y-s/2,x+s/2,y+s/2],fill=tuple(int(v*(.35+.65*glow)) for v in c))
    d.ellipse([cx-5,cy-5,cx+5,cy+5],fill=MINT)
    a=ease(t/1.1); x=lerp(-40,64,a)
    text(d,(x,150),"SENTINEL",F("mb",17),MINT)
    text(d,(x,190),"Know if it's\na rug.",F("b",72),TXT,spacing=2)
    text(d,(x,356),"Before you swap.",F("b",72),MINT)
    text(d,(x,452),"Autonomous rug-radar agent patrolling\nSolana's long tail — verdict first, evidence always.",F("r",21),MUT,spacing=6)
    pill(d,x,540,"LIVE PATROL  ·  SOLANA",MINT)
    caption(d,"Sentinel patrols Solana's long tail — know if it's a rug, before you swap.")
    return img

# ---------- Scene 2: ticker + count-up ----------
ticker=sorted(TOK,key=lambda x:-(x.get("vol24") or 0))[:28]
def scene_ticker(t):
    img=base(); d=ImageDraw.Draw(img,"RGBA")
    header(d,t,"01 · THE PATROL","Every pool. Every verdict.")
    # ticker band
    rr(d,[0,150,W,214],0,fill=(8,13,11,255)); d.line([0,150,W,150],fill=LINE); d.line([0,214,W,214],fill=LINE)
    items=[]
    for tok in ticker:
        items.append([(f"{tok['symbol']}  ",TXT),(f"{tok['verdict']} {tok['risk']}   ",VC[tok["verdict"]]),
                     (f"{price(tok.get('price'))}   ",MUT)])
    flat=[x for it in items for x in it]; f=F("mb",19)
    total=sum(tw(d,s,f) for s,_ in flat); off=-((t*150)%total)
    for rep in range(2):
        x=off+rep*total
        for s,c in flat:
            if -300<x<W: text(d,(x,182),s,f,c,"lm")
            x+=tw(d,s,f)
    stats=[(DEN["universe"]["n"],"tokens scored\nthis patrol",TXT),
           (DEN["console"]["n"],"enriched tokens\nbrowsable",BLUE),
           (DEN["console"]["CLEAR"],"CLEAR",MINT),(DEN["console"]["WATCH"],"WATCH",AMBER),
           (DEN["console"]["AVOID"],"AVOID",CORAL)]
    for i,(val,label,c) in enumerate(stats):
        p=ease((t-.5-i*.22)/1.0); x=64+i*238; y=lerp(330,286,p)
        rr(d,[x,y,x+214,y+190],16,fill=PANEL+(255,),outline=LINE)
        d.line([x+22,y+28,x+22+54*p,y+28],fill=c,width=4)
        shown=int(val*ease((t-.5-i*.22)/1.5))
        text(d,(x+22,y+52),f"{shown:,}",F("b",52),c)
        text(d,(x+22,y+122),label,F("r",17),MUT,spacing=4)
    text(d,(64,540),f"Coverage: token info {COV['tokenInfo']}/{COV['tokens']}  ·  holders {COV['holderDistribution']}  ·  "
                     f"GT score {COV['gtScore']}  ·  authorities {COV['authoritiesChecked']}  ·  real candles {COV['ohlcvCandles']} pools",
         F("m",16),MUT)
    caption(d,"One patrol scores over a thousand tokens — four hundred enriched, browsable, verdict-first.")
    return img

# ---------- Scene 3: patrol table ----------
rows=sorted(TOK,key=lambda x:-(x.get("reserve") or 0))[:11]
def scene_table(t):
    img=base(); d=ImageDraw.Draw(img,"RGBA")
    header(d,t,"02 · PATROL FEED","Ranked by real exit liquidity")
    cols=[("TOKEN",84),("VERDICT",360),("RISK",520),("CONFIDENCE",620),("LIQUIDITY",810),("24H VOL",970),("TOP-10",1110)]
    rr(d,[64,152,1216,600],16,fill=PANEL+(255,),outline=LINE)
    for label,x in cols: text(d,(x,176),label,F("mb",13),MUT)
    d.line([84,200,1196,200],fill=LINE)
    for i,tok in enumerate(rows):
        p=ease((t-.3-i*.13)/.7); y=214+i*35; xoff=lerp(46,0,p)
        if i%2==0: rr(d,[78,y-4,1202,y+28],7,fill=(13,20,17))
        d.ellipse([84+xoff,y+4,104+xoff,y+24],fill=VC[tok["verdict"]])
        text(d,(116+xoff,y+14),str(tok["symbol"])[:16],F("b",18),TXT,"lm")
        pill(d,360+xoff,y-1,tok["verdict"],VC[tok["verdict"]])
        # risk bar
        rr(d,[520+xoff,y+7,600+xoff,y+19],6,fill=(30,42,37))
        rr(d,[520+xoff,y+7,520+xoff+80*tok["risk"]/100*p,y+19],6,fill=VC[tok["verdict"]])
        text(d,(620+xoff,y+14),f"{int(tok['confidence']*100*p)}%",F("m",16),MUT,"lm")
        text(d,(810+xoff,y+14),money(tok.get("reserve")),F("m",16),TXT,"lm")
        text(d,(970+xoff,y+14),money(tok.get("vol24")),F("m",16),MUT,"lm")
        text(d,(1110+xoff,y+14),f"{tok['top10']:.1f}%" if tok.get("top10") is not None else "—",F("m",16),MUT,"lm")
    caption(d,"The patrol feed ranks by exit liquidity — one risk number per token, everywhere.")
    # slow zoom/pan
    z=1+0.035*easeio(t/10); nw,nh=int(W*z),int(H*z)
    big=img.resize((nw,nh),Image.LANCZOS)
    return big.crop(((nw-W)//2,(nh-H)//2,(nw-W)//2+W,(nh-H)//2+H))

# ---------- Scene 4: dossier ----------
def pick(v,rev=False):
    ts=[x for x in TOK if x["verdict"]==v and x.get("ohlcv")]
    return sorted(ts,key=lambda x:x["risk"],reverse=rev)[0]
hero_tok=pick("WATCH")
def scene_dossier(t):
    img=base(); d=ImageDraw.Draw(img,"RGBA"); tok=hero_tok
    header(d,t,"03 · DOSSIER","Verdict first. Evidence always.")
    p=ease(t/.9); x=lerp(-560,64,p)
    rr(d,[x,152,x+500,600],18,fill=PANEL+(255,),outline=VC[tok["verdict"]],width=2)
    text(d,(x+32,196),str(tok["symbol"]),F("b",46),TXT)
    text(d,(x+32,252),f"{tok.get('pair','')}  ·  {tok.get('dex','')}",F("m",16),MUT)
    pill(d,x+32,292,f"{tok['verdict']}  ·  RISK {tok['risk']}",VC[tok["verdict"]])
    tiles=[("PRICE",price(tok.get("price"))),("LIQUIDITY",money(tok.get("reserve"))),
           ("MARKET CAP",money(tok.get("mcap"))),("CONFIDENCE",f"{int(tok['confidence']*100)}%"),
           ("GT SCORE",f"{tok['gt']:.1f}" if tok.get("gt") else "—"),
           ("HOLDERS",f"{tok['holders']:,}" if tok.get("holders") else "—")]
    for i,(k,v) in enumerate(tiles):
        tx,ty=x+32+(i%3)*152,348+(i//3)*92
        rr(d,[tx,ty,tx+140,ty+78],12,fill=(16,24,20),outline=LINE)
        text(d,(tx+14,ty+14),k,F("mb",11),MUT); text(d,(tx+14,ty+36),v,F("b",21),TXT)
    text(d,(x+32,548),"Confidence = data completeness, not safety.",F("r",15),MUT)
    # candles draw-in
    cx0,cy0,cx1,cy1=610,170,1216,420
    rr(d,[cx0,cy0,cx1,cy1],16,fill=PANEL+(255,),outline=LINE)
    text(d,(cx0+24,cy0+22),"REAL OHLCV CANDLES",F("mb",13),MUT)
    ohlc=tok["ohlcv"][-24:]; lo=min(c[3] for c in ohlc); hi=max(c[2] for c in ohlc); rng=(hi-lo) or 1
    n=int(len(ohlc)*ease((t-.6)/2.2))
    cw=(cx1-cx0-60)/len(ohlc)
    for i,c in enumerate(ohlc[:n]):
        _,o,hh,ll,cl,_v=c; x0=cx0+30+i*cw
        def Y(v): return cy1-34-(v-lo)/rng*(cy1-cy0-90)
        col=MINT if cl>=o else CORAL
        d.line([x0+cw/2,Y(hh),x0+cw/2,Y(ll)],fill=col,width=2)
        d.rectangle([x0+2,min(Y(o),Y(cl)),x0+cw-2,max(Y(o),Y(cl))+2],fill=col)
    # flags stagger
    fy=448
    for i,fl in enumerate(tok["flags"][:3]):
        p2=ease((t-2.2-i*.45)/.6); fx=lerp(90,0,p2)
        rr(d,[610+fx,fy+i*52,1216+fx,fy+42+i*52],10,fill=(34,27,12),outline=(120,92,40))
        text(d,(632+fx,fy+21+i*52),f"⚠ {fl['code']}  +{fl['weight']}",F("mb",15),AMBER,"lm")
        text(d,(900+fx,fy+21+i*52),str(fl["detail"])[:44],F("r",14),MUT,"lm")
    caption(d,"Open any token: verdict, candles, holders and plain-English flags — traceable evidence.")
    return img

# ---------- Scene 5: verdict flips ----------
def scene_flips(t):
    img=base(); d=ImageDraw.Draw(img,"RGBA")
    header(d,t,"04 · CALIBRATION","Asset-aware. Impostor-proof.")
    examples=[]
    for sym in ["PYUSD","EURC","mSOL","ZEC"]:
        m=[x for x in TOK if x["symbol"]==sym]
        if m: examples.append(m[0])
    examples += [pick("AVOID",True)]
    hard=[x for x in TOK if x["hardRejects"]]
    if hard: examples.append(hard[0])
    for i,tok in enumerate(examples[:6]):
        p=ease((t-.4-i*.55)/.8); flip=math.cos(clamp((t-.4-i*.55)/.8)*math.pi)
        x=64+(i%3)*392; y=190+(i//3)*205; wdt=360*abs(flip) if p<1 else 360
        x0=x+(360-wdt)/2
        rr(d,[x0,y,x0+wdt,y+170],16,fill=PANEL+(255,),outline=VC[tok["verdict"]],width=2)
        if wdt>180:
            text(d,(x+28,y+28),str(tok["symbol"])[:14],F("b",30),TXT)
            pill(d,x+28,y+76,f"{tok['verdict']} {tok['risk']}",VC[tok["verdict"]])
            note=tok.get("assetClass") or (tok["hardRejects"][0] if tok["hardRejects"] else "long-tail risk")
            text(d,(x+28,y+126),str(note)[:34],F("m",14),MUT)
    caption(d,"Stablecoins and liquid staking aren't rugs. Impersonators and hard rejects are caught.")
    return img

# ---------- Scene 6: ledger ----------
def scene_ledger(t):
    img=base(); d=ImageDraw.Draw(img,"RGBA")
    header(d,t,"05 · SELF-GRADING LEDGER","A verdict you cannot audit is marketing.")
    p=ease(t/1.2)
    rr(d,[64,170,760,600],18,fill=PANEL+(255,),outline=LINE)
    text(d,(96,206),"PRE-REGISTERED RULES",F("mb",14),MINT)
    lines=["Rechecks at  +1h  ·  +6h  ·  +24h","",
           "AVOID correct  iff  price ≤ −30%","                   or liquidity ≤ −40%",
           "CLEAR correct  iff  neither happens","WATCH  —  ungraded, by design"]
    for i,s in enumerate(lines):
        pp=ease((t-.5-i*.28)/.6)
        text(d,(96+lerp(30,0,pp),252+i*46),s,F("m",21),TXT if i else MUT)
    # timeline
    y=560; d.line([96,y,700,y],fill=LINE,width=3)
    for i,lab in enumerate(["seed","+1h","+6h","+24h"]):
        x=110+i*190; on=ease((t-1-i*.7)/.5)
        d.ellipse([x-10,y-10,x+10,y+10],fill=MINT if on>.5 else MUT)
        text(d,(x,y+24),lab,F("mb",14),TXT,"ma")
    rr(d,[800,170,1216,600],18,fill=PANEL+(255,),outline=MINT,width=2)
    text(d,(1008,230),f"{int(ACC['realPending']*p):,}",F("b",84),MINT,"ma")
    text(d,(1008,330),"real pending entries",F("r",20),MUT,"ma")
    text(d,(1008,410),"0 graded yet",F("b",34),TXT,"ma")
    text(d,(1008,470),"Accuracy % suppressed\nbelow n = 30 —\nnever inflated.",F("r",19),MUT,"ma",spacing=6)
    caption(d,"Four hundred real calls are pre-registered. Accuracy is published only when it means something.")
    return img

# ---------- Scene 7: MCP guardrail ----------
def scene_mcp(t):
    img=base(); d=ImageDraw.Draw(img,"RGBA")
    header(d,t,"06 · AGENT GUARDRAIL","Other agents ask Sentinel first.")
    rr(d,[64,170,1216,600],18,fill=(7,11,9,255),outline=LINE)
    text(d,(96,200),"●  ●  ●     sentinel_guardrail — MCP",F("m",15),MUT)
    d.line([64,232,1216,232],fill=LINE)
    tok=pick("AVOID",True); good=pick("CLEAR")
    lines=[(f"> sentinel_guardrail(mint=\"{str(tok['symbol'])}…\", policy=\"balanced\")",TXT),
           (f"  verdict: {tok['verdict']}   risk: {tok['risk']}   decision: BLOCK",CORAL),
           (f"  reasons: {', '.join(f['code'] for f in tok['flags'][:3])}",MUT),
           ("  max_position_usd: 0   evidence: hashed ✓",MUT),("",MUT),
           (f"> sentinel_guardrail(mint=\"{str(good['symbol'])}…\", policy=\"balanced\")",TXT),
           (f"  verdict: {good['verdict']}   risk: {good['risk']}   decision: ALLOW",MINT),
           ("  max_position_usd: sized by exit depth   evidence: hashed ✓",MUT)]
    for i,(s,c) in enumerate(lines):
        chars=int(len(s)*clamp((t-.5-i*.75)/.7))
        text(d,(96,272+i*40),s[:chars],F("m",20),c)
        if i==int((t-.5)/.75) and int(t*2)%2==0:
            text(d,(96+tw(d,s[:chars],F("m",20))+4,272+i*40),"▌",F("m",20),MINT)
    caption(d,"Via MCP, trading agents get allow, warn or block — with reasons and position sizing.")
    return img

# ---------- Scene 8: end card ----------
def scene_end(t):
    img=scene_radar(min(t,8))
    d=ImageDraw.Draw(img,"RGBA")
    a=int(205*ease(t/1.2)); d.rectangle([0,0,W,H],fill=(5,8,7,a))
    p=ease((t-.5)/1.0); y=lerp(300,238,p)
    text(d,(W/2,y),"SENTINEL",F("b",88),TXT,"ma")
    text(d,(W/2,y+104),"Know if it's a rug. Before you swap.",F("b",30),MINT,"ma")
    text(d,(W/2,y+172),"heryp0401.github.io/sentinel",F("mb",22),TXT,"ma")
    text(d,(W/2,y+214),"github.com/Heryp0401/sentinel  ·  Data by CoinGecko API",F("m",17),MUT,"ma")
    text(d,(W/2,y+262),"Verdicts are Sentinel computation. Not financial advice.",F("r",15),MUT,"ma")
    caption(d,"Sentinel. Know if it's a rug — before you swap.")
    return img

SCENES=[(0,10,scene_radar),(10,20,scene_ticker),(20,30,scene_table),(30,44,scene_dossier),
        (44,52,scene_flips),(52,59,scene_ledger),(59,64,scene_mcp),(64,68,scene_end)]
def frame(t):
    for i,(a,b,fn) in enumerate(SCENES):
        if a<=t<b:
            img=fn(t-a)
            if i+1<len(SCENES) and t>b-0.45:  # crossfade
                nxt=SCENES[i+1][2](0)
                img=Image.blend(img.convert("RGB"),nxt.convert("RGB"),easeio((t-(b-0.45))/0.45)).convert("RGBA")
            return img.convert("RGB")
    return scene_end(4).convert("RGB")

if __name__=="__main__":
    out=ROOT/"docs/demo.mp4"; vo=ROOT/"docs/voiceover.mp3"
    if "--frames" in sys.argv:
        for tt in [2,6,14,24,36,47,55,61,66]:
            frame(tt).save(f"/tmp/sentinel-frame-{tt}.png")
        print("frames done"); sys.exit()
    cmd=["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{W}x{H}","-r",str(FPS),
         "-i","-","-i",str(vo),"-filter_complex",
         "[1:a]adelay=800|800,apad,afade=t=out:st=65:d=2.5[a]",
         "-map","0:v","-map","[a]","-t",str(DUR),"-c:v","libx264","-pix_fmt","yuv420p",
         "-crf","18","-preset","veryfast","-c:a","aac","-b:a","160k","-movflags","+faststart",str(out)]
    proc=subprocess.Popen(cmd,stdin=subprocess.PIPE)
    total=int(DUR*FPS)
    for i in range(total):
        proc.stdin.write(frame(i/FPS).tobytes())
        if i%300==0: print(f"{i}/{total}",flush=True)
    proc.stdin.close(); proc.wait()
    print("done",out,proc.returncode)
