import express from "express";
import { getDemoMarket } from "../services/demo.js";
import { buildRecommendation } from "../services/advisor.js";
import { buildLiveAdvisor } from "../services/liveAdvisor.js";
import { isGrowwConfigured } from "../services/groww.js";

const router = express.Router();

router.get("/health", (_req, res) => res.json({
  ok: true, app: "Indian Options Trading Advisor", version: "1.0.0",
  mode: process.env.DATA_MODE || "demo",
  execution: "DISABLED"
}));

router.get("/market/overview", async (_req, res) => {
  const mode = process.env.DATA_MODE || "demo";
  res.json(getDemoMarket());
});

router.get("/advisor/status", (_req,res)=>res.json({provider:"GROWW",configured:isGrowwConfigured(),capital:50000,riskPct:2,maxRiskINR:1000}));

router.get("/advisor/live", async (req,res)=>{
  try {
    if(!isGrowwConfigured()) return res.status(503).json({error:"Groww API token is not configured. Add GROWW_ACCESS_TOKEN in Render Environment.",code:"GROWW_NOT_CONFIGURED"});
    const result=await buildLiveAdvisor({underlying:String(req.query.underlying||"NIFTY").toUpperCase(),style:String(req.query.style||"both").toLowerCase()});
    res.json(result);
  } catch(error) { res.status(502).json({error:error.message||"Live advisor data request failed.",code:"LIVE_DATA_ERROR"}); }
});

router.get("/advisor/signals", (_req, res) => {
  const market = getDemoMarket();
  const signals = market.instruments.map(item => ({
    ...buildRecommendation({ candles: item.candles, instrument: item.symbol, capital: 50000, riskPct: 2 }),
    source: "SYNTHETIC_DEMO"
  }));
  res.json({ mode: market.mode, signals, note: market.note });
});

router.post("/risk/calculate", (req, res) => {
  import("../services/risk.js")
    .then(({ evaluateRisk }) => res.json(evaluateRisk(req.body)))
    .catch(() => res.status(400).json({ error: "Unable to calculate risk." }));
});

export default router;
