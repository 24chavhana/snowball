import type { Disruption, Journey, Option } from './types.js';

export const DEMO_JOURNEY: Journey = {
  legs: [
    { id: 'l1', mode: 'train', from: 'Lucknow', to: 'Delhi', arrives: '10:30' },
    {
      id: 'l2',
      mode: 'flight',
      from: 'Delhi',
      to: 'Jaipur',
      departs: '12:30',
      arrives: '13:30',
      bufferMin: 90,
    },
    {
      id: 'l3',
      mode: 'hotel',
      city: 'Jaipur',
      checkIn: '14:00',
      deferrable: true,
    },
  ],
  moments: [
    {
      id: 'm1',
      name: 'Family reunion',
      deadline: '18:00',
      transferMin: 30,
      priority: 'must',
      locked: true,
    },
  ],
  budget: { limit: 2000, currency: 'INR' },
};

export const DEMO_DISRUPTION: Disruption = {
  legId: 'l1',
  delayMin: 240,
};

export const DEMO_OPTIONS: Option[] = [
  { id: 'opt-train', mode: 'train', label: 'Alternative train', fare: 1800, arrives: '17:30', source: 'catalog' },
  { id: 'opt-flight', mode: 'flight', label: 'Flight', fare: 4500, arrives: '16:30', source: 'catalog' },
  { id: 'opt-bus', mode: 'bus', label: 'Bus', fare: 900, arrives: '18:15', source: 'catalog' },
];

export function cloneDemoJourney(): {
  journey: Journey;
  disruption: Disruption;
  options: Option[];
} {
  return {
    journey: structuredClone(DEMO_JOURNEY),
    disruption: structuredClone(DEMO_DISRUPTION),
    options: structuredClone(DEMO_OPTIONS),
  };
}
