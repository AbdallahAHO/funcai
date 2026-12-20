import {
  audio,
  type ContentPart,
  createAiFn,
  createMemoryCache,
  type DecisionDetailedResult,
  type DetailedResult,
  file,
  image,
  pdf,
  text,
} from 'funcai';
import { cloudflareAiGateway } from 'funcai/providers/cloudflare';
import { openrouter } from 'funcai/providers/openrouter';
import { typesafe } from 'funcai/providers/typesafe';
import { validateExamples } from 'funcai/test';
import { langfuse, startLangfuseTelemetry } from 'funcai/trace/langfuse';
import { createPostHogSpanProcessor, posthog, startPostHogTelemetry } from 'funcai/trace/posthog';
import { z } from 'zod';

const parts: ContentPart[] = [
  text('Analyze these files.'),
  image('https://example.com/photo.jpg'),
  pdf('https://example.com/invoice.pdf'),
  audio(new Uint8Array([1, 2, 3])),
  file('https://example.com/data.json', 'application/json', { filename: 'data.json' }),
];

const schema = z.object({ label: z.string(), confidence: z.number() });
const examples = [{ input: 'hello', output: { label: 'greeting', confidence: 0.9 } }];

validateExamples(examples, schema);

const ai = createAiFn({
  provider: openrouter({ apiKey: 'sk-test' }),
  trace: posthog({ apiKey: 'phc_test' }),
  cache: createMemoryCache(),
});

const langfuseAi = createAiFn({
  provider: openrouter({ apiKey: 'sk-test' }),
  trace: langfuse({ tags: ['type-test'], metadata: { surface: 'public-api' } }),
});
const langfuseTelemetry = startLangfuseTelemetry({ exportMode: 'immediate' });

const prompt = ai.definePrompt({
  id: 'classify-message',
  model: 'google/gemini-3.1-flash-lite-preview',
  system: 'Classify the message.',
});

const classify = ai.fn({
  prompt,
  schema,
  examples,
  input: (value: string) => value,
  cache: true,
});

const outputPromise: Promise<{ label: string; confidence: number }> = classify('hello');
const detailedPromise: Promise<DetailedResult<{ label: string; confidence: number }>> =
  classify.detailed('hello');

const multimodal = ai.fn({
  model: 'google/gemini-3.1-flash-lite-preview',
  system: 'Classify multimodal input.',
  schema,
  input: () => parts,
});

const cloudflare = createAiFn({
  provider: cloudflareAiGateway({
    accountId: 'account',
    apiKey: 'token',
  }),
});

cloudflare.definePrompt({
  id: 'cloudflare-prompt',
  model: '@cf/meta/llama-3.3-70b-instruct-fp8-fast',
  system: 'Classify the message.',
});

cloudflare.definePrompt({
  id: 'bad-cloudflare-prompt',
  // @ts-expect-error Cloudflare provider only accepts the structured-output registry.
  model: '@cf/not-real/model',
  system: 'Classify the message.',
});

const checked = ai.fn({
  model: 'google/gemini-3.1-flash-lite-preview',
  system: 'Classify the message.',
  schema,
  timeout: 30_000,
  input: (value: string) => value,
  check: (output, input) => output.confidence > 0.5 && input.length > 0,
});
const cancellable = checked('hello', { abortSignal: new AbortController().signal });

const triage = ai.decide({
  id: 'triage',
  model: 'typesafe/jev-1.14',
  fallback: ['google/gemini-decision-2'],
  questions: {
    urgent: { type: 'boolean', instructions: 'Is this urgent?' },
    team: {
      type: 'choice',
      instructions: 'Which team?',
      criteria: { billing: 'Payments', technical: 'Outages' },
    },
    severity: { type: 'score', instructions: 'How severe?', criteria: ['Minor', 'Major'] },
    where: { type: 'box', instructions: 'Where is the error banner?' },
  },
  state: (ticket: { body: string }) => [text(ticket.body), file(new Uint8Array(), 'image/png')],
});

const teamPromise: Promise<'billing' | 'technical'> = triage({ body: 'x' }).then(
  (answers) => answers.team.choice,
);
const edgePromise: Promise<number> = triage({ body: 'x' }).then(
  (answers) => answers.urgent.probability + answers.severity.score + answers.where.box.top,
);

const routed = ai.decide({
  model: 'typesafe/jev-1.14',
  questions: { urgent: { type: 'boolean', instructions: 'Is this urgent?' } },
  state: (body: string) => body,
  transform: (answers) => (answers.urgent.probability >= 0.8 ? 'page' : 'queue'),
});
const routedPromise: Promise<DecisionDetailedResult<'page' | 'queue'>> = routed.detailed('x');

const withTypeSafe = createAiFn({
  provider: openrouter({ apiKey: 'sk-test' }),
  decisionProvider: typesafe({ apiKey: 'ts-test' }),
});
const jevDecision = withTypeSafe.decide({
  model: 'jev-latest',
  questions: { urgent: { type: 'boolean', instructions: 'Is this urgent?' } },
  state: (body: string) => body,
});

const clefDecision = cloudflare.decide({
  model: '@cf/cloudflare/clef-2',
  questions: { urgent: { type: 'boolean', instructions: 'Is this urgent?' } },
  state: (body: string) => body,
});

const posthogTelemetry = startPostHogTelemetry({ apiKey: 'phc_test', serviceName: 'type-test' });
const posthogProcessor = createPostHogSpanProcessor('phc_test');

void outputPromise;
void cancellable;
void teamPromise;
void edgePromise;
void routedPromise;
void jevDecision;
void clefDecision;
void posthogTelemetry;
void posthogProcessor;
void detailedPromise;
void multimodal;
void langfuseAi;
void langfuseTelemetry;
