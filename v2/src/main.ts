declare const __BUILD_HASH__:string;
import './style.css';
import gsap from 'gsap';
import * as echarts from 'echarts/core';
import {CandlestickChart,LineChart,BarChart,PieChart,RadarChart} from 'echarts/charts';
import {GridComponent,TooltipComponent,LegendComponent,RadarComponent,MarkLineComponent} from 'echarts/components';
import {CanvasRenderer} from 'echarts/renderers';
echarts.use([CandlestickChart,LineChart,BarChart,PieChart,RadarChart,GridComponent,TooltipComponent,LegendComponent,RadarComponent,MarkLineComponent,CanvasRenderer]);

type Tok=any; let D:any, T:Tok[]=[];
const $=(s:string,r:ParentNode=document)=>r.querySelector(s) as HTMLElement;
const $$=(s:string,r:ParentNode=document)=>[...r.querySelectorAll(s)] as HTMLElement[];
const esc=(s:any)=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]!));
const VC:any={CLEAR:'#34d399',WATCH:'#fbbf24',AVOID:'#fb7185'};
const usd=(n:number|null)=>n==null||n===0?'—':Math.abs(n)>=1e9?'$'+(n/1e9).toFixed(2)+'B':Math.abs(n)>=1e6?'$'+(n/1e6).toFixed(2)+'M':Math.abs(n)>=1e3?'$'+(n/1e3).toFixed(1)+'K':'$'+n.toFixed(2);
const SUB='₀₁₂₃₄₅₆₇₈₉';
const price=(n:number|null)=>{if(n==null||n===0||!isFinite(n))return '—';const a=Math.abs(n);
 if(a>=1000)return '$'+n.toLocaleString(undefined,{minimumFractionDigits:2,maximumFractionDigits:2});
 if(a>=100)return '$'+n.toFixed(2);
 if(a>=1)return '$'+n.toFixed(3);
 if(a>=0.0001)return '$'+parseFloat(n.toPrecision(4)).toString(); // unified 4 sig figs, no trailing-zero noise
 // tiny prices: Dexscreener-style subscript zeros, 3 significant digits, never $0 / e-notation
 const zeros=Math.ceil(-Math.log10(a))-1, sig=(a*Math.pow(10,zeros+1)).toFixed(2).replace('.','').replace(/0+$/,'');
 return '$0.'+String(zeros).split('').map(d=>SUB[+d]).join('')+sig};
const pct=(n:number|null)=>n==null?'—':`<span class="${n>=0?'pos':'neg'}">${n>=0?'+':''}${n.toFixed(1)}%</span>`;
const num=(n:number|null)=>n==null?'—':n.toLocaleString();
const short=(m:string)=>m.slice(0,4)+'…'+m.slice(-4);
const age=(h:number|null)=>h==null?'—':h<1?Math.round(h*60)+'m':h<48?h.toFixed(1)+'h':(h/24).toFixed(0)+'d';
const watch=new Set<string>(JSON.parse(localStorage.getItem('sentinel-watch')||'[]'));
const saveWatch=()=>localStorage.setItem('sentinel-watch',JSON.stringify([...watch]));
let view='patrol',filter='ALL',src='ALL',query='',sortK='rankScore',sortD=-1,page=0,seg:string|null=null;const PER=50;
const SEGS:any={hard:(t:Tok)=>t.hardRejects.length>0,asset:(t:Tok)=>!!t.assetClass,big:(t:Tok)=>t.reserve>1e6,
 small:(t:Tok)=>t.reserve==null||t.reserve<1e4,young:(t:Tok)=>t.ageH!=null&&t.ageH<1,conc:(t:Tok)=>t.top10>40,
 imp:(t:Tok)=>t.flags.some((f:any)=>f.code==='IMPERSONATION_RISK')};
const toast=(m:string)=>{const t=$('#toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)};
const reducedMotion=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
// Motion gate: ambient loops (radar, ticker, bubbles) pause when the tab is
// hidden or the dossier drawer covers the page — no CPU/GPU burn off-screen.
let drawerOpen=false,radarKick:(()=>void)|null=null;
// ROOT FIX (device browser froze): NO visibility pause anywhere. The device
// browser can report hidden while the user watches, freezing rAF + ticker.
// Ambient motion runs regardless; ticker/sweep/pulse are CSS keyframes.
const motionPaused=()=>false;
function staggerIn(sel:string,root:ParentNode=document,dy=34,dur=1.05){if(reducedMotion())return;const els=$$(sel,root);if(!els.length)return;
 gsap.fromTo(els,{y:dy,opacity:0,scale:.985},{y:0,opacity:1,scale:1,duration:dur,stagger:Math.min(.09,2.2/Math.max(els.length,1)),ease:'power3.out',clearProps:'transform,opacity',overwrite:'auto'})}
let revealIO:IntersectionObserver|null=null;
function revealScan(){if(reducedMotion())return;
 revealIO??=new IntersectionObserver(es=>es.forEach(e=>{if(e.isIntersecting){e.target.classList.add('in');revealIO!.unobserve(e.target)}}),{threshold:.08});
 $$('.card,.heat button,details,.tile').forEach(el=>{if(!el.classList.contains('reveal')){el.classList.add('reveal');revealIO!.observe(el)}})}

const FLAGDEF:any={FREEZE_AUTHORITY_LIVE:'The creator can freeze your wallet — you may never be able to sell. Classic honeypot.',
MINT_AUTHORITY_COMPOUND:'Mint authority is live with other risk — supply can be inflated against holders.',
LP_UNKNOWN:'Liquidity lock/burn is unverified. Unverified is not guilty, but exit safety is unproven.',
VOL_LIQ_MANUFACTURED:'Volume dwarfs pool liquidity — flow looks manufactured (wash trading), not organic demand.',
VOLUME_ELEVATED:'Volume is elevated vs market cap — momentum or churn; check who is trading.',
HOLDER_CONCENTRATION_HIGH:'Top holders control a large share — a few wallets can crash the price.',
IMPERSONATION_RISK:'This token wears a famous ticker without the market footprint of the real asset. Impostor tokens drain buyers who check the symbol instead of the mint.',
DEPEG_RISK:'A dollar stablecoin trading away from $1. Small deviations can be pool noise; large ones mean redemption or counterparty trouble.',
DUPLICATE_SYMBOL:'Several patrol tokens share this ticker. The mint address is the identity — the symbol is not.',
ASSET_CLASS:'Established asset class: issuer authorities exist by design. Scored for counterparty/peg risk instead.',
NEW_POOL_FLOOR:'A pool minutes old has no track record. Sentinel floors it at WATCH however clean the first snapshot looks — CLEAR must be earned over time.',
EXTREME_MOVER:'Price moved hundreds of percent in 24h. Parabolic moves in thin pools usually retrace violently — size for a total loss, not for momentum.',
HEADLINE_WASH:'A brand-new pool headlining huge reserve/market cap on negligible real volume — seeded or wash liquidity dressed as depth. Demoted in feed ranking.',
MCAP_SANITY:'Headline market cap contradicts pool liquidity or FDV. At least one reported figure is wrong, so mcap-derived ratios are unreliable for this token.'};
const AXES:[string,string][]=[['authority','Authority'],['concentration','Holder concentration'],['liquidity','Liquidity depth'],['age','Pool age'],['flow','Flow / wash'],['dataGaps','Data gaps']];
Object.assign(FLAGDEF,{
LOW_GT_SCORE:'CoinGecko GT score is low — trust signals (liquidity, activity, holders) are weak.',
POOL_NEWBORN:'Pool launched minutes ago. No track record exists yet; most rugs die in this window.',
POOL_YOUNG:'Pool is young — history is too short to trust the current price.',
THIN_LIQUIDITY:'Pool liquidity is thin — modest sells move the price hard.',
SHALLOW_LIQUIDITY:'Liquidity depth is shallow relative to trading interest.',
FLOW_THIN:'Very few trades — price is set by a handful of wallets.',
PRICE_CRASH_1H:'Price crashed in the last hour — distribution or a rug in progress.',
PRICE_DROP_1H:'Price dropped sharply in the last hour.',
HOLDER_CONCENTRATION_EXTREME:'A tiny group of holders controls most supply — exit depends on their mercy.',
HOLDER_CONCENTRATION_ELEVATED:'Holder concentration is elevated — watch the top wallets.',
LIQ_MCAP_CRITICAL:'Liquidity is a tiny fraction of market cap — headline value cannot exit.',
LIQ_MCAP_THIN:'Liquidity is thin versus market cap — exits will slip.',
VOL_LIQ_ELEVATED:'Volume is high versus liquidity — churn, momentum, or wash.',
WASH_VOLUME_SUSPECT:'Trading pattern looks like wash volume rather than real demand.',
ISSUER_MINT_AUTHORITY:'Issuer can mint more supply. Normal for asset-class tokens; dilution risk otherwise.',
ISSUER_FREEZE_AUTHORITY:'Issuer can freeze wallets. Normal for regulated assets; dangerous otherwise.',
MINT_AUTHORITY_LIVE:'Mint authority is live — supply can be inflated against holders.',
HOLDER_COUNT_LOW:'Very few holders — one wallet is the market.',
SELL_PRESSURE:'Sells dominate buys — holders are exiting.',
INSUFFICIENT_DATA:'Core data is missing, so confidence is floored at WATCH rather than assumed clean.'});
const flagDef=(c:string)=>FLAGDEF[c]||c.replaceAll('_',' ').toLowerCase();
const humanFlag=(c:string)=>c.replaceAll('_',' ').toLowerCase().replace(/^./,x=>x.toUpperCase());

function filtered(){let a=T.filter(t=>(filter==='ALL'||t.verdict===filter)&&(src==='ALL'||t.source===src)&&
 (!query||(t.symbol+' '+t.name+' '+t.mint).toLowerCase().includes(query))&&(!seg||SEGS[seg](t)));
 if(filter==='WATCHLIST')a=T.filter(t=>watch.has(t.mint)&&(!query||(t.symbol+' '+t.name+' '+t.mint).toLowerCase().includes(query)));
 return a.sort((x,y)=>{const A=x[sortK],B=y[sortK];return (typeof A==='string'?String(A).localeCompare(String(B)):((A??-1e18)-(B??-1e18)))*sortD})}
function row(t:Tok){return `<tr data-mint="${t.mint}" style="--vc:${VC[t.verdict]}">
 <td><div class="tok"><span class="tokico">${t.img?`<img src="${esc(t.img)}" alt="" width="26" height="26" loading="lazy" decoding="async" fetchpriority="low" referrerpolicy="no-referrer" onerror="this.style.display='none'">`:''}<i>${esc(String(t.symbol||'?').slice(0,1).toUpperCase())}</i></span>
 <div><b>${esc(t.symbol)} ${t.assetClass?`<span class="dim" title="asset class">· ${t.assetClass}</span>`:''}</b>
 <small>${esc(t.name)} · ${short(t.mint)} · ${esc(t.dex)}</small></div></div></td>
 <td><span class="v ${t.verdict}">${t.verdict}</span></td>
 <td class="num"><b>${t.risk}</b><span class="riskbar"><i style="transform:scaleX(${t.risk/100});background:${VC[t.verdict]}"></i></span></td>
 <td class="num" title="confidence = data completeness, not safety">${Math.round(t.confidence*100)}%</td>
 <td class="num">${price(t.price)}</td><td class="num">${pct(t.ch24)}</td>
 <td class="num">${usd(t.reserve)}</td><td class="num">${usd(t.vol24)}</td><td class="num">${usd(t.mcap)}</td>
 <td class="num">${t.top10==null?'—':t.top10.toFixed(1)+'%'}</td><td class="num">${t.gt??'—'}</td>
 <td class="num">${age(t.ageH)}</td>
 <td><button class="star ${watch.has(t.mint)?'on':''}" data-star="${t.mint}" aria-label="watch ${esc(t.symbol)}" aria-pressed="${watch.has(t.mint)}">${watch.has(t.mint)?'★':'☆'}</button></td></tr>`}
function setFilter(f:string){filter=f;page=0;$$('#filters [data-f]').forEach(x=>x.classList.toggle('on',x.dataset.f===f));renderTable()}
function renderTable(){const a=filtered(),pages=Math.max(1,Math.ceil(a.length/PER));page=Math.min(page,pages-1);
 $('#tbody').innerHTML=a.slice(page*PER,page*PER+PER).map(row).join('')||
 (filter==='WATCHLIST'?'<tr><td colspan="13" class="mut" style="text-align:left;padding:22px">Your watchlist is empty. <button class="btn" id="cta-clear" style="padding:7px 14px">Browse CLEAR tokens</button> <button class="btn ghost" id="cta-safe" style="padding:7px 14px">See safest with liquidity</button><br><small>Or star ☆ any token in the feed to track it here.</small></td></tr>'
 :'<tr><td colspan="13" class="mut">No tokens match these filters. <button class="chip" id="cta-reset">Reset filters</button></td></tr>');
 const cc=$('#cta-clear');if(cc)cc.onclick=()=>setFilter('CLEAR');
 const cs=$('#cta-safe');if(cs)cs.onclick=()=>setView('watch');
 const cr=$('#cta-reset');if(cr)cr.onclick=()=>{seg=null;src='ALL';query='';($('#q') as HTMLInputElement).value='';($('#src') as HTMLSelectElement).value='ALL';setFilter('ALL')};
 $('#tblmeta').textContent=`${a.length} of ${T.length} enriched tokens${seg?' · segment: '+seg:''} · page ${page+1}/${pages}`;
 $('#pager').innerHTML=`<button class="chip" id="prev" ${page===0?'disabled':''}>← Prev</button><span>Page ${page+1} of ${pages}</span><button class="chip" id="next" ${page>=pages-1?'disabled':''}>Next →</button>`;
 const pv=$('#prev'),nx=$('#next');if(pv)pv.onclick=()=>{page--;renderTable()};if(nx)nx.onclick=()=>{page++;renderTable()};
 bindRows($('#tbody'));staggerIn('#tbody tr:nth-child(-n+12)',document,22,.7)}
function bindRows(r:ParentNode){$$('tr[data-mint]',r).forEach(tr=>tr.onclick=e=>{if((e.target as HTMLElement).dataset.star)return;openDossier(tr.dataset.mint!)});
 $$('[data-star]',r).forEach(b=>b.onclick=e=>{e.stopPropagation();const m=b.dataset.star!;
  watch.has(m)?watch.delete(m):watch.add(m);saveWatch();renderTable();renderWatch();const nb=$(`[data-star="${m}"]`);if(nb)nb.classList.add('pop');toast(watch.has(m)?'Added to watchlist':'Removed from watchlist')})}

function chart(el:HTMLElement,opt:any){echarts.getInstanceByDom(el)?.dispose();const c=echarts.init(el,null,{renderer:'canvas'});c.setOption({animation:!reducedMotion(),animationDuration:1600,animationDurationUpdate:600,animationEasing:'cubicOut',animationEasingUpdate:'cubicOut',...opt});return c}
const axis={axisLine:{lineStyle:{color:'rgba(255,255,255,.12)'}},axisLabel:{color:'#8b95a5',fontFamily:'monospace',fontSize:10},splitLine:{lineStyle:{color:'rgba(255,255,255,.05)'}}};
const tip={backgroundColor:'#10141b',borderColor:'rgba(255,255,255,.15)',textStyle:{color:'#e8ecf1',fontSize:12}};

function openDossier(mint:string){const t=T.find(x=>x.mint===mint);if(!t)return;
 const sim0=1000;
 $('#sheet').innerHTML=`<button class="x" id="close">Esc ✕</button>
 <div class="eyebrow">${esc(t.source.replace('_',' '))} · ${esc(t.dex)} · pool age ${age(t.ageH)}</div>
 <h2 style="font-size:30px;margin:6px 0">${esc(t.symbol)} <span class="mut" style="font-size:16px">${esc(t.name)}</span></h2>
 <div class="num mut" style="font-size:12px">${t.mint} <button class="chip" id="copymint">copy</button></div>
 <div style="display:flex;gap:14px;align-items:center;margin:18px 0"><span class="v ${t.verdict}" style="font-size:15px;padding:7px 16px">${t.verdict}</span>
 <div><b class="num" style="font-size:30px">${t.risk}</b><span class="mut"> / 100 risk</span></div>
 <div class="mut">confidence ${Math.round(t.confidence*100)}%<br><small>= data completeness, not safety</small></div></div>
 <p class="mut">${t.verdict==='CLEAR'?'No hard rejects and risk is low on current evidence. Still verify before swapping.':
  t.verdict==='WATCH'?'Tradable only with eyes open — the flags below are what could hurt you.':
  'Evidence says stay away unless you understand exactly which flag you are accepting.'}</p>
 <div class="tiles">
  ${[['Price',price(t.price)],['Liquidity',usd(t.reserve)],['Market cap',usd(t.mcap)],
     ['Top-10 holders',t.top10==null?'unknown':t.top10.toFixed(1)+'%'],['GT score',t.gt==null?'unknown':t.gt.toFixed(1)],
     ['Exit slippage $1k',t.exitSlippage.k1k==null?'—':(t.exitSlippage.k1k*100).toFixed(2)+'%'],
     ['Authorities',t.authKnown?(t.freezeAuth==='live'?'freeze live':t.mintAuth==='live'?'mint live':'revoked'):'unknown'],['LP lock/burn',t.lp==='unknown'?'unverified':t.lp],['Holders',num(t.holders)]]
     .map(([k,v])=>`<div class="tile"><span>${k}</span><b>${v}</b></div>`).join('')}
 </div>
 ${t.ohlcv.length>2?`<h2>Price — real hourly candles</h2><div class="sub">CoinGecko OHLCV, ${t.ohlcv.length} candles. Not derived.</div><div id="dchart" class="chart"></div>`
  :`<h2>Price</h2><div class="sub">No OHLCV candles fetched for this pool — shown honestly, never fabricated. 1h ${pct(t.ch1)} · 24h ${pct(t.ch24)}</div>`}
 <h2>Why this verdict</h2>${t.assetClass?`<p class="mut">Asset-class branch (${t.assetClass}): flags below are pre-branch evidence; issuer authorities and concentration are scored as counterparty risk, so final risk ${t.risk} is capped below the raw flag weights.</p>`:''}
 ${t.hardRejects.map((h:string)=>`<div class="flag hard"><b>⛔ ${h}</b><p>${flagDef(h)}</p></div>`).join('')}
 ${t.flags.map((f:any)=>`<div class="flag ${f.code==='ASSET_CLASS'?'info':''}"><b>${f.code}${f.weight?` · +${f.weight}`:''}</b><p>${esc(f.detail)}</p><p>${flagDef(f.code)}</p></div>`).join('')||'<p class="mut">No flags raised.</p>'}
 <div class="grid g2"><div><h2>Risk axes</h2><div id="dradar" class="chart sm"></div></div>
 <div><h2>Holder bubble map</h2>${t.dist?`<canvas id="dbubble" class="bubble" title="Bubble size = share of supply per holder band"></canvas><div id="dbands" class="chart sm"></div><div class="sub">Top-10 ${t.dist.top10}% · next band ${t.dist.b11??'—'}% · rest ${t.dist.rest??'—'}%</div>`:`<p class="mut">Holder distribution not returned by CoinGecko for this token (${D.coverage.holderDistribution} of ${D.coverage.tokens} enriched tokens have it). Unknown lowers confidence — it is never assumed clean or invented.</p>`}</div></div>
 <h2>Pre-trade simulation</h2><div class="sub">Constant-product model on current reserve — a model, not execution. CLMM/DLMM depth differs.</div>
 <label class="mut">Position size <b class="num" id="simamt">${usd(sim0)}</b></label>
 <input type="range" id="sim" min="10" max="100000" step="10" value="${sim0}">
 <div id="simout" class="card" style="margin-top:10px"></div>
 <h2>Comparables</h2><div id="comps"></div>
 <details><summary>Evidence &amp; decision trace</summary>
 <table><tbody>
 ${[['Source',t.source],['DEX',t.dex],['Pool',t.pool||'—'],['Volume 24h',usd(t.vol24)],['Buys / sells 24h',`${num(t.buys24)} / ${num(t.sells24)}`],
 ['Unique traders 24h',num(t.traders24)],['Mint authority',t.mintAuth??(t.authKnown?'revoked':'unknown')],['Freeze authority',t.freezeAuth??(t.authKnown?'revoked':'unknown')],
 ['Deployer',t.dev?short(t.dev):'unknown'],['Patrol at',t.at],['Data','CoinGecko API (trending/new/top pools + token info + OHLCV)']]
 .map(([k,v])=>`<tr><td class="mut">${k}</td><td class="num">${esc(v)}</td></tr>`).join('')}
 </tbody></table>
 ${t.desc?`<p class="mut" style="margin-top:10px">${esc(t.desc)}</p>`:''}
 <p class="mut" style="margin-top:8px">${[t.tw&&`X @${esc(t.tw)}`,t.tg&&`Telegram ${esc(t.tg)}`,t.web&&esc(t.web)].filter(Boolean).join(' · ')}${(t.tw||t.tg)?' — socials can be impersonated; verify from official channels.':''}</p>
 </details>
 <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">
 <button class="btn" id="share">Share verdict</button>
 <button class="btn ghost" id="star2">${watch.has(t.mint)?'★ Watching':'☆ Watch'}</button></div>`;
 $('#drawer').classList.add('open');drawerOpen=true;$('#sheet').scrollTop=0;
 staggerIn('#sheet .tile, #sheet .flag',document,36,1);
 $('#close').onclick=closeDossier;
 $('#copymint').onclick=()=>{navigator.clipboard?.writeText(t.mint);toast('Mint copied')};
 $('#star2').onclick=()=>{watch.has(t.mint)?watch.delete(t.mint):watch.add(t.mint);saveWatch();renderTable();renderWatch();openDossier(t.mint)};
 $('#share').onclick=()=>{const s=`SENTINEL verdict: ${t.symbol} ${t.verdict} · risk ${t.risk}/100 · confidence ${Math.round(t.confidence*100)}% (completeness) · ${t.mint} · Data by CoinGecko API`;
  navigator.clipboard?.writeText(s);toast('Verdict copied — paste anywhere')};
 const sim=(amt:number)=>{const R=t.reserve||0;if(!R){$('#simout').innerHTML='<p class="mut">Reserve unknown or zero — simulation would be fiction, so none is shown.</p>';return}const impact=amt/(R/2+amt);
  const scen=(label:string,mult:number,liq:number)=>{const out=amt*mult*(1-amt/((R*liq)/2+amt));return `<tr><td>${label}</td><td class="num">${usd(out)}</td><td class="num ${out>=amt?'pos':'neg'}">${((out/amt-1)*100).toFixed(1)}%</td></tr>`};
  $('#simout').innerHTML=`<p>Entry impact <b class="num">${(impact*100).toFixed(2)}%</b> · break-even move needed <b class="num">+${(impact/(1-impact)*100).toFixed(2)}%</b></p>
  <table><thead><tr><th>Exit scenario</th><th>Proceeds</th><th>Return</th></tr></thead><tbody>
  ${scen('Flat',1,1)}${scen('Price −30%',.7,1)}${scen('Price −50%',.5,1)}${scen('Liquidity −50%',1,.5)}</tbody></table>
  <p class="mut">${impact>.05?'⚠ Position is large for this pool — exiting will move the price against you.':'Position size is reasonable for this pool depth.'}</p>`};
 sim(sim0);($('#sim') as HTMLInputElement).oninput=e=>{const v=+(e.target as HTMLInputElement).value;$('#simamt').textContent=usd(v);sim(v)};
 const comps=T.filter(x=>x.mint!==t.mint&&x.reserve&&t.reserve).sort((a,b)=>Math.abs(Math.log(a.reserve/t.reserve))-Math.abs(Math.log(b.reserve/t.reserve))).slice(0,4);
 $('#comps').innerHTML=`<div class="tblwrap"><table><tbody>${comps.map(c=>`<tr data-mint="${c.mint}"><td><b>${esc(c.symbol)}</b> <small class="dim">${short(c.mint)}</small></td><td><span class="v ${c.verdict}">${c.verdict}</span></td><td class="num">risk ${c.risk}</td><td class="num">${usd(c.reserve)}</td></tr>`).join('')}</tbody></table></div>`;
 bindRows($('#comps'));
 if(t.ohlcv.length>2)chart($('#dchart'),{tooltip:{...tip,trigger:'axis'},grid:{left:8,right:8,top:14,bottom:22,containLabel:true},
  xAxis:{type:'category',data:t.ohlcv.map((c:any)=>new Date(c[0]*1000).toISOString().slice(5,16).replace('T',' ')),...axis},
  yAxis:{scale:true,...axis,axisLabel:{...axis.axisLabel,formatter:(v:number)=>price(v)}},
  series:[{type:'candlestick',data:t.ohlcv.map((c:any)=>[c[1],c[4],c[3],c[2]]),
   itemStyle:{color:'#34d399',color0:'#fb7185',borderColor:'#34d399',borderColor0:'#fb7185'}}]});
 const b=t.breakdown||{};
 const rmax=Math.max(15,Math.ceil(Math.max(...AXES.map(([k])=>b[k]||0))/5)*5);
 chart($('#dradar'),{tooltip:tip,radar:{indicator:AXES.map(([,n])=>({name:n,max:rmax})),radius:'62%',center:['50%','54%'],
  axisName:{color:'#8b95a5',fontSize:10},splitLine:{lineStyle:{color:'rgba(255,255,255,.08)'}},splitArea:{show:false}},
  series:[{type:'radar',data:[{value:AXES.map(([k])=>b[k]||0)}],
   lineStyle:{color:VC[t.verdict]},itemStyle:{color:VC[t.verdict]},areaStyle:{color:VC[t.verdict]+'33'}}]});
 if(t.dist)chart($('#dbands'),{tooltip:tip,legend:{bottom:0,textStyle:{color:'#8b95a5',fontSize:11}},series:[{type:'pie',radius:['42%','68%'],center:['50%','44%'],label:{color:'#0a0c10',fontWeight:700,formatter:(p:any)=>p.value>=8?p.value+'%':'',position:'inside',fontSize:11},labelLine:{show:false},
  data:[{name:'Top 10',value:t.dist.top10,itemStyle:{color:'#fb7185'}},{name:'Next band',value:t.dist.b11||0,itemStyle:{color:'#fbbf24'}},
  {name:'Rest',value:t.dist.rest||0,itemStyle:{color:'#34d399'}}]}]});
 if(t.dist)bubbles($('#dbubble') as HTMLCanvasElement,t);
}
function closeDossier(){const d=$('#drawer');drawerOpen=false;
 if(reducedMotion()){d.classList.remove('open');return}
 const done=()=>{d.classList.remove('open');gsap.set('#sheet',{clearProps:'all'})};gsap.to('#sheet',{x:160,opacity:0,duration:.4,ease:'power2.in',onComplete:done});setTimeout(done,550)}

function bubbles(cv:HTMLCanvasElement,t:Tok){const ctx=cv.getContext('2d')!;
 const bands=[['Top 10 holders',t.dist.top10,'#fb7185'],['Next band',t.dist.b11||0,'#fbbf24'],['Everyone else',t.dist.rest||0,'#34d399']];
 const draw=(hi=-1,dy=0)=>{const W=cv.clientWidth;if(cv.width!==W*2){cv.width=W*2;cv.height=340}
  const w=cv.width,h=cv.height;ctx.clearRect(0,0,w,h);
  const radii=bands.map((b:any)=>Math.max(16,Math.sqrt(b[1])*7.2));
  const need=radii.reduce((a:number,r:number)=>a+r*2+26,60),sc=Math.min(1,w/need);
  let x=30*sc;bands.forEach(([n,v,c]:any,i:number)=>{const r=radii[i]*sc;const cx=x+r,cy=h/2+(i%2?26:-26)+dy*(i%2?-1:1);
   ctx.beginPath();ctx.arc(cx,cy,r,0,6.29);ctx.fillStyle=c+(hi===i?'':'55');ctx.fill();
   ctx.strokeStyle=c;ctx.lineWidth=hi===i?4:2;ctx.stroke();
   ctx.fillStyle='#e8ecf1';ctx.font='700 24px monospace';ctx.textAlign='center';
   ctx.fillText(v.toFixed(1)+'%',cx,cy+8);ctx.font='19px sans-serif';ctx.fillStyle='#8b95a5';
   ctx.fillText(n,cx,cy+r+30);x+=r*2+26*sc})};
 let bt=0,last=0;const anim=(ts=0)=>{if(reducedMotion()||!document.body.contains(cv))return;
  if(ts-last<33){requestAnimationFrame(anim);return}last=ts; // ~30fps is plenty for a float
  bt+=.06;draw(-1,Math.sin(bt)*7);requestAnimationFrame(anim)};anim();
 cv.onmousemove=e=>{const r=cv.getBoundingClientRect(),mx=(e.clientX-r.left)*2;
  const radii=bands.map((b:any)=>Math.max(16,Math.sqrt(b[1])*7.2));
  const need=radii.reduce((a:number,r:number)=>a+r*2+26,60),sc=Math.min(1,(r.width*2)/need);
  let x=30*sc,hi=-1;bands.forEach((b:any,i:number)=>{const rad=radii[i]*sc;
   if(Math.abs(mx-(x+rad))<rad)hi=i;x+=rad*2+26*sc});draw(hi);
  cv.title=hi>=0?`${bands[hi][0]}: ${bands[hi][1].toFixed(2)}% of supply`:'Bubble size = share of supply per holder band'}}

function tokenOptions(sel:string){return T.map(t=>`<option value="${t.mint}" ${t.mint===sel?'selected':''}>${esc(t.symbol)} · ${short(t.mint)} · ${t.verdict} ${t.risk}</option>`).join('')}
function renderTrace(){const sel=($('#tracesel') as HTMLSelectElement).value||T[0].mint;
 const t=T.find(x=>x.mint===sel)||T[0];const led=D.ledger.find((e:any)=>e.mint===t.mint);
 const stages=[['Pool tape (price, reserve, flow)',t.reserve!=null&&t.price!=null],['Authorities checked',t.authKnown],['GT score',t.gt!=null],
  ['Holder distribution',!!t.dist],['OHLCV candles',t.ohlcv.length>2],['Socials / description',!!(t.tw||t.tg||t.web||t.desc)]];
 $('#tracebody').innerHTML=`<div class="grid g2"><div class="card"><h2 style="margin-top:0">${esc(t.symbol)} — decision trace</h2>
 <p><span class="v ${t.verdict}">${t.verdict}</span> <b class="num">${t.risk}/100 risk</b> <span class="mut">· confidence ${Math.round(t.confidence*100)}% (completeness)</span></p>
 ${t.hardRejects.map((h:string)=>`<div class="flag hard"><b>⛔ ${h}</b><p>${flagDef(h)}</p></div>`).join('')}
 ${t.flags.map((f:any)=>`<div class="flag"><b>${f.code}${f.weight?` · +${f.weight}`:''}</b><p>${esc(f.detail)}</p></div>`).join('')||'<p class="mut">No flags — verdict rests on clean axes below.</p>'}
 <p class="mut">Ledger call at seed: ${led?`${led.verdictAtSeed} risk ${led.riskAtSeed} → now ${t.verdict} ${t.risk} (drift labeled, original call immutable)`:'not in ledger seed'}.</p>
 <button class="btn" id="traceopen">Open full dossier</button></div>
 <div class="card"><h2 style="margin-top:0">Evidence stages</h2>
 ${stages.map(([n,ok]:any)=>`<div class="alert"><span>${ok?'✅':'⬜'}</span><span>${n}</span><span class="mut" style="margin-left:auto">${ok?'fetched':'unknown — lowers confidence'}</span></div>`).join('')}
 <h2>Risk axis contribution</h2><div class="sub">Normalized axis contributions — they sum to the final risk score, on a fixed 0–50 scale so lengths compare across tokens.</div><div id="tracechart" class="chart sm"></div></div></div>`;
 $('#traceopen').onclick=()=>openDossier(t.mint);
 const b=t.breakdown||{};
 chart($('#tracechart'),{tooltip:tip,grid:{left:8,right:24,top:26,bottom:10,containLabel:true},
  xAxis:{...axis,max:50,name:'risk points per axis (scale 0–50)',nameLocation:'middle',nameGap:26,
   nameTextStyle:{color:'#5b6575',fontSize:10}},
  yAxis:{type:'category',inverse:true,data:AXES.map(([,n])=>n),...axis},
  series:[{type:'bar',barCategoryGap:'32%',data:AXES.map(([k])=>({value:b[k]||0,itemStyle:{color:VC[t.verdict],borderRadius:[0,4,4,0]}})),
   label:{show:true,position:'right',color:'#8b95a5'}}]})}

function renderCompare(){const a=T.find(x=>x.mint===($('#cmpa') as HTMLSelectElement).value)||T[0];
 const b=T.find(x=>x.mint===($('#cmpb') as HTMLSelectElement).value)||T[1];
 const metrics:[string,(t:Tok)=>string,(t:Tok)=>number,boolean][]=[
  ['Risk (lower wins)',t=>String(t.risk),t=>t.risk,true],['Confidence',t=>Math.round(t.confidence*100)+'%',t=>t.confidence,false],
  ['Liquidity',t=>usd(t.reserve),t=>t.reserve||0,false],['Market cap (context, no winner)',t=>usd(t.mcap),t=>0,false],
  ['Top-10 holders (lower wins)',t=>t.top10==null?'unknown':t.top10.toFixed(1)+'%',t=>t.top10??999,true],
  ['GT score',t=>t.gt==null?'unknown':t.gt.toFixed(1),t=>t.gt??-1,false],
  ['Exit slippage $1k (lower wins)',t=>t.exitSlippage.k1k==null?'—':(t.exitSlippage.k1k*100).toFixed(2)+'%',t=>t.exitSlippage.k1k??9,true],
  ['24h change (context, no winner)',t=>t.ch24==null?'—':t.ch24.toFixed(1)+'%',t=>0,false]];
 $('#cmpbody').innerHTML=`<div class="grid g2"><div class="card"><h2 style="margin-top:0">Risk axes overlay</h2><div class="sub">Normalized risk points summing to final risk; axis scale fits the larger token so shapes stay readable; bigger shape = riskier.</div><div id="cmpradar" class="chart" style="height:360px"></div></div>
 <div class="card"><h2 style="margin-top:0">Head to head</h2><table><thead><tr><th>Metric</th><th>${esc(a.symbol)} ${short(a.mint)}</th><th>${esc(b.symbol)} ${short(b.mint)}</th></tr></thead>
 <tbody>${metrics.map(([n,f,v,low])=>{const wa=low?v(a)<v(b):v(a)>v(b),wb=low?v(b)<v(a):v(b)>v(a);
  return `<tr><td class="mut" style="text-align:left">${n}</td><td class="num" style="${wa?'color:var(--grn);font-weight:700':''}">${f(a)}${wa?' ✓':''}</td><td class="num" style="${wb?'color:var(--grn);font-weight:700':''}">${f(b)}${wb?' ✓':''}</td></tr>`}).join('')}
 <tr><td class="mut" style="text-align:left">Verdict</td><td><span class="v ${a.verdict}">${a.verdict}</span></td><td><span class="v ${b.verdict}">${b.verdict}</span></td></tr>
 </tbody></table><div style="display:flex;gap:8px;margin-top:12px"><button class="btn ghost" id="cmpopen-a">Dossier ${esc(a.symbol)}</button>
 <button class="btn ghost" id="cmpopen-b">Dossier ${esc(b.symbol)}</button></div></div></div>`;
 $('#cmpopen-a').onclick=()=>openDossier(a.mint);$('#cmpopen-b').onclick=()=>openDossier(b.mint);
 const cmax=Math.max(15,Math.ceil(Math.max(...[a,b].flatMap(t=>AXES.map(([k])=>(t.breakdown||{})[k]||0)))/5)*5);
 chart($('#cmpradar'),{tooltip:tip,legend:{bottom:0,textStyle:{color:'#8b95a5'}},
  radar:{indicator:AXES.map(([,n])=>({name:n,max:cmax})),radius:'66%',center:['50%','48%'],
  axisName:{color:'#aeb8c6',fontSize:11},splitLine:{lineStyle:{color:'rgba(255,255,255,.08)'}},splitArea:{show:false}},
  series:[{type:'radar',data:[a,b].map((t,i)=>({name:t.symbol+' '+short(t.mint),
   value:AXES.map(([k])=>(t.breakdown||{})[k]||0),lineStyle:{color:i?'#a78bfa':VC[a.verdict]},
   itemStyle:{color:i?'#a78bfa':VC[a.verdict]},areaStyle:{color:(i?'#a78bfa':VC[a.verdict])+'2e'}}))}]})}

function renderWatch(){const w=T.filter(t=>watch.has(t.mint));
 const alertAll=T.filter(t=>t.hardRejects.length||t.risk>=80);const alerts=alertAll.filter(t=>t.hardRejects.length||(t.reserve||0)>=1000).slice(0,12);const dust=alertAll.length-alerts.length;
 const safe=[...T].filter(t=>t.reserve>50000).sort((a,b)=>a.risk-b.risk).slice(0,8);
 const risky=[...T].sort((a,b)=>b.risk-a.risk).slice(0,8);
 $('#watchbody').innerHTML=`<div class="grid g2"><div class="card"><h2 style="margin-top:0">Alerts</h2>
 <div class="sub">Hard rejects and high-risk (≥80) tokens with real liquidity in this patrol, ${alerts.length} shown${dust?` · ${dust} dust-liquidity alert${dust>1?'s':''} hidden (reserve under $1K)`:''}. Other AVOID tokens are in the patrol feed, not alerted.</div>
 ${alerts.map(t=>`<div class="alert" data-mint="${t.mint}"><span class="v ${t.verdict}">${t.verdict}</span>
 <div><b>${esc(t.symbol)}</b> <span class="dim num">${short(t.mint)}</span><div class="mut">${t.hardRejects.length?t.hardRejects.map(humanFlag).join(' · '):'High risk '+t.risk+' — '+(t.flags[0]?humanFlag(t.flags[0].code):'see dossier')}</div></div>
 <b class="num" style="margin-left:auto">${t.risk}</b></div>`).join('')||'<p class="mut">No alerts.</p>'}</div>
 <div class="card"><h2 style="margin-top:0">Watchlist (${w.length})</h2><div class="sub">Stored locally in your browser (localStorage, keyed by mint — survives patrol refreshes and rebuilds; cleared only if you clear site data).</div>
 ${w.map(t=>`<div class="alert" data-mint="${t.mint}"><span class="v ${t.verdict}">${t.verdict}</span><b>${esc(t.symbol)}</b>
 <span class="num mut">${price(t.price)}</span><span style="margin-left:auto">${pct(t.ch24)}</span></div>`).join('')||`<p class="mut">Nothing watched yet — your shortlist lives here, stored only in this browser.</p>
 <div style="display:flex;gap:8px;margin-top:10px;flex-wrap:wrap"><button class="btn" id="wcta-clear" style="padding:8px 14px">Browse CLEAR tokens</button>
 <button class="btn ghost" id="wcta-all" style="padding:8px 14px">Open patrol feed</button></div>
 <div class="sub" style="margin-top:14px">Start with the safest liquid tokens — tap to inspect, star to watch:</div>
 ${safe.slice(0,4).map(t=>`<div class="alert" data-mint="${t.mint}"><span class="v ${t.verdict}">${t.verdict}</span><b>${esc(t.symbol)}</b><span class="mut num">${usd(t.reserve)} liquidity</span><b class="num" style="margin-left:auto">risk ${t.risk}</b></div>`).join('')}`}</div></div>
 <div class="grid g2" style="margin-top:14px">
 ${[['Safest with real liquidity (reserve > $50K)',safe],['Riskiest right now',risky]].map(([h,a]:any)=>`<div class="card"><h2 style="margin-top:0">${h}</h2>
 ${(a as Tok[]).map(t=>`<div class="alert" data-mint="${t.mint}"><span class="v ${t.verdict}">${t.verdict}</span><b>${esc(t.symbol)}</b>
 <span class="mut num">${usd(t.reserve)}</span><b class="num" style="margin-left:auto">${t.risk}</b></div>`).join('')}</div>`).join('')}</div>`;
 $$('#watchbody [data-mint]').forEach(el=>el.onclick=()=>openDossier(el.dataset.mint!));
 const wc=$('#wcta-clear');if(wc)wc.onclick=()=>{setView('patrol');setFilter('CLEAR')};
 const wa=$('#wcta-all');if(wa)wa.onclick=()=>{setView('patrol');setFilter('ALL')}}

function renderMarket(){const c=D.denominators.console;
 chart($('#donut'),{tooltip:tip,legend:{bottom:0,textStyle:{color:'#8b95a5'}},
  series:[{type:'pie',radius:['48%','74%'],label:{color:'#0a0c10',fontWeight:700,formatter:'{c}',position:'inside',fontSize:12},labelLine:{show:false},
  data:[['CLEAR',c.CLEAR],['WATCH',c.WATCH],['AVOID',c.AVOID]].map(([n,v]:any)=>({name:n,value:v,itemStyle:{color:VC[n]}}))}]});
 const edges=[0,15,30,45,60,80,101],bins=Array(6).fill(0);
 T.forEach(t=>{for(let i=0;i<6;i++)if(t.risk>=edges[i]&&t.risk<edges[i+1])bins[i]++});
 chart($('#hist'),{tooltip:tip,grid:{left:8,right:8,top:16,bottom:22,containLabel:true},
  xAxis:{type:'category',data:['0–14 CLEAR','15–29','30–44 WATCH','45–59','60–79','80+ AVOID'],...axis},yAxis:{...axis},
  series:[{type:'bar',data:bins.map((v,i)=>({value:v,itemStyle:{color:i<1?VC.CLEAR:i<3?VC.WATCH:VC.AVOID,borderRadius:[4,4,0,0]}}))}]});
 const bands:[string,string,Tok[]][]=[['Trending pools','src:trending_pools',T.filter(t=>t.source==='trending_pools')],
  ['New pools','src:new_pools',T.filter(t=>t.source==='new_pools')],
  ['Hard rejects','seg:hard',T.filter(SEGS.hard)],['Impersonation risk','seg:imp',T.filter(SEGS.imp)],
  ['Asset-class branch','seg:asset',T.filter(SEGS.asset)],['Reserve > $1M','seg:big',T.filter(SEGS.big)],
  ['Reserve < $10K','seg:small',T.filter(SEGS.small)],['Age < 1h','seg:young',T.filter(SEGS.young)],
  ['Top-10 > 40% (of '+D.coverage.holderDistribution+' known)','seg:conc',T.filter(SEGS.conc)]];
 $('#heat').innerHTML=bands.map(([n,k,a])=>{const avoid=a.filter(t=>t.verdict==='AVOID').length;
  const heat=a.length?avoid/a.length:0;
  return `<button data-heat="${k}" data-label="${esc(n)}" style="background:linear-gradient(160deg,rgba(251,113,133,${(heat*.35).toFixed(2)}),var(--panel2))">
  <b>${a.length}</b><span class="mut">${n}</span><small class="dim" style="display:block">${Math.round(heat*100)}% AVOID · click to filter patrol</small></button>`}).join('');
 $$('#heat [data-heat]').forEach(b=>b.onclick=()=>{const[k,v]=b.dataset.heat!.split(':');
  seg=k==='seg'?v:null;src=k==='src'?v:'ALL';($('#src') as HTMLSelectElement).value=src;
  setView('patrol');setFilter('ALL');toast('Patrol filtered: '+(b.dataset.label||'segment'))});
 renderSettings()}

function renderSettings(){let cl=+($('#lens-clear') as HTMLInputElement).value,wa=+($('#lens-watch') as HTMLInputElement).value;
 if(cl>=wa){wa=cl+5;($('#lens-watch') as HTMLInputElement).value=String(wa)}
 $('#lens-clear-v').textContent=String(cl);$('#lens-watch-v').textContent=String(wa);
 const band=(t:Tok)=>t.hardRejects.length?'AVOID':t.risk<cl?'CLEAR':t.risk<wa?'WATCH':'AVOID';
 const n=(v:string)=>T.filter(t=>band(t)===v).length;
 $('#lens-out').innerHTML=`Under your lens: <b style="color:var(--grn)">${n('CLEAR')} CLEAR</b> · <b style="color:var(--amb)">${n('WATCH')} WATCH</b> · <b style="color:var(--red)">${n('AVOID')} AVOID</b> of ${T.length} enriched tokens. Canonical verdicts (CLEAR &lt;15 · WATCH 15–44 · AVOID ≥45) are unchanged everywhere else; hard rejects stay AVOID under any lens.`}
function renderLedger(){const L=D.ledger,real=L.filter((e:any)=>e.real);
 $('#ledgermeta').textContent=`${real.length} real pending entries · ${L.length-real.length} demo entries (labeled, excluded from accuracy) · graded ${D.accuracy.graded} · percentage suppressed below n=30 — counts only until outcomes mature.`;
 const rows=L.slice(0,80).map((e:any)=>`<tr ${e.currentRisk!=null?`data-mint="${e.mint}"`:''}>
 <td><b>${esc(e.symbol)}</b> <small class="dim num">${short(e.mint)}</small> ${e.real?'':'<span class="v WATCH">DEMO</span>'}</td>
 <td><span class="v ${e.verdictAtSeed}">${e.verdictAtSeed}</span></td><td class="num">${e.riskAtSeed}</td>
 <td class="num">${e.currentRisk??'—'}${e.drift?` <span class="${e.drift>0?'neg':'pos'}">(${e.drift>0?'+':''}${e.drift} drift)</span>`:' <span class="dim">(no drift)</span>'}</td>
 <td class="num">${price(e.price)}</td><td class="num">${usd(e.reserve)}</td>
 <td class="mut">${Object.keys(e.outcomes||{}).length?Object.entries(e.outcomes).map(([k,o]:any)=>
  `${k.replace('h','+')+'h'}: price ${o.priceChangePct>=0?'+':''}${o.priceChangePct}% · liq ${o.liquidityChangePct>=0?'+':''}${o.liquidityChangePct}%${o.simulated?' (demo)':o.correct==null?' · ungraded':o.correct?' · ✓ correct':' · ✗ wrong'}`).join('<br>')
  :`pending +1h/+6h/+24h<br><small class="dim">seeded ${esc(String(e.at||'').slice(0,16).replace('T',' '))} UTC</small>`}</td></tr>`).join('');
 $('#ledgerbody').innerHTML=rows;bindRows($('#ledgerbody'));
 const demo=L.filter((e:any)=>!e.real);
 $('#ledgerdemo').innerHTML=demo.map((e:any)=>`<div class="alert"><span class="v WATCH">DEMO</span><b>${esc(e.symbol)}</b><span class="mut">${e.verdictAtSeed} risk ${e.riskAtSeed} — simulated, excluded from accuracy</span></div>`).join('')}

function radar(){const cv=$('#radar') as HTMLCanvasElement,ctx=cv.getContext('2d')!;
 // Blips live in polar space (angle, dist 0.12–0.92 of radius) and are
 // projected through the actual circle geometry at draw/hit time, so none
 // can clip outside the radar ring on any canvas aspect ratio.
 const blips=T.slice(0,400).map((t,i)=>{const a=(i*2.399)%6.283,r=.12+.8*((t.risk*37+i*13)%100)/100;
  return{a,r,c:VC[t.verdict],s:t.symbol,m:t.mint,risk:t.risk,v:t.verdict}});
 let ang=0,hover:any=null,running=false,lastDraw=0,cw=0,ch=0;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const DPR=Math.min(devicePixelRatio||1,1.5); // cap: 2x bitmap + per-frame realloc was the jank
 const draw=(ts=0)=>{running=true;
  if(motionPaused()&&!reduced){running=false;return} // stop only when tab hidden; radarKick restarts on visibility
  if(!reduced&&ts-lastDraw<33){requestAnimationFrame(draw);return}lastDraw=ts; // ~30fps sweep
  const W=cv.clientWidth,H=cv.clientHeight;
  if(!W||!H){requestAnimationFrame(draw);return}
  if(W!==cw||H!==ch){cw=W;ch=H;cv.width=W*DPR;cv.height=H*DPR} // resize bitmap only on real size change
  const w=cv.width,h=cv.height,cx=w/2,cy=h/2,R=Math.min(w,h)*.47;ctx.clearRect(0,0,w,h);
  const bg=ctx.createRadialGradient(cx,cy,0,cx,cy,R);
  bg.addColorStop(0,'rgba(52,211,153,.14)');bg.addColorStop(.7,'rgba(52,211,153,.05)');bg.addColorStop(1,'rgba(52,211,153,.01)');
  ctx.fillStyle=bg;ctx.beginPath();ctx.arc(cx,cy,R,0,6.29);ctx.fill();
  ctx.strokeStyle='rgba(52,211,153,.35)';ctx.lineWidth=2*DPR/1.5;
  [.25,.5,.75,1].forEach(f=>{ctx.beginPath();ctx.arc(cx,cy,R*f,0,6.29);ctx.stroke()});
  ctx.strokeStyle='rgba(255,255,255,.14)';
  for(let i=0;i<12;i++){const a=i*Math.PI/6;ctx.beginPath();ctx.moveTo(cx,cy);
   ctx.lineTo(cx+Math.cos(a)*R,cy+Math.sin(a)*R);ctx.stroke()}
  for(let i=0;i<28;i++){const a0=ang-(i+1)*.045,a1=ang-i*.045;
   ctx.fillStyle=`rgba(52,211,153,${(.34*(1-i/28)).toFixed(3)})`;
   ctx.beginPath();ctx.moveTo(cx,cy);ctx.arc(cx,cy,R,a0,a1);ctx.closePath();ctx.fill()}
  ctx.strokeStyle='rgba(150,255,210,1)';ctx.lineWidth=4*DPR/1.5;
  ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+Math.cos(ang)*R,cy+Math.sin(ang)*R);ctx.stroke();
  const pulse=((performance.now()%2600)/2600);ctx.strokeStyle=`rgba(52,211,153,${(.5*(1-pulse)).toFixed(3)})`;
  ctx.lineWidth=3*DPR/1.5;ctx.beginPath();ctx.arc(cx,cy,R*pulse,0,6.29);ctx.stroke();
  const u=DPR/1.5;
  blips.forEach(b=>{let d=(ang-b.a)%6.283;if(d<0)d+=6.283;
   const glow=Math.max(0,1-d/3.2);
   const bx=cx+Math.cos(b.a)*R*b.r,by=cy+Math.sin(b.a)*R*b.r;
   if(glow>.25){ctx.globalAlpha=glow*.28;ctx.fillStyle=b.c; // cheap halo, no shadowBlur
    ctx.beginPath();ctx.arc(bx,by,((b===hover?12:6.5)+glow*9)*u,0,6.29);ctx.fill()}
   ctx.globalAlpha=.5+.5*glow;ctx.fillStyle=b.c;
   ctx.beginPath();ctx.arc(bx,by,((b===hover?12:6.5)+glow*4)*u,0,6.29);ctx.fill();
   if(b===hover){ctx.globalAlpha=1;ctx.fillStyle='#e8ecf1';ctx.font=`700 ${25*u}px monospace`;ctx.textAlign='center';
    ctx.fillText(`${b.s} ${b.v} ${b.risk}`,Math.min(Math.max(bx,90*u),w-90*u),Math.max(by-24*u,30*u))}});
  ctx.globalAlpha=1;ctx.fillStyle='#34d399';ctx.beginPath();ctx.arc(cx,cy,7*u,0,6.29);ctx.fill();
  ang=reduced?ang:((performance.now()/6000)%1)*6.2832; // exactly 6s per revolution — perceptible at a glance, frame-rate independent
  if(!reduced)requestAnimationFrame(draw);else running=false};
 radarKick=()=>{if(!running&&!reduced)draw()};
 draw();
 const nearest=(e:MouseEvent)=>{const r=cv.getBoundingClientRect();
  const cx=r.width/2,cy=r.height/2,R=Math.min(r.width,r.height)*.47;
  const mx=e.clientX-r.left,my=e.clientY-r.top;
  let best:any=null,bd=1e9;
  for(const b of blips){const bx=cx+Math.cos(b.a)*R*b.r,by=cy+Math.sin(b.a)*R*b.r;
   const d=Math.hypot(bx-mx,by-my);if(d<bd){bd=d;best=b}}
  return bd<=22?best:null}; // 22px hit radius — forgiving click target
 cv.onmousemove=e=>{hover=nearest(e);cv.style.cursor=hover?'pointer':'default';
  cv.title=hover?`${hover.s} — ${hover.v} risk ${hover.risk}. Click for dossier.`:'Radar: each blip is a token, colored by verdict. Click a blip.';
  if(reduced)draw()};
 cv.onclick=e=>{const b=nearest(e);if(b)openDossier(b.m)}}

function setView(v:string,animate=true){view=v;$$('.nav').forEach(n=>n.classList.toggle('on',n.dataset.view===v));
 $$('.view').forEach(s=>s.classList.remove('on'));const sec=$('#view-'+v);void sec.offsetWidth;sec.classList.add('on');location.hash=v;
 if(v==='market')renderMarket();if(v==='watch')renderWatch();if(v==='ledger')renderLedger();if(v==='trace')renderTrace();if(v==='compare')renderCompare();
 scrollTo({top:0,behavior:reducedMotion()?'auto':'smooth'});if(v==='patrol')radarKick?.();
 if(animate){staggerIn('#view-'+v+' .card, #view-'+v+' .heat button, #view-'+v+' .alert',document,28,.85);if(v==='patrol')staggerIn('#tbody tr:nth-child(-n+12)',document,22,.75)}
 requestAnimationFrame(revealScan)}

async function boot(){D=await(await fetch(`data.json?v=${__BUILD_HASH__}`,{cache:'no-store'})).json();T=D.tokens;const c=D.denominators.console;
 const ago=Math.max(0,Math.round((Date.now()-Date.parse(D.patrolAt))/60000));
 $('#app').innerHTML=`<div class="shell"><aside class="rail"><div class="logo">SENTINEL<i>.</i></div>
 ${[['patrol','Patrol','1'],['market','Market','2'],['trace','Trace','3'],['compare','Compare','4'],['watch','Watch','5'],['ledger','Ledger','6'],['method','Method','7']]
  .map(([v,n,k])=>`<button class="nav" data-view="${v}">${n}<kbd>${k}</kbd></button>`).join('')}
 <button class="nav" id="cmdkbtn">Search<kbd>⌘K</kbd></button>
 <button class="nav" id="keysbtn">Shortcuts<kbd>?</kbd></button>
 <div class="railfoot">Data by CoinGecko API<br>Verdicts are Sentinel computation<br>Not financial advice</div></aside>
 <main><div class="ticker"><div class="track">${[...T.slice(0,40),...T.slice(0,40)].map(t=>
  `<span class="tk"><b>${esc(t.symbol)}</b> ${price(t.price)} <span style="color:${VC[t.verdict]}">${t.verdict} ${t.risk}</span></span>`).join('')}</div></div>
 <section class="view" id="view-patrol">
  <div class="hero"><div><div class="eyebrow">Autonomous rug radar · Solana long tail</div>
  <h1>Know if it's a rug.<br><span class="g">Before</span> you <span class="r">swap</span>.</h1>
  <p class="lede">Sentinel patrols CoinGecko's Solana pools, scores the tokens its patrol finds, and publishes every verdict for public grading. ${D.denominators.universe.n.toLocaleString()} tokens scored in the full universe; ${c.n} enriched tokens browsable here. The universe count moves between patrols — pools launch, drain and dedupe by mint every hour; a changing count is the long tail breathing, not missing data.</p>
  <div class="search"><input id="heroq" placeholder="Search symbol, name or paste a mint…" aria-label="search">
  <button class="btn" id="herogo">Scan</button></div>
  <div class="stats">
   <div class="stat"><b>${D.denominators.universe.n.toLocaleString()}</b><span>universe scored</span></div>
   <div class="stat"><b>${c.n}</b><span>enriched tokens here</span></div>
   <div class="stat"><b style="color:var(--grn)">${c.CLEAR}</b><span>clear</span></div>
   <div class="stat"><b style="color:var(--red)">${c.AVOID}</b><span>avoid</span></div>
   <div class="stat"><b>${c.hard}</b><span>hard rejects</span></div></div>
  <p style="margin-top:18px"><span class="live"><span class="dot"></span><span id="fresh">Last patrol ${ago}m ago</span> · ${new Date(D.patrolAt).toUTCString().slice(5,25)} UTC · hourly patrol pipeline</span></p></div>
  <div><div class="radarwrap"><canvas id="radar" title="Radar: each blip is a token, colored by verdict. Click a blip."></canvas><i class="sweep" aria-hidden="true"></i><i class="pulse-ring" aria-hidden="true"></i></div>
  <p class="dim hero-cap" style="text-align:center;font-size:12px">Radar: all ${c.n} enriched tokens by verdict · distance is layout only, color is the verdict · click a blip</p></div></div>
  <h2>Patrol feed</h2><div class="sub">One risk number per token, everywhere on this page — table, ticker, dossier and ledger read the same canonical dataset. Confidence = data completeness, not safety. Unknowns stay labeled unknown. Holder distribution is known for ${D.coverage.holderDistribution} of ${D.coverage.tokens} enriched tokens — a Top-10 of — means not returned by CoinGecko, never assumed clean.</div>
  <div class="toolbar" id="filters">
   ${['ALL','CLEAR','WATCH','AVOID','WATCHLIST'].map(f=>`<button class="chip ${f==='ALL'?'on':''} ${f}" data-f="${f}">${f==='ALL'?'All '+c.n:f==='WATCHLIST'?'★ Watchlist':f+' '+c[f]}</button>`).join('')}
   <select id="src"><option value="ALL">All sources</option><option value="trending_pools">Trending</option><option value="new_pools">New pools</option></select>
   <input type="search" id="q" placeholder="Filter…" aria-label="filter">
   <span class="mut" id="tblmeta" style="margin-left:auto"></span></div>
  <div class="tblwrap"><table><thead><tr>
   ${[['symbol','Token'],['verdict','Verdict'],['risk','Risk'],['confidence','Conf.'],['price','Price'],['ch24','24h'],
     ['rankScore','Liquidity'],['vol24','Vol 24h'],['mcap','Mcap'],['top10','Top-10'],['gt','GT'],['ageH','Age']]
     .map(([k,n])=>`<th data-sort="${k}">${n}</th>`).join('')}<th></th></tr></thead>
   <tbody id="tbody"></tbody></table></div><div class="pager" id="pager"></div>
 </section>
 <section class="view" id="view-market"><h2>Market</h2>
  <div class="sub">Denominators labeled: every chart below counts the ${c.n} enriched tokens unless stated. Full universe (${D.denominators.universe.n.toLocaleString()}) lives in <a href="verdicts.json">verdicts.json</a>. Universe size changes each patrol as pools launch, drain, drop out of trending/new/top-volume pages, and dedupe by mint — compare patrol timestamps, not just counts.</div>
  <div class="grid g2"><div class="card"><h2 style="margin-top:0">Verdict mix (${c.n})</h2><div id="donut" class="chart"></div></div>
  <div class="card"><h2 style="margin-top:0">Risk distribution (${c.n})</h2><div id="hist" class="chart"></div></div></div>
  <h2>Segments</h2><div class="sub">Segments overlap — a token can sit in several. Cell tint = share of AVOID. Click any segment to filter the patrol feed.</div><div class="heat" id="heat"></div>
  <div class="card" style="margin-top:14px"><h2 style="margin-top:0">Verdict threshold lens (settings)</h2>
  <div class="sub">Your risk appetite, applied as a lens over the same canonical risk numbers.</div>
  <label class="mut">CLEAR below <b class="num" id="lens-clear-v">15</b></label>
  <input type="range" id="lens-clear" min="5" max="40" value="15">
  <label class="mut">AVOID at or above <b class="num" id="lens-watch-v">45</b></label>
  <input type="range" id="lens-watch" min="25" max="80" value="45">
  <p class="mut" id="lens-out" style="margin-top:10px"></p>
  <button class="chip" id="lens-reset">Reset to canonical 15 / 45</button></div>
  <div class="card" style="margin-top:14px"><h2 style="margin-top:0">Coverage honesty</h2>
  <p class="mut">Of ${D.coverage.tokens} enriched tokens: token info ${D.coverage.tokenInfo} · holder distribution ${D.coverage.holderDistribution} · GT score ${D.coverage.gtScore} · authorities checked ${D.coverage.authoritiesChecked} · real OHLCV candles ${D.coverage.ohlcvCandles} pools · hard rejects ${D.coverage.hardRejects} here (${D.coverage.universeHardRejects} in full universe). LP lock/burn is unverified for every token in this patrol — that is why LP_UNKNOWN appears on all of them. Missing data lowers confidence; it never defaults to clean.</p></div>
 </section>
 <section class="view" id="view-trace"><h2>Trace</h2><div class="sub">Replay one decision end to end: evidence stages, every flag with its weight, axis contributions, and ledger drift. Nothing hidden.</div>
 <div class="toolbar"><select id="tracesel" aria-label="trace token"></select></div><div id="tracebody"></div></section>
 <section class="view" id="view-compare"><h2>Compare</h2><div class="sub">Two tokens, same canonical dataset. Mint shown beside every symbol — duplicate tickers cannot impersonate each other here.</div>
 <div class="toolbar"><select id="cmpa" aria-label="compare A"></select><span class="mut">vs</span><select id="cmpb" aria-label="compare B"></select></div>
 <div id="cmpbody"></div></section>
 <section class="view" id="view-watch"><h2>Watch</h2><div class="sub">Alerts, watchlist and leaderboards from the current patrol.</div><div id="watchbody"></div></section>
 <section class="view" id="view-ledger"><h2>Decision ledger — Sentinel grades itself</h2>
  <div class="sub" id="ledgermeta"></div>
  <div class="card"><b>Pre-registered rules.</b> <span class="mut">${esc(D.accuracy.rules)} Rechecks at +1h/+6h/+24h append outcomes immutably. No accuracy percentage is shown below n=30 graded — counts only. Public API: <a href="accuracy.json">accuracy.json</a> · <a href="ledger.json">ledger.json</a> · <a href="verdicts.json">verdicts.json</a></span></div>
  <div class="tblwrap" style="margin-top:14px"><table><thead><tr><th>Token</th><th>Call at seed</th><th>Risk at seed</th><th>Current risk</th><th>Baseline price</th><th>Baseline liquidity</th><th>Outcome</th></tr></thead>
  <tbody id="ledgerbody"></tbody></table></div><p class="mut" style="margin-top:10px">Showing first 80 real entries of ${D.ledger.length} total; full ledger in the public API.</p><h2>Demo entries (labeled, excluded)</h2><div id="ledgerdemo"></div></section>
 <section class="view" id="view-method"><h2>Method</h2><div class="sub">How a verdict is made, and what Sentinel refuses to fake.</div>
  <div class="grid g2">
  <div class="card"><h2 style="margin-top:0">Scoring</h2><p class="mut">Hard rejects first: live freeze authority, permanent delegate, transfer hooks and compounding mint risk veto a token outright — except the asset-class branch, where issuer authorities on stablecoins, liquid-staking tokens, established assets and tokenized equities are by design and scored as counterparty risk instead. Then six axes — authority, concentration, liquidity, age, flow, data gaps — are normalized so their contributions sum exactly to risk 0–100. CLEAR &lt;15 · WATCH 15–44 · AVOID ≥45. Confidence measures data completeness only and is capped below 100%.</p></div>
  <div class="card"><h2 style="margin-top:0">Data</h2><p class="mut">CoinGecko API only: trending, new and top-volume Solana pools across DEXes, megafilter, search, token info (holders, authorities, GT score) and hourly OHLCV. ${D.denominators.universe.n.toLocaleString()} unique mints scored; the ${c.n} enriched tier is browsable here. Unknown fields render as unknown — never invented, never assumed clean.</p></div>
  <div class="card"><h2 style="margin-top:0">Agent guardrail (MCP)</h2><p class="mut">Other agents call <span class="num">sentinel_guardrail</span> before swapping: policy profiles (conservative / balanced / degen) map verdict + risk + confidence + exit slippage to allow / warn / block with reason codes and a max position sized from pool depth. Sentinel advises; it never executes trades or touches funds.</p></div>
  <div class="card"><h2 style="margin-top:0">Honest limits</h2><p class="mut">Snapshot patrol, not second-by-second streaming. No wallet funding-graph — CoinGecko does not expose it, so Sentinel does not draw one. Ledger outcomes are pending until rechecks mature; no accuracy claim is made on tiny samples. Parity with references is measured per core job, not by feature count. Counts can also move on the same patrol timestamp when scoring calibration is iterated between builds — the footer build hash identifies exactly which calibration produced the numbers you see; within one build, every surface reads the same canonical dataset.</p></div>
  </div></section>
 <footer>Data by CoinGecko API · Verdicts, scores and accuracy are Sentinel computation · Not financial advice.<br>
 Public API: <a href="accuracy.json">accuracy.json</a> · <a href="ledger.json">ledger.json</a> · <a href="verdicts.json">verdicts.json</a> · Patrol ${esc(D.patrolAt)} · Dataset ${esc(D.schema)} · Build <span class="num" id="buildhash">${__BUILD_HASH__}</span></footer>
 </main></div>
 <div class="drawer" id="drawer"><div class="sheet" id="sheet"></div></div>
 <dialog id="keys"><h2 style="margin-top:0">Keyboard shortcuts</h2><div class="keys">
 ${[['1–7','Switch view: Patrol / Market / Trace / Compare / Watch / Ledger / Method'],['⌘K / Ctrl-K','Search any token'],['?','This dialog'],['Esc','Close dossier or dialog'],['★','Watch / unwatch a token']]
  .map(([k,d])=>`<kbd>${k}</kbd><span>${d}</span>`).join('')}</div>
 <button class="btn" style="margin-top:20px" onclick="document.getElementById('keys').close()">Close</button></dialog>
 <dialog id="cmdk"><h2 style="margin-top:0">Search tokens</h2>
 <input id="cmdq" type="search" placeholder="Symbol, name or mint…" style="width:100%;padding:11px;border-radius:9px;background:var(--panel2);border:1px solid var(--line);color:var(--txt)">
 <div id="cmdres" style="margin-top:12px;max-height:46vh;overflow:auto"></div></dialog>
 <div class="toast" id="toast"></div>`;
 $$('.nav[data-view]').forEach(n=>n.onclick=()=>setView(n.dataset.view!));
 $$('#filters [data-f]').forEach(b=>b.onclick=()=>{filter=b.dataset.f!;page=0;
  $$('#filters [data-f]').forEach(x=>x.classList.toggle('on',x===b));renderTable()});
 ($('#src') as HTMLSelectElement).onchange=e=>{src=(e.target as HTMLSelectElement).value;page=0;renderTable()};
 ($('#q') as HTMLInputElement).oninput=e=>{query=(e.target as HTMLInputElement).value.toLowerCase();page=0;renderTable()};
 $$('th[data-sort]').forEach(th=>th.onclick=()=>{const k=th.dataset.sort!;sortD=sortK===k?-sortD:-1;sortK=k;renderTable()});
 const go=()=>{const q=($('#heroq') as HTMLInputElement).value.trim().toLowerCase();if(!q)return;
  const t=T.find(x=>x.mint.toLowerCase()===q)||T.find(x=>x.symbol.toLowerCase()===q)||T.find(x=>(x.symbol+' '+x.name).toLowerCase().includes(q));
  t?openDossier(t.mint):toast('Not in current patrol universe — no verdict invented')};
 $('#herogo').onclick=go;($('#heroq') as HTMLInputElement).onkeydown=e=>{if(e.key==='Enter')go()};
 $('#drawer').onclick=e=>{if(e.target===e.currentTarget)closeDossier()};
 const keys=$('#keys') as HTMLDialogElement,cmdk=$('#cmdk') as HTMLDialogElement;
 $('#keysbtn').onclick=()=>keys.showModal();
 const openCmd=()=>{cmdk.showModal();($('#cmdq') as HTMLInputElement).focus();cmdRender('')};
 $('#cmdkbtn').onclick=openCmd;
 const cmdRender=(q:string)=>{const acts=['patrol','market','trace','compare','watch','ledger','method']
  .filter(v=>!q||('go to '+v).includes(q)).map(v=>`<div class="alert" data-go="${v}"><span class="v CLEAR">GO</span><b>Go to ${v[0].toUpperCase()+v.slice(1)}</b></div>`).join('');
  $('#cmdres').innerHTML=acts+T.filter(t=>!q||(t.symbol+' '+t.name+' '+t.mint).toLowerCase().includes(q)).slice(0,30)
  .map(t=>`<div class="alert" data-mint="${t.mint}"><span class="v ${t.verdict}">${t.verdict}</span><b>${esc(t.symbol)}</b>
  <span class="dim num">${short(t.mint)}</span><b class="num" style="margin-left:auto">${t.risk}</b></div>`).join('')||'<p class="mut">No match in patrol universe.</p>';
  $$('#cmdres [data-mint]').forEach(el=>el.onclick=()=>{cmdk.close();openDossier(el.dataset.mint!)});
  $$('#cmdres [data-go]').forEach(el=>el.onclick=()=>{cmdk.close();setView(el.dataset.go!)})};
 ($('#cmdq') as HTMLInputElement).oninput=e=>cmdRender((e.target as HTMLInputElement).value.toLowerCase());
 addEventListener('keydown',e=>{const tag=(e.target as HTMLElement).tagName;
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openCmd();return}
  if(e.key==='Escape'){closeDossier();return}
  if(tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA')return;
  if(e.key==='?')keys.showModal();
  const v=['patrol','market','trace','compare','watch','ledger','method'][+e.key-1];if(v)setView(v)});
 const byRisk=[...T].sort((a,b)=>(b.rankScore||0)-(a.rankScore||0));
 const pick=(syms:string[],fb:Tok)=>T.find(t=>syms.includes(t.symbol)&&t.reserve>1e6)||fb;
 const cmpDefA=pick(['PYUSD','JupUSD','EURC'],byRisk[0]),cmpDefB=pick(['BONK','WIF','MEW','BOME','JUP','RAY'],byRisk[1]);
 const traceDef=T.find(t=>t.hardRejects.length&&t.reserve>50000)||byRisk[0];
 const lazyOpts=(id:string,def:Tok)=>{const sel=$('#'+id) as HTMLSelectElement;
  sel.innerHTML=`<option value="${def.mint}">${esc(def.symbol)} · ${short(def.mint)} · ${def.verdict} ${def.risk}</option>`;
  const fill=()=>{if(sel.options.length>1)return;const cur=sel.value;sel.innerHTML=tokenOptions(cur);sel.value=cur};
  sel.addEventListener('pointerdown',fill);sel.addEventListener('focus',fill);sel.addEventListener('keydown',fill)};
 lazyOpts('tracesel',traceDef);lazyOpts('cmpa',cmpDefA);lazyOpts('cmpb',cmpDefB);
 ($('#tracesel') as HTMLSelectElement).onchange=renderTrace;
 ($('#cmpa') as HTMLSelectElement).onchange=renderCompare;
 ($('#cmpb') as HTMLSelectElement).onchange=renderCompare;
 ['lens-clear','lens-watch'].forEach(id=>($('#'+id) as HTMLInputElement).oninput=renderSettings);
 $('#lens-reset').onclick=()=>{($('#lens-clear') as HTMLInputElement).value='15';
  ($('#lens-watch') as HTMLInputElement).value='45';renderSettings()};
 const fresh=()=>{const ageMin=Math.max(0,Math.floor((Date.now()-Date.parse(D.patrolAt))/60000));
  const eta=60-ageMin;const el=$('#fresh');if(!el)return;
  el.textContent=eta>0?`Last patrol ${ageMin}m ago · next patrol in ~${eta}m`
   :`Last patrol ${ageMin}m ago · refresh due (hourly cadence) — snapshot age is shown, never hidden`};
 fresh();setInterval(fresh,30000);
 renderTable();radar();setView(['patrol','market','trace','compare','watch','ledger','method'].includes(location.hash.slice(1))?location.hash.slice(1):'patrol',false);
 const reduced=reducedMotion();
 // One-shot entrance: set initial states synchronously (before first paint of
 // the new DOM, so no flash), then start only after two animation frames +
 // 140ms so the eye is actually on the page when it moves. Every leg >=900ms.
 if(!reduced){
  gsap.set('.rail .nav',{x:-26,opacity:0});
  gsap.set('.hero .eyebrow,.hero h1,.hero .lede,.hero .search,.hero .stat',{y:56,opacity:0});
  gsap.set('#radar,.hero-cap',{scale:.96,opacity:0});
  const startEntrance=()=>{
   const tl=gsap.timeline({defaults:{ease:'power3.out'}});
   tl.to('.rail .nav',{x:0,opacity:1,duration:.95,stagger:.08,clearProps:'transform,opacity'},0)
     .to('.hero .eyebrow',{y:0,opacity:1,duration:.95,clearProps:'transform,opacity'},.1)
     .to('.hero h1',{y:0,opacity:1,duration:1.05,clearProps:'transform,opacity'},.28)
     .to('.hero .lede',{y:0,opacity:1,duration:1,clearProps:'transform,opacity'},.5)
     .to('.hero .search',{y:0,opacity:1,duration:.95,clearProps:'transform,opacity'},.48)
     .to('.hero .stat',{y:0,opacity:1,duration:.95,stagger:.12,clearProps:'transform,opacity'},.62)
     .to('#radar,.hero-cap',{scale:1,opacity:1,duration:1.1,clearProps:'transform,opacity'},.35);
   $$('.stat b').forEach(el=>{const final=el.textContent!;const end=parseInt(final.replace(/\D/g,''));
    if(!end)return;const o={v:0};el.textContent='0';
    gsap.to(o,{v:end,duration:2.4,delay:.7,ease:'power2.out',
     onUpdate:()=>el.textContent=Math.round(o.v).toLocaleString(),
     onComplete:()=>{el.textContent=final}})}); // land on the exact canonical value
  };
  requestAnimationFrame(()=>requestAnimationFrame(()=>setTimeout(startEntrance,140)));
 }
}
let rzT:any;addEventListener('resize',()=>{clearTimeout(rzT);rzT=setTimeout(()=>$$('.chart').forEach(el=>echarts.getInstanceByDom(el)?.resize()),160)});
boot().catch(e=>{$('#app').innerHTML='<p style="padding:40px">Failed to load patrol data: '+esc(e.message)+'</p>'});
