// Alert formatter — Telegram/Discord-ready verdict alerts (Markdown).
// Pure formatting, no network: pipe the output to any bot/webhook you control.
const ICON = { CLEAR: '🟢', WATCH: '🟡', AVOID: '🔴' };
const esc = (s) => String(s ?? '').replace(/([_*`[\]()~>#+\-=|{}.!])/g, '\\$1'); // Telegram MarkdownV2

export function formatAlert(v, { platform = 'telegram' } = {}) {
  const icon = ICON[v.verdict] ?? '⚪';
  const conf = Math.round((v.confidence ?? 0) * 100);
  const flags = (v.flags ?? []).slice(0, 4).map(f => `• ${f.detail}`).join('\n') || '• No major risk flags';
  const hard = v.hardRejects?.length ? `\n⛔ HARD REJECT: ${v.hardRejects.join(' · ')}` : '';
  const slip = v.exitSlippage?.usd1000 == null ? '—' : `${(v.exitSlippage.usd1000 * 100).toFixed(1)}%`;
  if (platform === 'discord') {
    return [
      `${icon} **SENTINEL ${v.verdict}** — **${v.name}** ($${v.symbol})`,
      `Risk **${v.risk}/100** · confidence ${conf}% · exit $1k slippage ${slip}${hard}`,
      flags,
      `\`${v.mint}\``,
      `Data provided by CoinGecko · verdict is Sentinel's own computation · not financial advice`,
    ].join('\n');
  }
  return [
    `${icon} *SENTINEL ${esc(v.verdict)}* — *${esc(v.name)}* \\($${esc(v.symbol)}\\)`,
    `Risk *${v.risk}/100* · confidence ${conf}% · exit $1k slippage ${esc(slip)}${esc(hard)}`,
    esc(flags),
    `\`${v.mint}\``,
    esc(`Data provided by CoinGecko · verdict is Sentinel's own computation · not financial advice`),
  ].join('\n');
}

export function formatPatrolDigest(verdicts, opts = {}) {
  const counts = { CLEAR: 0, WATCH: 0, AVOID: 0 };
  for (const v of verdicts) if (counts[v.verdict] !== undefined) counts[v.verdict]++;
  const head = `🐈‍⬛ SENTINEL patrol — ${verdicts.length} tokens: 🟢 ${counts.CLEAR} CLEAR · 🟡 ${counts.WATCH} WATCH · 🔴 ${counts.AVOID} AVOID`;
  const alerts = verdicts.filter(v => v.verdict !== 'CLEAR').map(v => formatAlert(v, opts));
  return [head, ...alerts].join('\n\n');
}
