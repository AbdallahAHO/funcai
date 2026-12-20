import { OpenTelemetry } from '@ai-sdk/otel';
import { LangfuseSpanProcessor } from '@langfuse/otel';
import { LangfuseVercelAiSdkIntegration } from '@langfuse/vercel-ai-sdk';
import { trace } from '@opentelemetry/api';
import type { NodeSDK } from '@opentelemetry/sdk-node';
import { InMemorySpanExporter } from '@opentelemetry/sdk-trace-base';
import { registerTelemetry } from 'ai';
import type { TraceContext } from '@/core/types';
import { createLangfuseSpanProcessor, langfuse } from '@/trace/langfuse';
import {
  attributeKeys,
  classNames,
  clearGlobalIntegrations,
  integrationsOf,
  OPENROUTER_COST_USD,
  OPENROUTER_UPSTREAM_COST_USD,
  parentName,
  runTraced,
  spanNamed,
  startTestTelemetry,
  TEST_MODEL,
} from './span-harness';

const TRACE_ID = '0af7651916cd43dd8448eb211c80319c';
const CHAT_SPAN = `chat ${TEST_MODEL}`;
const ROOT_SPAN = `invoke_agent ${TEST_MODEL}`;
const STEP_SPAN = 'step 1';
const CHAIN_SPAN = 'classify-sentiment';
const TRACE_METADATA = 'langfuse.trace.metadata.';
const OBSERVATION_METADATA = 'langfuse.observation.metadata.';

describe('langfuse trace plugin', () => {
  const baseContext: TraceContext = {
    traceId: 'trace-123',
    model: 'openai/gpt-4o',
    feature: CHAIN_SPAN,
    userId: 'user-abc',
    sessionId: 'session-xyz',
    properties: {
      channel: 'support',
      priority: 2,
      nested: { team: 'success' },
      ignored: undefined,
      missing: null,
    },
  };

  afterEach(clearGlobalIntegrations);

  it('returns a TracePlugin without eagerly starting OpenTelemetry', () => {
    const plugin = langfuse();

    expect(plugin.wrap).toBeUndefined();
    expect(typeof plugin.generateOptions).toBe('function');
    expect(typeof plugin.run).toBe('function');
  });

  it('maps trace context into AI SDK runtime context, keeping value types, and includes every key', () => {
    const plugin = langfuse({
      metadata: { static: 'value', feature: 'not-allowed-to-win' },
      recordInputs: false,
      recordOutputs: true,
    });

    const options = plugin.generateOptions?.(baseContext);
    const metadata = {
      static: 'value',
      channel: 'support',
      priority: 2,
      nested: { team: 'success' },
      feature: CHAIN_SPAN,
      model: 'openai/gpt-4o',
      traceId: 'trace-123',
      funcaiTraceId: 'trace-123',
      userId: 'user-abc',
      sessionId: 'session-xyz',
    };

    expect(options?.runtimeContext).toStrictEqual(metadata);
    expect(options?.telemetry).toMatchObject({
      functionId: CHAIN_SPAN,
      recordInputs: false,
      recordOutputs: true,
      includeRuntimeContext: Object.fromEntries(Object.keys(metadata).map((key) => [key, true])),
    });
  });

  it('attaches the Langfuse integration per call so no global registration is needed', () => {
    const plugin = langfuse();

    const first = integrationsOf(plugin, baseContext);
    const second = integrationsOf(plugin, baseContext);

    expect(classNames(first)).toEqual(['LangfuseVercelAiSdkIntegration']);
    expect(second[0]).toBe(first[0]);
  });

  it('runs the operation inside Langfuse attribute propagation', async () => {
    const plugin = langfuse({ tags: ['unit'], version: '1.2.3' });

    await expect(plugin.run?.(baseContext, async () => 'ok')).resolves.toBe('ok');
  });

  it('can create a span processor without exporting spans immediately', async () => {
    const spanProcessor = createLangfuseSpanProcessor({
      publicKey: 'pk-lf-test',
      secretKey: 'sk-lf-test',
      baseUrl: 'https://cloud.langfuse.com',
      exportMode: 'immediate',
    });

    expect(typeof spanProcessor.forceFlush).toBe('function');
    expect(typeof spanProcessor.shutdown).toBe('function');

    await spanProcessor.shutdown();
  });

  describe('global telemetry integrations', () => {
    it('keeps integrations the app registered globally, after its own', () => {
      const appIntegration = { onStart: vi.fn() };
      const plugin = langfuse();

      const before = integrationsOf(plugin, baseContext);
      registerTelemetry(appIntegration);
      const after = integrationsOf(plugin, baseContext);

      expect(before).toHaveLength(1);
      expect(classNames(after)).toEqual(['LangfuseVercelAiSdkIntegration', 'Object']);
      expect(after[1]).toBe(appIntegration);
    });

    it('skips globally registered Langfuse and OpenTelemetry integrations so spans are not duplicated', () => {
      registerTelemetry(new LangfuseVercelAiSdkIntegration(), new OpenTelemetry());

      expect(integrationsOf(langfuse(), baseContext)).toHaveLength(1);
    });
  });

  describe('exported spans', () => {
    const exporter = new InMemorySpanExporter();
    const spanProcessor = new LangfuseSpanProcessor({
      exporter,
      publicKey: 'pk-lf-test',
      secretKey: 'sk-lf-test',
      baseUrl: 'http://127.0.0.1:9',
      exportMode: 'immediate',
      mediaUploadEnabled: false,
    });
    let sdk: NodeSDK;

    const liveContext: TraceContext = { ...baseContext, traceId: TRACE_ID, model: TEST_MODEL };

    const exportedSpans = async (plugin = langfuse(), context = liveContext) => {
      await runTraced(plugin, context);
      await spanProcessor.forceFlush();
      return exporter.getFinishedSpans();
    };

    beforeAll(() => {
      sdk = startTestTelemetry(spanProcessor);
    });

    beforeEach(() => {
      exporter.reset();
    });

    afterAll(async () => {
      await sdk.shutdown();
    });

    it('nests the AI SDK spans under one chain in the requested trace', async () => {
      const spans = await exportedSpans();

      expect(spans.map((span) => span.name).sort()).toEqual(
        [CHAT_SPAN, STEP_SPAN, ROOT_SPAN, CHAIN_SPAN].sort(),
      );
      expect(parentName(spans, spanNamed(spans, CHAT_SPAN))).toBe(STEP_SPAN);
      expect(parentName(spans, spanNamed(spans, STEP_SPAN))).toBe(ROOT_SPAN);
      expect(parentName(spans, spanNamed(spans, ROOT_SPAN))).toBe(CHAIN_SPAN);
      expect(new Set(spans.map((span) => span.spanContext().traceId))).toEqual(new Set([TRACE_ID]));
    });

    it('records these GenAI attributes on each AI SDK span', async () => {
      const spans = await exportedSpans();

      expect(attributeKeys(spanNamed(spans, CHAT_SPAN), 'gen_ai.')).toEqual([
        'gen_ai.client.operation.duration',
        'gen_ai.input.messages',
        'gen_ai.operation.name',
        'gen_ai.output.messages',
        'gen_ai.provider.name',
        'gen_ai.request.max_tokens',
        'gen_ai.request.model',
        'gen_ai.request.temperature',
        'gen_ai.response.finish_reasons',
        'gen_ai.response.id',
        'gen_ai.response.model',
        'gen_ai.system_instructions',
        'gen_ai.usage.input_tokens',
        'gen_ai.usage.output_tokens',
      ]);
      expect(attributeKeys(spanNamed(spans, STEP_SPAN), 'gen_ai.')).toEqual([
        'gen_ai.operation.name',
      ]);
      expect(attributeKeys(spanNamed(spans, ROOT_SPAN), 'gen_ai.')).toEqual([
        'gen_ai.agent.name',
        'gen_ai.input.messages',
        'gen_ai.operation.name',
        'gen_ai.output.messages',
        'gen_ai.provider.name',
        'gen_ai.request.max_tokens',
        'gen_ai.request.model',
        'gen_ai.request.temperature',
        'gen_ai.response.finish_reasons',
        'gen_ai.system_instructions',
        'gen_ai.usage.input_tokens',
        'gen_ai.usage.output_tokens',
      ]);
      expect(spanNamed(spans, ROOT_SPAN).attributes['gen_ai.agent.name']).toBe(CHAIN_SPAN);
      expect(spanNamed(spans, CHAT_SPAN).attributes).toMatchObject({
        'gen_ai.operation.name': 'chat',
        'gen_ai.request.model': TEST_MODEL,
        'gen_ai.usage.input_tokens': 10,
        'gen_ai.usage.output_tokens': 5,
      });
    });

    it('emits no legacy ai.* attribute, provider metadata included', async () => {
      const spans = await exportedSpans();
      const keys = spans.flatMap((span) => Object.keys(span.attributes));

      expect(keys.filter((key) => key.startsWith('ai.'))).toEqual([]);
      expect(keys.filter((key) => /providerMetadata/i.test(key))).toEqual([]);
    });

    it('puts the runtime context on every AI SDK span as observation metadata', async () => {
      const spans = await exportedSpans(langfuse({ metadata: { static: 'value' } }));
      const expectedKeys = [
        'channel',
        'feature',
        'funcaiTraceId',
        'langfuseTraceId',
        'model',
        'nested',
        'priority',
        'sessionId',
        'static',
        'traceId',
        'userId',
      ].map((key) => `${OBSERVATION_METADATA}${key}`);

      for (const name of [CHAT_SPAN, STEP_SPAN, ROOT_SPAN]) {
        expect(attributeKeys(spanNamed(spans, name), OBSERVATION_METADATA)).toEqual(expectedKeys);
      }
    });

    it('keeps provider-reported cost and token totals on the chain', async () => {
      const chain = spanNamed(await exportedSpans(), CHAIN_SPAN);

      expect(chain.attributes).toMatchObject({
        'langfuse.observation.type': 'chain',
        'langfuse.observation.model.name': TEST_MODEL,
        'langfuse.observation.output': '{"label":"ok"}',
        [`${OBSERVATION_METADATA}funcaiInputTokens`]: '10',
        [`${OBSERVATION_METADATA}funcaiOutputTokens`]: '5',
        [`${OBSERVATION_METADATA}funcaiTotalTokens`]: '15',
        [`${OBSERVATION_METADATA}funcaiCostUsd`]: String(OPENROUTER_COST_USD),
        [`${OBSERVATION_METADATA}openrouterUpstreamInferenceCostUsd`]: String(
          OPENROUTER_UPSTREAM_COST_USD,
        ),
      });
    });

    it('propagates user, session, tags, version and trace name to every span', async () => {
      const spans = await exportedSpans(langfuse({ tags: ['unit'], version: '1.2.3' }));

      for (const span of spans) {
        expect(span.attributes).toMatchObject({
          'user.id': 'user-abc',
          'session.id': 'session-xyz',
          'langfuse.trace.name': CHAIN_SPAN,
          'langfuse.trace.tags': ['unit'],
          'langfuse.version': '1.2.3',
        });
      }
    });

    it('sends metadata with its own type instead of a pre-stringified copy', async () => {
      const chat = spanNamed(await exportedSpans(), CHAT_SPAN);

      expect(chat.attributes).toMatchObject({
        [`${TRACE_METADATA}channel`]: '"support"',
        [`${TRACE_METADATA}priority`]: '2',
        [`${TRACE_METADATA}nested`]: '{"team":"success"}',
        [`${OBSERVATION_METADATA}channel`]: '"support"',
        [`${OBSERVATION_METADATA}priority`]: '2',
        [`${OBSERVATION_METADATA}nested`]: '{"team":"success"}',
      });
    });

    it('drops undefined and null properties', async () => {
      const chat = spanNamed(await exportedSpans(), CHAT_SPAN);

      expect(Object.keys(chat.attributes).filter((key) => /ignored|missing/.test(key))).toEqual([]);
    });

    it('truncates long trace metadata to fit the 200-character limit instead of losing it', async () => {
      const context: TraceContext = {
        ...liveContext,
        properties: {
          note: 'x'.repeat(250),
          quoted: '"'.repeat(250),
          exactlyAtLimit: 'y'.repeat(198),
          largeObject: { items: Array.from({ length: 80 }, (_, index) => `item-${index}`) },
        },
      };

      const chat = spanNamed(await exportedSpans(langfuse(), context), CHAT_SPAN);
      const encoded = (key: string) => chat.attributes[`${TRACE_METADATA}${key}`] as string;

      for (const key of ['note', 'quoted', 'exactlyAtLimit', 'largeObject']) {
        expect(encoded(key), key).toBeTypeOf('string');
        expect(encoded(key).length, key).toBeLessThanOrEqual(200);
      }
      expect(JSON.parse(encoded('note'))).toBe(`${'x'.repeat(195)}...`);
      expect(JSON.parse(encoded('quoted'))).toMatch(/^"+\.\.\.$/);
      expect(JSON.parse(encoded('exactlyAtLimit'))).toBe('y'.repeat(198));
      expect(JSON.parse(encoded('largeObject'))).toMatch(/^\{"items":\["item-0",.*\.\.\.$/);
    });

    it('keeps long metadata whole on the observation, where there is no length limit', async () => {
      const context: TraceContext = { ...liveContext, properties: { note: 'x'.repeat(250) } };

      const chat = spanNamed(await exportedSpans(langfuse(), context), CHAT_SPAN);

      expect(JSON.parse(chat.attributes[`${OBSERVATION_METADATA}note`] as string)).toBe(
        'x'.repeat(250),
      );
    });

    it('leaves inputs and outputs off every span when recording is disabled', async () => {
      const spans = await exportedSpans(langfuse({ recordInputs: false, recordOutputs: false }));
      const contentKeys = spans
        .flatMap((span) => Object.keys(span.attributes))
        .filter((key) => /messages|system_instructions|observation\.(input|output)/.test(key));

      expect(contentKeys).toEqual([]);
    });

    it('delivers lifecycle events to integrations the app registered globally', async () => {
      const appIntegration = { onStart: vi.fn(), onEnd: vi.fn() };
      registerTelemetry(appIntegration);

      await exportedSpans();

      expect(appIntegration.onStart).toHaveBeenCalledTimes(1);
      expect(appIntegration.onEnd).toHaveBeenCalledTimes(1);
    });

    it('emits one chat span when the app also registered the Langfuse integration globally', async () => {
      registerTelemetry(new LangfuseVercelAiSdkIntegration());

      const spans = await exportedSpans();

      expect(spans.filter((span) => span.name === CHAT_SPAN)).toHaveLength(1);
    });

    it('emits one chat span when the app registered a plain OpenTelemetry integration globally', async () => {
      registerTelemetry(new OpenTelemetry());

      const spans = await exportedSpans();

      expect(spans.filter((span) => span.name === CHAT_SPAN)).toHaveLength(1);
    });

    describe('inside a trace the app already started', () => {
      const APP_SPAN = 'handle-request';

      const exportedInsideAppSpan = async (context: TraceContext) => {
        const app = { traceId: '', spanId: '' };
        await trace.getTracer('app').startActiveSpan(APP_SPAN, async (appSpan) => {
          Object.assign(app, appSpan.spanContext());
          await runTraced(langfuse(), context);
          appSpan.end();
        });
        await spanProcessor.forceFlush();
        return { app, spans: exporter.getFinishedSpans() };
      };

      it('joins that trace, under the active span', async () => {
        const { app, spans } = await exportedInsideAppSpan({ ...baseContext, model: TEST_MODEL });

        expect(new Set(spans.map((span) => span.spanContext().traceId))).toEqual(
          new Set([app.traceId]),
        );
        expect(spanNamed(spans, CHAIN_SPAN).parentSpanContext?.spanId).toBe(app.spanId);
      });

      it('does not rename the trace it joined', async () => {
        const { spans } = await exportedInsideAppSpan({ ...baseContext, model: TEST_MODEL });

        for (const span of spans) expect(span.attributes).not.toHaveProperty('langfuse.trace.name');
      });

      it('reports the joined trace as the Langfuse trace id', async () => {
        const { app, spans } = await exportedInsideAppSpan({ ...baseContext, model: TEST_MODEL });

        expect(spanNamed(spans, CHAIN_SPAN).attributes).toMatchObject({
          [`${OBSERVATION_METADATA}langfuseTraceId`]: JSON.stringify(app.traceId),
          [`${OBSERVATION_METADATA}funcaiTraceId`]: JSON.stringify('trace-123'),
        });
      });

      it('still starts the trace the caller asked for by id', async () => {
        const { app, spans } = await exportedInsideAppSpan(liveContext);

        expect(TRACE_ID).not.toBe(app.traceId);
        expect(spanNamed(spans, CHAIN_SPAN).spanContext().traceId).toBe(TRACE_ID);
      });
    });

    describe('a decision', () => {
      const DECISION_SPAN = 'triage-ticket';
      const decisionContext: TraceContext = {
        ...liveContext,
        feature: DECISION_SPAN,
        model: 'typesafe/jev-1.16',
        kind: 'decision',
        input: { state: 'Checkout is down', questions: { urgent: { type: 'boolean' } } },
      };

      const decide = async () => ({
        output: { urgent: { type: 'boolean', probability: 0.9 } },
        usage: { inputTokens: 42, outputTokens: 0 },
        providerMetadata: {},
        cost: 0.000015,
      });

      const exportedDecision = async (plugin = langfuse()) => {
        await plugin.run?.(decisionContext, decide);
        await spanProcessor.forceFlush();
        return spanNamed(exporter.getFinishedSpans(), DECISION_SPAN);
      };

      it('is recorded as a generation with its model, input, output, tokens and cost', async () => {
        const { attributes } = await exportedDecision();

        expect(attributes).toMatchObject({
          'langfuse.observation.type': 'generation',
          'langfuse.observation.model.name': 'typesafe/jev-1.16',
          'langfuse.observation.input': JSON.stringify(decisionContext.input),
          'langfuse.observation.output': '{"urgent":{"type":"boolean","probability":0.9}}',
        });
        expect(JSON.parse(String(attributes['langfuse.observation.usage_details']))).toEqual({
          input: 42,
          output: 0,
        });
        expect(JSON.parse(String(attributes['langfuse.observation.cost_details']))).toEqual({
          total: 0.000015,
        });
      });

      it('leaves its input and output off when recording is disabled', async () => {
        const { attributes } = await exportedDecision(
          langfuse({ recordInputs: false, recordOutputs: false }),
        );

        expect(attributes).not.toHaveProperty('langfuse.observation.input');
        expect(attributes).not.toHaveProperty('langfuse.observation.output');
      });
    });

    it('keeps concurrent calls in separate traces', async () => {
      const plugin = langfuse();
      const traceIds = [TRACE_ID, 'b'.repeat(32), 'c'.repeat(32)];

      await Promise.all(traceIds.map((traceId) => runTraced(plugin, { ...liveContext, traceId })));
      await spanProcessor.forceFlush();
      const spans = exporter.getFinishedSpans();

      for (const traceId of traceIds) {
        const names = spans
          .filter((span) => span.spanContext().traceId === traceId)
          .map((span) => span.name);
        expect(names.sort()).toEqual([CHAT_SPAN, STEP_SPAN, ROOT_SPAN, CHAIN_SPAN].sort());
      }
    });
  });
});
