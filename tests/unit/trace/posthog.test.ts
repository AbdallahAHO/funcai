import { OpenTelemetry } from '@ai-sdk/otel';
import { LangfuseVercelAiSdkIntegration } from '@langfuse/vercel-ai-sdk';
import type { NodeSDK } from '@opentelemetry/sdk-node';
import { InMemorySpanExporter, SimpleSpanProcessor } from '@opentelemetry/sdk-trace-base';
import { PostHogSpanProcessor } from '@posthog/ai/otel';
import { registerTelemetry } from 'ai';
import { PostHog } from 'posthog-node';
import type { TraceContext } from '@/core/types';
import { createPostHogSpanProcessor, posthog } from '@/trace/posthog';
import {
  classNames,
  clearGlobalIntegrations,
  integrationsOf,
  parentName,
  runTraced,
  spanNamed,
  startTestTelemetry,
  TEST_MODEL,
} from './span-harness';

const FEATURE = 'classify-sentiment';
const CHAT_SPAN = `chat ${TEST_MODEL}`;
const ROOT_SPAN = `invoke_agent ${FEATURE}`;
const STEP_SPAN = 'step 1';

describe('posthog trace plugin', () => {
  const baseContext: TraceContext = {
    traceId: 'trace-123',
    model: TEST_MODEL,
    feature: FEATURE,
    userId: 'user-abc',
    sessionId: 'session-xyz',
    properties: {
      plan: 'pro',
      seats: 3,
      regions: ['eu', 'us'],
      nested: { team: 'success' },
      ignored: undefined,
      missing: null,
      blank: '',
    },
  };

  afterEach(clearGlobalIntegrations);

  describe('configuration', () => {
    it('accepts an API key or a config object and returns a telemetry-based plugin', () => {
      for (const plugin of [
        posthog('phc_key'),
        posthog({ apiKey: 'phc_key', host: 'https://eu.i.posthog.com' }),
      ]) {
        expect(typeof plugin.generateOptions).toBe('function');
        expect(plugin.wrap).toBeUndefined();
      }
    });

    it('rejects a client that cannot carry a request context instead of ignoring it', () => {
      expect(() => posthog({ apiKey: 'phc_key', client: { capture: vi.fn() } })).toThrow(
        /withContext/,
      );
    });
  });

  describe('generate options', () => {
    it('names the call after the feature and reuses one OpenTelemetry integration', () => {
      const plugin = posthog('phc_key');

      const first = integrationsOf(plugin, baseContext);
      const second = integrationsOf(plugin, baseContext);

      expect(plugin.generateOptions?.(baseContext).telemetry?.functionId).toBe(FEATURE);
      expect(classNames(first)).toEqual(['OpenTelemetry']);
      expect(second[0]).toBe(first[0]);
    });

    it('puts identity and properties in the runtime context and includes every key', () => {
      const options = posthog('phc_key').generateOptions?.(baseContext);
      const runtimeContext = {
        feature: FEATURE,
        funcaiTraceId: 'trace-123',
        plan: 'pro',
        seats: 3,
        regions: ['eu', 'us'],
        nested: { team: 'success' },
        blank: '',
        'posthog.distinct_id': 'user-abc',
        $session_id: 'session-xyz',
        $ai_session_id: 'session-xyz',
      };

      expect(options?.runtimeContext).toStrictEqual(runtimeContext);
      expect(options?.telemetry?.includeRuntimeContext).toEqual(
        Object.fromEntries(Object.keys(runtimeContext).map((key) => [key, true])),
      );
    });

    it('does not let properties replace the identity', () => {
      const options = posthog('phc_key').generateOptions?.({
        ...baseContext,
        properties: { 'posthog.distinct_id': 'someone-else', $session_id: 'other-session' },
      });

      expect(options?.runtimeContext).toMatchObject({
        'posthog.distinct_id': 'user-abc',
        $session_id: 'session-xyz',
      });
    });

    it('keeps integrations the app registered globally, after its own', () => {
      const appIntegration = { onStart: vi.fn() };
      registerTelemetry(appIntegration);

      const integrations = integrationsOf(posthog('phc_key'), baseContext);

      expect(classNames(integrations)).toEqual(['OpenTelemetry', 'Object']);
      expect(integrations[1]).toBe(appIntegration);
    });

    it('skips globally registered OpenTelemetry and Langfuse integrations so spans are not duplicated', () => {
      registerTelemetry(new OpenTelemetry(), new LangfuseVercelAiSdkIntegration());

      expect(integrationsOf(posthog('phc_key'), baseContext)).toHaveLength(1);
    });
  });

  describe('client request context', () => {
    it('adds no run wrapper without a client', () => {
      expect(posthog('phc_key').run).toBeUndefined();
    });

    it('runs the call inside the client context so its span processor sees the identity', async () => {
      const fetchSpy = vi.spyOn(globalThis, 'fetch');
      const client = new PostHog('phc_key', { flushAt: 1000, flushInterval: 0 });
      const plugin = posthog({ apiKey: 'phc_key', client });

      const seen = await plugin.run?.(baseContext, async () => client.getContext());

      expect(seen).toMatchObject({
        distinctId: 'user-abc',
        sessionId: 'session-xyz',
        properties: { plan: 'pro', seats: 3, feature: FEATURE, funcaiTraceId: 'trace-123' },
      });
      await client.shutdown();
      expect(fetchSpy).not.toHaveBeenCalled();
      fetchSpy.mockRestore();
    });
  });

  describe('span processor helper', () => {
    it('creates a PostHog span processor without sending anything', async () => {
      const spanProcessor = createPostHogSpanProcessor({
        apiKey: 'phc_key',
        host: 'https://eu.i.posthog.com',
      });

      expect(spanProcessor.constructor.name).toBe('PostHogSpanProcessor');
      await spanProcessor.shutdown();
    });

    it('hands the client to the processor, which reads its request context when a span starts', async () => {
      const client = { withContext: vi.fn(), getContext: vi.fn() };
      const spanProcessor = createPostHogSpanProcessor({
        apiKey: 'phc_key',
        client,
      }) as unknown as {
        onStart: (span: object, parentContext: object) => void;
        shutdown: () => Promise<void>;
      };

      spanProcessor.onStart({}, {});

      expect(client.getContext).toHaveBeenCalledTimes(1);
      await spanProcessor.shutdown();
    });
  });

  describe('exported spans', () => {
    const exporter = new InMemorySpanExporter();
    // The real PostHog processor filters and prepares spans; only its network exporter is replaced.
    const spanProcessor = new PostHogSpanProcessor({
      projectToken: 'phc_key',
      _spanProcessor: new SimpleSpanProcessor(exporter),
    });
    let sdk: NodeSDK;

    const exportedSpans = async (context = baseContext, plugin = posthog('phc_key')) => {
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

    it('exports the three AI SDK spans, with the root named after the feature', async () => {
      const spans = await exportedSpans();

      expect(spans.map((span) => span.name).sort()).toEqual(
        [CHAT_SPAN, STEP_SPAN, ROOT_SPAN].sort(),
      );
      expect(parentName(spans, spanNamed(spans, CHAT_SPAN))).toBe(STEP_SPAN);
      expect(parentName(spans, spanNamed(spans, STEP_SPAN))).toBe(ROOT_SPAN);
      expect(spanNamed(spans, ROOT_SPAN).attributes['gen_ai.agent.name']).toBe(FEATURE);
    });

    it('carries the PostHog identity on every span, the model call included', async () => {
      const spans = await exportedSpans();

      for (const name of [CHAT_SPAN, STEP_SPAN, ROOT_SPAN]) {
        expect(spanNamed(spans, name).attributes, name).toMatchObject({
          'posthog.distinct_id': 'user-abc',
          $session_id: 'session-xyz',
          $ai_session_id: 'session-xyz',
        });
      }
    });

    it('carries properties as span attributes PostHog can store', async () => {
      const spans = await exportedSpans();

      for (const name of [CHAT_SPAN, STEP_SPAN, ROOT_SPAN]) {
        expect(spanNamed(spans, name).attributes, name).toMatchObject({
          feature: FEATURE,
          funcaiTraceId: 'trace-123',
          plan: 'pro',
          seats: 3,
          regions: ['eu', 'us'],
          nested: '{"team":"success"}',
        });
      }
    });

    it('drops undefined, null and empty properties', async () => {
      const chat = spanNamed(await exportedSpans(), CHAT_SPAN);

      expect(
        Object.keys(chat.attributes).filter((key) => /ignored|missing|blank/.test(key)),
      ).toEqual([]);
    });

    it('sends no distinct id for an anonymous call', async () => {
      const { userId: _userId, sessionId: _sessionId, ...anonymous } = baseContext;

      const chat = spanNamed(await exportedSpans(anonymous), CHAT_SPAN);

      expect(chat.attributes).not.toHaveProperty(['posthog.distinct_id']);
      expect(chat.attributes).not.toHaveProperty(['$session_id']);
    });

    it('records the model, token usage and messages PostHog builds a generation from', async () => {
      const chat = spanNamed(await exportedSpans(), CHAT_SPAN);

      expect(chat.attributes).toMatchObject({
        'gen_ai.operation.name': 'chat',
        'gen_ai.request.model': TEST_MODEL,
        'gen_ai.usage.input_tokens': 10,
        'gen_ai.usage.output_tokens': 5,
      });
      expect(Object.keys(chat.attributes)).toEqual(
        expect.arrayContaining(['gen_ai.input.messages', 'gen_ai.output.messages']),
      );
    });

    it('emits one chat span when the app also registered OpenTelemetry globally', async () => {
      registerTelemetry(new OpenTelemetry());

      const spans = await exportedSpans();

      expect(spans.filter((span) => span.name === CHAT_SPAN)).toHaveLength(1);
    });

    it('emits one chat span when the app registered the Langfuse integration globally', async () => {
      registerTelemetry(new LangfuseVercelAiSdkIntegration());

      const spans = await exportedSpans();

      expect(spans.filter((span) => span.name === CHAT_SPAN)).toHaveLength(1);
    });

    it('keeps the client context through the model call and still exports the identity', async () => {
      const client = new PostHog('phc_key', { flushAt: 1000, flushInterval: 0 });
      const plugin = posthog({ apiKey: 'phc_key', client });
      const seenDuringModelCall: unknown[] = [];

      await runTraced(plugin, baseContext, () => seenDuringModelCall.push(client.getContext()));
      await spanProcessor.forceFlush();
      const chat = spanNamed(exporter.getFinishedSpans(), CHAT_SPAN);

      expect(seenDuringModelCall).toEqual([
        expect.objectContaining({ distinctId: 'user-abc', sessionId: 'session-xyz' }),
      ]);
      expect(client.getContext()).toBeUndefined();
      expect(chat.attributes).toMatchObject({ 'posthog.distinct_id': 'user-abc', plan: 'pro' });
      await client.shutdown();
    });

    it('keeps each concurrent call on its own identity', async () => {
      const plugin = posthog('phc_key');
      const userIds = ['user-1', 'user-2', 'user-3'];

      await Promise.all(userIds.map((userId) => runTraced(plugin, { ...baseContext, userId })));
      await spanProcessor.forceFlush();
      const chatSpans = exporter.getFinishedSpans().filter((span) => span.name === CHAT_SPAN);

      expect(chatSpans.map((span) => span.attributes['posthog.distinct_id']).sort()).toEqual(
        userIds,
      );
    });
  });
});
