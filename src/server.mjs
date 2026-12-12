// Sentinel web console — zero-dependency Node HTTP server.
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { CoinGeckoClient } from './coingecko.mjs';
import { runPatrol, loadLedger, computeAccuracy, seedDemoLedger, recheckOutcomes } from './patrol.mjs';
import { scoreToken } from './score.mjs';

const ROOT = dirname(dirname(fileURLToPath(import.meta.url)));
const client = new CoinGeckoClient();
seedDemoLedger();
let lastPatrol = null;

const json = (res, code, obj) => { res.writeHead(code, { 'content-type': 'application/json', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff' }); res.end(JSON.stringify(obj)); };
// Solana mint = base58, 32-44 chars. Reject anything else before it reaches an API path.
export const MINT_RE = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname === '/' || url.pathname === '/index.html') {
      res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'public, max-age=300', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' });
      return res.end(readFileSync(`${ROOT}/public/index.html`, 'utf8'));
    }
    if (url.pathname === '/gsap.min.js') { // vendored GSAP 3.15.1 (standard license), no CDN dependency
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'public, max-age=86400', 'x-content-type-options': 'nosniff' });
      return res.end(readFileSync(`${ROOT}/public/gsap.min.js`, 'utf8'));
    }
    if (url.pathname === '/api/health') return json(res, 200, { ok: true, mode: client.mode, agent: 'sentinel' });
    if (url.pathname === '/api/patrol') {
      if (!lastPatrol || req.method === 'POST' || url.searchParams.has('fresh')) {
        try { lastPatrol = await runPatrol(client); await recheckOutcomes(client); }
        catch (e) { if (!lastPatrol) throw e; lastPatrol = { ...lastPatrol, stale: true, staleReason: String(e.message || e) }; }
      }
      return json(res, 200, lastPatrol);
    }
    if (url.pathname.startsWith('/api/token/')) {
      const mint = decodeURIComponent(url.pathname.slice('/api/token/'.length));
      if (!MINT_RE.test(mint)) return json(res, 400, { error: 'invalid mint address' });
      const ev = await client.tokenEvidence(mint);
      return json(res, 200, { evidence: ev, ...scoreToken(ev), mode: client.mode });
    }
    if (url.pathname === '/api/ledger') {
      const ledger = loadLedger();
      return json(res, 200, { entries: ledger.entries.slice(-100).reverse(), accuracy: computeAccuracy(ledger), mode: client.mode });
    }
    return json(res, 404, { error: 'not found' });
  } catch (e) {
    return json(res, 500, { error: String(e.message || e) });
  }
});

if (import.meta.url === `file://${process.argv[1]}`) {
  const port = Number(process.env.PORT || 4173);
  server.listen(port, () => console.log(`SENTINEL console (${client.mode} mode) → http://localhost:${port}`));
}
