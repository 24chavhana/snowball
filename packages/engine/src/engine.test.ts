import { describe, expect, it } from 'vitest';
import {
  buildGraph,
  cloneDemoJourney,
  generateSimulatedOptions,
  parseTicketText,
  rescue,
  sweep,
  traceRipple,
  whatIf,
  type Journey,
  type Option,
} from './index.js';

describe('Snowball Recovery Engine', () => {
  it('reproduces the exact PDF demo numbers', () => {
    const { journey, disruption, options } = cloneDemoJourney();
    const plan = rescue(journey, disruption, options);

    expect(plan.ripple.impactCount).toBe(4);
    expect(plan.ripple.consequences.map((c) => c.kind)).toEqual([
      'source',
      'broken',
      'affected',
      'atRisk',
    ]);

    expect(plan.recommended).not.toBeNull();
    expect(plan.recommended?.label).toBe('Alternative train');
    expect(plan.recommended?.fare).toBe(1800);
    expect(plan.recommended?.bufferMin).toBe(0);
    expect(plan.budgetUsed).toBe(1800);
    expect(plan.budgetSpare).toBe(200);

    const flight = plan.evaluated.find((o) => o.mode === 'flight');
    expect(flight?.feasible).toBe(false);
    expect(flight?.reasons).toContain('over_budget');
    expect(flight?.overBy).toBe(2500);

    const bus = plan.evaluated.find((o) => o.mode === 'bus');
    expect(bus?.feasible).toBe(false);
    expect(bus?.reasons).toContain('too_late');
    expect(bus?.lateByMin).toBe(45);
  });

  it('handles zero delay cleanly with no consequences', () => {
    const { journey } = cloneDemoJourney();
    const graph = buildGraph(journey);
    const ripple = traceRipple(graph, { legId: 'l1', delayMin: 0 });
    expect(ripple.impactCount).toBe(0);
    expect(ripple.brokenLegIds).toEqual([]);
    expect(ripple.affectedLegIds).toEqual([]);
  });

  it('handles journey with no hotel', () => {
    const { journey, disruption, options } = cloneDemoJourney();
    const noHotel: Journey = {
      ...journey,
      legs: journey.legs.filter((l) => l.mode !== 'hotel'),
    };
    const plan = rescue(noHotel, disruption, options);
    expect(plan.ripple.impactCount).toBe(3); // source, broken flight, atRisk event
    expect(plan.recommended?.fare).toBe(1800);
  });

  it('handles journey with no connecting flight', () => {
    const journey: Journey = {
      legs: [{ id: 'l1', mode: 'train', from: 'Origin', to: 'Destination', arrives: '16:00' }],
      moments: [
        { id: 'm1', name: 'Dinner', deadline: '18:00', transferMin: 30, priority: 'must', locked: true },
      ],
      budget: { limit: 1500, currency: 'INR' },
    };
    const ripple = traceRipple(buildGraph(journey), { legId: 'l1', delayMin: 120 });
    expect(ripple.impactCount).toBe(2); // source + atRisk
    expect(ripple.brokenLegIds).toEqual([]);
    expect(ripple.atRiskMomentIds).toEqual(['m1']);
  });

  it('handles leg cancellation', () => {
    const { journey, options } = cloneDemoJourney();
    const plan = rescue(journey, { legId: 'l1', cancelled: true }, options);
    expect(plan.ripple.consequences[0].title).toContain('cancelled');
    expect(plan.ripple.brokenLegIds).toContain('l2');
    expect(plan.recommended?.label).toBe('Alternative train');
  });

  it('returns closest miss when no option is feasible', () => {
    const { journey, disruption } = cloneDemoJourney();
    const tightJourney: Journey = { ...journey, budget: { limit: 500, currency: 'INR' } };
    const options: Option[] = [
      { id: 'a', mode: 'train', label: 'Fast train', fare: 900, arrives: '17:00', source: 'catalog' },
      { id: 'b', mode: 'bus', label: 'Late bus', fare: 400, arrives: '19:00', source: 'catalog' },
    ];
    const plan = rescue(tightJourney, disruption, options);
    expect(plan.recommended).toBeNull();
    expect(plan.closestMiss).not.toBeNull();
    expect(plan.closestMiss?.raiseBudgetBy).toBe(400);
  });

  it('breaks equal fares by largest buffer', () => {
    const { journey, disruption } = cloneDemoJourney();
    const options: Option[] = [
      { id: 'a', mode: 'train', label: 'Train A', fare: 1500, arrives: '17:30', source: 'catalog' },
      { id: 'b', mode: 'train', label: 'Train B', fare: 1500, arrives: '17:00', source: 'catalog' },
    ];
    const plan = rescue(journey, disruption, options);
    expect(plan.recommended?.label).toBe('Train B');
    expect(plan.recommended?.bufferMin).toBe(30);
  });

  it('protects highest-priority locked moment first and reports sacrificed lower moment', () => {
    const journey: Journey = {
      legs: [{ id: 'l1', mode: 'train', from: 'A', to: 'B', arrives: '10:00' }],
      moments: [
        { id: 'm1', name: 'Wedding ceremony', deadline: '18:00', transferMin: 30, priority: 'must', locked: true },
        { id: 'm2', name: 'Pre-event tea', deadline: '16:00', transferMin: 30, priority: 'flexible', locked: false },
      ],
      budget: { limit: 2000, currency: 'INR' },
    };
    const options: Option[] = [
      { id: 't1', mode: 'train', label: 'Express', fare: 1200, arrives: '17:00', source: 'catalog' },
    ];
    const plan = rescue(journey, { legId: 'l1', delayMin: 180 }, options);
    expect(plan.activeMoment?.id).toBe('m1');
    expect(plan.recommended?.feasible).toBe(true);
    expect(plan.sacrificedMoments.length).toBe(1);
    expect(plan.sacrificedMoments[0].momentId).toBe('m2');
  });

  it('sweeps delays and detects the exact first break point', () => {
    const { journey, options } = cloneDemoJourney();
    const result = sweep(journey, 'l1', options, 360, 30);
    expect(result.steps.length).toBe(13); // 0, 30, ..., 360
    // Train 10:30 + 60m = 11:30 (buffer to 12:30 flight is 60m < 90m required) => breaks at 60 min!
    expect(result.firstBreakMin).toBe(60);
    expect(result.safeMarginMin).toBe(30);
  });

  it('produces deterministic simulated options for the same seed', () => {
    const { journey, disruption } = cloneDemoJourney();
    const a = generateSimulatedOptions(journey, disruption, 2026);
    const b = generateSimulatedOptions(journey, disruption, 2026);
    expect(a).toEqual(b);
    expect(a.map((o) => o.mode)).toEqual(['train', 'flight', 'bus']);
  });

  it('runs whatIf across multiple scenarios', () => {
    const { journey, options } = cloneDemoJourney();
    const outcomes = whatIf(
      journey,
      [
        { id: 's1', label: '+30m', disruption: { legId: 'l1', delayMin: 30 } },
        { id: 's2', label: '+4h', disruption: { legId: 'l1', delayMin: 240 } },
      ],
      options,
    );
    expect(outcomes[0].consequencesCount).toBe(1); // source delay only; connection still safe
    expect(outcomes[1].consequencesCount).toBe(4);
    expect(outcomes[1].extraFare).toBe(1800);
  });

  it('parses ticket lines with missing fields gracefully', () => {
    const full = parseTicketText([
      'IRCTC Express 12420',
      'From: Lucknow',
      'To: Delhi',
      'Date: 2026-12-20',
      'Departs 06:10 Arrives 10:30',
      'PNR: AB12345678',
    ]);
    expect(full.length).toBe(1);
    expect(full[0].mode).toBe('train');
    expect(full[0].from?.value).toBe('Lucknow');
    expect(full[0].to?.value).toBe('Delhi');
    expect(full[0].code?.value).toBe('12420');
    expect(full[0].departs?.value).toBe('06:10');
    expect(full[0].arrives?.value).toBe('10:30');

    const partial = parseTicketText(['Flight 6E 204', 'Arrives 13:30']);
    expect(partial.length).toBe(1);
    expect(partial[0].mode).toBe('flight');
    expect(partial[0].from).toBeUndefined();
    expect(partial[0].arrives?.value).toBe('13:30');

    const empty = parseTicketText(['random text without booking details']);
    expect(empty).toEqual([]);
  });
});
