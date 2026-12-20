import {
  composeTextState,
  fromWireAnswers,
  postSystemOne,
  toDecidedImage,
  toWireQuestions,
} from '@/decide/system-one';
import type { DecisionModel } from '@/decide/types';

/** Cloudflare's Clef decision models on Workers AI. */
export type CloudflareDecisionModelId =
  | '@cf/cloudflare/clef'
  | '@cf/cloudflare/clef-2'
  | '@cf/cloudflare/clef-flash'
  | '@cf/cloudflare/clef-omni'
  | (string & {});

type ClefDecisionConfig = {
  accountId: string;
  /** Auth headers for the Cloudflare REST API: a Bearer token, or email plus global key. */
  headers: Record<string, string>;
  fetch?: typeof globalThis.fetch;
};

function readErrorMessage(json: unknown): string | undefined {
  const [first] = (json as { errors?: Array<{ message?: unknown }> } | undefined)?.errors ?? [];
  return typeof first?.message === 'string' ? first.message : undefined;
}

/** Clef runs on the Workers AI REST API, wraps answers in `result` and rounds to four decimals. */
export function clefDecisionModel(modelId: string, config: ClefDecisionConfig): DecisionModel {
  const url = `https://api.cloudflare.com/client/v4/accounts/${config.accountId}/ai/run/${modelId}`;
  const modelName = modelId.split('/').at(-1) ?? modelId;

  return {
    specificationVersion: 'v4',
    provider: 'cloudflare.decision',
    modelId,
    supportedQuestionTypes: ['choice', 'score', 'boolean'],

    doDecide: async ({ state, questions, headers, abortSignal }) => {
      const images = state.flatMap((part) => (part.type === 'file' ? [toDecidedImage(part)] : []));

      const { response, responseHeaders, rawBody } = await postSystemOne({
        url,
        body: {
          model: modelName,
          state: composeTextState(state),
          questions: toWireQuestions(questions),
          ...(images.length > 0 && {
            images: images.map(({ mediaType, base64 }) => ({ content_type: mediaType, base64 })),
          }),
        },
        headers: { ...config.headers, ...headers },
        abortSignal,
        fetch: config.fetch,
        unwrap: (json) => (json as { result?: unknown } | undefined)?.result,
        errorMessage: readErrorMessage,
      });

      const { answers, confidence, legend } = fromWireAnswers(response.answers);

      return {
        answers,
        usage: {
          inputTokens: response.usage?.input_tokens ?? undefined,
          outputTokens: response.usage?.output_tokens ?? undefined,
        },
        rounding: { probabilityDecimals: 4, scoreDecimals: 4 },
        warnings: [],
        providerMetadata: { cloudflare: { confidence, legend } },
        response: {
          modelId: response.model ?? modelId,
          headers: responseHeaders,
          body: rawBody,
        },
      };
    },
  };
}
