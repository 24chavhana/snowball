import type {
  Disruption,
  Journey,
  RescuePlan,
  RippleResult,
  SweepResult,
  TicketCandidateLeg,
  WhatIfOutcome,
  WhatIfScenario,
} from '@snowball/engine';
import {
  buildGraph,
  formatCurrency,
  generateSimulatedOptions,
  rescue,
  sweep,
  traceRipple,
  whatIf,
} from '@snowball/engine';
import type { Option } from '@snowball/engine';

const API_URL = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/+$/, '') || '';

export function isBackendConfigured(): boolean {
  return Boolean(API_URL);
}

async function fetchWithTimeout(url: string, init: RequestInit, timeoutMs: number): Promise<Response> {
  const controller = new AbortController();
  const id = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...init, signal: controller.signal });
  } finally {
    window.clearTimeout(id);
  }
}

export async function analyzeJourneyApi(
  journey: Journey,
  disruption: Disruption,
): Promise<{ ripple: RippleResult; source: 'aws' | 'local' }> {
  if (API_URL) {
    try {
      const res = await fetchWithTimeout(
        `${API_URL}/analyze`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ journey, disruption }),
        },
        6000,
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.ripple) return { ripple: data.ripple, source: 'aws' };
      }
    } catch {
      // Fall back to local engine
    }
  }
  return { ripple: traceRipple(buildGraph(journey), disruption), source: 'local' };
}

export async function planRescueApi(
  journey: Journey,
  disruption: Disruption,
  options: Option[],
): Promise<{ plan: RescuePlan; planId?: string; source: 'aws' | 'local' }> {
  const effectiveOptions =
    options.length > 0 ? options : generateSimulatedOptions(journey, disruption, 2026);
  if (API_URL) {
    try {
      const res = await fetchWithTimeout(
        `${API_URL}/plan`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ journey, disruption, options: effectiveOptions }),
        },
        6000,
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.plan) return { plan: data.plan, planId: data.planId, source: 'aws' };
      }
    } catch {
      // Fallback to local engine
    }
  }
  return { plan: rescue(journey, disruption, effectiveOptions), source: 'local' };
}

export async function getSavedPlanApi(
  planId: string,
): Promise<{ journey: Journey; disruption: Disruption; options: Option[]; plan: RescuePlan } | null> {
  if (!API_URL || !planId) return null;
  try {
    const res = await fetchWithTimeout(`${API_URL}/plan/${encodeURIComponent(planId)}`, {}, 6000);
    if (!res.ok) return null;
    return await res.json();
  } catch {
    return null;
  }
}

export async function runWhatIfApi(
  journey: Journey,
  legId: string,
  options: Option[],
  scenarios: WhatIfScenario[] = [],
): Promise<{ sweepResult: SweepResult; outcomes: WhatIfOutcome[]; source: 'aws' | 'local' }> {
  const effectiveOptions =
    options.length > 0 ? options : generateSimulatedOptions(journey, { legId, delayMin: 120 }, 2026);
  if (API_URL) {
    try {
      const res = await fetchWithTimeout(
        `${API_URL}/whatif`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ journey, legId, options: effectiveOptions, scenarios }),
        },
        6000,
      );
      if (res.ok) {
        const data = await res.json();
        if (data?.sweepResult) {
          return {
            sweepResult: data.sweepResult,
            outcomes: data.outcomes ?? [],
            source: 'aws',
          };
        }
      }
    } catch {
      // Fallback to local engine
    }
  }
  return {
    sweepResult: sweep(journey, legId, effectiveOptions),
    outcomes: whatIf(journey, scenarios, effectiveOptions),
    source: 'local',
  };
}

export async function requestTicketUploadUrl(
  fileName: string,
  contentType: string,
  size: number,
): Promise<{ uploadUrl: string; s3Key: string }> {
  if (!API_URL) {
    throw new Error('BACKEND_NOT_CONFIGURED');
  }
  const res = await fetchWithTimeout(
    `${API_URL}/ticket/upload-url`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ fileName, contentType, size }),
    },
    10000,
  );
  if (!res.ok) throw new Error('Could not create upload URL');
  return await res.json();
}

export async function parseUploadedTicket(
  s3Key: string,
): Promise<{ candidates: TicketCandidateLeg[]; source: 'aws' }> {
  if (!API_URL) {
    throw new Error('BACKEND_NOT_CONFIGURED');
  }
  const res = await fetchWithTimeout(
    `${API_URL}/ticket/parse`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ s3Key }),
    },
    20000,
  );
  if (!res.ok) throw new Error('Could not read that ticket');
  const data = await res.json();
  return { candidates: data.candidates ?? [], source: 'aws' };
}

export async function askCopilotApi(
  journey: Journey,
  disruption: Disruption,
  plan: RescuePlan,
  question: string,
  options: Option[],
): Promise<{ answer: string; source: 'bedrock' | 'template'; checked: boolean }> {
  if (API_URL) {
    try {
      const res = await fetchWithTimeout(
        `${API_URL}/copilot`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ journey, disruption, plan, question, options }),
        },
        20000,
      );
      if (res.ok) {
        const data = await res.json();
        if (typeof data?.answer === 'string' && data.answer.trim()) {
          return {
            answer: data.answer,
            source: data.source === 'bedrock' ? 'bedrock' : 'template',
            checked: Boolean(data.checked ?? true),
          };
        }
      }
    } catch {
      // Fallback below
    }
  }

  // Grounded local template fallback
  const q = question.toLowerCase();
  if (q.includes('flight')) {
    const flight = plan.evaluated.find((o) => o.mode === 'flight');
    if (flight && !flight.feasible && flight.overBy) {
      return {
        answer: `The flight reaches the venue earlier, but its fare exceeds your budget limit by ${formatCurrency(flight.overBy, journey.budget.currency)}. Snowball filtered it out because simulated data shows it violates your cost cap.`,
        source: 'template',
        checked: true,
      };
    }
  }
  if (q.includes('20 minute') || q.includes('20 min')) {
    const laterDelay = (disruption.delayMin ?? 0) + 20;
    const altPlan = rescue(journey, { ...disruption, delayMin: laterDelay }, options);
    const rec = altPlan.recommended;
    if (rec) {
      return {
        answer: `If you leave 20 minutes later (${Math.round(laterDelay)} min total disruption), simulated checks show ${rec.label} still arrives with ${rec.bufferMin} min of buffer. Leaving promptly keeps your margin safe.`,
        source: 'template',
        checked: true,
      };
    }
    return {
      answer: `Leaving 20 minutes later pushes the trip past a feasible connection under your current budget and deadline. Check What-If Lab to inspect your exact safe margin on simulated data.`,
      source: 'template',
      checked: true,
    };
  }
  if (q.includes('risky')) {
    const rec = plan.recommended;
    if (!rec) {
      return {
        answer: 'Yes — no simulated option meets both budget and deadline right now. Consider raising your budget or adjusting the deadline.',
        source: 'template',
        checked: true,
      };
    }
    if (rec.bufferMin === 0) {
      return {
        answer: `Yes, it is tight: ${rec.label} leaves 0 minutes of spare buffer before your deadline. Treat it as zero-margin and move promptly; all timings are simulated.`,
        source: 'template',
        checked: true,
      };
    }
    return {
      answer: `Risk is moderate-to-low: ${rec.label} leaves ${rec.bufferMin} minutes of spare buffer while staying under budget. All timings and fares are simulated.`,
      source: 'template',
      checked: true,
    };
  }

  return {
    answer: `${plan.explanation} (Simulated transport data.)`,
    source: 'template',
    checked: true,
  };
}

export async function notifyFamilyApi(
  recipient: string,
  summary: string,
): Promise<{ sent: boolean; message: string }> {
  if (!API_URL) {
    return { sent: false, message: 'SNS notification endpoint not configured.' };
  }
  try {
    const res = await fetchWithTimeout(
      `${API_URL}/notify`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ recipient, summary }),
      },
      10000,
    );
    if (!res.ok) return { sent: false, message: 'Could not send notification.' };
    return { sent: true, message: 'Notification queued via Amazon SNS.' };
  } catch {
    return { sent: false, message: 'Notification service unavailable.' };
  }
}
