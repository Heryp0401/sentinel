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
// Display hygiene: mask profanity/slurs in token names so screenshots and
// the console stay presentable. Mint identity is untouched; only the
// human-readable label is masked, first letter kept for recognizability.
const OFFENSIVE=/\b(fuck\w*|shit\w*|bitch\w*|cunt\w*|nigg\w+|faggot\w*|retard\w*|whore\w*|porn\w*|dick\w*|pussy\w*|cock\w*|bastard\w*|motherfucker\w*)\b/gi;
const clean=s=>typeof s==='string'?s.replace(OFFENSIVE,w=>w[0]+'•'.repeat(Math.max(2,w.length-1))):s;
const band=risk=>risk<15?'CLEAR':risk<45?'WATCH':'AVOID';

// Brand symbols that impostors copy. A token wearing one without the
// reserve/market-cap footprint of the real asset is impersonation risk,
// and must NOT inherit the asset-class risk cap (symbol alone proves nothing).
const BRAND=new Set([...ASSET.keys(),'SOL','BTC','ETH','WBTC','cbBTC','JITOSOL','MSOL','BONK','WIF','POPCAT','MEW','BOME','SLERF','NVIDIA','APPLE','TESLA','OPENAI','TOPENAI','CHATGPT','GOOGLE','MICROSOFT','AMAZON','META','NETFLIX','COINBASE','BINANCE','SOLANA','ETHEREUM','BITCOIN']);
const USD_PEG=new Set(['USDC','USDT','PYUSD','JupUSD','USDG','USDS','DAI']); // EURC pegs to EUR, excluded
function canon(v,symCount){
  const e=v.evidence||{}; let asset=ASSET.get(v.symbol);
  let risk=Math.round(v.risk), hard=[...(v.hardRejects||[])], flags=(v.flags||[]).map(f=>({code:f.code,detail:f.detail,weight:f.weight}));
  const reserve=e.reserveUsd||0,mcap=e.marketCapUsd||0,price=e.priceUsd;
  const footprint=reserve>=500000||mcap>=20000000||(reserve>=100000&&mcap>=3000000);
  if(asset&&!footprint)asset=null; // small pool wearing a big-asset symbol
  const brandHit=BRAND.has(v.symbol)||BRAND.has(String(v.symbol).toUpperCase())||/openai|chatgpt/i.test(v.symbol+' '+(v.name||''));
  if(brandHit&&!asset&&(!footprint||/openai|chatgpt/i.test(v.symbol+' '+(v.name||'')))){ // no legit OPENAI token exists on Solana pools
    flags.unshift({code:'IMPERSONATION_RISK',detail:`Symbol "${v.symbol}" matches a well-known asset but reserve ${Math.round(reserve)} USD / mcap ${Math.round(mcap)} USD do not match its footprint — verify the mint from official channels before trusting this token`,weight:35});
    risk=Math.min(100,Math.max(risk+35,58)); // famous-brand impostor is solidly AVOID with margin, never bare-threshold
  }
  if(asset&&USD_PEG.has(v.symbol)&&price>0){
    const dev=Math.abs(price-1)*100;
    if(dev>1.5){const w=dev>5?30:15;
      flags.unshift({code:'DEPEG_RISK',detail:`USD stablecoin trading at $${price.toFixed(4)} — ${dev.toFixed(2)}% off the $1 peg`,weight:w});
      risk=Math.min(100,Math.max(risk,asset[1]+w));}
  }
  if(symCount>1&&!flags.some(f=>f.code==='IMPERSONATION_RISK')){
    flags.push({code:'DUPLICATE_SYMBOL',detail:`${symCount} tokens in the enriched tier share the symbol "${v.symbol}" — always check the mint, not the ticker`,weight:0});
  }
  // Market-cap sanity: mcap below pool reserve, or astronomically above it,
  // means reported supply/price data is inconsistent — flag, never trust.
  const fdv=e.fdvUsd||0;
  if(mcap>0&&reserve>0&&mcap<reserve){
    flags.push({code:'MCAP_SANITY',detail:`Reported market cap ($${Math.round(mcap).toLocaleString()}) is below pool liquidity ($${Math.round(reserve).toLocaleString()}) — supply or price data is inconsistent; treat mcap-derived ratios as unreliable`,weight:5});
    risk=Math.min(100,risk+5);
  }else if(mcap>0&&reserve>0&&mcap>reserve*2000){
    flags.push({code:'MCAP_SANITY',detail:`Reported market cap is ${Math.round(mcap/reserve).toLocaleString()}× pool liquidity — exit depth is a rounding error against headline mcap`,weight:5});
    risk=Math.min(100,risk+5);
  }
  if(fdv>0&&mcap>0&&fdv<mcap*0.99){
    flags.push({code:'MCAP_SANITY',detail:'Fully-diluted value is reported below market cap, which is impossible — at least one figure is wrong',weight:0});
  }
  // Minutes-old pools can never CLEAR: no track record exists yet, however
  // clean the first snapshot looks. Floor at WATCH until the pool ages.
  const ageH=e.poolAgeHours;
  if(!asset&&ageH!=null&&ageH<1&&risk<15){
    flags.unshift({code:'NEW_POOL_FLOOR',detail:`Pool is only ${Math.max(1,Math.round(ageH*60))} minutes old — too young to CLEAR on any snapshot. Floored at WATCH until it builds a track record`,weight:15-risk});
    risk=15;
  }
  if(!asset&&e.freezeAuthority==='live'){
    hard=[...new Set([...hard,'FREEZE_AUTHORITY_LIVE'])];
    flags=flags.filter(f=>f.code!=='ISSUER_FREEZE_AUTHORITY');
    flags.unshift({code:'FREEZE_AUTHORITY_LIVE',detail:'Freeze authority is live on a non-asset-class token — the issuer can freeze holder wallets. Hard reject.',weight:0});
    risk=Math.max(risk,85);
  }
  // Headline wash: minutes/hours-old pool claiming huge reserve/mcap with
  // negligible real volume — seeded/wash liquidity dressed as a headline.
  const vol=e.volume24hUsd||0;
  if(!asset&&ageH!=null&&ageH<24&&(reserve>5e6||mcap>5e7)&&vol<Math.max(250000,reserve*0.02)){
    flags.unshift({code:'HEADLINE_WASH',detail:`Pool is ${ageH<1?Math.max(1,Math.round(ageH*60))+' minutes':ageH.toFixed(1)+' hours'} old yet headlines $${Math.round(Math.max(reserve,mcap)).toLocaleString()} reserve/mcap on only $${Math.round(vol).toLocaleString()} 24h volume — seeded or wash liquidity, not earned depth. Demoted in feed ranking.`,weight:25});
    risk=Math.min(100,Math.max(risk+25,45));
  }
  // Extreme 24h movers: parabolic in a thin pool is a risk signal, not proof.
  const ch24=e.priceChange24hPct;
  if(!asset&&ch24!=null&&ch24>=300&&!flags.some(f=>f.code==='EXTREME_MOVER')){
    const w=ch24>=1000?12:8, floor=ch24>=1000?35:28;
    flags.unshift({code:'EXTREME_MOVER',detail:`Up ${Math.round(ch24).toLocaleString()}% in 24h — parabolic moves in thin long-tail pools usually retrace violently; treat momentum as exit liquidity for earlier wallets`,weight:w});
    risk=Math.min(100,Math.max(risk+w,floor));
  }
  // Stable-like ticker far from $1 is depeg risk even without asset-class cap.
  if(!asset&&/usd$/i.test(v.symbol)&&price>0&&Math.abs(price-1)>0.05&&!flags.some(f=>f.code==='DEPEG_RISK')){
    const dev=Math.abs(price-1)*100;
    flags.unshift({code:'DEPEG_RISK',detail:`Stablecoin-style ticker trading at $${price.toFixed(4)} — ${dev.toFixed(1)}% off the $1 peg`,weight:20});
    risk=Math.min(100,Math.max(risk+20,30));
  }
  // Billion-mcap / thin-reserve young duplicate (UOF pattern): never CLEAR.
  if(!asset&&mcap>1e8&&reserve>0&&mcap/reserve>300){
    if(!flags.some(f=>f.code==='MCAP_SANITY'))flags.push({code:'MCAP_SANITY',detail:`Market cap is ${Math.round(mcap/reserve).toLocaleString()}x pool liquidity — headline value cannot exit`,weight:10});
    risk=Math.min(100,Math.max(risk+10,30));
  }
  if(asset){
    // Issuer mint/freeze on stables/LSTs/equities is by design, not a rug
    // signal. Downgrade to a labeled counterparty note, cap risk at class.
    hard=[]; const depeg=flags.find(f=>f.code==='DEPEG_RISK');
    risk=Math.min(risk,asset[1]+(depeg?depeg.weight:0)); // depeg lifts the class cap
    flags=flags.filter(f=>!['FREEZE_AUTHORITY_LIVE','MINT_AUTHORITY_COMPOUND'].includes(f.code));
    flags.unshift({code:'ASSET_CLASS',detail:`${asset[0]} — issuer authorities are by design; residual risk is counterparty/peg. Class cap ${asset[1]} applied after raw flag weights${e.authoritiesKnown?'':' (authorities not fetched — cap rests on footprint, verify issuer mint)'}`,weight:0});
  }
  return {mint:v.mint,symbol:clean(v.symbol),name:clean((v.name||'').replace(/\s*\/.*$/,'')),pair:clean(v.name),dex:v.dex,source:v.source,
    verdict:band(risk),risk,confidence:r(Math.min(v.confidence??0.55,0.95),2),hardRejects:hard,assetClass:asset?asset[0]:null,
    flags,breakdown:(()=>{const b=v.breakdown||{},ks=Object.keys(b),sum=ks.reduce((a,k)=>a+(b[k]||0),0);if(!sum||!risk)return Object.fromEntries(ks.map(k=>[k,0]));const o={};let acc=0;ks.forEach((k,i)=>{o[k]=i===ks.length-1?risk-acc:Math.round((b[k]||0)/sum*risk);acc+=o[k]});return o})(),exitSlippage:{k100:r(v.exitSlippage?.usd100,6),k1k:r(v.exitSlippage?.usd1000,6),k10k:r(v.exitSlippage?.usd10000,6)},
    price:r(e.priceUsd,10),mcap:e.marketCapUsd>=1?r(e.marketCapUsd,0):null,rankScore:r((e.reserveUsd||0)*(flags.some(f=>f.code==='HEADLINE_WASH')?0.001:1)*(ageH!=null&&ageH<1?0.05:1),0),fdv:r(e.fdvUsd,0),reserve:r(e.reserveUsd,0),vol24:r(e.volume24hUsd,0),vol1:r(e.volume1hUsd,0),
    ch1:r(e.priceChange1hPct,2),ch24:r(e.priceChange24hPct,2),buys24:e.buys24h??null,sells24:e.sells24h??null,
    traders24:e.uniqueTraders24h??null,top10:r(e.top10HolderPct,2),gt:r(e.gtScore,1),holders:e.holderCount??null,
    mintAuth:e.mintAuthority??null,freezeAuth:e.freezeAuthority??null,authKnown:!!e.authoritiesKnown,lp:e.lpStatus||'unknown',
    ageH:r(e.poolAgeHours,2),pool:e.poolAddress||null,img:e.imageUrl||null,dev:e.developerAddress||null,devPct:r(e.developerHoldingPct,2),
    dist:e.holderDistribution?(()=>{const t10=e.holderDistribution.top10||0,b11=e.holderDistribution.band11_20??e.holderDistribution.band11_25??0;return{top10:r(t10,2),b11:r(b11,2),rest:r(Math.max(0,100-t10-b11),2)}})():null,
    ohlcv:(e.ohlcv1h||[]).map(c=>Array.isArray(c)?c.map(x=>r(x,10)):[c.t||c[0],r(c.o,10),r(c.h,10),r(c.l,10),r(c.c,10),r(c.v,0)]),
    tw:e.twitterHandle||null,tg:e.telegramHandle||null,web:(e.websites||[])[0]||null,desc:clean((e.description||'').slice(0,280))||null,
    trades:e.recentTrades?{n:e.recentTrades.count??e.recentTrades.n??null}:null,at:v.at};
}
const rawLive=snap.live.patrol.verdicts.filter(v=>v.dex!=='pancakeswap-v3-bsc');
const symCounts={};for(const v of rawLive){const k=v.symbol.toLowerCase();symCounts[k]=(symCounts[k]||0)+1}
const live=rawLive.map(v=>canon(v,symCounts[v.symbol.toLowerCase()]));
// Universe through the SAME canon() model — console, API and ledger cannot disagree.
const rawUni=(snap.live.universeAll||rawLive).filter(v=>v.dex!=='pancakeswap-v3-bsc');
const uniCounts={};for(const v of rawUni){const k=v.symbol.toLowerCase();uniCounts[k]=(uniCounts[k]||0)+1}
const uni=rawUni.map(v=>canon(v,uniCounts[v.symbol.toLowerCase()]));
const uniByMint=new Map(uni.map(t=>[t.mint,t]));
// Enriched tier is a subset: its canonical values win in the universe too.
for(const t of live)uniByMint.set(t.mint,t);
const universeCanon=[...uniByMint.values()];
const byMint=new Map(live.map(t=>[t.mint,t]));
const counts=a=>({n:a.length,CLEAR:a.filter(t=>t.verdict==='CLEAR').length,WATCH:a.filter(t=>t.verdict==='WATCH').length,AVOID:a.filter(t=>t.verdict==='AVOID').length,hard:a.filter(t=>t.hardRejects.length).length});
const data={schema:'sentinel-v2/1',generatedAt:new Date().toISOString(),patrolAt:snap.live.patrol.at,
  attribution:'Data by CoinGecko API; verdicts, scores and accuracy are Sentinel computation. Not financial advice.',
  denominators:{console:counts(live),universe:{n:universeCanon.length,note:'full scored universe in verdicts.json; the enriched tier below is browsable here'},
    ledger:{real:ledger.entries.filter(e=>e.real).length,demo:ledger.entries.filter(e=>!e.real).length}},
  coverage:{...snap.live.coverage,hardRejects:live.filter(t=>t.hardRejects.length).length,universeHardRejects:universeCanon.filter(t=>t.hardRejects.length).length},tokens:live,
  ledger:ledger.entries.map(e=>{const t=byMint.get(e.mint);return{mint:e.mint,symbol:clean(e.symbol),real:!!e.real,
    // Ledger keeps its original call; current risk shown separately (drift labeled, never silent)
    verdictAtSeed:e.verdict??t?.verdict,riskAtSeed:e.risk??t?.risk,currentVerdict:t?.verdict??null,currentRisk:t?.risk??null,drift:(t&&e.risk!=null)?t.risk-e.risk:null,
    at:e.at,price:r(e.baselinePriceUsd,10),reserve:r(e.baselineReserveUsd,0),outcomes:e.outcomes||{}}}),
  accuracy:{realPending:accuracy.realPending,graded:accuracy.overall.graded,pct:accuracy.overall.pct,rules:accuracy.rules}};
mkdirSync(join(root,'v2/public'),{recursive:true});
writeFileSync(join(root,'v2/public/data.json'),JSON.stringify(data));
const pubVerdicts={schema:'sentinel-public-api/1',generatedAt:data.generatedAt,patrolAt:data.patrolAt,
 cadence:'regenerated each patrol from the same canonical scoring model as the console',
 attribution:data.attribution,count:universeCanon.length,
 verdicts:universeCanon.map(t=>({mint:t.mint,symbol:t.symbol,name:t.pair,source:t.source,verdict:t.verdict,risk:t.risk,
  confidence:t.confidence,hardRejects:t.hardRejects,flags:t.flags.map(f=>f.code),priceUsd:t.price,reserveUsd:t.reserve,at:t.at}))};
writeFileSync(join(root,'docs/verdicts.json'),JSON.stringify(pubVerdicts));
const pubLedger={schema:'sentinel-public-api/1',generatedAt:data.generatedAt,patrolAt:data.patrolAt,attribution:data.attribution,
 entries:data.ledger.map(e=>({mint:e.mint,symbol:e.symbol,real:e.real,verdict:e.verdictAtSeed,risk:e.riskAtSeed,at:e.at,
  baselinePriceUsd:e.price,baselineReserveUsd:e.reserve,outcomes:e.outcomes}))};
writeFileSync(join(root,'docs/ledger.json'),JSON.stringify(pubLedger));
console.log('console',counts(live),'universe',universeCanon.length,counts(universeCanon),'ledger',data.denominators.ledger,
  'assetClass',live.filter(t=>t.assetClass).map(t=>t.symbol+':'+t.risk+'/'+t.verdict).join(' '),
  'bytes',JSON.stringify(data).length);
