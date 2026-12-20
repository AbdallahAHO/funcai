import { NodeSDK } from '@opentelemetry/sdk-node';
import type { ReadableSpan, SpanProcessor } from '@opentelemetry/sdk-trace-base';
import { generateText, Output } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';
import { z } from 'zod';
import type { TraceContext, TracePlugin } from '@/core/types';

export const TEST_MODEL = 'google/gemini-3.1-flash-lite-preview';

export const OPENROUTER_COST_USD = 0.00012;
export const OPENROUTER_UPSTREAM_COST_USD = 0.0001;

type GlobalWithIntegrations = { AI_SDK_TELEMETRY_INTEGRATIONS?: unknown[] };

/** Starts a traces-only global OpenTelemetry SDK; call once per test file. */
export function startTestTelemetry(spanProcessor: SpanProcessor): NodeSDK {
  const sdk = new NodeSDK({
    spanProcessors: [spanProcessor],
    metricReaders: [],
    logRecordProcessors: [],
  });
  sdk.start();
  return sdk;
}

/** Forgets every integration registered with `registerTelemetry`. */
export function clearGlobalIntegrations(): void {
  delete (globalThis as GlobalWithIntegrations).AI_SDK_TELEMETRY_INTEGRATIONS;
}

/** The telemetry integrations a plugin attaches to one call, in delivery order. */
export function integrationsOf(plugin: TracePlugin, context: TraceContext): object[] {
  return [plugin.generateOptions?.(context).telemetry?.integrations ?? []].flat();
}

export function classNames(instances: object[]): string[] {
  return instances.map((instance) => instance.constructor.name);
}

/** A v4 model that answers like OpenRouter, provider-reported cost included. */
export function openRouterModel(onModelCall: () => void = () => {}): MockLanguageModelV4 {
  return new MockLanguageModelV4({
    provider: 'openrouter.chat',
    modelId: TEST_MODEL,
    doGenerate: async () => {
      // A real provider call crosses at least one async boundary before it answers.
      await Promise.resolve();
      onModelCall();
      return openRouterReply();
    },
  });
}

function openRouterReply() {
  return {
    content: [{ type: 'text' as const, text: '{"label":"ok"}' }],
    finishReason: { unified: 'stop' as const, raw: 'stop' },
    usage: {
      inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
      outputTokens: { total: 5, text: 5, reasoning: undefined },
    },
    warnings: [],
    providerMetadata: {
      openrouter: {
        usage: {
          cost: OPENROUTER_COST_USD,
          costDetails: { upstreamInferenceCost: OPENROUTER_UPSTREAM_COST_USD },
        },
      },
    },
    response: { id: 'gen-1', modelId: TEST_MODEL, timestamp: new Date() },
  };
}

/** Runs one structured-output call the way `core/fn.ts` drives a trace plugin. */
export function runTraced(
  plugin: TracePlugin,
  context: TraceContext,
  onModelCall: () => void = () => {},
) {
  const traceOptions = plugin.generateOptions?.(context) ?? {};
  const operation = async () => {
    const result = await generateText({
      model: openRouterModel(onModelCall),
      instructions: 'Label the input.',
      messages: [{ role: 'user', content: 'hello' }],
      output: Output.object({ schema: z.object({ label: z.string() }) }),
      temperature: 0,
      maxOutputTokens: 500,
      maxRetries: 0,
      ...traceOptions,
    });

    return {
      output: result.output,
      usage: {
        inputTokens: result.usage.inputTokens ?? 0,
        outputTokens: result.usage.outputTokens ?? 0,
      },
      providerMetadata: result.finalStep.providerMetadata,
    };
  };

  return plugin.run ? plugin.run(context, operation) : operation();
}

export function spanNamed(spans: ReadableSpan[], name: string): ReadableSpan {
  const span = spans.find((candidate) => candidate.name === name);
  if (!span) {
    throw new Error(`No span named "${name}" among: ${spans.map((s) => s.name).join(', ')}`);
  }
  return span;
}

export function attributeKeys(span: ReadableSpan, prefix: string): string[] {
  return Object.keys(span.attributes)
    .filter((key) => key.startsWith(prefix))
    .sort();
}

export function parentName(spans: ReadableSpan[], span: ReadableSpan): string | undefined {
  const parentSpanId = span.parentSpanContext?.spanId;
  return spans.find((candidate) => candidate.spanContext().spanId === parentSpanId)?.name;
}
