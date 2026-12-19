import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  formatMinToHHMM,
  generateSimulatedOptions,
  mulberry32,
  parseTicketText,
  rescue,
  type Disruption,
  type Journey,
  type Leg,
  type Mode,
  type Moment,
} from '../dist/index.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

const SEED = 2026;
const SCENARIOS = 200;
const rand = mulberry32(SEED);

const CITIES = ['CityA', 'CityB', 'CityC', 'CityD', 'CityE', 'CityF', 'CityG', 'CityH'];
const MODES: Mode[] = ['train', 'flight', 'bus', 'cab'];

function pick<T>(arr: T[]): T {
  return arr[Math.floor(rand() * arr.length)];
}

function makeScenario(idx: number): { journey: Journey; disruption: Disruption } {
  const numTransport = 1 + Math.floor(rand() * 3); // 1-3 transport legs
  const includeHotel = rand() > 0.35;
  const legs: Leg[] = [];

  let cursorMin = 420 + Math.floor(rand() * 180); // 07:00 - 10:00
  for (let i = 0; i < numTransport; i++) {
    const mode = i === 0 ? (rand() > 0.25 ? 'train' : pick(MODES)) : pick(MODES);
    const dep = cursorMin;
    const dur = 60 + Math.floor(rand() * 180);
    const arr = Math.min(1260, dep + dur);
    legs.push({
      id: `l${i + 1}`,
      mode,
      from: CITIES[i % CITIES.length],
      to: CITIES[(i + 1) % CITIES.length],
      departs: i === 0 ? undefined : formatMinToHHMM(dep),
      arrives: formatMinToHHMM(arr),
      bufferMin: i === 0 ? undefined : 30 + Math.floor(rand() * 60),
    });
    cursorMin = arr + 45 + Math.floor(rand() * 75);
  }

  if (includeHotel) {
    legs.push({
      id: `hotel-${idx}`,
      mode: 'hotel',
      city: CITIES[numTransport % CITIES.length],
      checkIn: formatMinToHHMM(Math.min(1320, cursorMin - 30)),
      deferrable: true,
    });
  }

  const numMoments = 1 + Math.floor(rand() * 3); // 1-3 moments
  const moments: Moment[] = [];
  const deadlineBase = Math.min(1360, cursorMin + 90 + Math.floor(rand() * 180));
  for (let m = 0; m < numMoments; m++) {
    const priority: Moment['priority'] =
      m === 0 ? 'must' : m === 1 ? (rand() > 0.5 ? 'important' : 'flexible') : 'flexible';
    moments.push({
      id: `m${m + 1}`,
      name: `Moment ${m + 1}`,
      deadline: formatMinToHHMM(Math.max(600, deadlineBase - m * 45)),
      transferMin: 15 + Math.floor(rand() * 35),
      priority,
      locked: m === 0,
    });
  }

  const budgetLimit = 1200 + Math.floor(rand() * 39) * 100; // Rs 1,200 - 5,000
  const journey: Journey = {
    legs,
    moments,
    budget: { limit: budgetLimit, currency: 'INR' },
  };

  const cancelled = rand() < 0.14;
  const delayMin = cancelled ? 0 : Math.floor(rand() * 13) * 30; // 0..360 step 30
  const disruption: Disruption = { legId: legs[0].id, delayMin, cancelled };
  return { journey, disruption };
}

const t0 = performance.now();
let brokenScenarios = 0;
let feasibleInBroken = 0;
let deadlinesProtectedInBroken = 0;
let fareSum = 0;
let fareCount = 0;
let sacrificedCount = 0;

for (let i = 0; i < SCENARIOS; i++) {
  const { journey, disruption } = makeScenario(i);
  const options = generateSimulatedOptions(journey, disruption, SEED + i * 17);
  const plan = rescue(journey, disruption, options);

  const isBroken =
    plan.ripple.brokenLegIds.length > 0 || plan.ripple.atRiskMomentIds.length > 0;
  if (isBroken) {
    brokenScenarios++;
    if (plan.recommended) {
      feasibleInBroken++;
      fareSum += plan.recommended.fare;
      fareCount++;
      if (plan.recommended.bufferMin >= 0) {
        deadlinesProtectedInBroken++;
      }
      if (plan.sacrificedMoments.length > 0) {
        sacrificedCount++;
      }
    }
  }
}

// 10 synthetic ticket texts with known ground-truth answers
const TICKET_SAMPLES: {
  lines: string[];
  expect: { mode: Mode; from?: string; to?: string; arrives?: string; code?: string };
}[] = [
  {
    lines: ['IRCTC Shatabdi 12004', 'From: Lucknow', 'To: Delhi', 'Departs 06:10 Arrives 10:30'],
    expect: { mode: 'train', from: 'Lucknow', to: 'Delhi', arrives: '10:30', code: '12004' },
  },
  {
    lines: ['Flight 6E 204', 'DEL -> JAI', '12:30 13:30'],
    expect: { mode: 'flight', from: 'Delhi', to: 'Jaipur', arrives: '13:30', code: '6E204' },
  },
  {
    lines: ['IndiGo AI-512', 'From: Mumbai', 'To: Bengaluru', '08:00 09:45'],
    expect: { mode: 'flight', from: 'Mumbai', to: 'Bengaluru', arrives: '09:45', code: 'AI512' },
  },
  {
    lines: ['Vande Bharat Express 22436', 'From: Varanasi', 'To: Delhi', '15:00 23:00'],
    expect: { mode: 'train', from: 'Varanasi', to: 'Delhi', arrives: '23:00', code: '22436' },
  },
  {
    lines: ['Volvo Sleeper Bus', 'From: Agra', 'To: Jaipur', 'Departs 07:00 Arrives 12:15'],
    expect: { mode: 'bus', from: 'Agra', to: 'Jaipur', arrives: '12:15' },
  },
  {
    lines: ['Rajdhani 12302', 'Kolkata -> Delhi', '16:50 10:05'],
    expect: { mode: 'train', from: 'Kolkata', to: 'Delhi', arrives: '10:05', code: '12302' },
  },
  {
    lines: ['Hotel Reservation', 'Check-in: 14:00', 'City: Jaipur'],
    expect: { mode: 'hotel', arrives: '14:00' },
  },
  {
    lines: ['Cab Pickup Confirmation', 'From: Station', 'To: Venue', '17:15 17:45'],
    expect: { mode: 'cab', from: 'Station', to: 'Venue', arrives: '17:45' },
  },
  {
    lines: ['Flight UK 811', 'From: Delhi', 'To: Chennai', '06:20 AM 09:05 AM'],
    expect: { mode: 'flight', from: 'Delhi', to: 'Chennai', arrives: '09:05', code: 'UK811' },
  },
  {
    lines: ['Express Train 12952', 'From: Delhi', 'To: Mumbai', 'PNR: 8492013412', 'Arrives 08:35'],
    expect: { mode: 'train', from: 'Delhi', to: 'Mumbai', arrives: '08:35', code: '12952' },
  },
];

let fieldsCorrect = 0;
let fieldsTotal = 0;
for (const sample of TICKET_SAMPLES) {
  const parsed = parseTicketText(sample.lines)[0];
  for (const [key, expectedVal] of Object.entries(sample.expect)) {
    fieldsTotal++;
    if (!parsed) continue;
    if (key === 'mode' && parsed.mode === expectedVal) fieldsCorrect++;
    else if (key === 'from' && parsed.from?.value === expectedVal) fieldsCorrect++;
    else if (key === 'to' && parsed.to?.value === expectedVal) fieldsCorrect++;
    else if (key === 'arrives' && parsed.arrives?.value === expectedVal) fieldsCorrect++;
    else if (key === 'code' && parsed.code?.value === expectedVal) fieldsCorrect++;
  }
}

const runtimeMs = Math.round((performance.now() - t0) * 10) / 10;
const round1 = (n: number) => Math.round(n * 10) / 10;

const result = {
  seed: SEED,
  scenariosRun: SCENARIOS,
  brokenScenarios,
  feasibilityRate: brokenScenarios > 0 ? round1((feasibleInBroken / brokenScenarios) * 100) : 0,
  avgExtraFare: fareCount > 0 ? round1(fareSum / fareCount) : 0,
  deadlinesProtected:
    brokenScenarios > 0 ? round1((deadlinesProtectedInBroken / brokenScenarios) * 100) : 0,
  sacrificedLowerMomentCount: sacrificedCount,
  runtimeMs,
  baseline: {
    feasibilityRate: 0,
    deadlinesProtected: 0,
  },
  ticketParsing: {
    samples: TICKET_SAMPLES.length,
    fieldsCorrect,
    fieldsTotal,
  },
  generatedAt: new Date().toISOString(),
  engineVersion: '1.0.0',
};

const outPath = resolve(__dirname, '../../../apps/web/public/batch-results.json');
mkdirSync(dirname(outPath), { recursive: true });
writeFileSync(outPath, JSON.stringify(result, null, 2) + '\n', 'utf8');

console.log('Batch complete:', result);
console.log('Wrote', outPath);
