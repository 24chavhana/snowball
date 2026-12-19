import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { PublishCommand, SNSClient } from '@aws-sdk/client-sns';
import { z } from 'zod';
import { jsonResponse, logEvent, parseJsonBody } from '../lib/common.js';

const sns = new SNSClient({});
const TOPIC_ARN = process.env.NOTIFY_TOPIC_ARN || '';

const notifySchema = z.object({
  summary: z.string().min(5).max(500),
});

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const parsed = notifySchema.safeParse(parseJsonBody(event.body));
  if (!parsed.success) {
    return jsonResponse(400, { error: 'Invalid notification summary.' });
  }
  if (!TOPIC_ARN) {
    return jsonResponse(503, { error: 'SNS topic not configured.' });
  }

  await sns.send(
    new PublishCommand({
      TopicArn: TOPIC_ARN,
      Subject: 'Snowball travel recovery update (simulated data)',
      Message: parsed.data.summary,
    }),
  );
  logEvent('INFO', 'notify_sent', { channel: 'sns' });
  return jsonResponse(200, { sent: true });
};
