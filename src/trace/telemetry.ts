import type { Telemetry } from 'ai';
import { requireOptionalPeer } from './optional-peer';

type GlobalWithIntegrations = { AI_SDK_TELEMETRY_INTEGRATIONS?: Telemetry[] };

type SpanProcessorLike = {
  forceFlush: () => Promise<void>;
  shutdown: () => Promise<void>;
};

type NodeSdkLike = {
  start: () => void;
  shutdown: () => Promise<void>;
};

type NodeSdkConstructor = new (config: {
  spanProcessors: SpanProcessorLike[];
  metricReaders?: [];
  logRecordProcessors?: [];
  serviceName?: string;
  autoDetectResources?: boolean;
}) => NodeSdkLike;

type TelemetryHandle<TSpanProcessor extends SpanProcessorLike = SpanProcessorLike> = {
  sdk: NodeSdkLike;
  spanProcessor: TSpanProcessor;
  forceFlush: () => Promise<void>;
  shutdown: () => Promise<void>;
};

/** Marks every runtime context key for telemetry; the AI SDK withholds unmarked keys. */
export function includeEveryKey(runtimeContext: Record<string, unknown>): Record<string, true> {
  return Object.fromEntries(Object.keys(runtimeContext).map((key) => [key, true as const]));
}

/**
 * Both classes write the same GenAI spans as a funcai trace plugin; matched by name because
 * the Langfuse class differs between its CJS and ESM builds.
 */
const GEN_AI_SPAN_EMITTERS = ['OpenTelemetry', 'LangfuseVercelAiSdkIntegration'];

/**
 * Lists funcai's integration first, then the ones the app registered with `registerTelemetry`,
 * minus those that would write every span a second time.
 */
export function withGlobalIntegrations(own: Telemetry): Telemetry[] {
  const registered = (globalThis as GlobalWithIntegrations).AI_SDK_TELEMETRY_INTEGRATIONS ?? [];
  const kept = registered.filter(
    (integration) =>
      integration !== own && !GEN_AI_SPAN_EMITTERS.includes(integration.constructor?.name),
  );

  return [own, ...kept];
}

/** Stands in for the default `unknown_service:<path to node>`, which carries a local path. */
const DEFAULT_SERVICE_NAME = 'funcai';

/**
 * Starts a Node OpenTelemetry SDK that exports traces through one span processor. Metrics and
 * logs stay off unless the app names an exporter in `OTEL_METRICS_EXPORTER` / `OTEL_LOGS_EXPORTER`.
 * Host, user and command-line attributes stay off every span unless the app names the
 * detectors it wants in `OTEL_NODE_RESOURCE_DETECTORS`.
 */
export function startSpanProcessorTelemetry<TSpanProcessor extends SpanProcessorLike>(options: {
  spanProcessor: TSpanProcessor;
  serviceName?: string;
  installHint: string;
}): TelemetryHandle<TSpanProcessor> {
  const { spanProcessor, serviceName, installHint } = options;
  const { NodeSDK } = requireOptionalPeer<{ NodeSDK: NodeSdkConstructor }>(
    '@opentelemetry/sdk-node',
    installHint,
  );
  const sdk = new NodeSDK({
    spanProcessors: [spanProcessor],
    // With neither option nor env var, NodeSDK starts OTLP exporters aimed at localhost:4318.
    ...(!process.env.OTEL_METRICS_EXPORTER && { metricReaders: [] }),
    ...(!process.env.OTEL_LOGS_EXPORTER && { logRecordProcessors: [] }),
    autoDetectResources: Boolean(process.env.OTEL_NODE_RESOURCE_DETECTORS),
    serviceName: serviceName ?? (process.env.OTEL_SERVICE_NAME || DEFAULT_SERVICE_NAME),
  });

  sdk.start();

  return {
    sdk,
    spanProcessor,
    forceFlush: () => spanProcessor.forceFlush(),
    shutdown: async () => {
      await spanProcessor.forceFlush();
      await sdk.shutdown();
    },
  };
}

export type { NodeSdkLike, SpanProcessorLike, TelemetryHandle };
