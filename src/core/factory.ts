import type { z } from 'zod';
import { createDecide } from '@/decide/decide';
import type {
  AiDecide,
  DecideConfig,
  DecisionAnswers,
  DecisionProvider,
  DecisionQuestions,
} from '@/decide/types';
import { definePrompt } from '@/prompt/define';
import { injectVariables } from '@/prompt/format';
import { createFn } from './fn';
import type {
  AiFn,
  AiFnInstance,
  CreateAiFnConfig,
  FnConfig,
  ModelIdOf,
  PromptConfig,
  PromptInput,
  Provider,
} from './types';

const DEFAULT_RETRIES = 2;

/** Decision model ids come from `decisionProvider` when set, else from a provider that serves both. */
type DecisionModelIdFor<P, D> =
  D extends DecisionProvider<infer M> ? M : P extends DecisionProvider<infer M> ? M : string;

/**
 * Factory that creates a typed AI function instance bound to a provider and trace config.
 *
 * @example
 * ```ts
 * const ai = createAiFn({
 *   provider: openrouter({ apiKey: "sk-..." }),
 *   trace: posthog("phc_..."),
 *   retries: 2,
 * });
 * ```
 */
export function createAiFn<P extends Provider, D extends DecisionProvider | undefined = undefined>(
  config: CreateAiFnConfig<P, D>,
): AiFnInstance<ModelIdOf<P>, DecisionModelIdFor<P, D>> {
  type TModelId = ModelIdOf<P>;
  type TDecisionModelId = DecisionModelIdFor<P, D>;

  const decisionProvider: Partial<DecisionProvider> = config.decisionProvider ?? config.provider;

  const context = {
    provider: config.provider,
    trace: config.trace,
    defaultRetries: config.retries ?? DEFAULT_RETRIES,
    cache: config.cache,
    cachePolicy: config.cachePolicy,
  };

  return {
    definePrompt: (input: PromptInput<TModelId>): PromptConfig => definePrompt(input),

    fn: <TSchema extends z.ZodType, TInput = string, TOutput = z.infer<TSchema>>(
      fnConfig: FnConfig<TSchema, TInput, TOutput, TModelId>,
    ): AiFn<TInput, TOutput> => createFn(fnConfig, context),

    decide: <
      const TQuestions extends DecisionQuestions,
      TInput = string,
      TOutput = DecisionAnswers<TQuestions>,
    >(
      decideConfig: DecideConfig<TQuestions, TInput, TOutput, TDecisionModelId>,
    ): AiDecide<TInput, TOutput> =>
      createDecide(decideConfig, {
        provider: decisionProvider,
        trace: config.trace,
        defaultRetries: context.defaultRetries,
      }),

    injectVariables,
  };
}
