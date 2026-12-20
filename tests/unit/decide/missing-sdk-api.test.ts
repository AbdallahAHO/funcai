import { Experimental_DecisionMockModelV4 as DecisionMockModel } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import type { DecisionModel } from '@/decide/types';
import { createAiFn, FuncaiError } from '@/index';

// An `ai` release that has renamed or dropped its experimental decision API.
vi.mock('ai', async (importOriginal) => ({
  ...(await importOriginal<typeof import('ai')>()),
  experimental_decide: undefined,
}));

describe('ai.decide when the installed ai package has no decision API', () => {
  const ai = createAiFn({
    provider: {
      model: () => expect.unreachable('ai.fn is not called here'),
      decisionModel: ({ modelId }) => new DecisionMockModel({ modelId }) as DecisionModel,
    },
    retries: 0,
  });

  it('still lets funcai load and define a decision', () => {
    expect(() =>
      ai.decide({
        model: 'jev',
        questions: { urgent: { type: 'boolean', instructions: 'Urgent?' } },
        state: (text: string) => text,
      }),
    ).not.toThrow();
  });

  it('rejects the call with a FuncaiError that names the missing API', async () => {
    const decide = ai.decide({
      model: 'jev',
      questions: { urgent: { type: 'boolean', instructions: 'Urgent?' } },
      state: (text: string) => text,
    });

    const error = await decide('hello').catch((reason: unknown) => reason);

    expect(error).toBeInstanceOf(FuncaiError);
    expect((error as FuncaiError).message).toContain('experimental_decide');
  });
});
