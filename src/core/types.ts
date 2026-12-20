import type {
  JSONValue,
  LanguageModel,
  ProviderMetadata,
  TelemetryOptions,
  TimeoutConfiguration,
  ToolSet,
} from 'ai';
import type { z } from 'zod';
import type {
  AiDecide,
  DecideConfig,
  DecisionAnswers,
  DecisionProvider,
  DecisionQuestions,
} from '@/decide/types';
import type {
  CacheControl,
  CacheMetadata,
  CachePolicy,
  CacheProvider,
  FnCacheConfig,
} from './cache';

// ---------------------------------------------------------------------------
// Provider
// ---------------------------------------------------------------------------

/** Provider-specific call options, keyed by provider name; values must be JSON-serializable. */
export type ProviderOptions = Record<string, Record<string, JSONValue | undefined>>;

export type Provider<TModelId extends string = string> = {
  id?: string;
  model: (config: { modelId: string }) => LanguageModel;
  buildGenerateOptions?: (config: { reasoning?: ReasoningConfig }) => {
    providerOptions?: ProviderOptions;
  };
  /** Phantom field for model ID type propagation — never set at runtime */
  __modelId?: TModelId;
};

export type ModelIdOf<P> = P extends Provider<infer M> ? M : string;

// ---------------------------------------------------------------------------
// Trace
// ---------------------------------------------------------------------------

export type TraceContext = {
  traceId: string;
  model: string;
  feature: string;
  userId?: string;
  sessionId?: string;
  properties?: Record<string, unknown>;
  /** `decision` for an `ai.decide` call, which has no AI SDK span of its own to carry its model and usage. */
  kind?: 'function' | 'decision';
  /** What the call was asked, for a plugin that has to record it itself. */
  input?: unknown;
};

export type TraceGenerateOptions = {
  telemetry?: TelemetryOptions;
  /** Values exposed to telemetry integrations; include keys via `telemetry.includeRuntimeContext`. */
  runtimeContext?: Record<string, unknown>;
};

export type TracePlugin = {
  /** Receives the provider's `LanguageModelV4` and returns the model `ai.fn` calls. */
  wrap?: (model: LanguageModel, context: TraceContext) => LanguageModel;
  /**
   * Integrations returned in `telemetry.integrations` replace the ones registered with
   * `registerTelemetry` for that call; the built-in plugins append the registered ones themselves.
   */
  generateOptions?: (context: TraceContext) => TraceGenerateOptions;
  run?: <T>(context: TraceContext, operation: () => Promise<T>) => Promise<T>;
};

// ---------------------------------------------------------------------------
// Prompt
// ---------------------------------------------------------------------------

export type PromptConfig = {
  id: string;
  model: string;
  system: string;
  temperature?: number;
  maxTokens?: number;
};

export type PromptInput<TModelId extends string> = {
  id: string;
  model: TModelId;
  system: string;
  temperature?: number;
  maxTokens?: number;
};

// ---------------------------------------------------------------------------
// Content parts (AI SDK compatible)
// ---------------------------------------------------------------------------

export type TextPart = { type: 'text'; text: string };
export type BinaryData = Uint8Array | ArrayBuffer;
export type ImagePart = { type: 'image'; image: string | URL | BinaryData };
export type AudioPart = {
  type: 'audio';
  audio: BinaryData | string;
  /** Full IANA media type such as `audio/mpeg`; needed when it cannot be read from the data. */
  mediaType?: string;
};
export type FilePart = {
  type: 'file';
  data: string | URL | BinaryData;
  mediaType: string;
  filename?: string;
};
export type ContentPart = TextPart | ImagePart | AudioPart | FilePart;

export type Message = {
  role: 'user' | 'assistant';
  content: string | ContentPart[];
};

// ---------------------------------------------------------------------------
// Examples (few-shots)
// ---------------------------------------------------------------------------

export type Example<TOutput> = {
  input: string;
  output: TOutput;
  reasoning?: string;
};

// ---------------------------------------------------------------------------
// Reasoning
// ---------------------------------------------------------------------------

export type ReasoningConfig =
  { effort: 'xhigh' | 'high' | 'medium' | 'low' | 'minimal' | 'none' } | { maxTokens: number };

// ---------------------------------------------------------------------------
// Call options (passed at invocation time)
// ---------------------------------------------------------------------------

export type CallOptions = {
  traceId?: string;
  userId?: string;
  sessionId?: string;
  properties?: Record<string, unknown>;
  cacheControl?: CacheControl;
  /** Cancels the call: the running attempt is aborted and no retry or fallback follows. */
  abortSignal?: AbortSignal;
};

// ---------------------------------------------------------------------------
// Detailed result
// ---------------------------------------------------------------------------

export type DetailedResult<T> = {
  output: T;
  model: string;
  usage: { inputTokens: number; outputTokens: number };
  /** Cost in USD when available from the provider (e.g. OpenRouter) */
  cost?: number;
  traceId: string;
  latencyMs: number;
  attempts: number;
  /** Present when this invocation used an enabled cache policy */
  cache?: CacheMetadata;
  /** Raw provider-specific metadata passed through from the AI SDK */
  providerMetadata?: ProviderMetadata;
};

// ---------------------------------------------------------------------------
// Function config
// ---------------------------------------------------------------------------

export type FnConfig<
  TSchema extends z.ZodType,
  TInput = string,
  TOutput = z.infer<TSchema>,
  TModelId extends string = string,
> = {
  /**
   * Stable feature id used for tracing and cache keys when no prompt config is provided.
   *
   * @example
   * ```ts
   * ai.fn({ id: "classify-ticket", model, system, schema, input })
   * ```
   */
  id?: string;
  schema: TSchema;

  // Prompt: either a PromptConfig or inline
  prompt?: PromptConfig;
  model?: TModelId;
  system?: string;

  // Input → user message
  input: (data: TInput) => string | ContentPart[];

  // Message chain (static or dynamic)
  messages?: Message[] | ((input: TInput) => Message[]);

  // Few-shot examples
  examples?: Example<z.infer<TSchema>>[];

  // Model params (override prompt config)
  temperature?: number;
  maxTokens?: number;

  // Reasoning mode (passed to provider via providerOptions)
  reasoning?: ReasoningConfig;

  // Retry + fallback
  retries?: number;
  fallback?: TModelId[];

  /** Time limit in milliseconds (or `{ totalMs, stepMs }`) applied to each attempt separately. */
  timeout?: TimeoutConfiguration<ToolSet>;

  // Opt-in result caching
  cache?: FnCacheConfig;

  /** Judges an output before it is returned; `false` rejects it and counts as a failed attempt. */
  check?: (output: z.infer<TSchema>, input: TInput) => boolean | Promise<boolean>;

  // Post-processing
  transform?: (output: z.infer<TSchema>, input: TInput) => TOutput | Promise<TOutput>;
};

// ---------------------------------------------------------------------------
// Mock
// ---------------------------------------------------------------------------

export type MockImplementation<TInput, TOutput> =
  TOutput | ((input: TInput) => TOutput | Promise<TOutput>);

// ---------------------------------------------------------------------------
// The callable AI function
// ---------------------------------------------------------------------------

export type AiFn<TInput, TOutput> = {
  (input: TInput, options?: CallOptions): Promise<TOutput>;
  detailed: (input: TInput, options?: CallOptions) => Promise<DetailedResult<TOutput>>;
  mock: (implementation: MockImplementation<TInput, TOutput>) => void;
  mockOnce: (implementation: MockImplementation<TInput, TOutput>) => void;
  unmock: () => void;
  isMocked: boolean;
};

// ---------------------------------------------------------------------------
// Factory config
// ---------------------------------------------------------------------------

export type CreateAiFnConfig<
  P extends Provider,
  D extends DecisionProvider | undefined = undefined,
> = {
  provider: P;
  /** Serves `ai.decide` when the main provider has no decision models, or should not be used for them. */
  decisionProvider?: D;
  trace?: TracePlugin;
  retries?: number;
  cache?: CacheProvider;
  cachePolicy?: CachePolicy;
};

// ---------------------------------------------------------------------------
// Instance
// ---------------------------------------------------------------------------

export type AiFnInstance<TModelId extends string, TDecisionModelId extends string = string> = {
  definePrompt: (config: PromptInput<TModelId>) => PromptConfig;
  decide: <
    const TQuestions extends DecisionQuestions,
    TInput = string,
    TOutput = DecisionAnswers<TQuestions>,
  >(
    config: DecideConfig<TQuestions, TInput, TOutput, TDecisionModelId>,
  ) => AiDecide<TInput, TOutput>;
  fn: <TSchema extends z.ZodType, TInput = string, TOutput = z.infer<TSchema>>(
    config: FnConfig<TSchema, TInput, TOutput, TModelId>,
  ) => AiFn<TInput, TOutput>;
  injectVariables: (template: string, variables: Record<string, string>) => string;
};
