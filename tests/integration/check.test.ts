import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { type AiFnError, createAiFn } from '@/index';
import { jsonReply, modelThat } from './mock-v4';

const schema = z.object({ summary: z.string() });

const providerOf = (models: Record<string, ReturnType<typeof modelThat>>) => ({
  model: ({ modelId }: { modelId: string }) => models[modelId] ?? expect.unreachable(modelId),
});

describe('check: judging an output before it is returned', () => {
  it('retries the same model when the check rejects an output', async () => {
    const doGenerate = vi
      .fn()
      .mockResolvedValueOnce(jsonReply({ summary: 'invented' }))
      .mockResolvedValueOnce(jsonReply({ summary: 'faithful' }));
    const ai = createAiFn({ provider: providerOf({ primary: modelThat(doGenerate) }), retries: 1 });
    const summarize = ai.fn({
      model: 'primary',
      system: 'Summarize.',
      schema,
      input: (text: string) => text,
      check: (output) => output.summary === 'faithful',
    });

    await expect(summarize('source')).resolves.toEqual({ summary: 'faithful' });
    expect(doGenerate).toHaveBeenCalledTimes(2);
  });

  it('falls back to the next model when every attempt is rejected, passing the input to the check', async () => {
    const primary = vi.fn().mockResolvedValue(jsonReply({ summary: 'invented' }));
    const backup = vi.fn().mockResolvedValue(jsonReply({ summary: 'faithful' }));
    const check = vi.fn(
      async (output: { summary: string }, source: string) =>
        source === 'source' && output.summary === 'faithful',
    );
    const ai = createAiFn({
      provider: providerOf({ primary: modelThat(primary), backup: modelThat(backup) }),
      retries: 0,
    });
    const summarize = ai.fn({
      model: 'primary',
      fallback: ['backup'],
      system: 'Summarize.',
      schema,
      input: (text: string) => text,
      check,
    });

    const detailed = await summarize.detailed('source');

    expect(detailed.output).toEqual({ summary: 'faithful' });
    expect(detailed.model).toBe('backup');
    expect(check).toHaveBeenCalledTimes(2);
  });

  it('fails with FUNCAI_OUTPUT_REJECTED when no output passes', async () => {
    const doGenerate = vi.fn().mockResolvedValue(jsonReply({ summary: 'invented' }));
    const ai = createAiFn({ provider: providerOf({ primary: modelThat(doGenerate) }), retries: 1 });
    const summarize = ai.fn({
      model: 'primary',
      system: 'Summarize.',
      schema,
      input: (text: string) => text,
      check: () => false,
    });

    const error: AiFnError = await summarize('source').then(
      () => expect.unreachable('should have thrown'),
      (reason) => reason,
    );

    expect(error.code).toBe('FUNCAI_OUTPUT_REJECTED');
    expect(error.attempts).toHaveLength(2);
  });

  it('checks the model output before transform runs', async () => {
    const doGenerate = vi.fn().mockResolvedValue(jsonReply({ summary: 'faithful' }));
    const ai = createAiFn({ provider: providerOf({ primary: modelThat(doGenerate) }), retries: 0 });
    const summarize = ai.fn({
      model: 'primary',
      system: 'Summarize.',
      schema,
      input: (text: string) => text,
      check: (output) => output.summary === 'faithful',
      transform: (output) => output.summary.toUpperCase(),
    });

    await expect(summarize('source')).resolves.toBe('FAITHFUL');
  });
});
