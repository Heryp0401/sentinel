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
const usd=(n:number|null)=>n==null?'—':n>=1e9?'$'+(n/1e9).toFixed(2)+'B':n>=1e6?'$'+(n/1e6).toFixed(2)+'M':n>=1e3?'$'+(n/1e3).toFixed(1)+'K':'$'+n.toFixed(0);
const price=(n:number|null)=>n==null||n===0?'—':n>=1000?'$'+n.toLocaleString(undefined,{maximumFractionDigits:0}):n>=1?'$'+n.toFixed(2):n>=0.01?'$'+n.toFixed(4):'$'+n.toPrecision(3);
const pct=(n:number|null)=>n==null?'—':`<span class="${n>=0?'pos':'neg'}">${n>=0?'+':''}${n.toFixed(1)}%</span>`;
const num=(n:number|null)=>n==null?'—':n.toLocaleString();
const short=(m:string)=>m.slice(0,4)+'…'+m.slice(-4);
const age=(h:number|null)=>h==null?'—':h<1?Math.round(h*60)+'m':h<48?h.toFixed(1)+'h':(h/24).toFixed(0)+'d';
const watch=new Set<string>(JSON.parse(localStorage.getItem('sentinel-watch')||'[]'));
const saveWatch=()=>localStorage.setItem('sentinel-watch',JSON.stringify([...watch]));
let view='patrol',filter='ALL',src='ALL',query='',sortK='reserve',sortD=-1,page=0;const PER=50;
const toast=(m:string)=>{const t=$('#toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)};

const FLAGDEF:any={FREEZE_AUTHORITY_LIVE:'The creator can freeze your wallet — you may never be able to sell. Classic honeypot.',
MINT_AUTHORITY_COMPOUND:'Mint authority is live with other risk — supply can be inflated against holders.',
LP_UNKNOWN:'Liquidity lock/burn is unverified. Unverified is not guilty, but exit safety is unproven.',
VOL_LIQ_MANUFACTURED:'Volume dwarfs pool liquidity — flow looks manufactured (wash trading), not organic demand.',
VOLUME_ELEVATED:'Volume is elevated vs market cap — momentum or churn; check who is trading.',
HOLDER_CONCENTRATION_HIGH:'Top holders control a large share — a few wallets can crash the price.',
ASSET_CLASS:'Established asset class: issuer authorities exist by design. Scored for counterparty/peg risk instead.'};
const flagDef=(c:string)=>FLAGDEF[c]||c.replaceAll('_',' ').toLowerCase();

function filtered(){let a=T.filter(t=>(filter==='ALL'||t.verdict===filter)&&(src==='ALL'||t.source===src)&&
 (!query||(t.symbol+' '+t.name+' '+t.mint).toLowerCase().includes(query)));
 if(filter==='WATCHLIST')a=T.filter(t=>watch.has(t.mint));
 return a.sort((x,y)=>{const A=x[sortK],B=y[sortK];return (typeof A==='string'?String(A).localeCompare(String(B)):((A??-1e18)-(B??-1e18)))*sortD})}
function row(t:Tok){return `<tr data-mint="${t.mint}" style="--vc:${VC[t.verdict]}">
 <td><div class="tok">${t.img?`<img src="${esc(t.img)}" alt="" loading="lazy" onerror="this.remove()">`:''}
 <div><b>${esc(t.symbol)} ${t.assetClass?`<span class="dim" title="asset class">· ${t.assetClass}</span>`:''}</b>
 <small>${esc(t.name)} · ${short(t.mint)} · ${esc(t.dex)}</small></div></div></td>
 <td><span class="v ${t.verdict}">${t.verdict}</span></td>
 <td class="num"><b>${t.risk}</b><span class="riskbar"><i style="width:${t.risk}%;background:${VC[t.verdict]}"></i></span></td>
 <td class="num" title="confidence = data completeness, not safety">${Math.round(t.confidence*100)}%</td>
 <td class="num">${price(t.price)}</td><td class="num">${pct(t.ch24)}</td>
 <td class="num">${usd(t.reserve)}</td><td class="num">${usd(t.vol24)}</td><td class="num">${usd(t.mcap)}</td>
 <td class="num">${t.top10==null?'—':t.top10.toFixed(1)+'%'}</td><td class="num">${t.gt??'—'}</td>
 <td class="num">${age(t.ageH)}</td>
 <td><button class="star ${watch.has(t.mint)?'on':''}" data-star="${t.mint}" aria-label="watch">${watch.has(t.mint)?'★':'☆'}</button></td></tr>`}
function renderTable(){const a=filtered(),pages=Math.max(1,Math.ceil(a.length/PER));page=Math.min(page,pages-1);
 $('#tbody').innerHTML=a.slice(page*PER,page*PER+PER).map(row).join('')||'<tr><td colspan="13" class="mut">No tokens match.</td></tr>';
 $('#tblmeta').textContent=`${a.length} of ${T.length} console tokens · page ${page+1}/${pages}`;
 $('#pager').innerHTML=`<button class="chip" id="prev" ${page===0?'disabled':''}>← Prev</button><span>Page ${page+1} of ${pages}</span><button class="chip" id="next" ${page>=pages-1?'disabled':''}>Next →</button>`;
 const pv=$('#prev'),nx=$('#next');if(pv)pv.onclick=()=>{page--;renderTable()};if(nx)nx.onclick=()=>{page++;renderTable()};
 bindRows($('#tbody'))}
function bindRows(r:ParentNode){$$('tr[data-mint]',r).forEach(tr=>tr.onclick=e=>{if((e.target as HTMLElement).dataset.star)return;openDossier(tr.dataset.mint!)});
 $$('[data-star]',r).forEach(b=>b.onclick=e=>{e.stopPropagation();const m=b.dataset.star!;
  watch.has(m)?watch.delete(m):watch.add(m);saveWatch();renderTable();renderWatch();toast(watch.has(m)?'Added to watchlist':'Removed from watchlist')})}

function chart(el:HTMLElement,opt:any){const c=echarts.init(el,null,{renderer:'canvas'});c.setOption(opt);return c}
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
  t.verdict==='WATCH'?'Tradeable only with eyes open — the flags below are what could hurt you.':
  'Evidence says stay away unless you understand exactly which flag you are accepting.'}</p>
 <div class="tiles">
  ${[['Price',price(t.price)],['Liquidity',usd(t.reserve)],['Market cap',usd(t.mcap)],
     ['Top-10 holders',t.top10==null?'unknown':t.top10.toFixed(1)+'%'],['GT score',t.gt??'unknown'],
     ['Exit slippage $1k',t.exitSlippage.k1k==null?'—':(t.exitSlippage.k1k*100).toFixed(2)+'%'],
     ['Authorities',t.authKnown?(t.freezeAuth?'freeze live':'checked'):'unknown'],['LP status',t.lp],['Holders',num(t.holders)]]
     .map(([k,v])=>`<div class="tile"><span>${k}</span><b>${v}</b></div>`).join('')}
 </div>
 ${t.ohlcv.length>2?`<h2>Price — real hourly candles</h2><div class="sub">CoinGecko OHLCV, ${t.ohlcv.length} candles. Not derived.</div><div id="dchart" class="chart"></div>`
  :`<h2>Price</h2><div class="sub">No OHLCV candles fetched for this pool — shown honestly, never fabricated. 1h ${pct(t.ch1)} · 24h ${pct(t.ch24)}</div>`}
 <h2>Why this verdict</h2>
 ${t.hardRejects.map((h:string)=>`<div class="flag hard"><b>⛔ ${h}</b><p>${flagDef(h)}</p></div>`).join('')}
 ${t.flags.map((f:any)=>`<div class="flag ${f.code==='ASSET_CLASS'?'info':''}"><b>${f.code}${f.weight?` · +${f.weight}`:''}</b><p>${esc(f.detail)}</p><p>${flagDef(f.code)}</p></div>`).join('')||'<p class="mut">No flags raised.</p>'}
 <div class="grid g2"><div><h2>Risk axes</h2><div id="dradar" class="chart sm"></div></div>
 <div><h2>Holder bands</h2>${t.dist?`<div id="dbands" class="chart sm"></div><div class="sub">Top-10 ${t.dist.top10}% · next band ${t.dist.b11??'—'}% · rest ${t.dist.rest??'—'}%</div>`:'<p class="mut">Holder distribution unknown for this token — labeled, not invented.</p>'}</div></div>
 <h2>Pre-trade simulation</h2><div class="sub">Constant-product model on current reserve — a model, not execution. CLMM/DLMM depth differs.</div>
 <label class="mut">Position size <b class="num" id="simamt">${usd(sim0)}</b></label>
 <input type="range" id="sim" min="10" max="100000" step="10" value="${sim0}">
 <div id="simout" class="card" style="margin-top:10px"></div>
 <h2>Comparables</h2><div id="comps"></div>
 <details><summary>Evidence &amp; decision trace</summary>
 <table><tbody>
 ${[['Source',t.source],['DEX',t.dex],['Pool',t.pool||'—'],['Volume 24h',usd(t.vol24)],['Buys / sells 24h',`${num(t.buys24)} / ${num(t.sells24)}`],
 ['Unique traders 24h',num(t.traders24)],['Mint authority',t.mintAuth??'unknown'],['Freeze authority',t.freezeAuth??'unknown'],
 ['Deployer',t.dev?short(t.dev):'unknown'],['Patrol at',t.at],['Data','CoinGecko API (trending/new/top pools + token info + OHLCV)']]
 .map(([k,v])=>`<tr><td class="mut">${k}</td><td class="num">${esc(v)}</td></tr>`).join('')}
 </tbody></table>
 ${t.desc?`<p class="mut" style="margin-top:10px">${esc(t.desc)}</p>`:''}
 <p class="mut" style="margin-top:8px">${[t.tw&&`X @${esc(t.tw)}`,t.tg&&`Telegram ${esc(t.tg)}`,t.web&&esc(t.web)].filter(Boolean).join(' · ')}${(t.tw||t.tg)?' — socials can be impersonated; verify from official channels.':''}</p>
 </details>
 <div style="display:flex;gap:8px;margin-top:16px;flex-wrap:wrap">
 <button class="btn" id="share">Share verdict</button>
 <button class="btn ghost" id="star2">${watch.has(t.mint)?'★ Watching':'☆ Watch'}</button></div>`;
 $('#drawer').classList.add('open');$('#sheet').scrollTop=0;
 gsap.from('#sheet > *',{y:14,opacity:0,duration:.45,stagger:.035,ease:'power3.out',clearProps:'all'});
 $('#close').onclick=closeDossier;
 $('#copymint').onclick=()=>{navigator.clipboard?.writeText(t.mint);toast('Mint copied')};
 $('#star2').onclick=()=>{watch.has(t.mint)?watch.delete(t.mint):watch.add(t.mint);saveWatch();renderTable();renderWatch();openDossier(t.mint)};
 $('#share').onclick=()=>{const s=`SENTINEL verdict: ${t.symbol} ${t.verdict} · risk ${t.risk}/100 · confidence ${Math.round(t.confidence*100)}% (completeness) · ${t.mint} · Data by CoinGecko API`;
  navigator.clipboard?.writeText(s);toast('Verdict copied — paste anywhere')};
 const sim=(amt:number)=>{const R=t.reserve||0;const impact=R?amt/(R+amt):1;
  const scen=(label:string,mult:number,liq:number)=>{const out=amt*mult*(1-(R*liq?amt/(R*liq+amt):1));return `<tr><td>${label}</td><td class="num">${usd(out)}</td><td class="num ${out>=amt?'pos':'neg'}">${((out/amt-1)*100).toFixed(1)}%</td></tr>`};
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
 chart($('#dradar'),{tooltip:tip,radar:{indicator:['authority','concentration','liquidity','age','flow','dataGaps'].map(k=>({name:k,max:40})),
  axisName:{color:'#8b95a5',fontSize:10},splitLine:{lineStyle:{color:'rgba(255,255,255,.08)'}},splitArea:{show:false}},
  series:[{type:'radar',data:[{value:['authority','concentration','liquidity','age','flow','dataGaps'].map(k=>b[k]||0)}],
   lineStyle:{color:VC[t.verdict]},itemStyle:{color:VC[t.verdict]},areaStyle:{color:VC[t.verdict]+'33'}}]});
 if(t.dist)chart($('#dbands'),{tooltip:tip,series:[{type:'pie',radius:['45%','72%'],label:{color:'#8b95a5',fontSize:11},
  data:[{name:'Top 10',value:t.dist.top10,itemStyle:{color:'#fb7185'}},{name:'Next band',value:t.dist.b11||0,itemStyle:{color:'#fbbf24'}},
  {name:'Rest',value:t.dist.rest||0,itemStyle:{color:'#34d399'}}]}]});
}
function closeDossier(){$('#drawer').classList.remove('open')}

function renderWatch(){const w=T.filter(t=>watch.has(t.mint));
 const alerts=T.filter(t=>t.hardRejects.length||t.risk>=80).slice(0,12);
 const safe=[...T].filter(t=>t.reserve>50000).sort((a,b)=>a.risk-b.risk).slice(0,8);
 const risky=[...T].sort((a,b)=>b.risk-a.risk).slice(0,8);
 $('#watchbody').innerHTML=`<div class="grid g2"><div class="card"><h2 style="margin-top:0">Alerts</h2>
 <div class="sub">Hard rejects and extreme risk in the current patrol (${T.length} console tokens).</div>
 ${alerts.map(t=>`<div class="alert" data-mint="${t.mint}"><span class="v ${t.verdict}">${t.verdict}</span>
 <div><b>${esc(t.symbol)}</b> <span class="dim num">${short(t.mint)}</span><div class="mut">${t.hardRejects.join(', ')||'risk '+t.risk}</div></div>
 <b class="num" style="margin-left:auto">${t.risk}</b></div>`).join('')||'<p class="mut">No alerts.</p>'}</div>
 <div class="card"><h2 style="margin-top:0">Watchlist (${w.length})</h2><div class="sub">Stored locally in your browser.</div>
 ${w.map(t=>`<div class="alert" data-mint="${t.mint}"><span class="v ${t.verdict}">${t.verdict}</span><b>${esc(t.symbol)}</b>
 <span class="num mut">${price(t.price)}</span><span style="margin-left:auto">${pct(t.ch24)}</span></div>`).join('')||'<p class="mut">Star any token in Patrol to watch it here.</p>'}</div></div>
 <div class="grid g2" style="margin-top:14px">
 ${[['Safest with real liquidity (reserve > $50K)',safe],['Riskiest right now',risky]].map(([h,a]:any)=>`<div class="card"><h2 style="margin-top:0">${h}</h2>
 ${(a as Tok[]).map(t=>`<div class="alert" data-mint="${t.mint}"><span class="v ${t.verdict}">${t.verdict}</span><b>${esc(t.symbol)}</b>
 <span class="mut num">${usd(t.reserve)}</span><b class="num" style="margin-left:auto">${t.risk}</b></div>`).join('')}</div>`).join('')}</div>`;
 $$('#watchbody [data-mint]').forEach(el=>el.onclick=()=>openDossier(el.dataset.mint!))}

function renderMarket(){const c=D.denominators.console;
 chart($('#donut'),{tooltip:tip,legend:{bottom:0,textStyle:{color:'#8b95a5'}},
  series:[{type:'pie',radius:['48%','74%'],label:{color:'#e8ecf1',formatter:'{b} {c}'},
  data:[['CLEAR',c.CLEAR],['WATCH',c.WATCH],['AVOID',c.AVOID]].map(([n,v]:any)=>({name:n,value:v,itemStyle:{color:VC[n]}}))}]});
 const bins=Array(10).fill(0);T.forEach(t=>bins[Math.min(9,Math.floor(t.risk/10))]++);
 chart($('#hist'),{tooltip:tip,grid:{left:8,right:8,top:16,bottom:22,containLabel:true},
  xAxis:{type:'category',data:bins.map((_,i)=>i*10+'–'+(i*10+9)),...axis},yAxis:{...axis},
  series:[{type:'bar',data:bins.map((v,i)=>({value:v,itemStyle:{color:i<2?VC.CLEAR:i<5?VC.WATCH:VC.AVOID,borderRadius:[4,4,0,0]}}))}]});
 const bands=[['Trending',T.filter(t=>t.source==='trending_pools')],['New pools',T.filter(t=>t.source==='new_pools')],
  ['Hard rejects',T.filter(t=>t.hardRejects.length)],['Asset-class branch',T.filter(t=>t.assetClass)],
  ['Reserve > $1M',T.filter(t=>t.reserve>1e6)],['Reserve < $10K',T.filter(t=>t.reserve&&t.reserve<1e4)],
  ['Age < 1h',T.filter(t=>t.ageH!=null&&t.ageH<1)],['Top-10 > 40%',T.filter(t=>t.top10>40)]];
 $('#heat').innerHTML=bands.map(([n,a]:any)=>`<button data-heat="${n}" style="background:var(--panel2)"><b>${a.length}</b><span class="mut">${n}</span></button>`).join('');
 $$('#heat [data-heat]').forEach(b=>b.onclick=()=>{toast(b.dataset.heat+': see Patrol filters');setView('patrol')})}

function renderLedger(){const L=D.ledger,real=L.filter((e:any)=>e.real);
 $('#ledgermeta').textContent=`${real.length} real pending entries · ${L.length-real.length} demo entries (labeled, excluded from accuracy) · graded ${D.accuracy.graded} · percentage suppressed below n=30 — counts only until outcomes mature.`;
 const rows=L.slice(0,80).map((e:any)=>`<tr ${e.currentRisk!=null?`data-mint="${e.mint}"`:''}>
 <td><b>${esc(e.symbol)}</b> <small class="dim num">${short(e.mint)}</small> ${e.real?'':'<span class="v WATCH">DEMO</span>'}</td>
 <td><span class="v ${e.verdictAtSeed}">${e.verdictAtSeed}</span></td><td class="num">${e.riskAtSeed}</td>
 <td class="num">${e.currentRisk??'—'}${e.currentRisk!=null&&e.currentRisk!==e.riskAtSeed?' <span class="dim">(drift labeled)</span>':''}</td>
 <td class="num">${price(e.price)}</td><td class="num">${usd(e.reserve)}</td>
 <td class="mut">${Object.keys(e.outcomes||{}).length?esc(JSON.stringify(e.outcomes)):'pending +1h/+6h/+24h'}</td></tr>`).join('');
 $('#ledgerbody').innerHTML=rows;bindRows($('#ledgerbody'))}

function radar(){const cv=$('#radar') as HTMLCanvasElement,ctx=cv.getContext('2d')!;
 const blips=T.slice(0,160).map((t,i)=>{const a=(i*2.399)%6.283,r=.15+.8*((t.risk*37+i*13)%100)/100;
  return{x:.5+Math.cos(a)*r/2,y:.5+Math.sin(a)*r/2,c:VC[t.verdict],s:t.symbol,m:t.mint}});
 let ang=0;const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
 const draw=()=>{const w=cv.width=cv.clientWidth*2,h=cv.height=cv.clientHeight*2;ctx.clearRect(0,0,w,h);
  ctx.strokeStyle='rgba(255,255,255,.09)';[.16,.3,.44].forEach(r=>{ctx.beginPath();ctx.arc(w/2,h/2,r*w,0,6.29);ctx.stroke()});
  const g=ctx.createConicGradient?.(ang,w/2,h/2);if(g){g.addColorStop(0,'rgba(52,211,153,.28)');g.addColorStop(.12,'transparent');g.addColorStop(1,'transparent');
   ctx.fillStyle=g;ctx.beginPath();ctx.arc(w/2,h/2,.46*w,0,6.29);ctx.fill()}
  blips.forEach(b=>{const ba=Math.atan2(b.y-.5,b.x-.5);let d=(ang-ba)%6.283;if(d<0)d+=6.283;
   ctx.globalAlpha=.25+.75*Math.max(0,1-d/2.2);ctx.fillStyle=b.c;ctx.beginPath();ctx.arc(b.x*w,b.y*h,5,0,6.29);ctx.fill()});
  ctx.globalAlpha=1;ang+=.008;if(!reduced)requestAnimationFrame(draw)};
 draw();cv.onclick=e=>{const r=cv.getBoundingClientRect(),x=(e.clientX-r.left)/r.width,y=(e.clientY-r.top)/r.height;
  const b=blips.sort((a,b2)=>((a.x-x)**2+(a.y-y)**2)-((b2.x-x)**2+(b2.y-y)**2))[0];
  if(b&&Math.hypot(b.x-x,b.y-y)<.06)openDossier(b.m)}}

function setView(v:string){view=v;$$('.nav').forEach(n=>n.classList.toggle('on',n.dataset.view===v));
 $$('.view').forEach(s=>s.classList.toggle('on',s.id==='view-'+v));location.hash=v;
 if(v==='market')renderMarket();if(v==='watch')renderWatch();if(v==='ledger')renderLedger();
 gsap.from('#view-'+v,{y:12,opacity:0,duration:.4,ease:'power3.out',clearProps:'all'});scrollTo({top:0,behavior:'smooth'})}

async function boot(){D=await(await fetch('data.json')).json();T=D.tokens;const c=D.denominators.console;
 const ago=Math.max(0,Math.round((Date.now()-Date.parse(D.patrolAt))/60000));
 $('#app').innerHTML=`<div class="shell"><aside class="rail"><div class="logo">SENTINEL<i>.</i></div>
 ${[['patrol','Patrol','1'],['market','Market','2'],['watch','Watch','3'],['ledger','Ledger','4'],['method','Method','5']]
  .map(([v,n,k])=>`<button class="nav" data-view="${v}">${n}<kbd>${k}</kbd></button>`).join('')}
 <button class="nav" id="cmdkbtn">Search<kbd>⌘K</kbd></button>
 <button class="nav" id="keysbtn">Shortcuts<kbd>?</kbd></button>
 <div class="railfoot">Data by CoinGecko API<br>Verdicts are Sentinel computation<br>Not financial advice</div></aside>
 <main><div class="ticker"><div class="track">${[...T.slice(0,60),...T.slice(0,60)].map(t=>
  `<span class="tk"><b>${esc(t.symbol)}</b> ${price(t.price)} <span style="color:${VC[t.verdict]}">${t.verdict} ${t.risk}</span></span>`).join('')}</div></div>
 <section class="view" id="view-patrol">
  <div class="hero"><div><div class="eyebrow">Autonomous rug radar · Solana long tail</div>
  <h1>Know if it's a rug.<br><span class="g">Before</span> you <span class="r">swap</span>.</h1>
  <p class="lede">Sentinel patrols CoinGecko's Solana pools, scores every token it finds, and grades its own verdicts in public. ${D.denominators.universe.n.toLocaleString()} tokens scored in the full universe; ${c.n} enriched tokens browsable here.</p>
  <div class="search"><input id="heroq" placeholder="Search symbol, name or paste a mint…" aria-label="search">
  <button class="btn" id="herogo">Scan</button></div>
  <div class="stats">
   <div class="stat"><b>${D.denominators.universe.n.toLocaleString()}</b><span>universe scored</span></div>
   <div class="stat"><b>${c.n}</b><span>console tokens</span></div>
   <div class="stat"><b style="color:var(--grn)">${c.CLEAR}</b><span>clear</span></div>
   <div class="stat"><b style="color:var(--red)">${c.AVOID}</b><span>avoid</span></div>
   <div class="stat"><b>${c.hard}</b><span>hard rejects</span></div></div>
  <p style="margin-top:18px"><span class="live"><span class="dot"></span>Last patrol ${ago}m ago · ${new Date(D.patrolAt).toUTCString().slice(5,25)} UTC · snapshot, refreshed by patrol pipeline</span></p></div>
  <div><canvas id="radar" title="Radar: each blip is a token, colored by verdict. Click a blip."></canvas>
  <p class="dim" style="text-align:center;font-size:12px">Radar blips = console tokens by verdict · click a blip for its dossier</p></div></div>
  <h2>Patrol feed</h2><div class="sub">One risk number per token, everywhere on this page — table, ticker, dossier and ledger read the same canonical dataset. Confidence = data completeness, not safety. Unknowns stay labeled unknown.</div>
  <div class="toolbar" id="filters">
   ${['ALL','CLEAR','WATCH','AVOID','WATCHLIST'].map(f=>`<button class="chip ${f==='ALL'?'on':''} ${f}" data-f="${f}">${f==='ALL'?'All '+c.n:f==='WATCHLIST'?'★ Watchlist':f+' '+c[f]}</button>`).join('')}
   <select id="src"><option value="ALL">All sources</option><option value="trending_pools">Trending</option><option value="new_pools">New pools</option></select>
   <input type="search" id="q" placeholder="Filter…" aria-label="filter">
   <span class="mut" id="tblmeta" style="margin-left:auto"></span></div>
  <div class="tblwrap"><table><thead><tr>
   ${[['symbol','Token'],['verdict','Verdict'],['risk','Risk'],['confidence','Conf.'],['price','Price'],['ch24','24h'],
     ['reserve','Liquidity'],['vol24','Vol 24h'],['mcap','Mcap'],['top10','Top-10'],['gt','GT'],['ageH','Age']]
     .map(([k,n])=>`<th data-sort="${k}">${n}</th>`).join('')}<th></th></tr></thead>
   <tbody id="tbody"></tbody></table></div><div class="pager" id="pager"></div>
 </section>
 <section class="view" id="view-market"><h2>Market</h2>
  <div class="sub">Denominators labeled: every chart below counts the ${c.n} console tokens unless stated. Full universe (${D.denominators.universe.n.toLocaleString()}) lives in <a href="verdicts.json">verdicts.json</a>.</div>
  <div class="grid g2"><div class="card"><h2 style="margin-top:0">Verdict mix (${c.n})</h2><div id="donut" class="chart"></div></div>
  <div class="card"><h2 style="margin-top:0">Risk distribution (${c.n})</h2><div id="hist" class="chart"></div></div></div>
  <h2>Segments</h2><div class="heat" id="heat"></div>
  <div class="card" style="margin-top:14px"><h2 style="margin-top:0">Coverage honesty</h2>
  <p class="mut">Token info ${D.coverage.tokenInfo}/${D.coverage.tokens} · holder distribution ${D.coverage.holderDistribution} · GT score ${D.coverage.gtScore} · authorities checked ${D.coverage.authoritiesChecked} · real OHLCV candles ${D.coverage.ohlcvCandles} pools. Missing data lowers confidence; it never defaults to clean.</p></div>
 </section>
 <section class="view" id="view-watch"><h2>Watch</h2><div class="sub">Alerts, watchlist and leaderboards from the current patrol.</div><div id="watchbody"></div></section>
 <section class="view" id="view-ledger"><h2>Decision ledger — Sentinel grades itself</h2>
  <div class="sub" id="ledgermeta"></div>
  <div class="card"><b>Pre-registered rules.</b> <span class="mut">${esc(D.accuracy.rules)} Rechecks at +1h/+6h/+24h append outcomes immutably. No accuracy percentage is shown below n=30 graded — counts only. Public API: <a href="accuracy.json">accuracy.json</a> · <a href="ledger.json">ledger.json</a> · <a href="verdicts.json">verdicts.json</a></span></div>
  <div class="tblwrap" style="margin-top:14px"><table><thead><tr><th>Token</th><th>Call at seed</th><th>Risk at seed</th><th>Current risk</th><th>Baseline price</th><th>Baseline liquidity</th><th>Outcome</th></tr></thead>
  <tbody id="ledgerbody"></tbody></table></div><p class="mut" style="margin-top:10px">Showing first 80 of ${D.ledger.length} entries; full ledger in the public API.</p></section>
 <section class="view" id="view-method"><h2>Method</h2><div class="sub">How a verdict is made, and what Sentinel refuses to fake.</div>
  <div class="grid g2">
  <div class="card"><h2 style="margin-top:0">Scoring</h2><p class="mut">Hard rejects first: live freeze authority, permanent delegate, transfer hooks and compounding mint risk veto a token outright — except the asset-class branch, where issuer authorities on stablecoins, liquid-staking tokens, established assets and tokenized equities are by design and scored as counterparty risk instead. Then six axes — authority, concentration, liquidity, age, flow, data gaps — sum to risk 0–100. CLEAR &lt;15 · WATCH 15–44 · AVOID ≥45. Confidence measures data completeness only and is capped below 100%.</p></div>
  <div class="card"><h2 style="margin-top:0">Data</h2><p class="mut">CoinGecko API only: trending, new and top-volume Solana pools across DEXes, megafilter, search, token info (holders, authorities, GT score) and hourly OHLCV. ${D.denominators.universe.n.toLocaleString()} unique mints scored; the ${c.n} enriched console tier is browsable here. Unknown fields render as unknown — never invented, never assumed clean.</p></div>
  <div class="card"><h2 style="margin-top:0">Agent guardrail (MCP)</h2><p class="mut">Other agents call <span class="num">sentinel_guardrail</span> before swapping: policy profiles (conservative / balanced / degen) map verdict + risk + confidence + exit slippage to allow / warn / block with reason codes and a max position sized from pool depth. Sentinel advises; it never executes trades or touches funds.</p></div>
  <div class="card"><h2 style="margin-top:0">Honest limits</h2><p class="mut">Snapshot patrol, not second-by-second streaming. No wallet funding-graph — CoinGecko does not expose it, so Sentinel does not draw one. Ledger outcomes are pending until rechecks mature; no accuracy claim is made on tiny samples. Parity with references is measured per core job, not by feature count.</p></div>
  </div></section>
 <footer>Data by CoinGecko API · Verdicts, scores and accuracy are Sentinel computation · Not financial advice.<br>
 Public API: <a href="accuracy.json">accuracy.json</a> · <a href="ledger.json">ledger.json</a> · <a href="verdicts.json">verdicts.json</a> · Patrol ${esc(D.patrolAt)} · Dataset ${esc(D.schema)}</footer>
 </main></div>
 <div class="drawer" id="drawer"><div class="sheet" id="sheet"></div></div>
 <dialog id="keys"><h2 style="margin-top:0">Keyboard shortcuts</h2><div class="keys">
 ${[['1–5','Switch view: Patrol / Market / Watch / Ledger / Method'],['⌘K / Ctrl-K','Search any token'],['?','This dialog'],['Esc','Close dossier or dialog'],['★','Watch / unwatch a token']]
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
  const t=T.find(x=>x.mint.toLowerCase()===q)||T.find(x=>x.symbol.toLowerCase()===q)||T.find(x=>x.symbol.toLowerCase().includes(q));
  t?openDossier(t.mint):toast('Not in current patrol universe — no verdict invented')};
 $('#herogo').onclick=go;($('#heroq') as HTMLInputElement).onkeydown=e=>{if(e.key==='Enter')go()};
 $('#drawer').onclick=e=>{if(e.target===e.currentTarget)closeDossier()};
 const keys=$('#keys') as HTMLDialogElement,cmdk=$('#cmdk') as HTMLDialogElement;
 $('#keysbtn').onclick=()=>keys.showModal();
 const openCmd=()=>{cmdk.showModal();($('#cmdq') as HTMLInputElement).focus();cmdRender('')};
 $('#cmdkbtn').onclick=openCmd;
 const cmdRender=(q:string)=>{$('#cmdres').innerHTML=T.filter(t=>!q||(t.symbol+' '+t.name+' '+t.mint).toLowerCase().includes(q)).slice(0,30)
  .map(t=>`<div class="alert" data-mint="${t.mint}"><span class="v ${t.verdict}">${t.verdict}</span><b>${esc(t.symbol)}</b>
  <span class="dim num">${short(t.mint)}</span><b class="num" style="margin-left:auto">${t.risk}</b></div>`).join('')||'<p class="mut">No match in patrol universe.</p>';
  $$('#cmdres [data-mint]').forEach(el=>el.onclick=()=>{cmdk.close();openDossier(el.dataset.mint!)})};
 ($('#cmdq') as HTMLInputElement).oninput=e=>cmdRender((e.target as HTMLInputElement).value.toLowerCase());
 addEventListener('keydown',e=>{const tag=(e.target as HTMLElement).tagName;
  if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();openCmd();return}
  if(tag==='INPUT'||tag==='SELECT'||tag==='TEXTAREA')return;
  if(e.key==='Escape')closeDossier();
  if(e.key==='?')keys.showModal();
  const v=['patrol','market','watch','ledger','method'][+e.key-1];if(v)setView(v)});
 renderTable();radar();setView(location.hash.slice(1)||'patrol');
 gsap.from('.hero > div',{y:22,opacity:0,duration:.7,stagger:.12,ease:'power3.out',clearProps:'all'});
 const stats=$$('.stat b');stats.forEach(el=>{const end=parseInt(el.textContent!.replace(/\D/g,''));if(!end)return;
  const o={v:0};gsap.to(o,{v:end,duration:1.1,ease:'power2.out',onUpdate:()=>el.textContent=Math.round(o.v).toLocaleString()})});
}
boot().catch(e=>{$('#app').innerHTML='<p style="padding:40px">Failed to load patrol data: '+esc(e.message)+'</p>'});
