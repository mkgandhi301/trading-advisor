function makeCandles(base, drift, count = 90) {
  const out = [];
  let p = base;
  for (let i = 0; i < count; i++) {
    const wave = Math.sin(i / 5) * base * 0.0012;
    const move = drift + wave + Math.cos(i * 1.7) * base * 0.0007;
    const open = p, close = p + move;
    out.push({
      time: new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10),
      open: +open.toFixed(2),
      high: +(Math.max(open, close) + base * 0.001).toFixed(2),
      low: +(Math.min(open, close) - base * 0.001).toFixed(2),
      close: +close.toFixed(2),
      volume: 100000 + (i % 9) * 12000
    });
    p = close;
  }
  return out;
}
export function getDemoMarket() {
  return {
    mode: "DEMO — SYNTHETIC DATA",
    timestamp: new Date().toISOString(),
    instruments: [
      { symbol: "NIFTY", label: "NIFTY 50", last: 24185.4, changePct: 0.42, candles: makeCandles(23800, 9.5) },
      { symbol: "BANKNIFTY", label: "BANK NIFTY", last: 51842.7, changePct: -0.18, candles: makeCandles(52600, -8.2) }
    ],
    note: "Synthetic sample values for interface testing only. Not live prices, not historical exchange data and not trading signals."
  };
}
