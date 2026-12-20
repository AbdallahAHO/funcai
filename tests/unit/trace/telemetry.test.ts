import { metrics, trace } from '@opentelemetry/api';
import type { Telemetry } from 'ai';
import { registerTelemetry } from 'ai';
import {
  includeEveryKey,
  startSpanProcessorTelemetry,
  withGlobalIntegrations,
} from '@/trace/telemetry';
import { clearGlobalIntegrations } from './span-harness';

class OpenTelemetry implements Telemetry {}
class LangfuseVercelAiSdkIntegration implements Telemetry {}
class LegacyOpenTelemetry implements Telemetry {}

describe('withGlobalIntegrations', () => {
  const own: Telemetry = {};

  afterEach(clearGlobalIntegrations);

  it('returns only its own integration when the app registered none', () => {
    expect(withGlobalIntegrations(own)).toEqual([own]);
  });

  it('appends the integrations the app registered, in their order', () => {
    const first: Telemetry = { onStart: () => {} };
    const second: Telemetry = { onEnd: () => {} };
    registerTelemetry(first, second);

    expect(withGlobalIntegrations(own)).toEqual([own, first, second]);
  });

  it('skips registered integrations that would emit the same GenAI spans again', () => {
    const other: Telemetry = { onStart: () => {} };
    registerTelemetry(new OpenTelemetry(), other, new LangfuseVercelAiSdkIntegration());

    expect(withGlobalIntegrations(own)).toEqual([own, other]);
  });

  it('keeps a registered LegacyOpenTelemetry, whose spans use other names', () => {
    const legacy = new LegacyOpenTelemetry();
    registerTelemetry(legacy);

    expect(withGlobalIntegrations(own)).toEqual([own, legacy]);
  });

  it('does not list its own integration twice when the app registered that instance', () => {
    registerTelemetry(own);

    expect(withGlobalIntegrations(own)).toEqual([own]);
  });
});

describe('includeEveryKey', () => {
  it('marks each runtime context key for telemetry', () => {
    expect(includeEveryKey({ feature: 'f', count: 2 })).toEqual({ feature: true, count: true });
  });
});

describe('startSpanProcessorTelemetry', () => {
  const spanProcessor = {
    onStart: vi.fn(),
    onEnd: vi.fn(),
    forceFlush: vi.fn(async () => {}),
    shutdown: vi.fn(async () => {}),
  };

  afterEach(() => {
    vi.unstubAllEnvs();
    // The global tracer provider is set once; clearing it lets the next start register its own.
    trace.disable();
    metrics.disable();
  });

  it('exports spans through the processor, starts no metrics pipeline, and flushes on shutdown', async () => {
    vi.stubEnv('OTEL_METRICS_EXPORTER', '');
    vi.stubEnv('OTEL_LOGS_EXPORTER', '');
    const telemetry = startSpanProcessorTelemetry({
      spanProcessor,
      serviceName: 'funcai-unit',
      installHint: 'Install it: pnpm add @opentelemetry/sdk-node',
    });

    trace.getTracer('unit').startSpan('probe').end();

    expect(telemetry.spanProcessor).toBe(spanProcessor);
    expect(spanProcessor.onEnd).toHaveBeenCalledTimes(1);
    expect(metrics.getMeterProvider().constructor.name).toBe('NoopMeterProvider');

    await telemetry.forceFlush();
    expect(spanProcessor.forceFlush).toHaveBeenCalledTimes(1);

    await telemetry.shutdown();
    expect(spanProcessor.forceFlush).toHaveBeenCalledTimes(2);
    expect(spanProcessor.shutdown).toHaveBeenCalledTimes(1);
  });

  it('still starts the metrics exporter the app asked for through OTEL_METRICS_EXPORTER', async () => {
    vi.stubEnv('OTEL_METRICS_EXPORTER', 'console');

    const telemetry = startSpanProcessorTelemetry({ spanProcessor, installHint: 'unused' });

    expect(metrics.getMeterProvider().constructor.name).toBe('MeterProvider');
    await telemetry.shutdown();
  });

  const resourceOfProbeSpan = (): Record<string, unknown> => {
    spanProcessor.onEnd.mockClear();
    trace.getTracer('unit').startSpan('probe').end();
    return spanProcessor.onEnd.mock.calls[0]?.[0].resource.attributes;
  };

  it('keeps host, user and command line off every span', async () => {
    vi.stubEnv('OTEL_NODE_RESOURCE_DETECTORS', '');
    const telemetry = startSpanProcessorTelemetry({ spanProcessor, installHint: 'unused' });

    const leaked = Object.keys(resourceOfProbeSpan()).filter((key) =>
      /^(host|process|os)\./.test(key),
    );

    expect(leaked).toEqual([]);
    await telemetry.shutdown();
  });

  it('names the service funcai instead of the path to node', async () => {
    vi.stubEnv('OTEL_SERVICE_NAME', '');
    const telemetry = startSpanProcessorTelemetry({ spanProcessor, installHint: 'unused' });

    expect(resourceOfProbeSpan()['service.name']).toBe('funcai');
    await telemetry.shutdown();
  });

  it('uses the service name the app passed', async () => {
    vi.stubEnv('OTEL_SERVICE_NAME', '');
    const telemetry = startSpanProcessorTelemetry({
      spanProcessor,
      serviceName: 'billing-api',
      installHint: 'unused',
    });

    expect(resourceOfProbeSpan()['service.name']).toBe('billing-api');
    await telemetry.shutdown();
  });

  it('uses OTEL_SERVICE_NAME when the app passed no name', async () => {
    vi.stubEnv('OTEL_SERVICE_NAME', 'from-env');
    const telemetry = startSpanProcessorTelemetry({ spanProcessor, installHint: 'unused' });

    expect(resourceOfProbeSpan()['service.name']).toBe('from-env');
    await telemetry.shutdown();
  });

  it('still detects host and process when the app names the detectors', async () => {
    vi.stubEnv('OTEL_NODE_RESOURCE_DETECTORS', 'host,process');
    const telemetry = startSpanProcessorTelemetry({ spanProcessor, installHint: 'unused' });

    trace.getTracer('unit').startSpan('probe').end();
    const { resource } = spanProcessor.onEnd.mock.calls.at(-1)?.[0] ?? {};
    await resource.waitForAsyncAttributes?.();

    expect(Object.keys(resource.attributes)).toContain('host.name');
    await telemetry.shutdown();
  });
});
