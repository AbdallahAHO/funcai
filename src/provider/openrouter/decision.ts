import type { JSONValue } from 'ai';
import {
  composeTextState,
  fromWireAnswers,
  postSystemOne,
  type SpecState,
  toDecidedImage,
  toWireQuestions,
} from '@/decide/system-one';
import type { DecisionModel } from '@/decide/types';

/** Decision models served by OpenRouter's `/systemone` endpoint. They are not in its `/models` catalog. */
export type OpenRouterDecisionModelId =
  'typesafe/jev-1.16' | 'typesafe/jev-1.14' | 'google/gemini-decision-2' | (string & {});

type OpenRouterDecisionConfig = {
  apiKey: string;
  baseURL?: string;
  headers?: Record<string, string>;
  fetch?: typeof globalThis.fetch;
};

const DEFAULT_BASE_URL = 'https://openrouter.ai/api/v1';

/** Text and JSON stay a single value; with images the state becomes ordered content parts. */
function toOpenRouterState(state: SpecState): JSONValue {
  if (!state.some((part) => part.type === 'file')) return composeTextState(state);

  return state.map((part) => {
    if (part.type === 'file') {
      const { mediaType, base64 } = toDecidedImage(part);
      return { type: 'image_url', image_url: { url: `data:${mediaType};base64,${base64}` } };
    }
    return { type: 'text', text: part.type === 'text' ? part.text : JSON.stringify(part.value) };
  });
}

function readErrorMessage(json: unknown): string | undefined {
  const error = (json as { error?: { message?: unknown } } | undefined)?.error;
  return typeof error?.message === 'string' ? error.message : undefined;
}

/** Jev answers `box` questions and rounds to two decimals; other models do neither. */
export function openRouterDecisionModel(
  modelId: string,
  config: OpenRouterDecisionConfig,
): DecisionModel {
  const isJev = modelId.startsWith('typesafe/');
  const url = `${config.baseURL ?? DEFAULT_BASE_URL}/systemone`;

  return {
    specificationVersion: 'v4',
    provider: 'openrouter.decision',
    modelId,
    supportedQuestionTypes: isJev
      ? ['choice', 'score', 'boolean', 'box']
      : ['choice', 'score', 'boolean'],

    doDecide: async ({ state, questions, headers, abortSignal }) => {
      const { response, responseHeaders, rawBody } = await postSystemOne({
        url,
        body: {
          model: modelId,
          state: toOpenRouterState(state),
          questions: toWireQuestions(questions),
        },
        headers: { authorization: `Bearer ${config.apiKey}`, ...config.headers, ...headers },
        abortSignal,
        fetch: config.fetch,
        errorMessage: readErrorMessage,
      });

      const { answers, confidence, legend } = fromWireAnswers(response.answers);
      const cost = response.usage?.cost;

      return {
        answers,
        usage: {
          inputTokens: response.usage?.input_tokens ?? undefined,
          outputTokens: response.usage?.output_tokens ?? undefined,
        },
        ...(isJev && { rounding: { probabilityDecimals: 2, scoreDecimals: 2 } }),
        warnings: [],
        providerMetadata: {
          openrouter: {
            confidence,
            legend,
            ...(typeof cost === 'number' && { usage: { cost } }),
          },
        },
        response: {
          modelId: response.model ?? modelId,
          headers: responseHeaders,
          body: rawBody,
        },
      };
    },
  };
}
