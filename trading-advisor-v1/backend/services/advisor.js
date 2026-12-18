import { analyse } from "./indicators.js";
import { evaluateRisk } from "./risk.js";

export function buildRecommendation({ candles, instrument, capital = 50000, riskPct = 2 }) {
  const a = analyse(candles);
  if (a.trend === "INSUFFICIENT_DATA" || a.rsi14 == null || a.atr14 == null) {
    return { action: "WAIT", score: 0, status: "INSUFFICIENT_DATA", analysis: a, reasons: ["Not enough candles to evaluate the setup."] };
  }

  let score = 0;
  const reasons = [];
  if (a.trend === "BULLISH") { score += 25; reasons.push("Price and EMA structure are bullish."); }
  if (a.trend === "BEARISH") { score += 25; reasons.push("Price and EMA structure are bearish."); }
  if (a.rsi14 >= 50 && a.rsi14 <= 68 && a.trend === "BULLISH") { score += 20; reasons.push("RSI supports bullish momentum without being extremely overbought."); }
  if (a.rsi14 <= 50 && a.rsi14 >= 32 && a.trend === "BEARISH") { score += 20; reasons.push("RSI supports bearish momentum without being extremely oversold."); }
  if (a.last > a.ema20 && a.trend === "BULLISH") { score += 20; reasons.push("Close is above EMA20."); }
  if (a.last < a.ema20 && a.trend === "BEARISH") { score += 20; reasons.push("Close is below EMA20."); }
  if (a.atr14 > 0) { score += 10; reasons.push("ATR is available for volatility-aware planning."); }
  score = Math.min(score, 75);

  const action = score >= 60 && a.trend === "BULLISH" ? "CALL_SETUP_CANDIDATE"
    : score >= 60 && a.trend === "BEARISH" ? "PUT_SETUP_CANDIDATE" : "WAIT";

  return {
    instrument, action, score, status: "RESEARCH_ONLY",
    analysis: a,
    reasons: reasons.length ? reasons : ["Conditions do not meet the initial setup rules."],
    riskPolicy: { capital, riskPct, maxRiskINR: capital * riskPct / 100 },
    contractSelection: "Not generated: requires verified live option-chain, expiry, lot-size and liquidity data.",
    disclaimer: "A directional candidate is not an executable trade recommendation. Option contract and risk checks are still required."
  };
}
