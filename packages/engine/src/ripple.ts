import type { Consequence, Disruption, JourneyGraph, Leg, RippleResult } from './types.js';
import { formatDelayLabel, parseTimeToMin } from './time.js';
import { sortMomentsByPriority } from './graph.js';

function legNoun(leg: Leg): string {
  switch (leg.mode) {
    case 'train':
      return 'train';
    case 'flight':
      return 'flight';
    case 'bus':
      return 'bus';
    case 'cab':
      return 'cab';
    case 'hotel':
      return 'hotel check-in';
    default:
      return 'leg';
  }
}

/**
 * Ripple Engine: propagates a single disruption across connected legs and moments.
 * - Leg broken if projected arrival + required buffer > next leg's departure, or source cancelled.
 * - Hotel affected (deferred) if deferrable and upstream leg slipped or broke.
 * - Moment at risk if projected arrival + transferMin > deadline (or upstream cancelled).
 */
export function traceRipple(graph: JourneyGraph, disruption: Disruption): RippleResult {
  const consequences: Consequence[] = [];
  const brokenLegIds: string[] = [];
  const affectedLegIds: string[] = [];
  const atRiskMomentIds: string[] = [];
  const projectedLegTimes: RippleResult['projectedLegTimes'] = {};

  const transportLegs = graph.legs.filter((l) => l.mode !== 'hotel');
  const hotelLegs = graph.legs.filter((l) => l.mode === 'hotel');

  const sourceIdx = transportLegs.findIndex((l) => l.id === disruption.legId);
  const effectiveDelay = disruption.cancelled ? 0 : Math.max(0, disruption.delayMin ?? 0);
  const isActive = Boolean(disruption.cancelled) || effectiveDelay > 0;

  if (!isActive || sourceIdx === -1) {
    for (const leg of graph.legs) {
      const planned = parseTimeToMin(leg.mode === 'hotel' ? leg.checkIn : leg.arrives);
      projectedLegTimes[leg.id] = {
        plannedMin: planned,
        projectedMin: planned,
        missed: false,
        deferred: false,
      };
    }
    return {
      consequences: [],
      impactCount: 0,
      brokenLegIds: [],
      affectedLegIds: [],
      atRiskMomentIds: [],
      projectedLegTimes,
    };
  }

  const sourceLeg = transportLegs[sourceIdx];
  const srcPlannedArr = parseTimeToMin(sourceLeg.arrives);
  const srcProjectedArr =
    disruption.cancelled || srcPlannedArr === null ? null : srcPlannedArr + effectiveDelay;

  projectedLegTimes[sourceLeg.id] = {
    plannedMin: srcPlannedArr,
    projectedMin: srcProjectedArr,
    missed: Boolean(disruption.cancelled),
    deferred: false,
  };

  consequences.push({
    kind: 'source',
    legId: sourceLeg.id,
    title: disruption.cancelled
      ? `Your ${legNoun(sourceLeg)} is cancelled`
      : `Your ${legNoun(sourceLeg)} arrives ${formatDelayLabel(effectiveDelay)}`,
    detail: disruption.cancelled
      ? 'The planned leg cannot operate and breaks downstream connections.'
      : `The planned arrival slips by ${formatDelayLabel(effectiveDelay).replace(' late', '')}.`,
  });

  // Propagate through subsequent transport legs
  let currentArrivalMin = srcProjectedArr;
  let upstreamCancelled = Boolean(disruption.cancelled);
  let downstreamBroken = Boolean(disruption.cancelled);

  for (let i = 0; i < transportLegs.length; i++) {
    if (i < sourceIdx) {
      const leg = transportLegs[i];
      const planned = parseTimeToMin(leg.arrives);
      projectedLegTimes[leg.id] = {
        plannedMin: planned,
        projectedMin: planned,
        missed: false,
        deferred: false,
      };
      continue;
    }
    if (i === sourceIdx) continue;

    const leg = transportLegs[i];
    const depMin = parseTimeToMin(leg.departs);
    const arrMin = parseTimeToMin(leg.arrives);
    const buffer = Math.max(0, leg.bufferMin ?? 0);

    let missed = false;
    let reason = '';

    if (upstreamCancelled) {
      missed = true;
      reason = `Upstream ${legNoun(sourceLeg)} was cancelled.`;
    } else if (currentArrivalMin !== null && depMin !== null) {
      if (currentArrivalMin > depMin) {
        missed = true;
        reason = 'It leaves before you arrive.';
      } else if (currentArrivalMin + buffer > depMin) {
        missed = true;
        const shortBy = currentArrivalMin + buffer - depMin;
        reason = `Transfer buffer is short by ${shortBy} min (needs ${buffer} min).`;
      }
    }

    if (missed) {
      brokenLegIds.push(leg.id);
      downstreamBroken = true;
      projectedLegTimes[leg.id] = {
        plannedMin: arrMin,
        projectedMin: null,
        missed: true,
        deferred: false,
      };
      consequences.push({
        kind: 'broken',
        legId: leg.id,
        title: `Your connecting ${legNoun(leg)} is missed`,
        detail: reason,
      });
      upstreamCancelled = true;
      currentArrivalMin = null;
    } else {
      projectedLegTimes[leg.id] = {
        plannedMin: arrMin,
        projectedMin: arrMin,
        missed: false,
        deferred: false,
      };
      currentArrivalMin = arrMin;
    }
  }

  // Hotels affected (deferred) when upstream broke or delayed past check-in
  for (const hotel of hotelLegs) {
    const checkInMin = parseTimeToMin(hotel.checkIn);
    const delayedPastCheckIn =
      downstreamBroken ||
      (srcProjectedArr !== null && checkInMin !== null && srcProjectedArr > checkInMin);

    if (delayedPastCheckIn) {
      affectedLegIds.push(hotel.id);
      projectedLegTimes[hotel.id] = {
        plannedMin: checkInMin,
        projectedMin: srcProjectedArr,
        missed: false,
        deferred: true,
      };
      const isDeferrable = hotel.deferrable !== false;
      consequences.push({
        kind: 'affected',
        legId: hotel.id,
        title: isDeferrable ? 'Hotel check-in can wait' : 'Hotel check-in is impacted',
        detail: isDeferrable
          ? 'It is optional and can be deferred.'
          : 'You may arrive past the standard check-in window.',
      });
    } else {
      projectedLegTimes[hotel.id] = {
        plannedMin: checkInMin,
        projectedMin: checkInMin,
        missed: false,
        deferred: false,
      };
    }
  }

  // Moments at risk (sorted by Moment Lock priority)
  const orderedMoments = sortMomentsByPriority(graph.moments);
  for (const moment of orderedMoments) {
    const deadlineMin = parseTimeToMin(moment.deadline);
    const transferMin = Math.max(0, moment.transferMin ?? 0);

    const momentAtRisk =
      downstreamBroken ||
      (currentArrivalMin !== null &&
        deadlineMin !== null &&
        currentArrivalMin + transferMin > deadlineMin);

    if (momentAtRisk) {
      atRiskMomentIds.push(moment.id);
      consequences.push({
        kind: 'atRisk',
        momentId: moment.id,
        title:
          orderedMoments.length === 1
            ? 'Your must-reach event'
            : `${moment.name || 'Your event'} (${moment.priority})`,
        detail:
          moment.priority === 'flexible'
            ? 'Timing may shift, though this moment is marked flexible.'
            : 'The deadline is at risk.',
      });
    }
  }

  return {
    consequences,
    impactCount: consequences.length,
    brokenLegIds,
    affectedLegIds,
    atRiskMomentIds,
    projectedLegTimes,
  };
}
