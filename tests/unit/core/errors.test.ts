import { APICallError, NoObjectGeneratedError, NoOutputGeneratedError } from 'ai';
import type { AttemptRecord } from '@/core/errors';
import {
  AiFnError,
  classifyProviderError,
  FUNCAI_ERROR_HINTS,
  FuncaiError,
  isFuncaiError,
  resolveStatusCode,
} from '@/core/errors';

const apiError = (
  statusCode: number | undefined,
  message: string,
  extra: Partial<ConstructorParameters<typeof APICallError>[0]> = {},
) =>
  new APICallError({
    message,
    url: 'https://provider.test/v1/chat/completions',
    requestBodyValues: {},
    statusCode,
    ...extra,
  });

const noObjectGenerated = (finishReason: 'stop' | 'length') =>
  new NoObjectGeneratedError({
    message: 'No object generated: could not parse the response.',
    text: '{"sentiment":"posi',
    response: { id: 'response-1', timestamp: new Date(0), modelId: 'test-model' },
    usage: {
      inputTokens: 10,
      inputTokenDetails: {
        noCacheTokens: 10,
        cacheReadTokens: undefined,
        cacheWriteTokens: undefined,
      },
      outputTokens: 5,
      outputTokenDetails: { textTokens: 5, reasoningTokens: undefined },
      totalTokens: 15,
    },
    finishReason,
  });

describe('FuncaiError', () => {
  it('stores product error metadata', () => {
    const err = new FuncaiError('Missing key', { code: 'FUNCAI_MISSING_API_KEY' });

    expect(err.name).toBe('FuncaiError');
    expect(err.code).toBe('FUNCAI_MISSING_API_KEY');
    expect(err.hint).toBe(FUNCAI_ERROR_HINTS.FUNCAI_MISSING_API_KEY);
    expect(isFuncaiError(err)).toBe(true);
  });

  it('allows custom hints and causes', () => {
    const cause = new Error('root');
    const err = new FuncaiError('Provider failed', {
      code: 'FUNCAI_PROVIDER_UNAVAILABLE',
      hint: 'try later',
      cause,
    });

    expect(err.hint).toBe('try later');
    expect(err.cause).toBe(cause);
  });
});

describe('AiFnError', () => {
  const makeAttempt = (overrides?: Partial<AttemptRecord>): AttemptRecord => ({
    model: 'openai/gpt-4o',
    error: new Error('something broke'),
    durationMs: 120,
    ...overrides,
  });

  it('sets name to "AiFnError"', () => {
    const err = new AiFnError('fail', [makeAttempt()]);
    expect(err.name).toBe('AiFnError');
  });

  it('extends Error', () => {
    const err = new AiFnError('fail', [makeAttempt()]);
    expect(err).toBeInstanceOf(Error);
    expect(err).toBeInstanceOf(AiFnError);
  });

  it('stores the message', () => {
    const err = new AiFnError('All 3 attempts failed', [makeAttempt()]);
    expect(err.message).toBe('All 3 attempts failed');
  });

  it('defaults to a classified product error code', () => {
    const err = new AiFnError('fail', [makeAttempt({ error: new Error('Too Many Requests') })]);
    expect(err.code).toBe('FUNCAI_PROVIDER_RATE_LIMITED');
    expect(err.hint).toBe(FUNCAI_ERROR_HINTS.FUNCAI_PROVIDER_RATE_LIMITED);
  });

  it('accepts an explicit product error code', () => {
    const err = new AiFnError('fail', [makeAttempt()], {
      code: 'FUNCAI_ALL_FALLBACKS_FAILED',
    });

    expect(err.code).toBe('FUNCAI_ALL_FALLBACKS_FAILED');
  });

  it('stores all attempt records', () => {
    const attempts = [
      makeAttempt({ model: 'model-a', durationMs: 100 }),
      makeAttempt({ model: 'model-b', durationMs: 200 }),
      makeAttempt({ model: 'model-c', durationMs: 300 }),
    ];
    const err = new AiFnError('fail', attempts);
    expect(err.attempts).toHaveLength(3);
    expect(err.attempts).toBe(attempts);
  });

  it('sets lastError to the final attempt error', () => {
    const firstError = new Error('first');
    const lastError = new Error('last');
    const attempts = [makeAttempt({ error: firstError }), makeAttempt({ error: lastError })];
    const err = new AiFnError('fail', attempts);
    expect(err.lastError).toBe(lastError);
  });

  it('sets lastError to "Unknown error" when attempts array is empty', () => {
    const err = new AiFnError('fail', []);
    expect(err.lastError).toBeInstanceOf(Error);
    expect(err.lastError.message).toBe('Unknown error');
  });

  it('has a stack trace', () => {
    const err = new AiFnError('fail', [makeAttempt()]);
    expect(err.stack).toBeDefined();
    expect(err.stack).toContain('AiFnError');
  });
});

describe('resolveStatusCode', () => {
  it('reads statusCode', () => {
    expect(resolveStatusCode(apiError(503, 'unavailable'))).toBe(503);
  });

  it('reads the alternative status property', () => {
    expect(resolveStatusCode(Object.assign(new Error('unavailable'), { status: 502 }))).toBe(502);
  });

  it('looks past an HTTP 200 to the code inside the error payload', () => {
    expect(resolveStatusCode(apiError(200, 'Slow down', { data: { code: 429 } }))).toBe(429);
  });

  it('reads a numeric string code inside the error payload', () => {
    expect(resolveStatusCode(apiError(200, 'Slow down', { data: { code: '429' } }))).toBe(429);
  });

  it('reads the status a provider client left on the cause', () => {
    const error = new Error('model is loading', { cause: { status_code: 503 } });
    expect(resolveStatusCode(error)).toBe(503);
  });

  it.each([
    ['an HTTP 200 without a payload code', apiError(200, 'Invalid JSON response')],
    ['a non-numeric payload code', apiError(200, 'failed', { data: { code: 'bad_request' } })],
    ['a plain error', new Error('boom')],
    ['a non-error value', 'boom'],
  ])('returns undefined for %s', (_label, error) => {
    expect(resolveStatusCode(error)).toBeUndefined();
  });
});

describe('classifyProviderError', () => {
  it('keeps the code of a FuncaiError', () => {
    const missingKey = new FuncaiError('API key is required', { code: 'FUNCAI_MISSING_API_KEY' });
    expect(classifyProviderError(missingKey)).toBe('FUNCAI_MISSING_API_KEY');
  });

  it('reports output cut off by the token limit as truncated', () => {
    expect(classifyProviderError(noObjectGenerated('length'))).toBe('FUNCAI_OUTPUT_TRUNCATED');
  });

  it('reports output that does not parse or validate as a schema failure', () => {
    expect(classifyProviderError(noObjectGenerated('stop'))).toBe(
      'FUNCAI_SCHEMA_VALIDATION_FAILED',
    );
  });

  it('reports a response without output as no output', () => {
    expect(classifyProviderError(new NoOutputGeneratedError())).toBe('FUNCAI_NO_OUTPUT');
  });

  it('reports a response without output that hit the token limit as truncated', () => {
    const cutOff = Object.assign(new NoOutputGeneratedError(), { finishReason: 'length' });
    expect(classifyProviderError(cutOff)).toBe('FUNCAI_OUTPUT_TRUNCATED');
  });

  it.each([
    [429, 'FUNCAI_PROVIDER_RATE_LIMITED'],
    [401, 'FUNCAI_PROVIDER_AUTH_FAILED'],
    [403, 'FUNCAI_PROVIDER_AUTH_FAILED'],
    [408, 'FUNCAI_PROVIDER_UNAVAILABLE'],
    [500, 'FUNCAI_PROVIDER_UNAVAILABLE'],
    [529, 'FUNCAI_PROVIDER_UNAVAILABLE'],
    [404, 'FUNCAI_MODEL_UNSUPPORTED_SCHEMA'],
  ])('classifies HTTP %i as %s', (statusCode, code) => {
    expect(classifyProviderError(apiError(statusCode, 'provider error'))).toBe(code);
  });

  it('classifies a connection failure without a status as unavailable', () => {
    const dropped = apiError(undefined, 'Cannot connect to API: other side closed', {
      isRetryable: true,
    });
    expect(classifyProviderError(dropped)).toBe('FUNCAI_PROVIDER_UNAVAILABLE');
  });

  it('classifies by the code inside an HTTP 200 error payload', () => {
    const inBand = apiError(200, 'Provider returned error', { data: { code: 502 } });
    expect(classifyProviderError(inBand)).toBe('FUNCAI_PROVIDER_UNAVAILABLE');
  });

  it('does not let a number in a client error message pass for a 5xx status', () => {
    const contextLength = apiError(
      400,
      "This model's maximum context length is 128000 tokens. However, your messages resulted in 150532 tokens.",
    );
    expect(classifyProviderError(contextLength)).toBe('FUNCAI_ALL_FALLBACKS_FAILED');
  });

  it.each([
    'Invalid schema for response_format: additionalProperties must be false',
    'This model does not support structured outputs',
    'No endpoints found that support json_schema',
  ])('classifies the client error "%s" as an unsupported schema', (message) => {
    expect(classifyProviderError(apiError(400, message))).toBe('FUNCAI_MODEL_UNSUPPORTED_SCHEMA');
  });

  it.each([
    ['Too Many Requests', 'FUNCAI_PROVIDER_RATE_LIMITED'],
    ['fetch failed', 'FUNCAI_PROVIDER_UNAVAILABLE'],
    ['503 Service Unavailable', 'FUNCAI_PROVIDER_UNAVAILABLE'],
    ['invalid JSON', 'FUNCAI_SCHEMA_VALIDATION_FAILED'],
    ['something broke', 'FUNCAI_ALL_FALLBACKS_FAILED'],
  ])('still classifies the plain error "%s" by its message', (message, code) => {
    expect(classifyProviderError(new Error(message))).toBe(code);
  });
});
