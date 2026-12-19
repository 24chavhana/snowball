import type {
  Journey,
  Option,
  SweepResult,
  SweepStep,
  WhatIfOutcome,
  WhatIfScenario,
} from './types.js';
import { rescue } from './rescue.js';

/**
 * What-If Lab: runs multiple hypothetical scenarios without mutating saved state.
 */
export function whatIf(
  journey: Journey,
  scenarios: WhatIfScenario[],
  options: Option[],
): WhatIfOutcome[] {
  return scenarios.map((scenario) => {
    const plan = rescue(journey, scenario.disruption, options);
    return {
      scenario,
      consequencesCount: plan.ripple.impactCount,
      bestRoute: plan.recommended ? plan.recommended.label : null,
      extraFare: plan.recommended ? plan.recommended.fare : null,
      bufferMin: plan.recommended ? plan.recommended.bufferMin : null,
      feasible: Boolean(plan.recommended),
    };
  });
}

/**
 * Delay sweep across 0..maxMin (default 0..360 min step 30).
 * Identifies the first break point and the maximum safe margin before downstream breaks.
 */
export function sweep(
  journey: Journey,
  legId: string,
  options: Option[],
  maxMin = 360,
  stepMin = 30,
): SweepResult {
  const steps: SweepStep[] = [];
  let firstBreakMin: number | null = null;
  let safeMarginMin = 0;

  for (let d = 0; d <= maxMin; d += stepMin) {
    const plan = rescue(journey, { legId, delayMin: d }, options);
    const brokenCount = plan.ripple.brokenLegIds.length + plan.ripple.atRiskMomentIds.length;
    const affectedCount = plan.ripple.affectedLegIds.length;

    let outcome: SweepStep['outcome'] = 'safe';
    if (brokenCount > 0) {
      outcome = 'broken';
      if (firstBreakMin === null) firstBreakMin = d;
    } else if (affectedCount > 0) {
      outcome = 'affected';
    } else {
      safeMarginMin = d;
    }

    steps.push({
      delayMin: d,
      impactCount: plan.ripple.impactCount,
      outcome,
      brokenCount,
      feasibleCount: plan.evaluated.filter((e) => e.feasible).length,
      bestFare: plan.recommended ? plan.recommended.fare : null,
    });
  }

  return {
    legId,
    steps,
    firstBreakMin,
    safeMarginMin,
  };
}
