import type { GraphEdge, GraphNode, Journey, Leg, Mode, Moment } from './types.js';

const MODE_LABELS: Record<Mode, string> = {
  train: 'Train',
  flight: 'Flight',
  bus: 'Bus',
  cab: 'Cab',
  hotel: 'Hotel',
  other: 'Leg',
};

export function getLegLabel(leg: Leg): string {
  if (leg.mode === 'hotel') return leg.city ? `Hotel · ${leg.city}` : 'Hotel check-in';
  const prefix = MODE_LABELS[leg.mode] || 'Leg';
  if (leg.from && leg.to) return `${prefix}: ${leg.from} → ${leg.to}`;
  return prefix;
}

export function getMomentPriorityWeight(priority: Moment['priority']): number {
  switch (priority) {
    case 'must':
      return 3;
    case 'important':
      return 2;
    case 'flexible':
      return 1;
  }
}

export function sortMomentsByPriority(moments: Moment[]): Moment[] {
  return [...moments].sort((a, b) => {
    const lockDiff = Number(b.locked) - Number(a.locked);
    if (lockDiff !== 0) return lockDiff;
    return getMomentPriorityWeight(b.priority) - getMomentPriorityWeight(a.priority);
  });
}

/**
 * Journey DNA: builds a directed acyclic dependency graph from ordered legs & moments.
 * Edge a -> b means b requires a's arrival + buffer before b's departure.
 * Hotels and moments act as terminal sinks.
 */
export function buildGraph(journey: Journey) {
  const nodes: GraphNode[] = [];
  const edges: GraphEdge[] = [];

  const transportLegs = journey.legs.filter((l) => l.mode !== 'hotel');
  const hotelLegs = journey.legs.filter((l) => l.mode === 'hotel');

  for (const leg of journey.legs) {
    nodes.push({
      id: leg.id,
      kind: 'leg',
      mode: leg.mode,
      label: getLegLabel(leg),
      time: leg.mode === 'hotel' ? leg.checkIn : leg.arrives ?? leg.departs,
    });
  }

  for (const moment of journey.moments) {
    nodes.push({
      id: moment.id,
      kind: 'moment',
      label: moment.name || 'Your event',
      time: moment.deadline,
      priority: moment.priority,
      locked: moment.locked,
    });
  }

  // Sequential transport leg dependencies
  for (let i = 0; i < transportLegs.length - 1; i++) {
    const current = transportLegs[i];
    const next = transportLegs[i + 1];
    const requiredBufferMin = Math.max(0, next.bufferMin ?? 0);
    edges.push({
      from: current.id,
      to: next.id,
      kind: 'connection',
      requiredBufferMin,
      label:
        requiredBufferMin > 0
          ? `needs ${requiredBufferMin} min buffer`
          : 'direct transfer dependency',
    });
  }

  // Hotels depend on the last transport leg (or first if none)
  const lastTransport = transportLegs[transportLegs.length - 1];
  for (const hotel of hotelLegs) {
    if (lastTransport) {
      edges.push({
        from: lastTransport.id,
        to: hotel.id,
        kind: 'deferrable',
        requiredBufferMin: 0,
        label: hotel.deferrable !== false ? 'optional · can be deferred' : 'check-in dependency',
      });
    }
  }

  // Moments depend on the last transport leg (sinks)
  for (const moment of journey.moments) {
    if (lastTransport) {
      edges.push({
        from: lastTransport.id,
        to: moment.id,
        kind: 'deadline',
        requiredBufferMin: Math.max(0, moment.transferMin ?? 0),
        label:
          moment.transferMin > 0
            ? `needs ${moment.transferMin} min transfer to venue`
            : 'hard deadline dependency',
      });
    }
  }

  return {
    nodes,
    edges,
    legs: journey.legs,
    moments: journey.moments,
  };
}
