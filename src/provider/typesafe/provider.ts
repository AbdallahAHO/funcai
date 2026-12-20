import { createTypeSafeAi } from '@ai-sdk/typesafe-ai';
import type { DecisionProvider } from '@/decide/types';

/** TypeSafe's Jev decision models. `jev-latest` follows the newest stable release. */
export type TypeSafeDecisionModelId =
  'jev-latest' | 'jev-preview' | 'jev-1.16.0' | 'jev-1.14.0' | 'jev-1.13.0' | (string & {});

export type TypeSafeConfig = {
  /** TypeSafe API key. Defaults to TYPESAFE_AI_API_KEY. */
  apiKey?: string;
  baseURL?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
};

/**
 * TypeSafe provider for `ai.decide`. It serves decision models only, so pass it
 * as `decisionProvider` next to the provider your `ai.fn` calls use.
 *
 * @example
 * ```ts
 * const ai = createAiFn({ provider: openrouter(), decisionProvider: typesafe() });
 * ```
 */
export function typesafe(config: TypeSafeConfig = {}): DecisionProvider<TypeSafeDecisionModelId> {
  const provider = createTypeSafeAi({
    ...(config.apiKey && { apiKey: config.apiKey }),
    ...(config.baseURL && { baseURL: config.baseURL }),
    ...(config.headers && { headers: config.headers }),
    ...(config.fetch && { fetch: config.fetch }),
  });

  return {
    id: 'typesafe',
    decisionModel: ({ modelId }) => provider.decisionModel(modelId),
  };
}
