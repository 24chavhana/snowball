export type Mode = 'train' | 'flight' | 'bus' | 'cab' | 'hotel' | 'other';

export interface Leg {
  id: string;
  mode: Mode;
  from?: string;
  to?: string;
  departs?: string;
  arrives?: string;
  bufferMin?: number;
  deferrable?: boolean;
  city?: string;
  checkIn?: string;
  trainNumber?: string;
  flightCode?: string;
}

export interface Moment {
  id: string;
  name: string;
  deadline: string;
  transferMin: number;
  priority: 'must' | 'important' | 'flexible';
  locked: boolean;
}

export interface Journey {
  legs: Leg[];
  moments: Moment[];
  budget: {
    limit: number;
    currency: string;
  };
}

export interface Disruption {
  legId: string;
  delayMin?: number;
  cancelled?: boolean;
}

export interface Option {
  id: string;
  mode: Mode;
  label: string;
  fare: number;
  departs?: string;
  arrives: string;
  source: 'catalog' | 'user';
}

export interface Consequence {
  kind: 'source' | 'broken' | 'affected' | 'atRisk';
  legId?: string;
  momentId?: string;
  title: string;
  detail: string;
}

export interface Evaluated extends Option {
  arrivalAtMoment: string;
  bufferMin: number;
  feasible: boolean;
  reasons: ('over_budget' | 'too_late')[];
  overBy?: number;
  lateByMin?: number;
  tradeOff: string;
}

export interface GraphEdge {
  from: string;
  to: string;
  kind: 'connection' | 'deferrable' | 'deadline';
  requiredBufferMin: number;
  label: string;
}

export interface GraphNode {
  id: string;
  kind: 'leg' | 'moment';
  mode?: Mode;
  label: string;
  time?: string;
  priority?: Moment['priority'];
  locked?: boolean;
}

export interface JourneyGraph {
  nodes: GraphNode[];
  edges: GraphEdge[];
  legs: Leg[];
  moments: Moment[];
}

export interface RippleResult {
  consequences: Consequence[];
  impactCount: number;
  brokenLegIds: string[];
  affectedLegIds: string[];
  atRiskMomentIds: string[];
  projectedLegTimes: Record<string, { plannedMin: number | null; projectedMin: number | null; missed: boolean; deferred: boolean }>;
}

export interface ChangeItem {
  id: string;
  text: string;
  kind: 'reschedule' | 'book' | 'notify';
}

export interface SacrificedMoment {
  momentId: string;
  name: string;
  priority: Moment['priority'];
  lateByMin: number;
}

export interface ClosestMiss {
  option: Evaluated;
  raiseBudgetBy?: number;
  moveDeadlineByMin?: number;
}

export interface RescuePlan {
  ripple: RippleResult;
  evaluated: Evaluated[];
  recommended: Evaluated | null;
  activeMoment: Moment | null;
  sacrificedMoments: SacrificedMoment[];
  changesToMake: ChangeItem[];
  budgetUsed: number;
  budgetSpare: number;
  closestMiss: ClosestMiss | null;
  explanation: string;
}

export interface SweepStep {
  delayMin: number;
  impactCount: number;
  outcome: 'safe' | 'affected' | 'broken';
  brokenCount: number;
  feasibleCount: number;
  bestFare: number | null;
}

export interface SweepResult {
  legId: string;
  steps: SweepStep[];
  firstBreakMin: number | null;
  safeMarginMin: number;
}

export interface WhatIfScenario {
  id: string;
  label: string;
  disruption: Disruption;
}

export interface WhatIfOutcome {
  scenario: WhatIfScenario;
  consequencesCount: number;
  bestRoute: string | null;
  extraFare: number | null;
  bufferMin: number | null;
  feasible: boolean;
}

export interface TicketCandidateField {
  value: string;
  confidence: number;
}

export interface TicketCandidateLeg {
  mode: Mode;
  from?: TicketCandidateField;
  to?: TicketCandidateField;
  departs?: TicketCandidateField;
  arrives?: TicketCandidateField;
  date?: TicketCandidateField;
  code?: TicketCandidateField;
  pnrHint?: TicketCandidateField;
}
