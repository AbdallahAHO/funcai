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

type LangfuseMetadata = Record<string, unknown>;

type LangfuseTraceConfig = {
  /**
   * Static metadata attached to every traced call. Per-call `properties` override
   * these values, while funcai's core trace metadata remains protected.
   */
  metadata?: Record<string, unknown>;
  /** Tags propagated to Langfuse observations created inside the AI call. */
  tags?: string[];
  /** Version propagated to Langfuse observations for release comparisons. */
  version?: string;
  /** Propagate Langfuse attributes through OpenTelemetry baggage. */
  asBaggage?: boolean;
  /** AI SDK telemetry input recording. Defaults to the AI SDK behavior. */
  recordInputs?: boolean;
  /** AI SDK telemetry output recording. Defaults to the AI SDK behavior. */
  recordOutputs?: boolean;
};

type LangfuseTelemetryConfig = {
  publicKey?: string;
  secretKey?: string;
  baseUrl?: string;
  flushAt?: number;
  flushInterval?: number;
  environment?: string;
  release?: string;
  timeout?: number;
  additionalHeaders?: Record<string, string>;
  exportMode?: 'immediate' | 'batched';
  mask?: (params: { data: unknown }) => unknown | Promise<unknown>;
  shouldExportSpan?: (params: { otelSpan: unknown }) => boolean;
};

type StartLangfuseTelemetryConfig = LangfuseTelemetryConfig & {
  serviceName?: string;
};

type LangfuseSpanProcessorLike = SpanProcessorLike;

type LangfuseTelemetryHandle = TelemetryHandle<LangfuseSpanProcessorLike>;

type LangfuseObservationLike = {
  update?: (attributes: Record<string, unknown>) => unknown;
};

type LangfuseTracing = {
  propagateAttributes: <T>(
    params: Record<string, unknown>,
    operation: () => Promise<T>,
  ) => Promise<T>;
  startActiveObservation: <T>(
    name: string,
    operation: (observation: LangfuseObservationLike) => Promise<T>,
    options?: Record<string, unknown>,
  ) => Promise<T>;
  createTraceId: (seed?: string) => Promise<string>;
  getActiveTraceId: () => string | undefined;
};

type LangfuseAiSdkIntegration = {
  LangfuseVercelAiSdkIntegration: new () => Telemetry;
};

type LangfuseOtel = {
  LangfuseSpanProcessor: new (config?: LangfuseTelemetryConfig) => LangfuseSpanProcessorLike;
};

const INSTALL_HINT =
  'Langfuse trace integration requires "@langfuse/tracing", "@langfuse/otel", "@langfuse/vercel-ai-sdk", and "@opentelemetry/sdk-node". Install them: pnpm add @langfuse/tracing @langfuse/otel @langfuse/vercel-ai-sdk @opentelemetry/sdk-node';

const LANGFUSE_TRACE_ID_PATTERN = /^[a-f0-9]{32}$/;

/** Langfuse drops a propagated value whose JSON encoding is longer than this. */
const PROPAGATED_VALUE_LIMIT = 200;

const TRUNCATION_MARK = '...';

function withoutNullish(input: Record<string, unknown>): LangfuseMetadata {
  return Object.fromEntries(
    Object.entries(input).filter(([, value]) => value !== undefined && value !== null),
  );
}

function toJson(value: unknown): string | undefined {
  try {
    return JSON.stringify(value);
  } catch {
    return undefined;
  }
}

function fitsPropagatedLimit(value: unknown): boolean {
  const json = toJson(value);
  return json !== undefined && json.length <= PROPAGATED_VALUE_LIMIT;
}

/** Shortens a string until its JSON encoding, quotes and escapes included, fits the limit. */
function truncateToPropagatedLimit(value: string): string {
  if (fitsPropagatedLimit(value)) return value;

  let keptLength = Math.min(value.length, PROPAGATED_VALUE_LIMIT);
  while (
    keptLength > 0 &&
    !fitsPropagatedLimit(`${value.slice(0, keptLength)}${TRUNCATION_MARK}`)
  ) {
    keptLength -= 1;
  }

  return `${value.slice(0, keptLength)}${TRUNCATION_MARK}`;
}

/** Keeps a value's type when it fits; an oversized one becomes a truncated string. */
function fitPropagatedValue(value: unknown): unknown {
  if (typeof value === 'string') return truncateToPropagatedLimit(value);

  const json = toJson(value);
  if (json === undefined || json.length <= PROPAGATED_VALUE_LIMIT) return value;

  return truncateToPropagatedLimit(json);
}

function toPropagatedMetadata(metadata: LangfuseMetadata): LangfuseMetadata {
  return Object.fromEntries(
    Object.entries(metadata).map(([key, value]) => [key, fitPropagatedValue(value)]),
  );
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function toNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined;
}

function isLangfuseTraceId(value: string): boolean {
  return LANGFUSE_TRACE_ID_PATTERN.test(value) && value !== '0'.repeat(32);
}

function createSpanId(): string {
  const bytes = new Uint8Array(8);
  globalThis.crypto?.getRandomValues?.(bytes);

  if (bytes.some((byte) => byte !== 0)) {
    return Array.from(bytes, (byte) => byte.toString(16).padStart(2, '0')).join('');
  }

  const fallback = Array.from({ length: 16 }, () =>
    Math.floor(Math.random() * 16).toString(16),
  ).join('');
  return fallback === '0'.repeat(16) ? '0000000000000001' : fallback;
}

function buildMetadata(
  context: TraceContext,
  config: LangfuseTraceConfig,
  langfuseTraceId?: string,
): LangfuseMetadata {
  return withoutNullish({
    ...config.metadata,
    ...context.properties,
    feature: context.feature,
    model: context.model,
    traceId: context.traceId,
    funcaiTraceId: context.traceId,
    ...(langfuseTraceId && { langfuseTraceId }),
    ...(context.userId && { userId: context.userId }),
    ...(context.sessionId && { sessionId: context.sessionId }),
  });
}

function extractOpenRouterCost(providerMetadata: unknown): number | undefined {
  if (!isRecord(providerMetadata)) return undefined;

  const openrouter = providerMetadata.openrouter;
  if (!isRecord(openrouter)) return undefined;

  const usage = openrouter.usage;
  if (!isRecord(usage)) return undefined;

  return toNumber(usage.cost);
}

function extractOpenRouterUpstreamCost(providerMetadata: unknown): number | undefined {
  if (!isRecord(providerMetadata)) return undefined;

  const openrouter = providerMetadata.openrouter;
  if (!isRecord(openrouter)) return undefined;

  const usage = openrouter.usage;
  if (!isRecord(usage)) return undefined;

  const costDetails = usage.costDetails;
  if (!isRecord(costDetails)) return undefined;

  return toNumber(costDetails.upstreamInferenceCost);
}

function buildResultMetadata(result: unknown): Record<string, unknown> {
  if (!isRecord(result)) return {};

  const usage = isRecord(result.usage) ? result.usage : undefined;
  const inputTokens = toNumber(usage?.inputTokens);
  const outputTokens = toNumber(usage?.outputTokens);
  const totalTokens =
    inputTokens !== undefined && outputTokens !== undefined
      ? inputTokens + outputTokens
      : undefined;
  const costUsd = toNumber(result.cost) ?? extractOpenRouterCost(result.providerMetadata);
  const upstreamInferenceCostUsd = extractOpenRouterUpstreamCost(result.providerMetadata);

  return {
    ...(inputTokens !== undefined && { funcaiInputTokens: inputTokens }),
    ...(outputTokens !== undefined && { funcaiOutputTokens: outputTokens }),
    ...(totalTokens !== undefined && { funcaiTotalTokens: totalTokens }),
    ...(costUsd !== undefined && {
      funcaiCostUsd: costUsd,
      funcaiCostSource: 'providerMetadata.openrouter.usage.cost',
    }),
    ...(upstreamInferenceCostUsd !== undefined && {
      openrouterUpstreamInferenceCostUsd: upstreamInferenceCostUsd,
    }),
  };
}

/** Token and cost fields Langfuse reads on a generation, taken from a decision's result. */
function buildGenerationDetails(result: unknown): Record<string, unknown> {
  if (!isRecord(result)) return {};

  const usage = isRecord(result.usage) ? result.usage : undefined;
  const input = toNumber(usage?.inputTokens);
  const output = toNumber(usage?.outputTokens);
  const total = toNumber(result.cost) ?? extractOpenRouterCost(result.providerMetadata);

  return {
    ...((input !== undefined || output !== undefined) && {
      usageDetails: {
        ...(input !== undefined && { input }),
        ...(output !== undefined && { output }),
      },
    }),
    ...(total !== undefined && { costDetails: { total } }),
  };
}

function getResultOutput(result: unknown): unknown {
  return isRecord(result) && 'output' in result ? result.output : undefined;
}

/**
 * Langfuse trace plugin for AI SDK telemetry.
 *
 * Attaches Langfuse's AI SDK integration to each call and propagates Langfuse
 * metadata before the model call so user, session, tags, and custom properties
 * attach to generated spans. The plugin creates a parent Langfuse chain for the full funcai call
 * and lets AI SDK spans capture the model request underneath it. A call made inside an active
 * trace joins that trace; otherwise it starts its own, under `traceId` when that is a Langfuse id.
 * An `ai.decide` call is recorded as a generation with its input, tokens and cost.
 *
 * Integrations the app registered with `registerTelemetry` still receive each call, except a
 * global `OpenTelemetry` or `LangfuseVercelAiSdkIntegration`, which would emit the same spans twice.
 *
 * @example
 * ```ts
 * const telemetry = startLangfuseTelemetry();
 * const ai = createAiFn({ provider: openrouter(), trace: langfuse() });
 * await classify.detailed("hello", { userId: "user_123" });
 * await telemetry.shutdown();
 * ```
 */
export function langfuse(config: LangfuseTraceConfig = {}): TracePlugin {
  let integration: Telemetry | undefined;

  const loadIntegration = (): Telemetry => {
    const { LangfuseVercelAiSdkIntegration } = requireOptionalPeer<LangfuseAiSdkIntegration>(
      '@langfuse/vercel-ai-sdk',
      INSTALL_HINT,
    );
    return new LangfuseVercelAiSdkIntegration();
  };

  return {
    generateOptions: (context) => {
      integration ??= loadIntegration();
      const metadata = buildMetadata(
        context,
        config,
        isLangfuseTraceId(context.traceId) ? context.traceId : undefined,
      );

      return {
        runtimeContext: metadata,
        telemetry: {
          functionId: context.feature,
          ...(config.recordInputs !== undefined && { recordInputs: config.recordInputs }),
          ...(config.recordOutputs !== undefined && { recordOutputs: config.recordOutputs }),
          includeRuntimeContext: includeEveryKey(metadata),
          integrations: withGlobalIntegrations(integration),
        },
      };
    },
    run: async (context, operation) => {
      const { createTraceId, getActiveTraceId, propagateAttributes, startActiveObservation } =
        requireOptionalPeer<LangfuseTracing>('@langfuse/tracing', INSTALL_HINT);
      const activeTraceId = getActiveTraceId();
      const requestedTraceId = isLangfuseTraceId(context.traceId) ? context.traceId : undefined;
      // A call made inside a trace joins it, unless the caller named a different trace.
      const joinsActiveTrace =
        activeTraceId !== undefined &&
        (requestedTraceId === undefined || requestedTraceId === activeTraceId);
      const langfuseTraceId = joinsActiveTrace
        ? activeTraceId
        : (requestedTraceId ?? (await createTraceId(context.traceId)));
      const metadata = buildMetadata(context, config, langfuseTraceId);
      // A decision has no AI SDK span, so this observation is the one that carries its model and usage.
      const isDecision = context.kind === 'decision';
      const recordsInput =
        isDecision && config.recordInputs !== false && context.input !== undefined;

      return propagateAttributes(
        {
          // The trace this call joins already has a name.
          ...(!joinsActiveTrace && { traceName: context.feature }),
          ...(context.userId && { userId: context.userId }),
          ...(context.sessionId && { sessionId: context.sessionId }),
          ...(config.tags && { tags: config.tags }),
          ...(config.version && { version: config.version }),
          ...(config.asBaggage !== undefined && { asBaggage: config.asBaggage }),
          metadata: toPropagatedMetadata(metadata),
        },
        () =>
          startActiveObservation(
            context.feature,
            async (observation) => {
              observation.update?.({
                model: context.model,
                metadata,
                ...(recordsInput && { input: context.input }),
              });

              try {
                const result = await operation();

                observation.update?.({
                  model: context.model,
                  ...(config.recordOutputs !== false && { output: getResultOutput(result) }),
                  ...(isDecision && buildGenerationDetails(result)),
                  metadata: { ...metadata, ...buildResultMetadata(result) },
                });

                return result;
              } catch (error) {
                observation.update?.({
                  level: 'ERROR',
                  statusMessage: error instanceof Error ? error.message : String(error),
                  metadata,
                });
                throw error;
              }
            },
            {
              asType: isDecision ? 'generation' : 'chain',
              ...(!joinsActiveTrace && {
                parentSpanContext: {
                  traceId: langfuseTraceId,
                  spanId: createSpanId(),
                  traceFlags: 1,
                },
              }),
            },
          ),
      );
    },
  };
}

/**
 * Creates a Langfuse span processor for apps that already own OpenTelemetry setup.
 *
 * @example
 * ```ts
 * const spanProcessor = createLangfuseSpanProcessor();
 * const sdk = new NodeSDK({ spanProcessors: [spanProcessor] });
 * sdk.start();
 * ```
 */
export function createLangfuseSpanProcessor(
  config: LangfuseTelemetryConfig = {},
): LangfuseSpanProcessorLike {
  const { LangfuseSpanProcessor } = requireOptionalPeer<LangfuseOtel>(
    '@langfuse/otel',
    INSTALL_HINT,
  );
  return new LangfuseSpanProcessor(config);
}

/**
 * Starts a minimal Node OpenTelemetry SDK configured with Langfuse export.
 *
 * Use this for scripts, CLIs, tests, and small Node services that do not already
 * initialize OpenTelemetry. The returned handle flushes and shuts down both the
 * Langfuse processor and Node SDK.
 *
 * @example
 * ```ts
 * const telemetry = startLangfuseTelemetry({ exportMode: "immediate" });
 * try {
 *   await runAiWorkflow();
 * } finally {
 *   await telemetry.shutdown();
 * }
 * ```
 */
export function startLangfuseTelemetry(
  config: StartLangfuseTelemetryConfig = {},
): LangfuseTelemetryHandle {
  const { serviceName, ...spanProcessorConfig } = config;

  return startSpanProcessorTelemetry({
    spanProcessor: createLangfuseSpanProcessor(spanProcessorConfig),
    serviceName,
    installHint: INSTALL_HINT,
  });
}

export type {
  LangfuseSpanProcessorLike,
  LangfuseTelemetryConfig,
  LangfuseTelemetryHandle,
  LangfuseTraceConfig,
  StartLangfuseTelemetryConfig,
};
