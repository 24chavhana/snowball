import type {
  ChangeItem,
  ClosestMiss,
  Disruption,
  Evaluated,
  Journey,
  Mode,
  Moment,
  Option,
  RescuePlan,
  SacrificedMoment,
} from './types.js';
import { buildGraph, sortMomentsByPriority } from './graph.js';
import { traceRipple } from './ripple.js';
import {
  formatCurrency,
  formatMinToHHMM,
  getCurrencyScale,
  mulberry32,
  parseTimeToMin,
} from './time.js';

function buildTradeOffText(opt: {
  mode: Mode;
  feasible: boolean;
  bufferMin: number;
  overBy?: number;
  lateByMin?: number;
  currency: string;
}): string {
  const comfort =
    opt.mode === 'flight' ? 'Fastest' : opt.mode === 'train' ? 'Balanced' : opt.mode === 'cab' ? 'Direct door-to-door' : 'Lowest fare';

  if (opt.feasible) {
    if (opt.bufferMin === 0) return `${comfort} · right at the deadline, no spare buffer`;
    return `${comfort} · ${opt.bufferMin} min spare buffer`;
  }
  const parts: string[] = [];
  if (opt.overBy) parts.push(`exceeds budget by ${formatCurrency(opt.overBy, opt.currency)}`);
  if (opt.lateByMin) parts.push(`arrives ${opt.lateByMin} min past deadline`);
  return `${comfort} · ${parts.join(' and ')}`;
}

/**
 * Evaluates candidate replacement options against a single moment's deadline and budget.
 */
export function evaluateOptions(journey: Journey, moment: Moment | null, options: Option[]): Evaluated[] {
  const budgetLimit = Math.max(0, journey.budget.limit);
  const currency = journey.budget.currency || 'INR';
  const deadlineMin = moment ? parseTimeToMin(moment.deadline) : null;
  const transferMin = moment ? Math.max(0, moment.transferMin ?? 0) : 0;

  return options.map((opt) => {
    const arrMin = parseTimeToMin(opt.arrives);
    const arrivalAtMomentMin = arrMin !== null ? arrMin + transferMin : null;
    const reasons: ('over_budget' | 'too_late')[] = [];
    let overBy: number | undefined;
    let lateByMin: number | undefined;
    let bufferMin = 0;

    if (opt.fare > budgetLimit) {
      reasons.push('over_budget');
      overBy = opt.fare - budgetLimit;
    }

    if (arrivalAtMomentMin !== null && deadlineMin !== null) {
      bufferMin = deadlineMin - arrivalAtMomentMin;
      if (bufferMin < 0) {
        reasons.push('too_late');
        lateByMin = Math.abs(bufferMin);
      }
    }

    const feasible = reasons.length === 0;
    const tradeOff = buildTradeOffText({
      mode: opt.mode,
      feasible,
      bufferMin,
      overBy,
      lateByMin,
      currency,
    });

    return {
      ...opt,
      arrivalAtMoment: arrivalAtMomentMin !== null ? formatMinToHHMM(arrivalAtMomentMin) : opt.arrives,
      bufferMin,
      feasible,
      reasons,
      overBy,
      lateByMin,
      tradeOff,
    };
  });
}

/**
 * Ranks evaluated options:
 * - Feasible first, sorted by lowest fare, then largest buffer.
 * - Infeasible sorted by smallest violation (budget ratio + time miss).
 */
export function rankOptions(evaluated: Evaluated[], budgetLimit = 2000): Evaluated[] {
  const safeBudget = Math.max(1, budgetLimit);
  return [...evaluated].sort((a, b) => {
    if (a.feasible !== b.feasible) return a.feasible ? -1 : 1;
    if (a.feasible && b.feasible) {
      if (a.fare !== b.fare) return a.fare - b.fare;
      return b.bufferMin - a.bufferMin;
    }
    const scoreA = (a.overBy ?? 0) / safeBudget + (a.lateByMin ?? 0) / 60;
    const scoreB = (b.overBy ?? 0) / safeBudget + (b.lateByMin ?? 0) / 60;
    if (Math.abs(scoreA - scoreB) > 1e-6) return scoreA - scoreB;
    return a.fare - b.fare;
  });
}

/**
 * Generates deterministic simulated alternative routes using mulberry32.
 * Always produces 3 options: train (mid), flight (fastest/priciest), bus (slowest/cheapest).
 */
export function generateSimulatedOptions(
  journey: Journey,
  _disruption: Disruption,
  seed = 2026,
): Option[] {
  const rand = mulberry32(seed);
  const scale = getCurrencyScale(journey.budget.currency || 'INR');
  const roundFare = (baseInr: number) => {
    const raw = baseInr * scale;
    if (scale >= 0.5) return Math.max(50, Math.round(raw / 50) * 50);
    return Math.max(5, Math.round(raw));
  };

  const primaryMoment = sortMomentsByPriority(journey.moments)[0] ?? null;
  const deadlineMin = primaryMoment ? parseTimeToMin(primaryMoment.deadline) ?? 1080 : 1080;
  const transferMin = primaryMoment ? Math.max(0, primaryMoment.transferMin ?? 30) : 30;
  const targetArr = deadlineMin - transferMin;

  // Train: usually feasible or tight
  const trainOffset = Math.round(rand() * 45) - 10; // -10 to +35 min before deadline
  const trainArr = Math.max(360, targetArr - Math.max(0, trainOffset));
  const trainFare = roundFare(1500 + Math.round(rand() * 600));

  // Flight: fastest, priciest
  const flightArr = Math.max(360, targetArr - (45 + Math.round(rand() * 45)));
  const flightFare = roundFare(3800 + Math.round(rand() * 1400));

  // Bus: cheapest, slowest (often late)
  const busOffset = Math.round(rand() * 65) + 15; // 15 to 80 min late
  const busArr = Math.min(1430, targetArr + busOffset);
  const busFare = roundFare(700 + Math.round(rand() * 400));

  return [
    {
      id: `sim-train-${seed}`,
      mode: 'train',
      label: 'Alternative train',
      fare: trainFare,
      arrives: formatMinToHHMM(trainArr),
      source: 'catalog',
    },
    {
      id: `sim-flight-${seed}`,
      mode: 'flight',
      label: 'Flight',
      fare: flightFare,
      arrives: formatMinToHHMM(flightArr),
      source: 'catalog',
    },
    {
      id: `sim-bus-${seed}`,
      mode: 'bus',
      label: 'Bus',
      fare: busFare,
      arrives: formatMinToHHMM(busArr),
      source: 'catalog',
    },
  ];
}

function buildTemplateExplanation(
  recommended: Evaluated | null,
  closestMiss: ClosestMiss | null,
  sacrificed: SacrificedMoment[],
  currency: string,
): string {
  if (!recommended) {
    if (!closestMiss) {
      return 'No alternative routes are available to evaluate yet. Add a custom option to compare against your budget and deadline.';
    }
    const tips: string[] = [];
    if (closestMiss.raiseBudgetBy) {
      tips.push(`raise your budget by ${formatCurrency(closestMiss.raiseBudgetBy, currency)}`);
    }
    if (closestMiss.moveDeadlineByMin) {
      tips.push(`move the deadline by ${closestMiss.moveDeadlineByMin} min`);
    }
    return `No simulated route fits both constraints. Closest option is ${closestMiss.option.label} — to make it work, ${tips.join(' or ')}.`;
  }

  const bufferLine =
    recommended.bufferMin === 0
      ? 'No spare time remains, so leave promptly.'
      : `You keep ${recommended.bufferMin} minutes of spare buffer before your deadline.`;

  const sacrificeLine =
    sacrificed.length > 0
      ? ` Protecting your top-priority moment puts ${sacrificed.map((s) => s.name).join(', ')} past its target time.`
      : '';

  return `The recommended route arrives in time for your event transfer and stays under budget. ${bufferLine}${sacrificeLine}`;
}

/**
 * Full Rescue Mode pipeline:
 * traceRipple + Moment Lock priority selection + evaluateOptions + rankOptions + changesToMake.
 */
export function rescue(
  journey: Journey,
  disruption: Disruption,
  options: Option[],
): RescuePlan {
  const graph = buildGraph(journey);
  const ripple = traceRipple(graph, disruption);
  const orderedMoments = sortMomentsByPriority(journey.moments);
  const activeMoment = orderedMoments.find((m) => m.priority !== 'flexible') ?? orderedMoments[0] ?? null;

  const evaluatedRaw = evaluateOptions(journey, activeMoment, options);
  const evaluated = rankOptions(evaluatedRaw, journey.budget.limit);
  const recommended = evaluated.find((o) => o.feasible) ?? null;

  // Check if lower-priority moments get sacrificed by the recommended route
  const sacrificedMoments: SacrificedMoment[] = [];
  if (recommended && orderedMoments.length > 1) {
    const recArrMin = parseTimeToMin(recommended.arrives);
    for (const m of orderedMoments) {
      if (activeMoment && m.id === activeMoment.id) continue;
      const mDeadline = parseTimeToMin(m.deadline);
      if (recArrMin !== null && mDeadline !== null) {
        const arrivesAtM = recArrMin + Math.max(0, m.transferMin ?? 0);
        if (arrivesAtM > mDeadline) {
          sacrificedMoments.push({
            momentId: m.id,
            name: m.name || 'Secondary moment',
            priority: m.priority,
            lateByMin: arrivesAtM - mDeadline,
          });
        }
      }
    }
  }

  // Build actionable checklist (matches PDF p4 copy)
  const changesToMake: ChangeItem[] = [];
  const brokenLeg = journey.legs.find((l) => ripple.brokenLegIds.includes(l.id));
  if (brokenLeg) {
    changesToMake.push({
      id: `chg-reschedule-${brokenLeg.id}`,
      kind: 'reschedule',
      text: `Reschedule your missed ${brokenLeg.mode === 'other' ? 'connection' : brokenLeg.mode}`,
    });
  } else if (disruption.cancelled) {
    const srcLeg = journey.legs.find((l) => l.id === disruption.legId);
    changesToMake.push({
      id: `chg-cancel-${disruption.legId}`,
      kind: 'reschedule',
      text: `Reschedule your cancelled ${srcLeg?.mode ?? 'leg'}`,
    });
  }

  if (recommended) {
    changesToMake.push({
      id: `chg-book-${recommended.id}`,
      kind: 'book',
      text: 'Book the recommended route',
    });
  }

  const affectedHotel = journey.legs.find(
    (l) => l.mode === 'hotel' && ripple.affectedLegIds.includes(l.id),
  );
  if (affectedHotel) {
    changesToMake.push({
      id: `chg-hotel-${affectedHotel.id}`,
      kind: 'notify',
      text: 'Tell the hotel you will check in late',
    });
  }

  const budgetUsed = recommended ? recommended.fare : 0;
  const budgetSpare = recommended ? Math.max(0, journey.budget.limit - recommended.fare) : journey.budget.limit;

  let closestMiss: ClosestMiss | null = null;
  if (!recommended && evaluated.length > 0) {
    const top = evaluated[0];
    closestMiss = {
      option: top,
      raiseBudgetBy: top.overBy,
      moveDeadlineByMin: top.lateByMin,
    };
  }

  const explanation = buildTemplateExplanation(
    recommended,
    closestMiss,
    sacrificedMoments,
    journey.budget.currency || 'INR',
  );

  return {
    ripple,
    evaluated,
    recommended,
    activeMoment,
    sacrificedMoments,
    changesToMake,
    budgetUsed,
    budgetSpare,
    closestMiss,
    explanation,
  };
}
