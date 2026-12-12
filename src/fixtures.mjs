// DEMO DATA — fictional Solana tokens used only when no CoinGecko API key is
// configured, so judges can run Sentinel instantly. Clearly labeled in UI/API
// as mode:"demo". With COINGECKO_API_KEY set, every number is live CoinGecko data.

export const DEMO_TOKENS = [
  { mint:'DemoClear1111111111111111111111111111111111', name:'Harbor Protocol', symbol:'HARBOR', dex:'raydium', poolAgeHours: 24*180, priceUsd: 1.84, marketCapUsd: 48_000_000, reserveUsd: 2_400_000, volume24hUsd: 4_900_000, buys24h: 1820, sells24h: 1690, mintAuthority:null, freezeAuthority:null, top10HolderPct: 11.8, gtScore: 88, holderCount: 41200, holderChange7dPct: 3.9 , lpStatus:'burned', top1HolderPct:3.1, hhi:0.008, nakamoto:38, uniqueTraderRatio:0.71, sameSlotBuyCluster:1, holderDistribution:{top10:11.8,band11_20:6.4,band21_40:9.1,rest:72.7} },
  { mint:'DemoClear2222222222222222222222222222222222', name:'Solstice Index', symbol:'SOLX', dex:'orca', poolAgeHours: 24*95, priceUsd: 0.412, marketCapUsd: 12_600_000, reserveUsd: 890_000, volume24hUsd: 1_150_000, buys24h: 640, sells24h: 590, mintAuthority:null, freezeAuthority:null, top10HolderPct: 17.4, gtScore: 79, holderCount: 12800, holderChange7dPct: 1.6 , lpStatus:'long_lock', top1HolderPct:4.4, hhi:0.014, nakamoto:24, uniqueTraderRatio:0.66, sameSlotBuyCluster:1, holderDistribution:{top10:17.4,band11_20:8.2,band21_40:11.5,rest:62.9} },
  { mint:'DemoWatch3333333333333333333333333333333333', name:'MoonFerret', symbol:'FERRET', dex:'pumpswap', poolAgeHours: 31, priceUsd: 0.00042, marketCapUsd: 840_000, reserveUsd: 96_000, volume24hUsd: 1_900_000, buys24h: 2400, sells24h: 2210, mintAuthority:null, freezeAuthority:null, top10HolderPct: 38.5, gtScore: 52, holderCount: 3100, holderChange7dPct: 18.2 , lpStatus:'burned', top1HolderPct:9.8, hhi:0.061, nakamoto:9, uniqueTraderRatio:0.44, sameSlotBuyCluster:2, holderDistribution:{top10:38.5,band11_20:14.2,band21_40:16.8,rest:30.5} },
  { mint:'DemoWatch4444444444444444444444444444444444', name:'TurboShrimp', symbol:'SHRIMP', dex:'raydium', poolAgeHours: 9, priceUsd: 0.000091, marketCapUsd: 310_000, reserveUsd: 41_000, volume24hUsd: 720_000, buys24h: 980, sells24h: 1010, mintAuthority:null, freezeAuthority:null, top10HolderPct: 44.1, gtScore: 47, holderCount: 940, holderChange7dPct: 42.0 , lpStatus:'short_lock', top1HolderPct:14.6, hhi:0.098, nakamoto:6, uniqueTraderRatio:0.31, sameSlotBuyCluster:3, holderDistribution:{top10:44.1,band11_20:15.9,band21_40:17.4,rest:22.6} },
  { mint:'DemoAvoid5555555555555555555555555555555555', name:'SafeMoonSol', symbol:'SAFESOL', dex:'pumpswap', poolAgeHours: 3, priceUsd: 0.000018, marketCapUsd: 145_000, reserveUsd: 9_800, volume24hUsd: 980_000, buys24h: 410, sells24h: 760, mintAuthority:'DemoCreatorWallet55555555555555555555555', freezeAuthority:'DemoCreatorWallet55555555555555555555555', top10HolderPct: 71.6, gtScore: 21, holderCount: 388, holderChange7dPct: -28.0 , lpStatus:'deployer_held', top1HolderPct:31.2, hhi:0.284, nakamoto:2, uniqueTraderRatio:0.12, sameSlotBuyCluster:7, holderDistribution:{top10:71.6,band11_20:12.8,band21_40:8.9,rest:6.7} },
  { mint:'DemoAvoid6666666666666666666666666666666666', name:'ElonCatAI', symbol:'ECAI', dex:'meteora', poolAgeHours: 6, priceUsd: 0.00027, marketCapUsd: 520_000, reserveUsd: 22_000, volume24hUsd: 2_600_000, buys24h: 1300, sells24h: 2100, mintAuthority:'DemoCreatorWallet66666666666666666666666', freezeAuthority:null, top10HolderPct: 63.2, gtScore: 29, holderCount: 1210, holderChange7dPct: -12.5 , lpStatus:'deployer_held', top1HolderPct:22.7, hhi:0.193, nakamoto:3, uniqueTraderRatio:0.18, sameSlotBuyCluster:5, holderDistribution:{top10:63.2,band11_20:13.5,band21_40:11.2,rest:12.1} },
  { mint:'DemoWatch7777777777777777777777777777777777', name:'Cactus Finance', symbol:'CACT', dex:'orca', poolAgeHours: 24*22, priceUsd: 0.067, marketCapUsd: 2_900_000, reserveUsd: 210_000, volume24hUsd: 380_000, buys24h: 210, sells24h: 260, mintAuthority:null, freezeAuthority:'DemoOpsWallet777777777777777777777777777', top10HolderPct: 24.9, gtScore: 61, holderCount: 5400, holderChange7dPct: -6.1 , lpStatus:'long_lock', top1HolderPct:6.2, hhi:0.021, nakamoto:18, uniqueTraderRatio:0.58, sameSlotBuyCluster:1, holderDistribution:{top10:24.9,band11_20:10.6,band21_40:14.3,rest:50.2} },
  { mint:'DemoClear8888888888888888888888888888888888', name:'Driftwood DAO', symbol:'DRIFTW', dex:'raydium', poolAgeHours: 24*240, priceUsd: 3.27, marketCapUsd: 91_000_000, reserveUsd: 5_100_000, volume24hUsd: 6_800_000, buys24h: 980, sells24h: 940, mintAuthority:null, freezeAuthority:null, top10HolderPct: 14.2, gtScore: 91, holderCount: 68900, holderChange7dPct: 2.2 , lpStatus:'burned', top1HolderPct:2.6, hhi:0.006, nakamoto:44, uniqueTraderRatio:0.74, sameSlotBuyCluster:1, holderDistribution:{top10:14.2,band11_20:7.1,band21_40:9.8,rest:68.9} },
  { mint:'DemoHoneypot999999999999999999999999999999', name:'YieldVault Pro', symbol:'YVAULT', dex:'raydium', poolAgeHours: 24*14, priceUsd: 0.88, marketCapUsd: 6_400_000, reserveUsd: 720_000, volume24hUsd: 910_000, buys24h: 820, sells24h: 140, mintAuthority:null, freezeAuthority:null, top10HolderPct: 16.9, gtScore: 74, holderCount: 9200, holderChange7dPct: 5.4, lpStatus:'long_lock', top1HolderPct:5.0, hhi:0.017, nakamoto:21, uniqueTraderRatio:0.62, sameSlotBuyCluster:1, permanentDelegate:'DemoDelegateWallet99999999999999999999', transferFeePct: 12, holderDistribution:{top10:16.9,band11_20:8.8,band21_40:12.4,rest:61.9} },
  { mint:'DemoNewbornAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA', name:'JustLaunched', symbol:'JUST', dex:'pumpswap', poolAgeHours: 0.2, priceUsd: 0.0000031, marketCapUsd: null, reserveUsd: null, volume24hUsd: null, buys24h: null, sells24h: null, top10HolderPct: null, gtScore: null, holderCount: null, holderChange7dPct: null, lpStatus:'unknown', holderDistribution:null },
];

// Fill 1h-window fields for demo fixtures (fictional, labeled demo) so the
// console never shows empty cells next to rich live rows. JUST stays null:
// it is the intentional missing-data example.
for (const t of DEMO_TOKENS) {
  if (t.volume24hUsd == null) continue;
  const tape = t.buys24h / Math.max(1, t.buys24h + t.sells24h);
  t.volume1hUsd = Math.round(t.volume24hUsd * 0.07);
  t.buys1h = Math.max(1, Math.round(t.buys24h / 18));
  t.sells1h = Math.max(1, Math.round(t.sells24h / 18));
  t.buyers1h = Math.max(1, Math.round(t.buys1h * (t.uniqueTraderRatio ?? 0.5)));
  t.sellers1h = Math.max(1, Math.round(t.sells1h * (t.uniqueTraderRatio ?? 0.5)));
  t.buyers24h = Math.round(t.buys24h * (t.uniqueTraderRatio ?? 0.5));
  t.sellers24h = Math.round(t.sells24h * (t.uniqueTraderRatio ?? 0.5));
  t.uniqueTraders1h = t.buyers1h + t.sellers1h;
  t.uniqueTraders24h = t.buyers24h + t.sellers24h;
  t.priceChange1hPct = Math.round(((tape - 0.5) * 18 + (t.holderChange7dPct ?? 0) / 10) * 10) / 10;
  t.priceChange24hPct = Math.round(((tape - 0.5) * 64 + (t.holderChange7dPct ?? 0) / 2) * 10) / 10;
  t.fdvUsd = t.marketCapUsd;
}

export function demoEvidence(mint) {
  const t = DEMO_TOKENS.find(x => x.mint === mint) || DEMO_TOKENS[0];
  return { ...t, sources: ['demo-fixture'], mode: 'demo' };
}
