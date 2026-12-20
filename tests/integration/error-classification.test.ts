import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AiFnError, createAiFn, FUNCAI_ERROR_HINTS, FuncaiError } from '@/index';
import { apiError, jsonReply, modelThat, textReply } from './mock-v4';

const schema = z.object({ sentiment: z.enum(['positive', 'negative']) });

type ModelCall = Parameters<typeof modelThat>[0];

/** Runs a single-model function against `doGenerate` and returns the error it rejects with. */
const failureOf = async (doGenerate: ModelCall): Promise<AiFnError> => {
  const ai = createAiFn({ provider: { model: () => modelThat(doGenerate) }, retries: 0 });
  const classify = ai.fn({
    model: 'primary-model',
    system: 'Classify sentiment.',
    schema,
    input: (text: string) => text,
  });

  return classify('hello').then(
    () => expect.unreachable('should have thrown'),
    (error: AiFnError) => error,
  );
};

const rejectWith = (error: unknown) => async () => {
  throw error;
};

describe('error-classification: output failures', () => {
  it('reports JSON cut off by the token limit as truncated output', async () => {
    const error = await failureOf(async () => textReply('{"sentiment":"posi', 'length'));

    expect(error).toBeInstanceOf(AiFnError);
    expect(error.code).toBe('FUNCAI_OUTPUT_TRUNCATED');
    expect(error.hint).toBe(FUNCAI_ERROR_HINTS.FUNCAI_OUTPUT_TRUNCATED);
    expect(error.hint).toContain('maxTokens');
  });

  it('reports an empty reply cut off by the token limit as truncated output', async () => {
    const error = await failureOf(async () => textReply('', 'length'));

    expect(error.code).toBe('FUNCAI_OUTPUT_TRUNCATED');
  });

  it('reports a content-filtered empty reply as no output', async () => {
    const error = await failureOf(async () => textReply('', 'content-filter'));

    expect(error.code).toBe('FUNCAI_NO_OUTPUT');
    expect(error.hint).toBe(FUNCAI_ERROR_HINTS.FUNCAI_NO_OUTPUT);
  });

  it('reports a reply that does not match the schema as a schema failure', async () => {
    const error = await failureOf(async () => jsonReply({ sentiment: 'meh' }));

    expect(error.code).toBe('FUNCAI_SCHEMA_VALIDATION_FAILED');
  });

  it('reports a reply that is not JSON as a schema failure', async () => {
    const error = await failureOf(async () => textReply('Sure! The sentiment is positive.'));

    expect(error.code).toBe('FUNCAI_SCHEMA_VALIDATION_FAILED');
  });
});

describe('error-classification: provider errors', () => {
  it('does not report a 400 context-length error as provider unavailable', async () => {
    const error = await failureOf(
      rejectWith(
        apiError(
          400,
          "This model's maximum context length is 128000 tokens. However, your messages resulted in 150532 tokens.",
        ),
      ),
    );

    expect(error.code).toBe('FUNCAI_ALL_FALLBACKS_FAILED');
  });

  it.each([401, 403])('reports HTTP %i as an auth failure', async (statusCode) => {
    const error = await failureOf(rejectWith(apiError(statusCode, 'Incorrect API key provided')));

    expect(error.code).toBe('FUNCAI_PROVIDER_AUTH_FAILED');
    expect(error.hint).toBe(FUNCAI_ERROR_HINTS.FUNCAI_PROVIDER_AUTH_FAILED);
  });

  it('reports a rejected response_format schema as an unsupported schema', async () => {
    const error = await failureOf(
      rejectWith(
        apiError(400, 'Invalid schema for response_format: additionalProperties must be false'),
      ),
    );

    expect(error.code).toBe('FUNCAI_MODEL_UNSUPPORTED_SCHEMA');
  });

  it('reports HTTP 429 as rate limited', async () => {
    const error = await failureOf(rejectWith(apiError(429, 'Slow down')));

    expect(error.code).toBe('FUNCAI_PROVIDER_RATE_LIMITED');
  });

  it('reads the real status of an error that arrived inside an HTTP 200 response', async () => {
    const error = await failureOf(
      rejectWith(apiError(200, 'Slow down', { data: { code: 429, message: 'Slow down' } })),
    );

    expect(error.code).toBe('FUNCAI_PROVIDER_RATE_LIMITED');
  });

  it('reports a connection failure as provider unavailable', async () => {
    const error = await failureOf(
      rejectWith(
        apiError(undefined, 'Cannot connect to API: read ECONNRESET', { isRetryable: true }),
      ),
    );

    expect(error.code).toBe('FUNCAI_PROVIDER_UNAVAILABLE');
  });
});

describe('error-classification: provider configuration errors', () => {
  it('surfaces a missing API key with its own code and skips the fallback models', async () => {
    const missingKey = new FuncaiError('OPENROUTER_API_KEY is required.', {
      code: 'FUNCAI_MISSING_API_KEY',
    });
    const model = vi.fn(() => {
      throw missingKey;
    });
    const ai = createAiFn({ provider: { model }, retries: 2 });
    const classify = ai.fn({
      model: 'primary-model',
      system: 'Classify sentiment.',
      schema,
      fallback: ['fallback-model'],
      input: (text: string) => text,
    });

    await expect(classify('hello')).rejects.toBe(missingKey);
    expect(model).toHaveBeenCalledTimes(1);
  });
});
