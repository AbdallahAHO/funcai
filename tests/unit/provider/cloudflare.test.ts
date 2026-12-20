import { generateText, Output } from 'ai';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  CLOUDFLARE_MODEL_IDS,
  CLOUDFLARE_MODELS,
  CLOUDFLARE_MULTIMODAL_IMAGE_MODELS,
  cloudflareAiGateway,
  toCloudflareGatewayModelId,
} from '@/provider/cloudflare';

function jsonResponse(body: unknown): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      'cf-aig-step': '0',
    },
  });
}

describe('cloudflareAiGateway', () => {
  const originalEnv = {
    CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID,
    CLOUDFLARE_AI_GATEWAY_ID: process.env.CLOUDFLARE_AI_GATEWAY_ID,
    CLOUDFLARE_AI_GATEWAY_NAME: process.env.CLOUDFLARE_AI_GATEWAY_NAME,
    CLOUDFLARE_AI_GATEWAY_API_KEY: process.env.CLOUDFLARE_AI_GATEWAY_API_KEY,
    CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN,
    CLOUDFLARE_AUTH_TOKEN: process.env.CLOUDFLARE_AUTH_TOKEN,
    CLOUDFLARE_EMAIL: process.env.CLOUDFLARE_EMAIL,
    CLOUDFLARE_API_EMAIL: process.env.CLOUDFLARE_API_EMAIL,
    CLOUDFLARE_GLOBAL_API_KEY: process.env.CLOUDFLARE_GLOBAL_API_KEY,
    CLOUDFLARE_API_KEY: process.env.CLOUDFLARE_API_KEY,
  };

  afterEach(() => {
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    vi.unstubAllGlobals();
  });

  it('throws lazily when required config is missing', () => {
    delete process.env.CLOUDFLARE_ACCOUNT_ID;
    delete process.env.CLOUDFLARE_AI_GATEWAY_API_KEY;
    delete process.env.CLOUDFLARE_API_TOKEN;
    delete process.env.CLOUDFLARE_AUTH_TOKEN;
    delete process.env.CLOUDFLARE_EMAIL;
    delete process.env.CLOUDFLARE_API_EMAIL;
    delete process.env.CLOUDFLARE_GLOBAL_API_KEY;
    delete process.env.CLOUDFLARE_API_KEY;

    const provider = cloudflareAiGateway();

    expect(() => provider.model({ modelId: '@cf/zai-org/glm-4.7-flash' })).toThrow(
      'CLOUDFLARE_ACCOUNT_ID is required',
    );
  });

  it('normalizes Workers AI model IDs for the Gateway Unified API', () => {
    expect(toCloudflareGatewayModelId('@cf/zai-org/glm-4.7-flash')).toBe(
      'workers-ai/@cf/zai-org/glm-4.7-flash',
    );
    expect(toCloudflareGatewayModelId('@hf/nousresearch/hermes-2-pro-mistral-7b')).toBe(
      'workers-ai/@hf/nousresearch/hermes-2-pro-mistral-7b',
    );
    expect(toCloudflareGatewayModelId('workers-ai/@cf/zai-org/glm-4.7-flash')).toBe(
      'workers-ai/@cf/zai-org/glm-4.7-flash',
    );
  });

  it('routes structured object generation through Cloudflare AI Gateway', async () => {
    const calls: Array<{ url: string; body: unknown; headers: Headers }> = [];
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({
        url: input.toString(),
        body: JSON.parse(String(init?.body)),
        headers: new Headers(init?.headers),
      });

      return jsonResponse({
        id: 'chatcmpl-test',
        object: 'chat.completion',
        created: 0,
        model: 'workers-ai/@cf/zai-org/glm-4.7-flash',
        choices: [
          {
            index: 0,
            message: { role: 'assistant', content: '{"status":"ok"}' },
            finish_reason: 'stop',
          },
        ],
        usage: {
          prompt_tokens: 10,
          completion_tokens: 4,
          total_tokens: 14,
        },
      });
    });
    vi.stubGlobal('fetch', fetch);

    const provider = cloudflareAiGateway({
      accountId: 'account-test',
      gatewayId: 'production',
      apiKey: 'cf-aig-test',
    });

    const result = await generateText({
      model: provider.model({ modelId: '@cf/zai-org/glm-4.7-flash' }),
      prompt: 'ping',
      output: Output.object({ schema: z.object({ status: z.string() }) }),
    });

    expect(result.output).toEqual({ status: 'ok' });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.url).toBe(
      'https://gateway.ai.cloudflare.com/v1/account-test/production/compat/chat/completions',
    );
    expect(calls[0]?.headers.get('authorization')).toBe('Bearer cf-aig-test');
    expect(calls[0]?.headers.get('cf-aig-authorization')).toBe('Bearer cf-aig-test');

    const body = calls[0]?.body as Record<string, unknown>;
    expect(body.model).toBe('workers-ai/@cf/zai-org/glm-4.7-flash');
    expect(body.response_format).toBeDefined();
  });

  it('normalizes Gateway responses that return object content directly', async () => {
    const fetch = vi.fn(async () =>
      jsonResponse({
        id: 'chatcmpl-test',
        object: 'chat.completion',
        created: 0,
        model: 'workers-ai/@cf/meta/llama-4-scout-17b-16e-instruct',
        choices: [
          {
            index: 0,
            message: {
              role: 'assistant',
              content: {
                documentType: 'recipe_card',
                needsHumanReview: false,
              },
            },
            finish_reason: 'stop',
          },
        ],
        usage: {
          prompt_tokens: 10,
          completion_tokens: 8,
          total_tokens: 18,
        },
      }),
    );
    vi.stubGlobal('fetch', fetch);

    const provider = cloudflareAiGateway({
      accountId: 'account-test',
      gatewayId: 'production',
      email: 'user@example.com',
      globalApiKey: 'global-key-test',
    });

    const result = await generateText({
      model: provider.model({ modelId: '@cf/meta/llama-4-scout-17b-16e-instruct' }),
      prompt: 'read the archive card',
      output: Output.object({
        schema: z.object({
          documentType: z.string(),
          needsHumanReview: z.boolean(),
        }),
      }),
    });

    expect(result.output).toEqual({
      documentType: 'recipe_card',
      needsHumanReview: false,
    });
  });

  it('uses env defaults and Gateway request options', async () => {
    process.env.CLOUDFLARE_ACCOUNT_ID = 'env-account';
    process.env.CLOUDFLARE_AI_GATEWAY_ID = 'env-gateway';
    process.env.CLOUDFLARE_AI_GATEWAY_API_KEY = '';
    process.env.CLOUDFLARE_API_TOKEN = 'env-token';

    const calls: Array<{ url: string; headers: Headers }> = [];
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({
        url: input.toString(),
        headers: new Headers(init?.headers),
      });

      return jsonResponse({
        id: 'chatcmpl-test',
        object: 'chat.completion',
        created: 0,
        model: 'workers-ai/@cf/zai-org/glm-4.7-flash',
        choices: [
          {
            index: 0,
            message: { role: 'assistant', content: '{"status":"ok"}' },
            finish_reason: 'stop',
          },
        ],
        usage: {
          prompt_tokens: 10,
          completion_tokens: 4,
          total_tokens: 14,
        },
      });
    });
    vi.stubGlobal('fetch', fetch);

    const provider = cloudflareAiGateway({
      gatewayOptions: {
        skipCache: true,
        cacheTtl: 3600,
        metadata: { feature: 'unit-test' },
        requestTimeoutMs: 5000,
        retries: { maxAttempts: 3, retryDelayMs: 100, backoff: 'exponential' },
      },
    });

    await generateText({
      model: provider.model({ modelId: '@cf/zai-org/glm-4.7-flash' }),
      prompt: 'ping',
      output: Output.object({ schema: z.object({ status: z.string() }) }),
    });

    expect(calls[0]?.url).toBe(
      'https://gateway.ai.cloudflare.com/v1/env-account/env-gateway/compat/chat/completions',
    );
    expect(calls[0]?.headers.get('authorization')).toBe('Bearer env-token');
    expect(calls[0]?.headers.get('cf-aig-authorization')).toBe('Bearer env-token');
    expect(calls[0]?.headers.get('cf-aig-skip-cache')).toBe('true');
    expect(calls[0]?.headers.get('cf-aig-cache-ttl')).toBe('3600');
    expect(calls[0]?.headers.get('cf-aig-metadata')).toBe('{"feature":"unit-test"}');
    expect(calls[0]?.headers.get('cf-aig-request-timeout')).toBe('5000');
    expect(calls[0]?.headers.get('cf-aig-max-attempts')).toBe('3');
    expect(calls[0]?.headers.get('cf-aig-retry-delay')).toBe('100');
    expect(calls[0]?.headers.get('cf-aig-backoff')).toBe('exponential');
  });

  it('supports Cloudflare Global API Key auth for Gateway runtime requests', async () => {
    const calls: Array<{ url: string; headers: Headers }> = [];
    const fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
      calls.push({
        url: input.toString(),
        headers: new Headers(init?.headers),
      });

      return jsonResponse({
        id: 'chatcmpl-test',
        object: 'chat.completion',
        created: 0,
        model: 'workers-ai/@cf/zai-org/glm-4.7-flash',
        choices: [
          {
            index: 0,
            message: { role: 'assistant', content: '{"status":"ok"}' },
            finish_reason: 'stop',
          },
        ],
        usage: {
          prompt_tokens: 10,
          completion_tokens: 4,
          total_tokens: 14,
        },
      });
    });
    vi.stubGlobal('fetch', fetch);

    const provider = cloudflareAiGateway({
      accountId: 'account-test',
      gatewayId: 'production',
      email: 'user@example.com',
      globalApiKey: 'global-key-test',
    });

    await generateText({
      model: provider.model({ modelId: '@cf/zai-org/glm-4.7-flash' }),
      prompt: 'ping',
      output: Output.object({ schema: z.object({ status: z.string() }) }),
    });

    expect(calls[0]?.url).toBe(
      'https://gateway.ai.cloudflare.com/v1/account-test/production/compat/chat/completions',
    );
    expect(calls[0]?.headers.get('x-auth-email')).toBe('user@example.com');
    expect(calls[0]?.headers.get('x-auth-key')).toBe('global-key-test');
    expect(calls[0]?.headers.get('authorization')).toBeNull();
    expect(calls[0]?.headers.get('cf-aig-authorization')).toBeNull();
  });

  describe('through a Workers AI Gateway binding', () => {
    type BindingEntry = {
      provider: string;
      endpoint: string;
      headers: Record<string, string>;
      query: Record<string, unknown>;
    };

    function createBinding(content: unknown) {
      const run = vi.fn(async (_entries: unknown, _options?: { signal?: AbortSignal }) =>
        jsonResponse({
          id: 'chatcmpl-test',
          object: 'chat.completion',
          created: 0,
          model: 'workers-ai/@cf/zai-org/glm-4.7-flash',
          choices: [{ index: 0, message: { role: 'assistant', content }, finish_reason: 'stop' }],
          usage: { prompt_tokens: 10, completion_tokens: 4, total_tokens: 14 },
        }),
      );
      const firstEntry = () => (run.mock.calls[0]?.[0] as BindingEntry[] | undefined)?.[0];

      return { run, firstEntry };
    }

    it('needs no account or API token', async () => {
      delete process.env.CLOUDFLARE_ACCOUNT_ID;
      delete process.env.CLOUDFLARE_AI_GATEWAY_API_KEY;
      delete process.env.CLOUDFLARE_API_TOKEN;
      delete process.env.CLOUDFLARE_AUTH_TOKEN;
      delete process.env.CLOUDFLARE_EMAIL;
      delete process.env.CLOUDFLARE_API_EMAIL;
      delete process.env.CLOUDFLARE_GLOBAL_API_KEY;
      delete process.env.CLOUDFLARE_API_KEY;
      const globalFetch = vi.fn();
      vi.stubGlobal('fetch', globalFetch);

      const binding = createBinding('{"status":"ok"}');
      const provider = cloudflareAiGateway({ binding });

      const result = await generateText({
        model: provider.model({ modelId: '@cf/zai-org/glm-4.7-flash' }),
        prompt: 'ping',
        output: Output.object({ schema: z.object({ status: z.string() }) }),
      });

      expect(result.output).toEqual({ status: 'ok' });
      expect(binding.run).toHaveBeenCalledOnce();
      expect(globalFetch).not.toHaveBeenCalled();
      expect(binding.run.mock.calls[0]?.[1]?.signal).toBeUndefined();
      expect(binding.firstEntry()?.provider).toBe('compat');
      expect(binding.firstEntry()?.endpoint).toBe('chat/completions');
      expect(binding.firstEntry()?.query.model).toBe('workers-ai/@cf/zai-org/glm-4.7-flash');
      expect(binding.firstEntry()?.query.response_format).toBeDefined();
      expect(binding.firstEntry()?.headers.authorization).toBeUndefined();
    });

    it('normalizes responses that return object content directly', async () => {
      const binding = createBinding({ status: 'ok' });
      const provider = cloudflareAiGateway({ binding });

      const result = await generateText({
        model: provider.model({ modelId: '@cf/zai-org/glm-4.7-flash' }),
        prompt: 'ping',
        output: Output.object({ schema: z.object({ status: z.string() }) }),
      });

      expect(result.output).toEqual({ status: 'ok' });
    });

    it('sends Gateway options, custom headers, query params and the provider key', async () => {
      const binding = createBinding('{"status":"ok"}');
      const provider = cloudflareAiGateway({
        binding,
        providerApiKey: 'upstream-key',
        headers: { 'x-team': 'search', 'cf-aig-cache-ttl': '1' },
        queryParams: { source: 'funcai' },
        gatewayOptions: {
          cacheKey: 'ticket-42',
          cacheTtl: 3600,
          collectLog: false,
          eventId: 'evt-1',
          byokAlias: 'secondary',
          zdr: true,
          metadata: { feature: 'unit-test', tokens: 12n },
          retries: { maxAttempts: 2 },
        },
      });

      await generateText({
        model: provider.model({ modelId: '@cf/zai-org/glm-4.7-flash' }),
        prompt: 'ping',
        output: Output.object({ schema: z.object({ status: z.string() }) }),
      });

      expect(binding.firstEntry()?.endpoint).toBe('chat/completions?source=funcai');
      expect(binding.firstEntry()?.headers).toMatchObject({
        authorization: 'Bearer upstream-key',
        'x-team': 'search',
        'cf-aig-cache-key': 'ticket-42',
        'cf-aig-cache-ttl': '3600',
        'cf-aig-collect-log': 'false',
        'cf-aig-event-id': 'evt-1',
        'cf-aig-byok-alias': 'secondary',
        'cf-aig-zdr': 'true',
        'cf-aig-metadata': '{"feature":"unit-test","tokens":"12"}',
        'cf-aig-max-attempts': '2',
      });
      expect(binding.firstEntry()?.headers['cf-aig-skip-cache']).toBeUndefined();
      expect(binding.firstEntry()?.headers['cf-aig-retry-delay']).toBeUndefined();
    });

    it('forwards the abort signal to the binding', async () => {
      const binding = createBinding('{"status":"ok"}');
      const provider = cloudflareAiGateway({ binding });
      const controller = new AbortController();

      await generateText({
        model: provider.model({ modelId: '@cf/zai-org/glm-4.7-flash' }),
        prompt: 'ping',
        output: Output.object({ schema: z.object({ status: z.string() }) }),
        abortSignal: controller.signal,
      });

      expect(binding.run.mock.calls[0]?.[1]?.signal).toBeInstanceOf(AbortSignal);
    });

    it('reports a Gateway error response with its status code', async () => {
      const binding = {
        run: vi.fn(
          async () =>
            new Response(
              JSON.stringify({ success: false, error: [{ code: 2009, message: 'Unauthorized' }] }),
              { status: 401, headers: { 'Content-Type': 'application/json' } },
            ),
        ),
      };
      const provider = cloudflareAiGateway({ binding });

      await expect(
        generateText({
          model: provider.model({ modelId: '@cf/zai-org/glm-4.7-flash' }),
          prompt: 'ping',
          output: Output.object({ schema: z.object({ status: z.string() }) }),
          maxRetries: 0,
        }),
      ).rejects.toMatchObject({ statusCode: 401 });
    });
  });
});

describe('Cloudflare model registry', () => {
  it('only includes explicit structured-output model entries', () => {
    expect(CLOUDFLARE_MODEL_IDS.length).toBeGreaterThan(0);

    for (const modelId of CLOUDFLARE_MODEL_IDS) {
      expect(modelId.startsWith('@')).toBe(true);
      expect(CLOUDFLARE_MODELS[modelId].capabilities.structuredOutput).toBe(true);
    }

    expect('@cf/baai/bge-base-en-v1.5' in CLOUDFLARE_MODELS).toBe(false);
    expect('@cf/openai/whisper' in CLOUDFLARE_MODELS).toBe(false);
    expect('@cf/meta/llama-3.1-70b-instruct' in CLOUDFLARE_MODELS).toBe(false);
  });

  it('includes explicit JSON Mode supported models without allowing stale docs entries', () => {
    expect(CLOUDFLARE_MODELS['@cf/meta/llama-3.3-70b-instruct-fp8-fast']).toMatchObject({
      structuredOutputSource: 'json-mode',
      capabilities: { structuredOutput: true },
    });
    expect('@hf/thebloke/deepseek-coder-6.7b-instruct-awq' in CLOUDFLARE_MODELS).toBe(false);
  });

  it('marks multimodal models without allowing non-structured models', () => {
    expect(CLOUDFLARE_MULTIMODAL_IMAGE_MODELS).toContain('@cf/meta/llama-4-scout-17b-16e-instruct');

    for (const modelId of CLOUDFLARE_MULTIMODAL_IMAGE_MODELS) {
      expect(CLOUDFLARE_MODELS[modelId].modalities).toContain('image');
      expect(CLOUDFLARE_MODELS[modelId].capabilities.structuredOutput).toBe(true);
    }
  });
});
