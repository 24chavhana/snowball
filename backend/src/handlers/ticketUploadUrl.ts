import crypto from 'node:crypto';
import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { z } from 'zod';
import { jsonResponse, logEvent, parseJsonBody } from '../lib/common.js';

const s3 = new S3Client({});
const BUCKET = process.env.TICKETS_BUCKET_NAME || '';
const MAX_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_TYPES: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'application/pdf': 'pdf',
};

const requestSchema = z.object({
  fileName: z.string().min(1).max(120),
  contentType: z.enum(['image/jpeg', 'image/png', 'application/pdf']),
  size: z.number().int().min(1).max(MAX_SIZE_BYTES),
});

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const parsed = requestSchema.safeParse(parseJsonBody(event.body));
  if (!parsed.success) {
    return jsonResponse(400, { error: 'Only JPG, PNG, or PDF tickets up to 5 MB are allowed.' });
  }
  if (!BUCKET) {
    return jsonResponse(500, { error: 'Ticket bucket not configured.' });
  }

  const { contentType, size } = parsed.data;
  const ext = ALLOWED_TYPES[contentType];
  const s3Key = `tickets/${Date.now()}-${crypto.randomUUID()}.${ext}`;

  const command = new PutObjectCommand({
    Bucket: BUCKET,
    Key: s3Key,
    ContentType: contentType,
    ContentLength: size,
    ServerSideEncryption: 'AES256',
  });

  const uploadUrl = await getSignedUrl(s3, command, { expiresIn: 300 });
  logEvent('INFO', 'ticket_upload_url_created', { contentType, size });

  return jsonResponse(200, { uploadUrl, s3Key, expiresIn: 300 });
};
