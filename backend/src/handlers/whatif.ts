import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { generateSimulatedOptions, sweep, whatIf } from '@snowball/engine';
import { z } from 'zod';
import {
  journeySchema,
  jsonResponse,
  logEvent,
  optionSchema,
  parseJsonBody,
  scenarioSchema,
} from '../lib/common.js';

const whatIfBodySchema = z.object({
  journey: journeySchema,
  legId: z.string().min(1).max(64),
  options: z.array(optionSchema).max(20).optional(),
  scenarios: z.array(scenarioSchema).max(10).default([]),
});

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const parsed = whatIfBodySchema.safeParse(parseJsonBody(event.body));
  if (!parsed.success) {
    return jsonResponse(400, { error: 'Invalid request body', details: parsed.error.flatten() });
  }

  const { journey, legId, options, scenarios } = parsed.data;
  const effectiveOptions =
    options && options.length > 0
      ? options
      : generateSimulatedOptions(journey, { legId, delayMin: 120 }, 2026);

  const sweepResult = sweep(journey, legId, effectiveOptions, 360, 30);
  const outcomes = scenarios.length > 0 ? whatIf(journey, scenarios, effectiveOptions) : [];

  logEvent('INFO', 'whatif_completed', {
    legId,
    firstBreakMin: sweepResult.firstBreakMin,
    safeMarginMin: sweepResult.safeMarginMin,
    scenarios: scenarios.length,
  });

  return jsonResponse(200, { sweepResult, outcomes, simulated: true });
};
