import crypto from 'node:crypto';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from '@aws-sdk/lib-dynamodb';
import { generateSimulatedOptions, rescue, type Option } from '@snowball/engine';
import { z } from 'zod';
import {
  disruptionSchema,
  journeySchema,
  jsonResponse,
  logEvent,
  optionSchema,
  parseJsonBody,
  routeKeyForJourney,
} from '../lib/common.js';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});
const ITINERARIES_TABLE = process.env.ITINERARIES_TABLE || 'SnowballItineraries';
const OPTIONS_TABLE = process.env.TRANSPORT_OPTIONS_TABLE || 'TransportOptions';

const planBodySchema = z.object({
  journey: journeySchema,
  disruption: disruptionSchema,
  options: z.array(optionSchema).max(20).optional(),
});

async function loadCatalogOptions(routeKey: string): Promise<Option[]> {
  try {
    const res = await ddb.send(
      new QueryCommand({
        TableName: OPTIONS_TABLE,
        KeyConditionExpression: 'routeKey = :rk',
        ExpressionAttributeValues: { ':rk': routeKey },
        Limit: 10,
      }),
    );
    if (res.Items && res.Items.length > 0) {
      return res.Items.map((item) => ({
        id: String(item.optionId),
        mode: item.mode as Option['mode'],
        label: String(item.label),
        fare: Number(item.fare),
        arrives: String(item.arrives),
        departs: item.departs ? String(item.departs) : undefined,
        source: 'catalog' as const,
      }));
    }
  } catch (err) {
    logEvent('WARN', 'catalog_lookup_fallback', { error: err instanceof Error ? err.message : 'unknown' });
  }
  return [];
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const parsed = planBodySchema.safeParse(parseJsonBody(event.body));
  if (!parsed.success) {
    return jsonResponse(400, { error: 'Invalid request body', details: parsed.error.flatten() });
  }

  const { journey, disruption, options: clientOptions } = parsed.data;
  const routeKey = routeKeyForJourney(journey);
  const catalogOptions = await loadCatalogOptions(routeKey);
  const mergedOptions: Option[] =
    clientOptions && clientOptions.length > 0
      ? [...catalogOptions, ...clientOptions.filter((o) => o.source === 'user')]
      : catalogOptions.length > 0
      ? catalogOptions
      : generateSimulatedOptions(journey, disruption, 2026);

  const effectiveOptions =
    mergedOptions.length > 0 ? mergedOptions : generateSimulatedOptions(journey, disruption, 2026);

  const plan = rescue(journey, disruption, effectiveOptions);
  const planId = crypto.randomBytes(6).toString('hex');
  const expiresAt = Math.floor(Date.now() / 1000) + 7 * 24 * 60 * 60; // 7-day TTL

  try {
    await ddb.send(
      new PutCommand({
        TableName: ITINERARIES_TABLE,
        Item: {
          itineraryId: planId,
          routeKey,
          journey,
          disruption,
          options: effectiveOptions,
          plan,
          simulated: true,
          createdAt: new Date().toISOString(),
          expiresAt,
        },
      }),
    );
  } catch (err) {
    logEvent('WARN', 'plan_persist_failed', { error: err instanceof Error ? err.message : 'unknown' });
  }

  logEvent('INFO', 'plan_created', {
    planId,
    feasible: Boolean(plan.recommended),
    evaluatedCount: plan.evaluated.length,
  });

  return jsonResponse(200, { planId, plan, simulated: true });
};
