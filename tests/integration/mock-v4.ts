import { APICallError } from 'ai';
import { MockLanguageModelV4 } from 'ai/test';

type DoGenerate = NonNullable<ConstructorParameters<typeof MockLanguageModelV4>[0]>['doGenerate'];

const usage = {
  inputTokens: { total: 10, noCache: 10, cacheRead: undefined, cacheWrite: undefined },
  outputTokens: { total: 5, text: 5, reasoning: undefined },
};

/** A model reply holding raw text; an empty string means the model produced no content. */
export const textReply = (
  text: string,
  finishReason: 'stop' | 'length' | 'content-filter' = 'stop',
) => ({
  content: text === '' ? [] : [{ type: 'text' as const, text }],
  finishReason: { unified: finishReason, raw: undefined },
  usage,
  warnings: [],
});

export const jsonReply = (json: unknown) => textReply(JSON.stringify(json));

export const apiError = (
  statusCode: number | undefined,
  message: string,
  extra: Partial<ConstructorParameters<typeof APICallError>[0]> = {},
) =>
  new APICallError({
    message,
    url: 'https://provider.test/v1/chat/completions',
    requestBodyValues: {},
    statusCode,
    ...extra,
  });

/** A model that accepts any URL, so tests never trigger the SDK's own downloads. */
export const modelThat = (doGenerate: DoGenerate) =>
  new MockLanguageModelV4({ supportedUrls: { '*/*': [/.*/] }, doGenerate });

/** A model call that never answers and rejects only when its abort signal fires. */
export const hangUntilAborted = ({ abortSignal }: { abortSignal?: AbortSignal }) =>
  new Promise<never>((_resolve, reject) => {
    if (abortSignal?.aborted) return reject(abortSignal.reason);
    abortSignal?.addEventListener('abort', () => reject(abortSignal.reason), { once: true });
  });
