export type AttemptRecord = {
  model: string;
  error: Error;
  durationMs: number;
};

export const FUNCAI_ERROR_HINTS = {
  FUNCAI_MISSING_API_KEY:
    'Set the provider environment variable or pass the key explicitly to the provider factory.',
  FUNCAI_MODEL_UNSUPPORTED_SCHEMA:
    'Choose a model from the structured-output registry or refresh the registry before using this model.',
  FUNCAI_SCHEMA_VALIDATION_FAILED:
    'Tighten the prompt, add few-shot examples, or relax the Zod schema if the output shape is valid for your use case.',
  FUNCAI_PROVIDER_RATE_LIMITED:
    'Lower concurrency, increase retries, add a fallback model, or choose a provider/model with more available quota.',
  FUNCAI_PROVIDER_UNAVAILABLE:
    'Check network access and provider status, then retry or configure a fallback model.',
  FUNCAI_ALL_FALLBACKS_FAILED:
    'Inspect the attempt history, then adjust retries, fallback models, provider credentials, or the schema.',
  FUNCAI_OUTPUT_TRUNCATED:
    'Raise maxTokens: the model reached its output limit before it finished the response.',
  FUNCAI_NO_OUTPUT:
    'The model returned no output, often because a content filter stopped it. Check the prompt and input, or configure a fallback model.',
  FUNCAI_PROVIDER_AUTH_FAILED:
    'Check that the provider API key is valid and allowed to use this model.',
  FUNCAI_INVALID_CONTENT:
    'Fix the content part named in the message, for example by passing its media type explicitly.',
  FUNCAI_OUTPUT_REJECTED:
    'The check function rejected every output. Loosen the check, sharpen the prompt, or add a fallback model.',
} as const;

export type FuncaiErrorCode = keyof typeof FUNCAI_ERROR_HINTS;

export type FuncaiErrorOptions = {
  code: FuncaiErrorCode;
  hint?: string;
  cause?: unknown;
};

export class FuncaiError extends Error {
  readonly code: FuncaiErrorCode;
  readonly hint: string;
  override readonly cause?: unknown;

  constructor(message: string, options: FuncaiErrorOptions) {
    super(message);
    this.name = 'FuncaiError';
    this.code = options.code;
    this.hint = options.hint ?? FUNCAI_ERROR_HINTS[options.code];
    this.cause = options.cause;
  }
}

export function isFuncaiError(error: unknown): error is FuncaiError {
  return error instanceof FuncaiError;
}

const UNSUPPORTED_SCHEMA_PATTERN =
  /structured output|response_format|json.?schema|unsupported|not supported/;

const asRecord = (value: unknown): Record<string, unknown> =>
  typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : {};

/** Reads a failing HTTP status from a number or a numeric string such as `"429"`. */
const toErrorStatus = (value: unknown): number | undefined => {
  const status = typeof value === 'string' && /^\d{3}$/.test(value) ? Number(value) : value;
  return typeof status === 'number' && status !== 200 ? status : undefined;
};

// AI SDK errors are matched by name so this module loads without `ai` installed (the CLI uses it).
const isNamed = (error: Error, name: string): boolean => error.name === name;

/**
 * Resolves the HTTP status behind an error: its own status, else the code inside an HTTP 200
 * error payload, else the status a provider client left on the cause.
 */
export function resolveStatusCode(error: unknown): number | undefined {
  const { statusCode, status, data, cause } = asRecord(error);

  return [statusCode, status, asRecord(data).code, asRecord(cause).status_code]
    .map(toErrorStatus)
    .find((candidate) => candidate !== undefined);
}

/** Statuses the AI SDK treats as transient: request timeout, conflict, rate limit and 5xx. */
export function isRetryableStatus(status: number): boolean {
  return status === 408 || status === 409 || status === 429 || status >= 500;
}

/** Thrown inside the retry loop when `check` rejects an output, so another attempt is made. */
export class OutputRejectedError extends Error {
  override readonly name = 'OutputRejectedError';

  constructor(feature: string) {
    super(`ai.fn "${feature}": check rejected the output`);
  }
}

function classifyOutputFailure(error: Error): FuncaiErrorCode | undefined {
  if (isNamed(error, 'OutputRejectedError')) return 'FUNCAI_OUTPUT_REJECTED';

  const missedOutput = isNamed(error, 'AI_NoOutputGeneratedError');
  if (!missedOutput && !isNamed(error, 'AI_NoObjectGeneratedError')) return undefined;

  if (asRecord(error).finishReason === 'length') return 'FUNCAI_OUTPUT_TRUNCATED';
  return missedOutput ? 'FUNCAI_NO_OUTPUT' : 'FUNCAI_SCHEMA_VALIDATION_FAILED';
}

function classifyStatus(status: number, message: string): FuncaiErrorCode {
  if (status === 429) return 'FUNCAI_PROVIDER_RATE_LIMITED';
  if (status === 401 || status === 403) return 'FUNCAI_PROVIDER_AUTH_FAILED';
  if (status === 408 || status >= 500) return 'FUNCAI_PROVIDER_UNAVAILABLE';
  // A 404 from a model API means the model or its endpoint is unknown to the provider.
  if (status === 404 || UNSUPPORTED_SCHEMA_PATTERN.test(message)) {
    return 'FUNCAI_MODEL_UNSUPPORTED_SCHEMA';
  }

  return 'FUNCAI_ALL_FALLBACKS_FAILED';
}

function classifyMessage(message: string): FuncaiErrorCode {
  if (/rate.?limit|too many requests/.test(message)) return 'FUNCAI_PROVIDER_RATE_LIMITED';

  if (/fetch failed|econnrefused|timeout|5\d{2}|service unavailable|bad gateway/.test(message)) {
    return 'FUNCAI_PROVIDER_UNAVAILABLE';
  }

  if (/schema|zod|validation|no (?:object|output) generated|invalid json|parse/.test(message)) {
    return 'FUNCAI_SCHEMA_VALIDATION_FAILED';
  }

  if (/model|structured output|response_format|unsupported/.test(message)) {
    return 'FUNCAI_MODEL_UNSUPPORTED_SCHEMA';
  }

  return 'FUNCAI_ALL_FALLBACKS_FAILED';
}

/** Maps any error to a funcai code: by error class and HTTP status first, by message last. */
export function classifyProviderError(error: Error): FuncaiErrorCode {
  if (isFuncaiError(error)) return error.code;

  const outputFailure = classifyOutputFailure(error);
  if (outputFailure) return outputFailure;

  const message = error.message.toLowerCase();
  const status = resolveStatusCode(error);
  if (status !== undefined) return classifyStatus(status, message);

  // A retryable API error without a status is a connection failure.
  if (isNamed(error, 'AI_APICallError') && asRecord(error).isRetryable === true) {
    return 'FUNCAI_PROVIDER_UNAVAILABLE';
  }

  return classifyMessage(message);
}

export class AiFnError extends FuncaiError {
  readonly attempts: AttemptRecord[];
  readonly lastError: Error;

  constructor(message: string, attempts: AttemptRecord[], options?: Partial<FuncaiErrorOptions>) {
    const last = attempts.at(-1);
    const code = options?.code ?? classifyProviderError(last?.error ?? new Error('Unknown error'));
    super(message, {
      code,
      hint: options?.hint,
      cause: options?.cause ?? last?.error,
    });
    this.name = 'AiFnError';
    this.attempts = attempts;
    this.lastError = last?.error ?? new Error('Unknown error');
  }
}
