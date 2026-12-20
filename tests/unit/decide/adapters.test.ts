import { APICallError, experimental_decide } from 'ai';
import { describe, expect, it, vi } from 'vitest';
import { clefDecisionModel } from '@/provider/cloudflare/decision';
import { openRouterDecisionModel } from '@/provider/openrouter/decision';

type SentRequest = { url: string; headers: Headers; body: Record<string, unknown> };

function stubFetch(payload: unknown, status = 200) {
  const sent: SentRequest[] = [];
  const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    sent.push({
      url: input.toString(),
      headers: new Headers(init?.headers),
      body: JSON.parse(String(init?.body)),
    });
    return new Response(JSON.stringify(payload), {
      status,
      headers: { 'content-type': 'application/json' },
    });
  }) as unknown as typeof globalThis.fetch;

  return { fetch, sent };
}

const png = new Uint8Array([137, 80, 78, 71]);
const pngBase64 = 'iVBORw==';

// Captured from OpenRouter /api/v1/systemone with typesafe/jev-1.14 on 2026-12-20.
const jevReply = {
  model: 'typesafe/jev-1.14-20261014',
  answers: {
    urgent: { type: 'noul', noul: 0.97 },
    team: {
      type: 'choice',
      choice: 'technical',
      probabilities: { billing: 0.05, technical: 0.95, sales: 0 },
      confidence: 0.92,
    },
    severity: {
      type: 'score',
      score: 2.99,
      legend: { '0': 'No impact', '1': 'Minor', '2': 'Major', '3': 'Critical' },
      probabilities: { '0': 0, '1': 0, '2': 0, '3': 1 },
      confidence: 1,
    },
    where: {
      type: 'box',
      box: { top: 0.23, bottom: 0.79, left: 0.15, right: 0.76 },
      confidence: 0.38,
    },
  },
  usage: { input_tokens: 906, output_tokens: 36, cost: 0.000038052 },
};

const jevQuestions = {
  urgent: { type: 'boolean', instructions: 'Is this support request urgent?' },
  team: {
    type: 'choice',
    instructions: 'Which team should handle this request?',
    criteria: { billing: 'Payments', technical: 'Outages', sales: 'Plans' },
  },
  severity: {
    type: 'score',
    instructions: 'How severe is the customer impact?',
    criteria: ['No impact', 'Minor', 'Major', 'Critical'],
  },
  where: { type: 'box', instructions: 'Where is the error banner?' },
} as const;

describe('OpenRouter decision model', () => {
  it('sends booleans as noul and images as content parts, and maps every answer type back', async () => {
    const { fetch, sent } = stubFetch(jevReply);
    const model = openRouterDecisionModel('typesafe/jev-1.14', { apiKey: 'sk-test', fetch });

    const result = await experimental_decide({
      model,
      state: [
        { type: 'text', text: 'Checkout screenshot.' },
        { type: 'file', mediaType: 'image/png', data: png },
      ],
      questions: jevQuestions,
      maxRetries: 0,
    });

    expect(sent[0]?.url).toBe('https://openrouter.ai/api/v1/systemone');
    expect(sent[0]?.headers.get('authorization')).toBe('Bearer sk-test');
    expect(sent[0]?.body.model).toBe('typesafe/jev-1.14');
    expect(sent[0]?.body.state).toEqual([
      { type: 'text', text: 'Checkout screenshot.' },
      { type: 'image_url', image_url: { url: `data:image/png;base64,${pngBase64}` } },
    ]);
    expect(sent[0]?.body.questions).toMatchObject({
      urgent: { type: 'noul' },
      where: { type: 'box', instructions: 'Where is the error banner?' },
    });

    expect(result.answers.urgent).toEqual({ type: 'boolean', probability: 0.97 });
    expect(result.answers.team.choice).toBe('technical');
    expect(result.answers.severity.score).toBe(2.99);
    expect(result.answers.where.box).toEqual({ top: 0.23, bottom: 0.79, left: 0.15, right: 0.76 });
    expect(result.usage).toMatchObject({ inputTokens: 906, outputTokens: 36 });
    expect(result.providerMetadata?.openrouter).toMatchObject({
      confidence: { team: 0.92, severity: 1, where: 0.38 },
      usage: { cost: 0.000038052 },
    });
  });

  it('sends text-only state as a single value', async () => {
    const { fetch, sent } = stubFetch({ answers: { urgent: { type: 'noul', noul: 0.5 } } });
    const model = openRouterDecisionModel('google/gemini-decision-2', { apiKey: 'sk-test', fetch });

    await experimental_decide({
      model,
      state: { message: 'hello' },
      questions: { urgent: { type: 'boolean', instructions: 'Urgent?' } },
      maxRetries: 0,
    });

    expect(sent[0]?.body.state).toEqual({ message: 'hello' });
  });

  it('offers box questions for Jev only', () => {
    const config = { apiKey: 'sk-test' };

    expect(openRouterDecisionModel('typesafe/jev-1.14', config).supportedQuestionTypes).toContain(
      'box',
    );
    expect(
      openRouterDecisionModel('google/gemini-decision-2', config).supportedQuestionTypes,
    ).not.toContain('box');
  });

  it('turns a failed request into an APICallError carrying the status and provider message', async () => {
    const { fetch } = stubFetch(
      { error: { message: 'Model nope does not exist', code: 400 } },
      400,
    );
    const model = openRouterDecisionModel('nope', { apiKey: 'sk-test', fetch });

    const failure = await experimental_decide({
      model,
      state: 'hello',
      questions: { urgent: { type: 'boolean', instructions: 'Urgent?' } },
      maxRetries: 0,
    }).catch((error: unknown) => error);

    expect(APICallError.isInstance(failure)).toBe(true);
    expect(failure).toMatchObject({ statusCode: 400, message: 'Model nope does not exist' });
  });
});

// Captured from Workers AI /ai/run/@cf/cloudflare/clef-2 on 2026-12-20.
const clefReply = {
  result: {
    model: 'clef-2',
    answers: {
      visible: { type: 'noul', noul: 0.9973 },
      shape: {
        type: 'choice',
        choice: 'rectangle',
        probabilities: { rectangle: 0.9972, circle: 0.0014, none: 0.0014 },
        confidence: 0.9915,
      },
    },
    usage: { input_tokens: 315, output_tokens: 0 },
  },
  success: true,
  errors: [],
};

describe('Cloudflare Clef decision model', () => {
  const config = { accountId: 'acct', headers: { authorization: 'Bearer cf-test' } };

  it('calls Workers AI with the short model name and embedded images, and unwraps result', async () => {
    const { fetch, sent } = stubFetch(clefReply);
    const model = clefDecisionModel('@cf/cloudflare/clef-2', { ...config, fetch });

    const result = await experimental_decide({
      model,
      state: [
        { type: 'text', text: 'Inspect the image.' },
        { type: 'file', mediaType: 'image/png', data: png },
      ],
      questions: {
        visible: { type: 'boolean', instructions: 'Is there a black rectangle?' },
        shape: {
          type: 'choice',
          instructions: 'What shape is shown?',
          criteria: { rectangle: 'four sides', circle: 'round', none: 'no shape' },
        },
      },
      maxRetries: 0,
    });

    expect(sent[0]?.url).toBe(
      'https://api.cloudflare.com/client/v4/accounts/acct/ai/run/@cf/cloudflare/clef-2',
    );
    expect(sent[0]?.headers.get('authorization')).toBe('Bearer cf-test');
    expect(sent[0]?.body).toMatchObject({
      model: 'clef-2',
      state: 'Inspect the image.',
      images: [{ content_type: 'image/png', base64: pngBase64 }],
      questions: { visible: { type: 'noul' } },
    });
    expect(result.answers.visible.probability).toBe(0.9973);
    expect(result.answers.shape.choice).toBe('rectangle');
    expect(result.providerMetadata?.cloudflare).toMatchObject({ confidence: { shape: 0.9915 } });
  });

  it('does not offer box questions', () => {
    expect(clefDecisionModel('@cf/cloudflare/clef', config).supportedQuestionTypes).toEqual([
      'choice',
      'score',
      'boolean',
    ]);
  });

  it('surfaces the Cloudflare error message on failure', async () => {
    const { fetch } = stubFetch(
      { result: null, success: false, errors: [{ code: 10000, message: 'Authentication error' }] },
      401,
    );
    const model = clefDecisionModel('@cf/cloudflare/clef', { ...config, fetch });

    const failure = await experimental_decide({
      model,
      state: 'hello',
      questions: { visible: { type: 'boolean', instructions: 'Visible?' } },
      maxRetries: 0,
    }).catch((error: unknown) => error);

    expect(failure).toMatchObject({ statusCode: 401, message: 'Authentication error' });
  });
});
