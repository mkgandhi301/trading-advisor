import test from "node:test";
import assert from "node:assert/strict";
import { evaluateRisk } from "./risk.js";

test("one lot fits the ₹1,000 budget in the example", () => {
  const r = evaluateRisk({capital:50000,riskPct:2,entryPremium:150,stopPremium:125,lotSize:25,lots:1,estimatedCosts:80});
  assert.equal(r.plannedRisk,705);
  assert.equal(r.allowed,true);
});
test("risk gate rejects a trade above budget", () => {
  const r = evaluateRisk({capital:50000,riskPct:2,entryPremium:200,stopPremium:150,lotSize:25,lots:1,estimatedCosts:100});
  assert.equal(r.allowed,false);
});
