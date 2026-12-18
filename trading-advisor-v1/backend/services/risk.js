export function evaluateRisk({ capital, riskPct, entryPremium, stopPremium, lotSize, lots = 1, estimatedCosts = 0 }) {
  const riskBudget = capital * (riskPct / 100);
  const perUnitRisk = Math.abs(entryPremium - stopPremium);
  const quantity = lotSize * lots;
  const plannedRisk = perUnitRisk * quantity + estimatedCosts;
  const premiumOutlay = entryPremium * quantity;
  const valid = [capital, riskPct, entryPremium, stopPremium, lotSize, lots].every(Number.isFinite)
    && capital > 0 && riskPct > 0 && entryPremium > 0 && stopPremium >= 0
    && lotSize > 0 && lots > 0 && entryPremium > stopPremium;
  return {
    riskBudget, quantity, plannedRisk, premiumOutlay,
    allowed: valid && plannedRisk <= riskBudget && premiumOutlay <= capital,
    reason: !valid ? "Invalid contract or risk inputs" :
      plannedRisk > riskBudget ? "Planned loss exceeds risk budget" :
      premiumOutlay > capital ? "Premium outlay exceeds available capital" : "Risk checks passed"
  };
}
