# Sentinel v2 — clean rebuild
Vite + TypeScript + GSAP + ECharts. One canonical dataset (`public/data.json`,
built by `scripts/build-data.mjs` from the CoinGecko patrol pipeline) feeds
every surface — one risk number per token everywhere.
Run: `node scripts/build-data.mjs && vite build` · Test: `node tests/data.test.mjs`
Deploy: copy `dist/` to `../docs/` (GitHub Pages), preserving accuracy/ledger/verdicts JSON.
