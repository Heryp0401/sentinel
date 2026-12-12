# CoinGecko Long Tail — research & battle plan (2026-12-12)

Target: AI Agents track. Minimum paid place = top 3 ($3,000/$2,000/$1,250 USDC). Focus: champion.
Deadline: submit by 15 Dec 2026 23:59 UTC (16 Dec 06:59 WIB). Winners 22 Dec. API key claim by 12 Dec 23:59 UTC.
Judging: usefulness, CoinGecko data at work, execution (judge runs from README), Solana integration, design/demo. Lens: acts reliably on its own, answers grounded in data.

## Rules that shape code
- CoinGecko data core + attributed everywhere; scores/decisions labeled as ours, not CoinGecko fields.
- Solana use required (onchain data counts). Working build only, built during hackathon.
- README: setup, .env.example, "How CoinGecko API is used", "How Solana is used", 2-4 screenshots. Demo video ≤3 min. Public GitHub repo. Live demo link.
- Leaked key = disqualified. Key server-side only, never in repo/client.
- Megafilter no_honeypot unsupported on Solana → use good_gt_score + token info mint/freeze/holders.

## API map (Analyst key, pro-api.coingecko.com/api/v3, x-cg-pro-api-key)
- new_pools / trending_pools (Solana) — patrol feed
- pools/megafilter — screen liquidity/volume/age/checks
- tokens/{mint}/info — GT score, mint/freeze authority, holder distribution
- tokens/{mint}?include=top_pools — market data, reserves, buys/sells
- tokens/{mint}/top_holders, holders_chart — concentration + growth
- tokens/{mint}/trades — wash/bundler signals, sell pressure
- tokens/{mint}/top_traders — smart-money vs insider PnL
- pools/{pool}/ohlcv — momentum/volatility
- wallets/{addr}/pnl, balances — trader quality

## Competitor scan (public entries, do not copy)
- murmuration: 3D visualization of long tail (Analytics-leaning). Pretty, not an agent that acts.
- fillable: exit-liquidity receipts/dossier. Strong data depth, tool not autonomous agent.
- SolGuard MCP: policy gate for agent swaps + audit ledger. Closest rival in AI Agents; defensive gate, simulated execution.
- Builder-kit recipe (market-agent): news brief linked to wallet. Reskin = disqualified.

## Differentiation — our concept: SENTINEL
Autonomous rug-radar agent that patrols Solana's long tail 24/7:
1. Patrol loop: every N minutes scan new+trending pools (megafilter-screened).
2. Due diligence per token: authority flags, holder concentration/growth, liquidity depth + exit-slippage simulation at $100/$1k/$10k, wash-volume ratio, sell pressure, top-trader PnL concentration, GT score.
3. Verdict: CLEAR / WATCH / AVOID with grounded evidence — every number traceable to an endpoint call, shown in UI.
4. Decision ledger with outcome tracking: re-check price/liquidity/holders at +1h/+6h/+24h; publish agent accuracy (did AVOID tokens actually bleed?). Nobody else verifies their own calls.
5. Interfaces: web console (live patrol feed, token dossier, ledger accuracy), MCP server tools (sentinel_scan, sentinel_verdict, sentinel_ledger) so other agents can call it, CLI.
Why it wins: truly autonomous (lens), grounded (evidence per number), useful (rug avoidance is Solana's #1 pain), execution depth (loop+ledger+MCP), memorable demo (watch it catch a live rug-risk token, then show its track record).

## Demo video plan (≤3 min)
0:00-0:15 problem: new Solana tokens rug daily, humans can't patrol 24/7.
0:15-1:45 live: patrol feed → agent flags a real token → dossier evidence → verdict.
1:45-2:30 ledger: past verdicts vs outcomes, accuracy number.
2:30-3:00 MCP call from another agent + how CoinGecko/Solana power it.

## Build order
Day 1 (12 Dec): claim key, scaffold, CoinGecko client, scoring engine + tests on fixtures, patrol loop CLI.
Day 2: web console, dossier, ledger + outcome tracker, MCP server.
Day 3: polish UI, screenshots, README, demo video, deploy live demo.
Day 4 (15 Dec): verify fresh-clone run, submit early (credit), build-in-public post (ACC).
