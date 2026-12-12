// Sentinel MCP server (stdio, JSON-RPC 2.0) — lets other agents call the
// rug-radar before they trade. Tools: sentinel_scan, sentinel_verdict, sentinel_ledger.
import { createInterface } from 'node:readline';
import { CoinGeckoClient } from './coingecko.mjs';
import { runPatrol, loadLedger, computeAccuracy, seedDemoLedger } from './patrol.mjs';
import { scoreToken } from './score.mjs';
import { guardrail } from './guardrail.mjs';

const client = new CoinGeckoClient();
seedDemoLedger();

const TOOLS = [
  { name: 'sentinel_scan', description: 'Patrol new + trending Solana pools and return CLEAR/WATCH/AVOID verdicts with grounded evidence (CoinGecko data).', inputSchema: { type: 'object', properties: { limit: { type: 'number', description: 'Max tokens to scan (default 12)' } } } },
  { name: 'sentinel_verdict', description: 'Due-diligence one Solana token mint: authority flags, holder concentration, liquidity/exit slippage, wash volume, GT score → verdict + evidence.', inputSchema: { type: 'object', properties: { mint: { type: 'string', description: 'Solana token mint address' } }, required: ['mint'] } },
  { name: 'sentinel_guardrail', description: 'Pre-trade safety check for agents: policy profile (conservative/balanced/degen) + optional amountUsd → allow/warn/block with reason codes, modeled slippage, max position for the slippage cap, evidence hash. Advises only, never executes.', inputSchema: { type: 'object', properties: { mint: { type: 'string' }, profile: { type: 'string', enum: ['conservative','balanced','degen'] }, amountUsd: { type: 'number' } }, required: ['mint'] } },
  { name: 'sentinel_ledger', description: 'Decision ledger with outcome-graded accuracy: did past AVOID tokens actually bleed, did CLEAR tokens hold?', inputSchema: { type: 'object', properties: {} } },
];

async function callTool(name, args = {}) {
  if (name === 'sentinel_scan') {
    const { mode, verdicts } = await runPatrol(client, { limit: args.limit || 12 });
    return { mode, verdicts: verdicts.map(v => ({ mint: v.mint, symbol: v.symbol, verdict: v.verdict, risk: v.risk, flags: v.flags.map(f => f.code), evidence: v.evidence, sources: v.sources })) };
  }
  if (name === 'sentinel_verdict') {
    if (!args.mint) throw new Error('mint is required');
    const ev = await client.tokenEvidence(args.mint);
    return { mode: client.mode, evidence: ev, ...scoreToken(ev) };
  }
  if (name === 'sentinel_guardrail') {
    if (!args.mint) throw new Error('mint is required');
    const ev = await client.tokenEvidence(args.mint);
    const s = scoreToken(ev);
    return { mode: client.mode, ...guardrail({ mint: ev.mint, symbol: ev.symbol, evidence: ev, ...s },
      { profile: args.profile || 'balanced', amountUsd: args.amountUsd || null }) };
  }
  if (name === 'sentinel_ledger') {
    const ledger = loadLedger();
    return { mode: client.mode, accuracy: computeAccuracy(ledger), entries: ledger.entries.slice(-50).reverse() };
  }
  throw new Error(`unknown tool: ${name}`);
}

const send = obj => process.stdout.write(JSON.stringify(obj) + '\n');
const rl = createInterface({ input: process.stdin });
rl.on('line', async line => {
  if (!line.trim()) return;
  let msg; try { msg = JSON.parse(line); } catch { return; }
  const { id, method, params } = msg;
  try {
    if (method === 'initialize') send({ jsonrpc: '2.0', id, result: { protocolVersion: params?.protocolVersion || '2024-11-05', capabilities: { tools: {} }, serverInfo: { name: 'sentinel', version: '1.0.0' } } });
    else if (method === 'notifications/initialized') { /* no reply */ }
    else if (method === 'ping') send({ jsonrpc: '2.0', id, result: {} });
    else if (method === 'tools/list') send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    else if (method === 'tools/call') {
      const out = await callTool(params.name, params.arguments || {});
      send({ jsonrpc: '2.0', id, result: { content: [{ type: 'text', text: JSON.stringify(out, null, 2) }] } });
    } else if (id !== undefined) send({ jsonrpc: '2.0', id, error: { code: -32601, message: `method not found: ${method}` } });
  } catch (e) {
    if (id !== undefined) send({ jsonrpc: '2.0', id, error: { code: -32000, message: String(e.message || e) } });
  }
});
