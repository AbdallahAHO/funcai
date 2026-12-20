import { Experimental_DecisionMockModelV4 as DecisionMockModel } from 'ai/test';
import { describe, expect, it, vi } from 'vitest';
import { createDecide } from '@/decide/decide';
import type { DecisionModel, DecisionProvider } from '@/decide/types';

type Ticket = { subject: string; body: string };

const questions = {
  urgent: { type: 'boolean', instructions: 'Is this support request urgent?' },
  team: {
    type: 'choice',
    instructions: 'Which team should handle this request?',
    criteria: { billing: 'Payments and refunds', technical: 'Outages and errors' },
  },
  severity: {
    type: 'score',
    instructions: 'How severe is the customer impact?',
    criteria: ['No impact', 'Minor', 'Major'],
  },
} as const;

const decided = {
  answers: {
    urgent: { type: 'boolean', probability: 0.97 },
    team: {
      type: 'choice',
      choice: 'technical',
      probabilities: { billing: 0.05, technical: 0.95 },
    },
    severity: { type: 'score', score: 1.9, probabilities: { '0': 0, '1': 0.1, '2': 0.9 } },
  },
  usage: { inputTokens: 40, outputTokens: 2 },
  warnings: [],
  providerMetadata: {
    openrouter: { confidence: { team: 0.92, severity: 0.8 }, usage: { cost: 0.00004 } },
  },
} satisfies Awaited<ReturnType<DecisionModel['doDecide']>>;

function providerOf(models: Record<string, DecisionModel['doDecide']>): DecisionProvider {
  return {
    id: 'test',
    decisionModel: ({ modelId }) =>
      new DecisionMockModel({ modelId, doDecide: models[modelId] }) as DecisionModel,
  };
}

const ticket: Ticket = { subject: 'Checkout down', body: 'Every customer fails at payment.' };

describe('ai.decide', () => {
  it('asks every question about the state built from the input', async () => {
    const doDecide = vi.fn(async () => decided);
    const triage = createDecide(
      {
        id: 'triage',
        model: 'jev',
        questions,
        state: (input: Ticket) => ({ subject: input.subject, body: input.body }),
      },
      { provider: providerOf({ jev: doDecide }), defaultRetries: 0 },
    );

    const answers = await triage(ticket);

    expect(answers.team.choice).toBe('technical');
    expect(answers.urgent.probability).toBe(0.97);
    expect(doDecide.mock.calls[0]?.[0].state).toEqual([{ type: 'json', value: ticket }]);
    expect(Object.keys(doDecide.mock.calls[0]?.[0].questions ?? {})).toEqual([
      'urgent',
      'team',
      'severity',
    ]);
  });

  it('maps answers through transform, with the original input', async () => {
    const route = createDecide(
      {
        model: 'jev',
        questions,
        state: (input: Ticket) => input.body,
        transform: (answers, input) => ({
          queue: answers.urgent.probability >= 0.8 ? `${answers.team.choice}-urgent` : 'backlog',
          subject: input.subject,
        }),
      },
      { provider: providerOf({ jev: async () => decided }), defaultRetries: 0 },
    );

    await expect(route(ticket)).resolves.toEqual({
      queue: 'technical-urgent',
      subject: 'Checkout down',
    });
  });

  it('reports usage, cost, attempts and provider confidence in detailed()', async () => {
    const triage = createDecide(
      { model: 'jev', questions, state: (input: Ticket) => input.body },
      { provider: providerOf({ jev: async () => decided }), defaultRetries: 0 },
    );

    const detailed = await triage.detailed(ticket, { traceId: 'trace-1' });

    expect(detailed).toMatchObject({
      model: 'jev',
      usage: { inputTokens: 40, outputTokens: 2 },
      cost: 0.00004,
      traceId: 'trace-1',
      attempts: 1,
      confidence: { team: 0.92, severity: 0.8 },
    });
  });

  it('falls back to the next decision model when the first one fails', async () => {
    const failing = vi.fn(async () => {
      throw new Error('model overloaded');
    });
    const triage = createDecide(
      { model: 'jev', fallback: ['clef'], questions, state: (input: Ticket) => input.body },
      { provider: providerOf({ jev: failing, clef: async () => decided }), defaultRetries: 0 },
    );

    const detailed = await triage.detailed(ticket);

    expect(detailed.model).toBe('clef');
    expect(detailed.attempts).toBe(2);
    expect(failing).toHaveBeenCalledTimes(1);
  });

  it('rejects a question type the model does not support before calling it', async () => {
    const doDecide = vi.fn(async () => decided);
    const locate = createDecide(
      {
        model: 'clef',
        questions: { where: { type: 'box', instructions: 'Where is the logo?' } },
        state: (input: string) => input,
      },
      {
        provider: {
          decisionModel: ({ modelId }) =>
            new DecisionMockModel({
              modelId,
              supportedQuestionTypes: ['choice', 'score', 'boolean'],
              doDecide,
            }) as DecisionModel,
        },
        defaultRetries: 0,
      },
    );

    await expect(locate('a screenshot')).rejects.toThrow();
    expect(doDecide).not.toHaveBeenCalled();
  });

  it('returns mocked output without calling the model', async () => {
    const doDecide = vi.fn(async () => decided);
    const triage = createDecide(
      { model: 'jev', questions, state: (input: Ticket) => input.body },
      { provider: providerOf({ jev: doDecide }), defaultRetries: 0 },
    );

    triage.mockOnce({ ...decided.answers, urgent: { type: 'boolean', probability: 0.1 } });

    expect(triage.isMocked).toBe(true);
    expect((await triage(ticket)).urgent.probability).toBe(0.1);
    expect(triage.isMocked).toBe(false);
    expect(doDecide).not.toHaveBeenCalled();
  });

  it('explains how to get decision models when the provider has none', () => {
    expect(() =>
      createDecide(
        { model: 'jev', questions, state: (input: Ticket) => input.body },
        { provider: { id: 'ollama' }, defaultRetries: 0 },
      ),
    ).toThrow('provider "ollama" serves no decision models');
  });
});
