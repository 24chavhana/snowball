import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { DynamoDBClient } from '@aws-sdk/client-dynamodb';
import { DynamoDBDocumentClient, GetCommand } from '@aws-sdk/lib-dynamodb';
import { jsonResponse, logEvent } from '../lib/common.js';

const ddb = DynamoDBDocumentClient.from(new DynamoDBClient({}));
const ITINERARIES_TABLE = process.env.ITINERARIES_TABLE || 'SnowballItineraries';

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const id = event.pathParameters?.id;
  if (!id || !/^[a-zA-Z0-9_-]{4,64}$/.test(id)) {
    return jsonResponse(400, { error: 'Invalid plan id' });
  }

  try {
    const res = await ddb.send(
      new GetCommand({
        TableName: ITINERARIES_TABLE,
        Key: { itineraryId: id },
      }),
    );
    if (!res.Item) {
      return jsonResponse(404, { error: 'Plan not found' });
    }
    logEvent('INFO', 'plan_fetched', { planId: id });
    return jsonResponse(200, {
      planId: res.Item.itineraryId,
      journey: res.Item.journey,
      disruption: res.Item.disruption,
      options: res.Item.options,
      plan: res.Item.plan,
      simulated: true,
    });
  } catch (err) {
    logEvent('ERROR', 'plan_fetch_error', { error: err instanceof Error ? err.message : 'unknown' });
    return jsonResponse(500, { error: 'Could not retrieve plan' });
  }
};
