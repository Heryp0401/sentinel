import assert from 'node:assert';import{readFileSync}from'node:fs';
const D=JSON.parse(readFileSync('public/data.json','utf8'));const T=D.tokens;
assert(T.length>300,'console scale');assert(D.denominators.universe.n>1000,'universe');
assert.equal(new Set(T.map(t=>t.mint)).size,T.length,'unique mints');
for(const t of T){assert(t.risk>=0&&t.risk<=100);assert(t.confidence<1,'confidence never 100%');
 assert.equal(t.verdict,t.risk<15?'CLEAR':t.risk<45?'WATCH':'AVOID','one band rule');
 if(t.assetClass)assert.equal(t.hardRejects.length,0,'asset-class no hard reject '+t.symbol)}
const eurc=T.find(t=>t.symbol==='EURC');if(eurc)assert(eurc.verdict==='CLEAR','EURC not false positive');
assert(!T.some(t=>t.dex==='pancakeswap-v3-bsc'),'solana only');
assert.equal(D.denominators.console.n,T.length,'denominator matches');
assert(D.accuracy.pct===null||D.accuracy.graded>=30,'no small-n accuracy claim');
console.log('v2 data tests green:',T.length,'console /',D.denominators.universe.n,'universe');
// impersonation / depeg calibration
for(const t of T){
  const imp=t.flags.some(f=>f.code==='IMPERSONATION_RISK');
  if(imp){assert(!t.assetClass,'impostor must not inherit asset class '+t.symbol);
    assert(t.risk>=25,'impostor risk floor '+t.symbol)}
  if(t.assetClass==='stablecoin'&&t.symbol!=='EURC'&&t.price>0&&Math.abs(t.price-1)>0.015)
    assert(t.flags.some(f=>f.code==='DEPEG_RISK'),'depeg flagged '+t.symbol);
  const dup=T.filter(x=>x.symbol===t.symbol).length;
  if(dup>1&&!imp)assert(t.flags.some(f=>f.code==='DUPLICATE_SYMBOL'),'dup symbol labeled '+t.symbol);
}
const solFakes=T.filter(t=>t.symbol==='SOL');
for(const t of solFakes)assert(t.flags.some(f=>f.code==='IMPERSONATION_RISK'),'fake SOL flagged');
console.log('calibration tests green: impostors',T.filter(t=>t.flags.some(f=>f.code==='IMPERSONATION_RISK')).length,
 'depeg',T.filter(t=>t.flags.some(f=>f.code==='DEPEG_RISK')).length);
// minutes-old floor, mcap sanity, offensive-name masking
for(const t of T){
  if(!t.assetClass&&t.ageH!=null&&t.ageH<1)assert(t.verdict!=='CLEAR','minutes-old never CLEAR '+t.symbol);
  if(t.mcap>0&&t.reserve>0&&t.mcap<t.reserve)
    assert(t.flags.some(f=>f.code==='MCAP_SANITY'),'mcap<reserve flagged '+t.symbol);
  assert(!/\b(fuck|shit|bitch|cunt|nigg|faggot|retard|whore|porn|pussy|motherfucker)/i.test(t.symbol+' '+t.name),
    'offensive name masked '+t.symbol);
}
console.log('floor/sanity/masking tests green: new-pool floors',
 T.filter(t=>t.flags.some(f=>f.code==='NEW_POOL_FLOOR')).length,
 'mcap-sanity',T.filter(t=>t.flags.some(f=>f.code==='MCAP_SANITY')).length);
// 17-defect calibration
for(const t of T){
 if(/openai|chatgpt/i.test(t.symbol+' '+t.name)&&!t.assetClass)
   assert(t.flags.some(f=>f.code==='IMPERSONATION_RISK')&&t.verdict==='AVOID','OPENAI impostor AVOID '+t.symbol);
 if(t.flags.some(f=>f.code==='HEADLINE_WASH'))assert(t.verdict==='AVOID'&&t.rankScore<=(t.reserve||0),'headline wash demoted '+t.symbol);
 if(t.mcap!=null)assert(t.mcap>0,'mcap zero shown as unknown '+t.symbol);
 if(/usd$/i.test(t.symbol)&&t.price>0&&Math.abs(t.price-1)>0.05)
   assert(t.flags.some(f=>f.code==='DEPEG_RISK'),'stable-like depeg '+t.symbol);
}
const uof=T.filter(t=>t.symbol==='UOF'&&t.mcap>1e8);
for(const t of uof)assert(t.verdict!=='CLEAR','UOF billion-mcap never CLEAR');
console.log('17-defect tests green: headline-wash',T.filter(t=>t.flags.some(f=>f.code==='HEADLINE_WASH')).length);
