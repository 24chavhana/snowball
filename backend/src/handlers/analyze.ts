import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { buildGraph, traceRipple } from '@snowball/engine';
import {
  disruptionSchema,
  journeySchema,
  jsonResponse,
  logEvent,
  parseJsonBody,
} from '../lib/common.js';
import { z } from 'zod';

const analyzeBodySchema = z.object({
  journey: journeySchema,
  disruption: disruptionSchema,
});

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const parsed = analyzeBodySchema.safeParse(parseJsonBody(event.body));
  if (!parsed.success) {
    return jsonResponse(400, { error: 'Invalid request body', details: parsed.error.flatten() });
  }

  const { journey, disruption } = parsed.data;
  const graph = buildGraph(journey);
  const ripple = traceRipple(graph, disruption);

  logEvent('INFO', 'analyze_completed', {
    legs: journey.legs.length,
    moments: journey.moments.length,
    impactCount: ripple.impactCount,
  });

  return jsonResponse(200, { graph, ripple, simulated: true });
};
