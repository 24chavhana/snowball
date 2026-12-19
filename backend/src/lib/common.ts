import { z } from 'zod';
import type { APIGatewayProxyResultV2 } from 'aws-lambda';

export const legSchema = z.object({
  id: z.string().min(1).max(64),
  mode: z.enum(['train', 'flight', 'bus', 'cab', 'hotel', 'other']),
  from: z.string().max(100).optional(),
  to: z.string().max(100).optional(),
  departs: z.string().max(32).optional(),
  arrives: z.string().max(32).optional(),
  bufferMin: z.number().min(0).max(1440).optional(),
  deferrable: z.boolean().optional(),
  city: z.string().max(100).optional(),
  checkIn: z.string().max(32).optional(),
  trainNumber: z.string().max(16).optional(),
  flightCode: z.string().max(16).optional(),
});

export const momentSchema = z.object({
  id: z.string().min(1).max(64),
  name: z.string().max(120),
  deadline: z.string().min(1).max(32),
  transferMin: z.number().min(0).max(720),
  priority: z.enum(['must', 'important', 'flexible']),
  locked: z.boolean(),
});

export const journeySchema = z.object({
  legs: z.array(legSchema).min(1).max(12),
  moments: z.array(momentSchema).min(1).max(3),
  budget: z.object({
    limit: z.number().min(0).max(10_000_000),
    currency: z.string().min(3).max(5).default('INR'),
  }),
});

export const disruptionSchema = z.object({
  legId: z.string().min(1).max(64),
  delayMin: z.number().min(0).max(1440).optional(),
  cancelled: z.boolean().optional(),
});

export const optionSchema = z.object({
  id: z.string().min(1).max(80),
  mode: z.enum(['train', 'flight', 'bus', 'cab', 'hotel', 'other']),
  label: z.string().min(1).max(100),
  fare: z.number().min(0).max(10_000_000),
  departs: z.string().max(32).optional(),
  arrives: z.string().min(1).max(32),
  source: z.enum(['catalog', 'user']).default('catalog'),
});

export const scenarioSchema = z.object({
  id: z.string().min(1).max(80),
  label: z.string().min(1).max(100),
  disruption: disruptionSchema,
});

export function jsonResponse(
  statusCode: number,
  body: Record<string, unknown>,
): APIGatewayProxyResultV2 {
  return {
    statusCode,
    headers: {
      'Content-Type': 'application/json',
      'X-Content-Type-Options': 'nosniff',
    },
    body: JSON.stringify(body),
  };
}

export function logEvent(level: 'INFO' | 'WARN' | 'ERROR', event: string, meta?: Record<string, unknown>) {
  // Structured log without ticket contents or personal identifiers
  console.log(
    JSON.stringify({
      ts: new Date().toISOString(),
      level,
      service: 'snowball-api',
      event,
      ...(meta ?? {}),
    }),
  );
}

export function parseJsonBody(raw?: string): unknown {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export function routeKeyForJourney(journey: z.infer<typeof journeySchema>): string {
  const first = journey.legs.find((l) => l.mode !== 'hotel');
  const last = [...journey.legs].reverse().find((l) => l.mode !== 'hotel');
  const from = (first?.from ?? 'ORIGIN').trim().toUpperCase().replace(/\s+/g, '_');
  const to = (last?.to ?? 'DEST').trim().toUpperCase().replace(/\s+/g, '_');
  return `${from}#${to}`;
}
