import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import {
  DetectDocumentTextCommand,
  GetDocumentTextDetectionCommand,
  StartDocumentTextDetectionCommand,
  TextractClient,
} from '@aws-sdk/client-textract';
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { parseTicketText, type TicketCandidateLeg } from '@snowball/engine';
import { z } from 'zod';
import { jsonResponse, logEvent, parseJsonBody } from '../lib/common.js';

const s3 = new S3Client({});
const textract = new TextractClient({});
const bedrock = new BedrockRuntimeClient({});

const BUCKET = process.env.TICKETS_BUCKET_NAME || '';
const MODEL_ID = process.env.BEDROCK_MODEL_ID || '';

const parseRequestSchema = z.object({
  s3Key: z.string().regex(/^tickets\/[a-zA-Z0-9._-]+\.(jpg|png|pdf)$/),
});

const fieldSchema = z.object({
  value: z.string().min(1).max(80),
  confidence: z.number().min(0).max(1),
});

const candidateLegSchema = z.object({
  mode: z.enum(['train', 'flight', 'bus', 'cab', 'hotel', 'other']),
  from: fieldSchema.optional(),
  to: fieldSchema.optional(),
  departs: fieldSchema.optional(),
  arrives: fieldSchema.optional(),
  date: fieldSchema.optional(),
  code: fieldSchema.optional(),
  pnrHint: fieldSchema.optional(),
});

const structuredResponseSchema = z.array(candidateLegSchema).max(5);

async function extractTextLines(s3Key: string): Promise<string[]> {
  const isPdf = s3Key.toLowerCase().endsWith('.pdf');

  // Use sync DetectDocumentText first for images and single-page PDFs.
  // If Textract rejects a multi-page PDF, fall back to async StartDocumentTextDetection + polling.
  try {
    const res = await textract.send(
      new DetectDocumentTextCommand({
        Document: { S3Object: { Bucket: BUCKET, Name: s3Key } },
      }),
    );
    return (res.Blocks ?? [])
      .filter((b) => b.BlockType === 'LINE' && typeof b.Text === 'string')
      .map((b) => b.Text as string);
  } catch (err) {
    if (!isPdf) throw err;
  }

  // Multi-page PDF async flow
  const start = await textract.send(
    new StartDocumentTextDetectionCommand({
      DocumentLocation: { S3Object: { Bucket: BUCKET, Name: s3Key } },
    }),
  );
  const jobId = start.JobId;
  if (!jobId) throw new Error('Textract did not return a JobId');

  const lines: string[] = [];
  for (let attempt = 0; attempt < 12; attempt++) {
    await new Promise((r) => setTimeout(r, 1200));
    const status = await textract.send(new GetDocumentTextDetectionCommand({ JobId: jobId }));
    if (status.JobStatus === 'SUCCEEDED') {
      for (const b of status.Blocks ?? []) {
        if (b.BlockType === 'LINE' && typeof b.Text === 'string') lines.push(b.Text);
      }
      return lines;
    }
    if (status.JobStatus === 'FAILED') {
      throw new Error('Textract async job failed');
    }
  }
  throw new Error('Textract async polling timed out');
}

async function structureWithBedrock(
  lines: string[],
  fallback: TicketCandidateLeg[],
): Promise<TicketCandidateLeg[]> {
  if (!MODEL_ID || lines.length === 0) return fallback;
  try {
    const resp = await bedrock.send(
      new ConverseCommand({
        modelId: MODEL_ID,
        system: [
          {
            text: 'Extract travel booking legs from OCR lines as strict JSON array matching [{mode, from?:{value,confidence}, to?:{value,confidence}, departs?:{value,confidence}, arrives?:{value,confidence}, date?:{value,confidence}, code?:{value,confidence}}]. Return JSON only. Never invent fields not supported by the text.',
          },
        ],
        messages: [
          {
            role: 'user',
            content: [{ text: lines.slice(0, 80).join('\n') }],
          },
        ],
        inferenceConfig: { temperature: 0.1, maxTokens: 350 },
      }),
    );

    const text = resp.output?.message?.content?.[0]?.text ?? '';
    const jsonMatch = text.match(/\[[\s\S]*\]/);
    if (!jsonMatch) return fallback;
    const validated = structuredResponseSchema.safeParse(JSON.parse(jsonMatch[0]));
    return validated.success && validated.data.length > 0 ? validated.data : fallback;
  } catch (err) {
    logEvent('WARN', 'ticket_bedrock_fallback', {
      error: err instanceof Error ? err.message : 'unknown',
    });
    return fallback;
  }
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const parsed = parseRequestSchema.safeParse(parseJsonBody(event.body));
  if (!parsed.success) {
    return jsonResponse(400, { error: 'Invalid s3Key.' });
  }
  if (!BUCKET) {
    return jsonResponse(500, { error: 'Ticket bucket not configured.' });
  }

  const { s3Key } = parsed.data;
  try {
    const lines = await extractTextLines(s3Key);
    const deterministicCandidates = parseTicketText(lines);
    const candidates = await structureWithBedrock(lines, deterministicCandidates);

    // Privacy: never log ticket contents — only counts
    logEvent('INFO', 'ticket_parsed', {
      lineCount: lines.length,
      candidateCount: candidates.length,
    });

    return jsonResponse(200, { candidates });
  } catch (err) {
    logEvent('ERROR', 'ticket_parse_failed', {
      error: err instanceof Error ? err.message : 'unknown',
    });
    return jsonResponse(422, { error: "Couldn't read that ticket, please type it in." });
  } finally {
    // Privacy: always delete ticket immediately after parsing
    try {
      await s3.send(new DeleteObjectCommand({ Bucket: BUCKET, Key: s3Key }));
      logEvent('INFO', 'ticket_deleted', { deleted: true });
    } catch {
      logEvent('WARN', 'ticket_delete_failed', { deleted: false });
    }
  }
};
