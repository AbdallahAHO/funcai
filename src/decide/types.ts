import type {
  Experimental_DecisionAnswer,
  Experimental_DecisionModel,
  Experimental_DecisionQuestion,
  Experimental_DecisionState,
  Experimental_DecisionStatePart,
} from 'ai';
import type { CallOptions, DetailedResult, MockImplementation } from '@/core/types';

/** A typed judgment to make about the state: `boolean`, `choice`, `score` or `box`. */
export type DecisionQuestion = Experimental_DecisionQuestion;
export type DecisionQuestions = Record<string, DecisionQuestion>;

/** Text, a JSON object, or ordered `text`, `json` and `file` (image) parts. */
export type DecisionState = Experimental_DecisionState;
export type DecisionStatePart = Experimental_DecisionStatePart;

/** One typed answer per question id; a `choice` is narrowed to its criteria keys. */
export type DecisionAnswers<TQuestions extends DecisionQuestions> = {
  [TId in keyof TQuestions]: Experimental_DecisionAnswer<TQuestions[TId]>;
};

export type DecisionModel = Extract<
  Exclude<Experimental_DecisionModel, string>,
  { doDecide: unknown }
>;

export type DecisionProvider<TDecisionModelId extends string = string> = {
  id?: string;
  decisionModel: (config: { modelId: string }) => DecisionModel;
  /** Phantom field for decision model ID type propagation — never set at runtime */
  __decisionModelId?: TDecisionModelId;
};

export type DecisionModelIdOf<P> = P extends DecisionProvider<infer M> ? M : string;

export type DecideConfig<
  TQuestions extends DecisionQuestions,
  TInput = string,
  TOutput = DecisionAnswers<TQuestions>,
  TModelId extends string = string,
> = {
  /** Stable feature id used for tracing. */
  id?: string;
  model: TModelId;
  questions: TQuestions;

  /** Builds the state every question is asked about. */
  state: (input: TInput) => DecisionState;

  // Retry + fallback
  retries?: number;
  fallback?: TModelId[];

  /** Maps the typed answers to the value the caller receives. */
  transform?: (answers: DecisionAnswers<TQuestions>, input: TInput) => TOutput | Promise<TOutput>;
};

export type DecisionDetailedResult<TOutput> = DetailedResult<TOutput> & {
  /** Provider confidence per question id, when the provider reports one. */
  confidence: Record<string, number>;
};

export type AiDecide<TInput, TOutput> = {
  (input: TInput, options?: CallOptions): Promise<TOutput>;
  detailed: (input: TInput, options?: CallOptions) => Promise<DecisionDetailedResult<TOutput>>;
  mock: (implementation: MockImplementation<TInput, TOutput>) => void;
  mockOnce: (implementation: MockImplementation<TInput, TOutput>) => void;
  unmock: () => void;
  isMocked: boolean;
};
