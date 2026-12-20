import type { LangfuseMediaParams } from '@langfuse/client';
import type { z } from 'zod';
import type { CallOptions } from '@/core/types';
import type { OpenRouterDecisionModelId, OpenRouterModelId } from '@/provider/openrouter';
import type { EvalAi } from './ai';

/** 1 smoke, 2 daily, 3 heavy, 4 frontier. A guess when written; the baseline run corrects it. */
export type Tier = 1 | 2 | 3 | 4;

export type Role = 'workhorse' | 'decision';

export type Models = { workhorse: OpenRouterModelId; decision: OpenRouterDecisionModelId };

export type EvalCase<TInput, TExpected> = {
  /** Stable within the suite: it becomes the Langfuse dataset item id. */
  id: string;
  tier: Tier;
  input: TInput;
  expected: TExpected;
  tags: string[];
  /** What this case catches that the others do not. */
  why: string;
};

/** One call's output with what it took to get it. */
export type TaskResult<TOutput> = {
  output: TOutput;
  attempts: number;
  latencyMs: number;
  costUsd: number;
};

/** Named pass or fail checks on one output; an output is correct when all pass. */
export type Checks = Record<string, boolean>;

/** A probability the model gave with what was true, for calibration. */
export type Forecast = { probability: number; outcome: boolean };

export type Suite<TInput, TExpected, TOutput> = {
  id: `${'fn' | 'decide' | 'chain'}/${string}`;
  description: string;
  /** The model roles this suite ranks candidates for. */
  roles: Role[];
  inputSchema: z.ZodType<TInput>;
  expectedSchema: z.ZodType<TExpected>;
  cases: EvalCase<TInput, TExpected>[];
  /** Builds the function under test for one pair of models; `call` goes to every funcai call it makes. */
  task: (
    ai: EvalAi,
    models: Models,
  ) => (input: TInput, call: CallOptions) => Promise<TaskResult<TOutput>>;
  check: (output: TOutput, expected: TExpected) => Checks;
  /** A file shown beside the input in Langfuse; the task reads it from disk, not from there. */
  media?: (input: TInput) => {
    field: string;
    bytes: Uint8Array;
    contentType: Extract<LangfuseMediaParams, { contentBytes: unknown }>['contentType'];
  };
  forecasts?: (output: TOutput, expected: TExpected) => Forecast[];
};

// biome-ignore lint/suspicious/noExplicitAny: suites differ in their input, expected and output types
export type AnySuite = Suite<any, any, any>;

export const defineSuite = <TInput, TExpected, TOutput>(
  suite: Suite<TInput, TExpected, TOutput>,
): Suite<TInput, TExpected, TOutput> => suite;
