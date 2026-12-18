import express from "express";
import { getDemoMarket } from "../services/demo.js";
import { buildRecommendation } from "../services/advisor.js";
import { buildUpstoxAdvisor } from "../services/upstoxAdvisor.js";
import { isUpstoxConfigured } from "../services/upstox.js";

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

router.get("/advisor/status", (_req,res)=>res.json({provider:"UPSTOX",broker:"GROWW",configured:isUpstoxConfigured(),capital:50000,riskPct:2,maxRiskINR:1000,scope:"PRIVATE_PERSONAL_USE"}));

router.get("/advisor/live", async (req,res)=>{
  try {
    if(!isUpstoxConfigured()) return res.status(503).json({error:"Upstox access token is missing. Add UPSTOX_ACCESS_TOKEN in Render Environment.",code:"UPSTOX_NOT_CONFIGURED"});
    const result=await buildUpstoxAdvisor({underlying:String(req.query.underlying||"NIFTY").toUpperCase(),style:String(req.query.style||"both").toLowerCase()});
    res.json(result);
  } catch(error) { res.status(502).json({error:error.message||"Upstox live data request failed.",code:"UPSTOX_DATA_ERROR"}); }
});

router.get("/advisor/signals", (_req,res)=>res.status(410).json({error:"Synthetic demo signals are disabled. Use /advisor/live for real provider data.",code:"DEMO_SIGNALS_DISABLED"}));

router.post("/risk/calculate", (req, res) => {
  import("../services/risk.js")
    .then(({ evaluateRisk }) => res.json(evaluateRisk(req.body)))
    .catch(() => res.status(400).json({ error: "Unable to calculate risk." }));
});

export default router;
