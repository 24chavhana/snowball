import type { APIGatewayProxyHandlerV2 } from 'aws-lambda';
import { BedrockRuntimeClient, ConverseCommand } from '@aws-sdk/client-bedrock-runtime';
import { generateSimulatedOptions, rescue } from '@snowball/engine';
import { z } from 'zod';
import {
  disruptionSchema,
  journeySchema,
  jsonResponse,
  logEvent,
  optionSchema,
  parseJsonBody,
} from '../lib/common.js';

const bedrock = new BedrockRuntimeClient({});
const MODEL_ID = process.env.BEDROCK_MODEL_ID || '';

const SYSTEM_PROMPT =
  "You are Snowball's Recovery Copilot. Answer in 2-4 calm sentences using ONLY the facts in the plan JSON. Never invent times, prices, bookings or guarantees. If asked something outside the plan, say you can only explain this plan. Mention that data is simulated when giving numbers.";

const copilotBodySchema = z.object({
  journey: journeySchema,
  disruption: disruptionSchema,
  plan: z.record(z.unknown()).optional(),
  question: z.string().max(300).default('Why is this plan recommended?'),
  options: z.array(optionSchema).max(20).optional(),
});

/**
 * Post-check: every standalone integer/decimal number mentioned in Bedrock's response
 * must appear somewhere in the verified plan JSON (or small list indices 1-4 / 20).
 */
function numbersAreGrounded(answer: string, verifiedContext: unknown): boolean {
  const ctxStr = JSON.stringify(verifiedContext);
  const ctxNums = new Set(
    (ctxStr.match(/\d+(?:\.\d+)?/g) ?? []).map((n) => n.replace(/^0+(?=\d)/, '')),
  );
  // Allow common plain-English numbers from prompt/question
  ['0', '1', '2', '3', '4', '20', '30', '60'].forEach((n) => ctxNums.add(n));

  const answerNums = (answer.replace(/,/g, '').match(/\d+(?:\.\d+)?/g) ?? []).map((n) =>
    n.replace(/^0+(?=\d)/, ''),
  );
  return answerNums.every((n) => ctxNums.has(n));
}

export const handler: APIGatewayProxyHandlerV2 = async (event) => {
  const parsed = copilotBodySchema.safeParse(parseJsonBody(event.body));
  if (!parsed.success) {
    return jsonResponse(400, { error: 'Invalid request body', details: parsed.error.flatten() });
  }

  const { journey, disruption, question, options } = parsed.data;
  const effectiveOptions =
    options && options.length > 0
      ? options
      : generateSimulatedOptions(journey, disruption, 2026);

  // Always recompute verified plan on the server so LLM never sees tampered data
  const verifiedPlan = rescue(journey, disruption, effectiveOptions);

  // Special deterministic pre-check for "What if I leave 20 minutes later?"
  const asksLater = /20\s*min/i.test(question);
  const whatIf20 = asksLater
    ? rescue(journey, { ...disruption, delayMin: (disruption.delayMin ?? 0) + 20 }, effectiveOptions)
    : undefined;

  const verifiedContext = {
    budget: journey.budget,
    disruption,
    plan: verifiedPlan,
    ...(whatIf20
      ? {
          whatIf20MinutesLater: {
            delayMin: (disruption.delayMin ?? 0) + 20,
            recommended: whatIf20.recommended,
            feasible: Boolean(whatIf20.recommended),
          },
        }
      : {}),
    simulated: true,
  };

  if (!MODEL_ID) {
    return jsonResponse(200, {
      answer: `${verifiedPlan.explanation} (All timings and fares are simulated.)`,
      source: 'template',
      checked: true,
    });
  }

  try {
    const resp = await bedrock.send(
      new ConverseCommand({
        modelId: MODEL_ID,
        system: [{ text: SYSTEM_PROMPT }],
        messages: [
          {
            role: 'user',
            content: [
              {
                text: `Verified plan JSON:\n${JSON.stringify(verifiedContext)}\n\nTraveller question: ${question}`,
              },
            ],
          },
        ],
        inferenceConfig: {
          temperature: 0.2,
          maxTokens: 250,
        },
      }),
    );

    const candidate = (resp.output?.message?.content?.[0]?.text ?? '').trim();
    if (!candidate) {
      throw new Error('Empty Bedrock response');
    }

    const grounded = numbersAreGrounded(candidate, verifiedContext);
    if (!grounded) {
      logEvent('WARN', 'copilot_numeric_postcheck_failed', { usedFallback: true });
      return jsonResponse(200, {
        answer: `${verifiedPlan.explanation} (All timings and fares are simulated.)`,
        source: 'template',
        checked: true,
      });
    }

    logEvent('INFO', 'copilot_answered', { source: 'bedrock', grounded: true });
    return jsonResponse(200, {
      answer: candidate,
      source: 'bedrock',
      checked: true,
    });
  } catch (err) {
    logEvent('WARN', 'copilot_bedrock_error', {
      error: err instanceof Error ? err.message : 'unknown',
    });
    return jsonResponse(200, {
      answer: `${verifiedPlan.explanation} (All timings and fares are simulated.)`,
      source: 'template',
      checked: true,
    });
  }
};
