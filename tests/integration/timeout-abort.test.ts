import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { AiFnError, createAiFn } from '@/index';
import { apiError, hangUntilAborted, jsonReply, modelThat } from './mock-v4';

const schema = z.object({ status: z.string() });

const providerOf = (models: Record<string, ReturnType<typeof modelThat>>) => ({
  model: ({ modelId }: { modelId: string }) => models[modelId] ?? expect.unreachable(modelId),
});

describe('timeout-abort: per-attempt timeout', () => {
  it('retries an attempt that timed out', async () => {
    const doGenerate = vi
      .fn()
      .mockImplementationOnce(hangUntilAborted)
      .mockResolvedValueOnce(jsonReply({ status: 'ok' }));
    const ai = createAiFn({ provider: providerOf({ primary: modelThat(doGenerate) }), retries: 1 });
    const check = ai.fn({
      model: 'primary',
      system: 'Check status.',
      schema,
      timeout: 40,
      input: (text: string) => text,
    });

    await expect(check('ping')).resolves.toEqual({ status: 'ok' });
    expect(doGenerate).toHaveBeenCalledTimes(2);
  });

  it('reports a model that never answers as provider unavailable', async () => {
    const doGenerate = vi.fn(hangUntilAborted);
    const ai = createAiFn({ provider: providerOf({ primary: modelThat(doGenerate) }), retries: 0 });
    const check = ai.fn({
      model: 'primary',
      system: 'Check status.',
      schema,
      timeout: { totalMs: 40 },
      input: (text: string) => text,
    });

    const error: AiFnError = await check('ping').then(
      () => expect.unreachable('should have thrown'),
      (reason) => reason,
    );

    expect(error).toBeInstanceOf(AiFnError);
    expect(error.code).toBe('FUNCAI_PROVIDER_UNAVAILABLE');
    expect(error.lastError.name).toBe('TimeoutError');
  });
});

describe('timeout-abort: caller abort', () => {
  it('stops without retrying or falling back when the caller aborts mid-call', async () => {
    const primaryCall = vi.fn(hangUntilAborted);
    const fallbackCall = vi.fn().mockResolvedValue(jsonReply({ status: 'from-fallback' }));
    const ai = createAiFn({
      provider: providerOf({ primary: modelThat(primaryCall), backup: modelThat(fallbackCall) }),
      retries: 2,
    });
    const check = ai.fn({
      model: 'primary',
      system: 'Check status.',
      schema,
      fallback: ['backup'],
      input: (text: string) => text,
    });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 20);

    await expect(check('ping', { abortSignal: controller.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(primaryCall).toHaveBeenCalledTimes(1);
    expect(fallbackCall).not.toHaveBeenCalled();
  });

  it('never calls the model when the signal is already aborted', async () => {
    const doGenerate = vi.fn().mockResolvedValue(jsonReply({ status: 'ok' }));
    const ai = createAiFn({ provider: providerOf({ primary: modelThat(doGenerate) }), retries: 2 });
    const check = ai.fn({
      model: 'primary',
      system: 'Check status.',
      schema,
      input: (text: string) => text,
    });

    await expect(check('ping', { abortSignal: AbortSignal.abort() })).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(doGenerate).not.toHaveBeenCalled();
  });

  it('wakes from the retry backoff as soon as the caller aborts', async () => {
    const doGenerate = vi.fn().mockRejectedValue(apiError(503, 'Service Unavailable'));
    const ai = createAiFn({ provider: providerOf({ primary: modelThat(doGenerate) }), retries: 3 });
    const check = ai.fn({
      model: 'primary',
      system: 'Check status.',
      schema,
      input: (text: string) => text,
    });
    const controller = new AbortController();
    setTimeout(() => controller.abort(), 30);
    const started = performance.now();

    await expect(check('ping', { abortSignal: controller.signal })).rejects.toMatchObject({
      name: 'AbortError',
    });
    expect(performance.now() - started).toBeLessThan(400);
    expect(doGenerate).toHaveBeenCalledTimes(1);
  });
});
