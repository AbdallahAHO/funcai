import type { ProviderMetadata } from 'ai';
import * as aiSdk from 'ai';
import { FuncaiError } from '@/core/errors';
import { withRetry } from '@/core/retry';
import type { CallOptions, MockImplementation, TracePlugin } from '@/core/types';
import type {
  AiDecide,
  DecideConfig,
  DecisionAnswers,
  DecisionDetailedResult,
  DecisionProvider,
  DecisionQuestions,
  DecisionState,
} from './types';

type DecideContext = {
  provider: Partial<DecisionProvider>;
  trace?: TracePlugin;
  defaultRetries: number;
};

function createTraceId(): string {
  const cryptoRef = globalThis.crypto;
  if (typeof cryptoRef?.randomUUID === 'function') return cryptoRef.randomUUID();

  const random = Math.random().toString(36).slice(2);
  return `trace_${Date.now().toString(36)}_${random}`;
}

function nowMs(): number {
  return globalThis.performance?.now() ?? Date.now();
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/** Collects the per-question confidence each provider reports under its own metadata key. */
function readConfidence(metadata: ProviderMetadata | undefined): Record<string, number> {
  return Object.fromEntries(
    Object.values(metadata ?? {})
      .flatMap((entry) => (isRecord(entry.confidence) ? Object.entries(entry.confidence) : []))
      .filter((entry): entry is [string, number] => typeof entry[1] === 'number'),
  );
}

/** Extracts cost (USD) from provider metadata when available. */
function readCost(metadata: ProviderMetadata | undefined): number | undefined {
  const usage = metadata?.openrouter?.usage;
  return isRecord(usage) && typeof usage.cost === 'number' ? usage.cost : undefined;
}

/** The state as a trace can hold it: an embedded file is reduced to its media type. */
function withoutFileData(state: DecisionState): unknown {
  if (!Array.isArray(state)) return state;
  return state.map((part) =>
    part.type === 'file' ? { type: 'file', mediaType: part.mediaType } : part,
  );
}

/**
 * Looks the decision API up when a decision runs. The AI SDK marks it experimental, and a
 * named import would stop every funcai import from loading if a release renamed it.
 */
function requireSdkDecide(): typeof aiSdk.experimental_decide {
  const decide = (aiSdk as Partial<typeof aiSdk>).experimental_decide;
  if (decide) return decide;

  throw new FuncaiError('ai.decide: the installed "ai" package has no experimental_decide', {
    code: 'FUNCAI_MODEL_UNSUPPORTED_SCHEMA',
    hint: 'Install an "ai" version inside the range this funcai release declares as a peer, or upgrade funcai.',
  });
}

/**
 * Creates a callable decision from a config. This is the core implementation
 * behind `ai.decide()`.
 */
export function createDecide<
  const TQuestions extends DecisionQuestions,
  TInput,
  TOutput,
  TModelId extends string = string,
>(
  config: DecideConfig<TQuestions, TInput, TOutput, TModelId>,
  context: DecideContext,
): AiDecide<TInput, TOutput> {
  const featureId = config.id ?? 'anonymous';
  const retries = config.retries ?? context.defaultRetries;
  const fallback = config.fallback ?? [];
  const { decisionModel } = context.provider;

  if (!decisionModel) {
    throw new FuncaiError(
      `ai.decide: provider "${context.provider.id ?? 'custom'}" serves no decision models`,
      {
        code: 'FUNCAI_MODEL_UNSUPPORTED_SCHEMA',
        hint: 'Use a provider with decision models (openrouter, cloudflareAiGateway) or pass `decisionProvider: typesafe()` to createAiFn.',
      },
    );
  }

  // Mock state (closure-scoped)
  let mockImpl: MockImplementation<TInput, TOutput> | null = null;
  const mockOnceQueue: MockImplementation<TInput, TOutput>[] = [];

  const resolveMock = async (
    impl: MockImplementation<TInput, TOutput>,
    input: TInput,
  ): Promise<TOutput> =>
    typeof impl === 'function'
      ? (impl as (input: TInput) => TOutput | Promise<TOutput>)(input)
      : impl;

  const run = async (
    input: TInput,
    options?: CallOptions,
  ): Promise<DecisionDetailedResult<TOutput>> => {
    const traceId = options?.traceId ?? createTraceId();

    const activeMock = mockOnceQueue.length > 0 ? (mockOnceQueue.shift() ?? null) : mockImpl;
    if (activeMock !== null) {
      return {
        output: await resolveMock(activeMock, input),
        model: 'mock',
        usage: { inputTokens: 0, outputTokens: 0 },
        traceId,
        latencyMs: 0,
        attempts: 0,
        confidence: {},
      };
    }

    const start = nowMs();
    const decideWithSdk = requireSdkDecide();
    const state = config.state(input);
    const tracedInput = { state: withoutFileData(state), questions: config.questions };

    const {
      result,
      model: usedModel,
      attempts,
    } = await withRetry({
      fn: async (currentModelId) => {
        const traceContext = {
          traceId,
          model: currentModelId,
          feature: featureId,
          userId: options?.userId,
          sessionId: options?.sessionId,
          properties: options?.properties,
          kind: 'decision' as const,
          input: tracedInput,
        };

        const operation = async () => {
          const decided = await decideWithSdk({
            model: decisionModel({ modelId: currentModelId }),
            state,
            questions: config.questions,
            maxRetries: 0,
            abortSignal: options?.abortSignal,
            ...context.trace?.generateOptions?.(traceContext),
          });

          return {
            output: decided.answers as DecisionAnswers<TQuestions>,
            usage: {
              inputTokens: decided.usage.inputTokens ?? 0,
              outputTokens: decided.usage.outputTokens ?? 0,
            },
            providerMetadata: decided.providerMetadata,
            cost: readCost(decided.providerMetadata),
          };
        };

        return context.trace?.run ? context.trace.run(traceContext, operation) : operation();
      },
      primaryModel: config.model,
      retries,
      fallback,
      abortSignal: options?.abortSignal,
    });

    const output = config.transform
      ? await config.transform(result.output, input)
      : (result.output as TOutput);
    const cost = readCost(result.providerMetadata);

    return {
      output,
      model: usedModel,
      usage: result.usage,
      ...(cost !== undefined && { cost }),
      traceId,
      latencyMs: nowMs() - start,
      attempts,
      confidence: readConfidence(result.providerMetadata),
      ...(result.providerMetadata && { providerMetadata: result.providerMetadata }),
    };
  };

  const decide = async (input: TInput, options?: CallOptions): Promise<TOutput> =>
    (await run(input, options)).output;

  decide.detailed = run;

  (decide as AiDecide<TInput, TOutput>).mock = (impl) => {
    mockImpl = impl;
  };
  (decide as AiDecide<TInput, TOutput>).mockOnce = (impl) => {
    mockOnceQueue.push(impl);
  };
  (decide as AiDecide<TInput, TOutput>).unmock = () => {
    mockImpl = null;
    mockOnceQueue.length = 0;
  };
  Object.defineProperty(decide, 'isMocked', {
    get: () => mockImpl !== null || mockOnceQueue.length > 0,
    enumerable: true,
  });

  return decide as AiDecide<TInput, TOutput>;
}
