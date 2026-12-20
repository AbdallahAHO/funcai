import { APICallError } from 'ai';
import type { AttemptRecord, FuncaiErrorCode } from './errors';
import {
  AiFnError,
  classifyProviderError,
  isFuncaiError,
  isRetryableStatus,
  resolveStatusCode,
} from './errors';

const MIN_DELAY = 500;
const MAX_DELAY = 5000;
const MAX_RETRY_AFTER_DELAY = 60_000;

function nowMs(): number {
  return globalThis.performance?.now() ?? Date.now();
}

/** Decides whether another attempt on the same model can succeed. */
export function isRetryable(error: unknown): boolean {
  if (!(error instanceof Error)) return false;

  // An HTTP 200 error carries its real status in the payload, so the SDK's verdict does not apply.
  if (APICallError.isInstance(error) && error.statusCode !== 200) return error.isRetryable;

  const status = resolveStatusCode(error);
  if (status !== undefined) return isRetryableStatus(status);
  if (error.name === 'TimeoutError' || error.name === 'OutputRejectedError') return true;

  return /fetch failed|econnrefused|rate.?limit|too many requests|timeout|5\d{2}/i.test(
    error.message,
  );
}

export function calculateDelay(attempt: number): number {
  const base = MIN_DELAY * 2 ** attempt;
  const jitter = Math.random() * MIN_DELAY;
  return Math.min(base + jitter, MAX_DELAY);
}

const lowercaseKeys = (headers: Record<string, string>): Record<string, string> =>
  Object.fromEntries(Object.entries(headers).map(([name, value]) => [name.toLowerCase(), value]));

const parseRetryAfterMs = (headers: Record<string, string>): number => {
  const milliseconds = Number.parseFloat(headers['retry-after-ms'] ?? '');
  if (!Number.isNaN(milliseconds)) return milliseconds;

  const retryAfter = headers['retry-after'] ?? '';
  const seconds = Number.parseFloat(retryAfter);
  return Number.isNaN(seconds) ? Date.parse(retryAfter) - Date.now() : seconds * 1000;
};

/** Reads the wait a provider asked for via `retry-after-ms` or `retry-after`, capped at 60 s. */
export function retryAfterDelay(error: unknown): number | undefined {
  if (!APICallError.isInstance(error) || !error.responseHeaders) return undefined;

  const delay = parseRetryAfterMs(lowercaseKeys(error.responseHeaders));
  return delay >= 0 ? Math.min(delay, MAX_RETRY_AFTER_DELAY) : undefined;
}

function classifyAttemptFailure(attempts: AttemptRecord[], modelCount: number): FuncaiErrorCode {
  const lastError = attempts.at(-1)?.error;
  if (!lastError) return 'FUNCAI_ALL_FALLBACKS_FAILED';

  const classified = classifyProviderError(lastError);
  if (classified !== 'FUNCAI_ALL_FALLBACKS_FAILED') return classified;

  return modelCount > 1 ? 'FUNCAI_ALL_FALLBACKS_FAILED' : classified;
}

/** Waits `ms`, rejecting with the signal's reason as soon as it aborts. */
function sleep(ms: number, abortSignal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    const wake = () => {
      clearTimeout(timer);
      reject(abortSignal?.reason);
    };
    const timer = setTimeout(() => {
      abortSignal?.removeEventListener('abort', wake);
      resolve();
    }, ms);

    abortSignal?.addEventListener('abort', wake, { once: true });
  });
}

type RetryOptions<T> = {
  fn: (modelId: string) => Promise<T>;
  primaryModel: string;
  retries: number;
  fallback?: string[];
  /** Stops the whole run, with no further attempts or fallbacks, once it aborts. */
  abortSignal?: AbortSignal;
};

/**
 * Executes `fn` with retry logic and model fallback.
 * Each model (primary + fallbacks) gets `retries + 1` attempts.
 * A `FuncaiError` or a caller abort ends the run at once and is rethrown as it is.
 */
export async function withRetry<T>(
  options: RetryOptions<T>,
): Promise<{ result: T; model: string; attempts: number }> {
  const { fn, primaryModel, retries, fallback = [], abortSignal } = options;
  const models = [primaryModel, ...fallback];
  const attempts: AttemptRecord[] = [];
  let totalAttempts = 0;

  for (const modelId of models) {
    const maxAttempts = retries + 1;

    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      abortSignal?.throwIfAborted();
      totalAttempts++;
      const start = nowMs();

      try {
        const result = await fn(modelId);
        return { result, model: modelId, attempts: totalAttempts };
      } catch (error) {
        // Neither a configuration error nor a caller abort can be fixed by another attempt.
        if (isFuncaiError(error) || abortSignal?.aborted) throw error;

        const duration = nowMs() - start;
        const err = error instanceof Error ? error : new Error(String(error));
        attempts.push({ model: modelId, error: err, durationMs: duration });

        // Non-retryable → skip remaining attempts for this model
        if (!isRetryable(error)) break;

        // Last attempt for this model → move to next
        if (attempt === maxAttempts - 1) break;

        await sleep(retryAfterDelay(error) ?? calculateDelay(attempt), abortSignal);
      }
    }
  }

  throw new AiFnError(
    `All ${totalAttempts} attempts failed across ${models.length} model(s)`,
    attempts,
    { code: classifyAttemptFailure(attempts, models.length) },
  );
}
