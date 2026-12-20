import { trace } from '@opentelemetry/api';
import { startPostHogTelemetry } from '@/trace/posthog';

describe('startPostHogTelemetry', () => {
  it('registers a tracer provider that exports through PostHog', async () => {
    const telemetry = startPostHogTelemetry({ apiKey: 'phc_key', serviceName: 'funcai-unit' });
    const span = trace.getTracer('unit').startSpan('not-an-ai-span');
    span.end();

    expect(telemetry.spanProcessor.constructor.name).toBe('PostHogSpanProcessor');
    expect(span.spanContext().traceId).toMatch(/^[a-f0-9]{32}$/);
    expect(span.spanContext().traceId).not.toBe('0'.repeat(32));

    await telemetry.shutdown();
  });

  it('accepts the bare project token', async () => {
    const telemetry = startPostHogTelemetry('phc_key');

    expect(telemetry.spanProcessor.constructor.name).toBe('PostHogSpanProcessor');
    await telemetry.shutdown();
  });
});
