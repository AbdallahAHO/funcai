import type { Telemetry } from 'ai';
import type { TraceContext, TracePlugin } from '@/core/types';
import { requireOptionalPeer } from './optional-peer';
import {
  includeEveryKey,
  type SpanProcessorLike,
  startSpanProcessorTelemetry,
  type TelemetryHandle,
  withGlobalIntegrations,
} from './telemetry';

type PostHogConfig = {
  /** Project token (`phc_...`). The span processor sends with it; the plugin only labels spans. */
  apiKey: string;
  /** PostHog host for the span processor. Defaults to `https://us.i.posthog.com`. */
  host?: string;
  /**
   * Your posthog-node client. The plugin runs each call inside `client.withContext()`, and a span
   * processor created with the same client reads that context and the client's privacy mode.
   * funcai no longer creates a client or captures events through one.
   */
  client?: unknown;
};

type StartPostHogTelemetryConfig = PostHogConfig & {
  serviceName?: string;
};

type PostHogSpanProcessorLike = SpanProcessorLike;

type PostHogTelemetryHandle = TelemetryHandle<PostHogSpanProcessorLike>;

type PostHogRequestContext = {
  distinctId?: string;
  sessionId?: string;
  properties: Record<string, unknown>;
};

type PostHogContextClient = {
  withContext: <T>(data: PostHogRequestContext, operation: () => T) => T;
};

type SpanAttributeValue = string | number | boolean | string[] | number[] | boolean[];

type AiSdkOtel = {
  OpenTelemetry: new (options: {
    agentSpanName: 'functionId';
    enrichSpan: (options: {
      runtimeContext: Record<string, unknown> | undefined;
    }) => Record<string, SpanAttributeValue>;
  }) => Telemetry;
};

type PostHogOtel = {
  PostHogSpanProcessor: new (options: {
    projectToken: string;
    host?: string;
    client?: unknown;
  }) => PostHogSpanProcessorLike;
};

const INSTALL_HINT =
  'PostHog trace integration requires "@posthog/ai", "@ai-sdk/otel", "@opentelemetry/exporter-trace-otlp-http", and "@opentelemetry/sdk-node". Install them: pnpm add @posthog/ai @ai-sdk/otel @opentelemetry/exporter-trace-otlp-http @opentelemetry/sdk-node';

/** The attribute names PostHog's own span processor gives a span's person and session. */
const DISTINCT_ID_ATTRIBUTE = 'posthog.distinct_id';
const SESSION_ID_ATTRIBUTE = '$session_id';

/** The property funcai 1.x sent the session under. */
const AI_SESSION_ID_PROPERTY = '$ai_session_id';

function toConfig(configOrKey: string | PostHogConfig): PostHogConfig {
  return typeof configOrKey === 'string' ? { apiKey: configOrKey } : configOrKey;
}

function withoutNullish(input: Record<string, unknown>): Record<string, unknown> {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined && value !== null),
  );
}

/** Event properties for one call: funcai's labels first, so the caller's own can replace them. */
function buildProperties(context: TraceContext): Record<string, unknown> {
  return withoutNullish({
    feature: context.feature,
    funcaiTraceId: context.traceId,
    ...context.properties,
    ...(context.sessionId && { [AI_SESSION_ID_PROPERTY]: context.sessionId }),
  });
}

function buildRuntimeContext(context: TraceContext): Record<string, unknown> {
  return {
    ...buildProperties(context),
    ...(context.userId && { [DISTINCT_ID_ATTRIBUTE]: context.userId }),
    ...(context.sessionId && { [SESSION_ID_ATTRIBUTE]: context.sessionId }),
  };
}

function buildRequestContext(context: TraceContext): PostHogRequestContext {
  return {
    ...(context.userId && { distinctId: context.userId }),
    ...(context.sessionId && { sessionId: context.sessionId }),
    properties: buildProperties(context),
  };
}

function isPrimitive(value: unknown): value is string | number | boolean {
  return (
    typeof value === 'string' ||
    typeof value === 'boolean' ||
    (typeof value === 'number' && Number.isFinite(value))
  );
}

function isSameTypedPrimitiveArray(value: unknown): value is string[] | number[] | boolean[] {
  return (
    Array.isArray(value) &&
    value.every((item) => isPrimitive(item) && typeof item === typeof value[0])
  );
}

/** Span attributes hold primitives and same-typed arrays; any other value travels as JSON. */
function toSpanAttributeValue(value: unknown): SpanAttributeValue | undefined {
  if (value === undefined || value === null || value === '') return undefined;
  if (isPrimitive(value) || isSameTypedPrimitiveArray(value)) return value;
  if (typeof value === 'number') return undefined; // NaN and Infinity have no JSON form

  try {
    return JSON.stringify(value);
  } catch {
    return undefined;
  }
}

function toSpanAttributes(values: Record<string, unknown>): Record<string, SpanAttributeValue> {
  return Object.fromEntries(
    Object.entries(values).flatMap(([key, value]) => {
      const attribute = toSpanAttributeValue(value);
      return attribute === undefined ? [] : [[key, attribute]];
    }),
  );
}

/** A funcai-owned AI SDK integration that copies the runtime context onto every span it creates. */
function createOpenTelemetryIntegration(): Telemetry {
  const { OpenTelemetry } = requireOptionalPeer<AiSdkOtel>('@ai-sdk/otel', INSTALL_HINT);

  return new OpenTelemetry({
    agentSpanName: 'functionId',
    enrichSpan: ({ runtimeContext }) => toSpanAttributes(runtimeContext ?? {}),
  });
}

function toContextClient(client: unknown): PostHogContextClient | undefined {
  if (client === undefined || client === null) return undefined;

  if (typeof (client as Partial<PostHogContextClient>).withContext !== 'function') {
    throw new Error(
      'posthog({ client }) needs a posthog-node client that has withContext(), so each call can run inside its request context. Upgrade posthog-node or leave the option out.',
    );
  }

  return client as PostHogContextClient;
}

/**
 * PostHog trace plugin for AI SDK telemetry.
 *
 * Attaches an OpenTelemetry integration to each call and puts the user, session, feature and
 * custom properties on every span it creates. PostHog converts the `gen_ai.*` spans into
 * `$ai_generation` events.
 *
 * Set up once: the spans are sent by PostHog's span processor, so start it with
 * `startPostHogTelemetry()`, or add `createPostHogSpanProcessor()` to the OpenTelemetry SDK
 * the app already runs. Without a processor the plugin records nothing.
 *
 * Integrations the app registered with `registerTelemetry` still receive each call, except a
 * global `OpenTelemetry` or `LangfuseVercelAiSdkIntegration`, which would emit the same spans twice.
 *
 * @example
 * ```ts
 * const telemetry = startPostHogTelemetry("phc_...");
 * const ai = createAiFn({ provider: openrouter(), trace: posthog("phc_...") });
 * await classify.detailed("hello", { userId: "user_123" });
 * await telemetry.shutdown();
 * ```
 */
export function posthog(configOrKey: string | PostHogConfig): TracePlugin {
  const client = toContextClient(toConfig(configOrKey).client);
  let integration: Telemetry | undefined;

  const generateOptions: TracePlugin['generateOptions'] = (context) => {
    integration ??= createOpenTelemetryIntegration();
    const runtimeContext = buildRuntimeContext(context);

    return {
      runtimeContext,
      telemetry: {
        functionId: context.feature,
        includeRuntimeContext: includeEveryKey(runtimeContext),
        integrations: withGlobalIntegrations(integration),
      },
    };
  };

  if (!client) return { generateOptions };

  return {
    generateOptions,
    run: (context, operation) => client.withContext(buildRequestContext(context), operation),
  };
}

/**
 * Creates PostHog's span processor for apps that already own OpenTelemetry setup.
 *
 * @example
 * ```ts
 * const spanProcessor = createPostHogSpanProcessor({ apiKey: "phc_...", host: "https://eu.i.posthog.com" });
 * const sdk = new NodeSDK({ spanProcessors: [spanProcessor] });
 * sdk.start();
 * ```
 */
export function createPostHogSpanProcessor(
  configOrKey: string | PostHogConfig,
): PostHogSpanProcessorLike {
  const { apiKey, host, client } = toConfig(configOrKey);
  const { PostHogSpanProcessor } = requireOptionalPeer<PostHogOtel>(
    '@posthog/ai/otel',
    INSTALL_HINT,
  );

  return new PostHogSpanProcessor({
    projectToken: apiKey,
    ...(host && { host }),
    ...(client !== undefined && client !== null && { client }),
  });
}

/**
 * Starts a minimal Node OpenTelemetry SDK that exports AI spans to PostHog.
 *
 * Use this for scripts, CLIs, tests, and small Node services that do not already
 * initialize OpenTelemetry. Spans are batched, so call `shutdown()` before the process exits,
 * or `forceFlush()` at the end of a serverless request.
 *
 * @example
 * ```ts
 * const telemetry = startPostHogTelemetry({ apiKey: "phc_...", serviceName: "support-api" });
 * try {
 *   await runAiWorkflow();
 * } finally {
 *   await telemetry.shutdown();
 * }
 * ```
 */
export function startPostHogTelemetry(
  configOrKey: string | StartPostHogTelemetryConfig,
): PostHogTelemetryHandle {
  const serviceName = typeof configOrKey === 'string' ? undefined : configOrKey.serviceName;

  return startSpanProcessorTelemetry({
    spanProcessor: createPostHogSpanProcessor(configOrKey),
    serviceName,
    installHint: INSTALL_HINT,
  });
}

export type {
  PostHogConfig,
  PostHogSpanProcessorLike,
  PostHogTelemetryHandle,
  StartPostHogTelemetryConfig,
};
