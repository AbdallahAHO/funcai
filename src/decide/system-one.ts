import { APICallError, type JSONValue } from 'ai';
import { z } from 'zod';
import type { DecisionModel } from './types';

/**
 * The "System One" decision wire format shared by TypeSafe Jev, OpenRouter's
 * `/systemone` endpoint and Cloudflare's Clef models: booleans travel as
 * `noul`, and answers come back keyed by question id.
 */

type DecideCall = Parameters<DecisionModel['doDecide']>[0];
type DecideResult = Awaited<ReturnType<DecisionModel['doDecide']>>;

export type SpecQuestions = DecideCall['questions'];
export type SpecState = DecideCall['state'];
export type SpecAnswers = DecideResult['answers'];

const probabilities = z.record(z.string(), z.number());
const confidence = z.number().nullish();

const wireAnswer = z.discriminatedUnion('type', [
  z.object({ type: z.literal('noul'), noul: z.number() }),
  z.object({ type: z.literal('choice'), choice: z.string(), probabilities, confidence }),
  z.object({
    type: z.literal('score'),
    score: z.number(),
    probabilities,
    confidence,
    legend: z.record(z.string(), z.unknown()).nullish(),
  }),
  z.object({
    type: z.literal('box'),
    box: z.object({ top: z.number(), bottom: z.number(), left: z.number(), right: z.number() }),
    confidence,
  }),
]);

export const systemOneResponse = z.object({
  model: z.string().nullish(),
  answers: z.record(z.string(), wireAnswer),
  usage: z
    .object({
      input_tokens: z.number().nullish(),
      output_tokens: z.number().nullish(),
      cost: z.number().nullish(),
    })
    .nullish(),
});

export type SystemOneResponse = z.infer<typeof systemOneResponse>;
type WireAnswer = z.infer<typeof wireAnswer>;

export type DecidedImage = { mediaType: string; base64: string };

/** Renames `boolean` questions to the wire's `noul` and drops criteria from `box`. */
export function toWireQuestions(questions: SpecQuestions): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(questions).map(([id, question]) => {
      if (question.type === 'boolean') return [id, { ...question, type: 'noul' }];
      if (question.type === 'box')
        return [id, { type: 'box', instructions: question.instructions }];
      return [id, question];
    }),
  );
}

function toSpecAnswer(answer: WireAnswer): SpecAnswers[string] {
  switch (answer.type) {
    case 'noul':
      return { type: 'boolean', probability: answer.noul };
    case 'choice':
      return { type: 'choice', choice: answer.choice, probabilities: answer.probabilities };
    case 'score':
      return { type: 'score', score: answer.score, probabilities: answer.probabilities };
    case 'box':
      return { type: 'box', box: answer.box };
  }
}

/** Splits wire answers into spec answers plus the provider's confidence and score legends. */
export function fromWireAnswers(answers: SystemOneResponse['answers']): {
  answers: SpecAnswers;
  confidence: Record<string, number>;
  legend: Record<string, JSONValue>;
} {
  const entries = Object.entries(answers);

  return {
    answers: Object.fromEntries(entries.map(([id, answer]) => [id, toSpecAnswer(answer)])),
    confidence: Object.fromEntries(
      entries.flatMap(([id, answer]) =>
        answer.type !== 'noul' && typeof answer.confidence === 'number'
          ? [[id, answer.confidence]]
          : [],
      ),
    ),
    legend: Object.fromEntries(
      entries.flatMap(([id, answer]) =>
        answer.type === 'score' && answer.legend ? [[id, answer.legend as JSONValue]] : [],
      ),
    ),
  };
}

function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let offset = 0; offset < bytes.length; offset += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
  }
  return btoa(binary);
}

/** Reads an image file part as base64; decision models take embedded images only. */
export function toDecidedImage(part: Extract<SpecState[number], { type: 'file' }>): DecidedImage {
  if (!part.mediaType.startsWith('image/')) {
    throw new Error(`Decision models accept image files only, received ${part.mediaType}.`);
  }
  if (part.data.type !== 'data') {
    throw new Error(`Decision models need embedded image data, received a ${part.data.type}.`);
  }

  const { data } = part.data;
  return {
    mediaType: part.mediaType,
    base64: typeof data === 'string' ? data : bytesToBase64(data),
  };
}

/** Collapses text and JSON parts into the single `state` value the wire expects. */
export function composeTextState(state: SpecState): JSONValue {
  const parts = state.filter((part) => part.type !== 'file');
  const [only] = parts;

  if (parts.length === 1 && only?.type === 'json') {
    const { value } = only;
    if (typeof value === 'string' || (typeof value === 'object' && value !== null)) return value;
  }

  return parts
    .map((part) => (part.type === 'text' ? part.text : JSON.stringify(part.value)))
    .join('\n');
}

type PostOptions = {
  url: string;
  body: Record<string, unknown>;
  headers: Record<string, string | undefined>;
  abortSignal?: AbortSignal;
  fetch?: typeof globalThis.fetch;
  /** Picks the System One payload out of the provider's response envelope. */
  unwrap?: (json: unknown) => unknown;
  /** Picks the provider's error message out of a failed response body. */
  errorMessage: (json: unknown) => string | undefined;
};

function definedHeaders(headers: Record<string, string | undefined>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(headers).filter((entry): entry is [string, string] => entry[1] !== undefined),
  );
}

/** Posts a System One request and returns the validated response, or throws an `APICallError`. */
export async function postSystemOne(options: PostOptions): Promise<{
  response: SystemOneResponse;
  responseHeaders: Record<string, string>;
  rawBody: unknown;
}> {
  const send = options.fetch ?? globalThis.fetch;
  const response = await send(options.url, {
    method: 'POST',
    headers: definedHeaders({ 'content-type': 'application/json', ...options.headers }),
    body: JSON.stringify(options.body),
    signal: options.abortSignal,
  });

  const responseBody = await response.text();
  const responseHeaders = Object.fromEntries(response.headers.entries());
  const rawBody = parseJson(responseBody);

  const fail = (message: string): APICallError =>
    new APICallError({
      message,
      url: options.url,
      requestBodyValues: options.body,
      statusCode: response.status,
      responseHeaders,
      responseBody,
    });

  if (!response.ok) {
    throw fail(options.errorMessage(rawBody) ?? `Decision request failed with ${response.status}`);
  }

  const parsed = systemOneResponse.safeParse(options.unwrap ? options.unwrap(rawBody) : rawBody);
  if (!parsed.success) {
    throw fail(
      options.errorMessage(rawBody) ?? 'Decision response did not match the expected shape',
    );
  }

  return { response: parsed.data, responseHeaders, rawBody };
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return undefined;
  }
}
