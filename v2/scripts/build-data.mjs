// Sentinel v2 data pipeline: ONE canonical dataset. Every surface (table,
// ticker, dossier, ledger, public API) reads risk/verdict from here only.
// Fixes v1 audit defects: asset-class false positives, non-Solana pool,
// denominator mixing, raw floats.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const snap = JSON.parse(readFileSync(join(root, 'docs/snapshot.json'), 'utf8'));
const universe = JSON.parse(readFileSync(join(root, 'docs/verdicts.json'), 'utf8'));
const accuracy = JSON.parse(readFileSync(join(root, 'docs/accuracy.json'), 'utf8'));
const ledger = JSON.parse(readFileSync(join(root, 'docs/ledger.json'), 'utf8'));

const ASSET = new Map();
for (const s of ['USDC','USDT','EURC','PYUSD','JupUSD','USDG','USDS','DAI']) ASSET.set(s,['stablecoin',8]);
for (const s of ['mSOL','hSOL','xSOL','jitoSOL','bSOL','JitoSOL','INF','LST']) ASSET.set(s,['liquid-staking',14]);
for (const s of ['WETH','ZEC','ORCA','JLP','MPLX','RAY','JUP','BONK','WIF','PYTH','JTO','DRIFT','KMNO']) ASSET.set(s,['established',24]);
for (const s of ['SPCX','SPCXx','AMC','MU','TTWO','AAPLx','TSLAx','NVDAx','GOOGLx','METAx','HOODx','CRCLx']) ASSET.set(s,['tokenized-equity',30]);
const r=(n,d=4)=>n==null||!isFinite(n)?null:+n.toFixed(d);
const band=risk=>risk<15?'CLEAR':risk<45?'WATCH':'AVOID';

function canon(v){
  const e=v.evidence||{}; const asset=ASSET.get(v.symbol);
  let risk=Math.round(v.risk), hard=[...(v.hardRejects||[])], flags=(v.flags||[]).map(f=>({code:f.code,detail:f.detail,weight:f.weight}));
  if(asset){
    // Issuer mint/freeze on stables/LSTs/equities is by design, not a rug
    // signal. Downgrade to a labeled counterparty note, cap risk at class.
    hard=[]; risk=Math.min(risk,asset[1]);
    flags=flags.filter(f=>!['FREEZE_AUTHORITY_LIVE','MINT_AUTHORITY_COMPOUND'].includes(f.code));
    flags.unshift({code:'ASSET_CLASS',detail:`${asset[0]} — issuer authorities are by design; residual risk is counterparty/peg, scored in the ${asset[0]} branch`,weight:0});
  }
  return {mint:v.mint,symbol:v.symbol,name:(v.name||'').replace(/\s*\/.*$/,''),pair:v.name,dex:v.dex,source:v.source,
    verdict:band(risk),risk,confidence:r(Math.min(v.confidence??0.55,0.95),2),hardRejects:hard,assetClass:asset?asset[0]:null,
    flags,breakdown:v.breakdown,exitSlippage:{k100:r(v.exitSlippage?.usd100,6),k1k:r(v.exitSlippage?.usd1000,6),k10k:r(v.exitSlippage?.usd10000,6)},
    price:r(e.priceUsd,10),mcap:r(e.marketCapUsd,0),fdv:r(e.fdvUsd,0),reserve:r(e.reserveUsd,0),vol24:r(e.volume24hUsd,0),vol1:r(e.volume1hUsd,0),
    ch1:r(e.priceChange1hPct,2),ch24:r(e.priceChange24hPct,2),buys24:e.buys24h??null,sells24:e.sells24h??null,
    traders24:e.uniqueTraders24h??null,top10:r(e.top10HolderPct,2),gt:r(e.gtScore,1),holders:e.holderCount??null,
    mintAuth:e.mintAuthority??null,freezeAuth:e.freezeAuthority??null,authKnown:!!e.authoritiesKnown,lp:e.lpStatus||'unknown',
    ageH:r(e.poolAgeHours,2),pool:e.poolAddress||null,img:e.imageUrl||null,dev:e.developerAddress||null,devPct:r(e.developerHoldingPct,2),
    dist:e.holderDistribution?{top10:r(e.holderDistribution.top10,2),b11:r(e.holderDistribution.band11_20??e.holderDistribution.band11_25,2),rest:r(e.holderDistribution.rest,2)}:null,
    ohlcv:(e.ohlcv1h||[]).map(c=>Array.isArray(c)?c.map(x=>r(x,10)):[c.t||c[0],r(c.o,10),r(c.h,10),r(c.l,10),r(c.c,10),r(c.v,0)]),
    tw:e.twitterHandle||null,tg:e.telegramHandle||null,web:(e.websites||[])[0]||null,desc:(e.description||'').slice(0,280)||null,
    trades:e.recentTrades?{n:e.recentTrades.count??e.recentTrades.n??null}:null,at:v.at};
}
const live=snap.live.patrol.verdicts.filter(v=>v.dex!=='pancakeswap-v3-bsc').map(canon);
const byMint=new Map(live.map(t=>[t.mint,t]));
const counts=a=>({n:a.length,CLEAR:a.filter(t=>t.verdict==='CLEAR').length,WATCH:a.filter(t=>t.verdict==='WATCH').length,AVOID:a.filter(t=>t.verdict==='AVOID').length,hard:a.filter(t=>t.hardRejects.length).length});
const data={schema:'sentinel-v2/1',generatedAt:new Date().toISOString(),patrolAt:snap.live.patrol.at,
  attribution:'Data by CoinGecko API; verdicts, scores and accuracy are Sentinel computation. Not financial advice.',
  denominators:{console:counts(live),universe:{n:universe.count,note:'full scored universe in verdicts.json; console browses the enriched tier below'},
    ledger:{real:ledger.entries.filter(e=>e.real).length,demo:ledger.entries.filter(e=>!e.real).length}},
  coverage:snap.live.coverage,tokens:live,
  ledger:ledger.entries.map(e=>{const t=byMint.get(e.mint);return{mint:e.mint,symbol:e.symbol,real:!!e.real,
    // Ledger keeps its original call; current risk shown separately (drift labeled, never silent)
    verdictAtSeed:e.verdict,riskAtSeed:e.risk,currentVerdict:t?.verdict??null,currentRisk:t?.risk??null,
    at:e.at,price:r(e.baselinePriceUsd,10),reserve:r(e.baselineReserveUsd,0),outcomes:e.outcomes||{}}}),
  accuracy:{realPending:accuracy.realPending,graded:accuracy.overall.graded,pct:accuracy.overall.pct,rules:accuracy.rules}};
mkdirSync(join(root,'v2/public'),{recursive:true});
writeFileSync(join(root,'v2/public/data.json'),JSON.stringify(data));
console.log('console',counts(live),'universe',universe.count,'ledger',data.denominators.ledger,
  'assetClass',live.filter(t=>t.assetClass).map(t=>t.symbol+':'+t.risk+'/'+t.verdict).join(' '),
  'bytes',JSON.stringify(data).length);
