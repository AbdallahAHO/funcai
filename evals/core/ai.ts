import { LangfuseOtelSpanAttributes, propagateAttributes } from '@langfuse/tracing';
import { trace } from '@opentelemetry/api';
import { createAiFn } from '@/core/factory';
import { openrouter } from '@/provider/openrouter';
import { langfuse } from '@/trace/langfuse';

export type TraceIdentity = {
  traceName: string;
  sessionId: string;
  userId: string;
  tags: string[];
  metadata: Record<string, string>;
};

/** Puts the identity on the span already open, then on every span opened inside the operation. */
export const withTraceIdentity = <T>(
  identity: TraceIdentity,
  operation: () => Promise<T>,
): Promise<T> => {
  trace.getActiveSpan()?.setAttributes({
    [LangfuseOtelSpanAttributes.TRACE_NAME]: identity.traceName,
    [LangfuseOtelSpanAttributes.TRACE_SESSION_ID]: identity.sessionId,
    [LangfuseOtelSpanAttributes.TRACE_USER_ID]: identity.userId,
    [LangfuseOtelSpanAttributes.TRACE_TAGS]: identity.tags,
    ...Object.fromEntries(
      Object.entries(identity.metadata).map(([key, value]) => [
        `${LangfuseOtelSpanAttributes.TRACE_METADATA}.${key}`,
        value,
      ]),
    ),
  });
  return propagateAttributes(identity, operation);
};

/** One attempt per call, so a retry never hides an invalid first answer. */
export const createEvalAi = () =>
  createAiFn({
    provider: openrouter(),
    retries: 0,
    trace: langfuse(),
  });

export type EvalAi = ReturnType<typeof createEvalAi>;
