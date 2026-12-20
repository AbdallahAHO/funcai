import { Experimental_DecisionMockModelV4 as DecisionMockModel } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type { DecisionModel } from '@/decide/types';
import { createAiFn } from '@/index';
import { jsonReply, modelThat } from './mock-v4';

const decisionModelThat = (doDecide: DecisionModel['doDecide']) => (config: { modelId: string }) =>
  new DecisionMockModel({ modelId: config.modelId, doDecide }) as DecisionModel;

const faithful = (probability: number) => ({
  answers: { faithful: { type: 'boolean' as const, probability } },
  warnings: [],
});

describe('decide: decisions next to functions on one instance', () => {
  it('uses the provider for functions and for decisions when it serves both', async () => {
    const doDecide = vi.fn(async () => ({
      answers: { team: { type: 'choice' as const, choice: 'billing' } },
      warnings: [],
    }));
    const ai = createAiFn({
      provider: {
        model: () => modelThat(async () => jsonReply({ reply: 'Refund issued.' })),
        decisionModel: decisionModelThat(doDecide),
      },
      retries: 0,
    });

    const pickTeam = ai.decide({
      model: 'jev',
      questions: {
        team: {
          type: 'choice',
          instructions: 'Which team?',
          criteria: { billing: 'Payments', technical: 'Outages' },
        },
      },
      state: (ticket: string) => ticket,
      transform: (answers) => answers.team.choice,
    });
    const drafts = {
      billing: ai.fn({
        model: 'writer',
        system: 'Answer billing tickets.',
        schema: z.object({ reply: z.string() }),
        input: (ticket: string) => ticket,
      }),
      technical: ai.fn({
        model: 'writer',
        system: 'Answer technical tickets.',
        schema: z.object({ reply: z.string() }),
        input: (ticket: string) => ticket,
      }),
    };

    const team = await pickTeam('Charged twice');

    expect(team).toBe('billing');
    await expect(drafts[team]('Charged twice')).resolves.toEqual({ reply: 'Refund issued.' });
  });

  it('takes decisions from decisionProvider when the function provider has none', async () => {
    const ai = createAiFn({
      provider: { model: () => modelThat(async () => jsonReply({})) },
      decisionProvider: { decisionModel: decisionModelThat(async () => faithful(0.9)) },
      retries: 0,
    });

    const judge = ai.decide({
      model: 'jev-latest',
      questions: { faithful: { type: 'boolean', instructions: 'Faithful?' } },
      state: (summary: string) => summary,
    });

    expect((await judge('a summary')).faithful.probability).toBe(0.9);
  });

  it('lets a decision reject a function output through check', async () => {
    const write = vi
      .fn()
      .mockResolvedValueOnce(jsonReply({ summary: 'invented' }))
      .mockResolvedValueOnce(jsonReply({ summary: 'grounded' }));
    const doDecide = vi.fn<DecisionModel['doDecide']>(async ({ state }) =>
      faithful(JSON.stringify(state).includes('grounded') ? 0.95 : 0.1),
    );
    const ai = createAiFn({
      provider: { model: () => modelThat(write), decisionModel: decisionModelThat(doDecide) },
      retries: 1,
    });

    const judge = ai.decide({
      model: 'jev',
      questions: {
        faithful: { type: 'boolean', instructions: 'Is `summary` supported by `source`?' },
      },
      state: (pair: { source: string; summary: string }) => pair,
    });
    const summarize = ai.fn({
      model: 'writer',
      system: 'Summarize.',
      schema: z.object({ summary: z.string() }),
      input: (source: string) => source,
      check: async (output, source) =>
        (await judge({ source, summary: output.summary })).faithful.probability >= 0.7,
    });

    await expect(summarize('the source')).resolves.toEqual({ summary: 'grounded' });
    expect(write).toHaveBeenCalledTimes(2);
    expect(doDecide).toHaveBeenCalledTimes(2);
  });

  it('stops a decision when the caller aborts', async () => {
    const controller = new AbortController();
    const doDecide = vi.fn<DecisionModel['doDecide']>(
      ({ abortSignal }) =>
        new Promise((_resolve, reject) => {
          abortSignal?.addEventListener('abort', () => reject(abortSignal.reason), { once: true });
        }),
    );
    const ai = createAiFn({
      provider: {
        model: () => modelThat(async () => jsonReply({})),
        decisionModel: decisionModelThat(doDecide),
      },
      retries: 2,
    });
    const judge = ai.decide({
      model: 'jev',
      questions: { faithful: { type: 'boolean', instructions: 'Faithful?' } },
      state: (summary: string) => summary,
    });

    const pending = judge('a summary', { abortSignal: controller.signal });
    await vi.waitFor(() => expect(doDecide).toHaveBeenCalledTimes(1));
    controller.abort(new Error('caller gave up'));

    await expect(pending).rejects.toThrow('caller gave up');
    expect(doDecide).toHaveBeenCalledTimes(1);
  });
});
