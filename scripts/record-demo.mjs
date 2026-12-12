// Real screen recording of the live Sentinel UI (Playwright video capture).
// Not a mockup: every frame is the actual product at the URL below.
// Setup: npm i playwright-core && npx playwright install chromium
// Run:   NODE_PATH=<dir-with-node_modules> node scripts/record-demo.mjs
import {createRequire} from 'node:module';
import {mkdirSync} from 'node:fs';
const require=createRequire(import.meta.url);
let chromium;
try{({chromium}=require('playwright-core'))}
catch{({chromium}=require((process.env.NODE_PATH||'/tmp/sentinel-rec/node_modules')+'/playwright-core'))}
const URL=process.env.SENTINEL_URL||'https://heryp0401.github.io/sentinel/?v=record';
const OUT='/tmp/sentinel-rec/video';
mkdirSync(OUT,{recursive:true});
const proxy=process.env.https_proxy||process.env.HTTPS_PROXY;
const browser=await chromium.launch({args:['--no-sandbox'],...(proxy?{proxy:{server:proxy,bypass:'localhost,127.0.0.1'}}:{})});
const ctx=await browser.newContext({viewport:{width:1280,height:720},
  recordVideo:{dir:OUT,size:{width:1280,height:720}},deviceScaleFactor:1});
const page=await ctx.newPage();
const wait=ms=>page.waitForTimeout(ms);
// visible cursor so viewers can follow the tour
await page.addInitScript(()=>{addEventListener('DOMContentLoaded',()=>{
  const c=document.createElement('div');c.id='tour-cursor';
  c.style.cssText='position:fixed;z-index:99999;width:18px;height:18px;border-radius:50%;background:rgba(52,211,153,.35);border:2px solid #34d399;pointer-events:none;transform:translate(-50%,-50%);transition:width .15s,height .15s;left:-40px;top:-40px';
  document.body.appendChild(c);
  addEventListener('mousemove',e=>{c.style.left=e.clientX+'px';c.style.top=e.clientY+'px'});
  addEventListener('mousedown',()=>{c.style.width='30px';c.style.height='30px'});
  addEventListener('mouseup',()=>{c.style.width='18px';c.style.height='18px'});})});
async function moveTo(sel){const el=page.locator(sel).first();
  await el.scrollIntoViewIfNeeded().catch(()=>{});
  const b=await el.boundingBox();if(!b)return;
  await page.mouse.move(b.x+b.width/2,b.y+b.height/2,{steps:14});await wait(180)}
async function click(sel){await moveTo(sel);await page.locator(sel).first().click();await wait(950)}
async function smoothScroll(y,ms=1400){await page.evaluate(([y,ms])=>new Promise(res=>{
  const from=scrollY,to=y,t0=performance.now();
  const step=t=>{const p=Math.min(1,(t-t0)/ms),e=1-Math.pow(1-p,3);
    scrollTo(0,from+(to-from)*e);p<1?requestAnimationFrame(step):res()};
  requestAnimationFrame(step)}),[y,ms]);await wait(400)}

await page.goto(URL,{waitUntil:'networkidle',timeout:60000});
await wait(5600);                                   // hero entrance + count-up + radar sweep (10s/rev)
await moveTo('#radar');await wait(1800);            // hover radar blips
await moveTo('.hero .btn');await wait(650);         // button hover shine/lift
await moveTo('#filters .chip:nth-child(2)');await wait(450);
await smoothScroll(560,1200);await wait(900);      // patrol table stagger
await page.mouse.wheel(0,420);await wait(800);
await click('#tbody tr:nth-child(3)');await wait(2200); // dossier drawer
await smoothScroll(0,600);
await page.evaluate(()=>{document.querySelector('#sheet').scrollTo({top:520,behavior:'smooth'})});
await wait(1800);                                   // candles / flags / axes
await page.evaluate(()=>{document.querySelector('#sheet').scrollTo({top:1150,behavior:'smooth'})});
await wait(1600);                                   // simulation / comparables
await page.keyboard.press('Escape');await wait(800);
for(const v of ['market','trace','compare','watch','ledger','method']){
  await click(`.nav[data-view="${v}"]`);await wait(1500);
  await smoothScroll(430,1000);await wait(800);
  await smoothScroll(0,700);await wait(350);
}
await page.keyboard.press('Control+k');await wait(1100); // Cmd-K palette
await page.keyboard.type('PYUSD',{delay:110});await wait(1500);
await page.keyboard.press('Escape');await wait(500);await page.evaluate(()=>document.querySelectorAll('dialog[open]').forEach(d=>d.close()));await wait(600);
await click('.nav[data-view="patrol"]');await wait(2600); // back home, radar alive
await page.evaluate(()=>scrollTo({top:document.body.scrollHeight,behavior:'smooth'}));await wait(2600); // footer build hash
await smoothScroll(0,1000);await wait(2400);
const video=page.video();
await ctx.close();await browser.close();
console.log('VIDEO',await video.path());
