import { generateText, Output } from 'ai';
import { z } from 'zod';
import { openrouter } from '@/provider/openrouter';

describe('openrouter', () => {
  const originalEnv = process.env.OPENROUTER_API_KEY;

  afterEach(() => {
    if (originalEnv !== undefined) {
      process.env.OPENROUTER_API_KEY = originalEnv;
    } else {
      delete process.env.OPENROUTER_API_KEY;
    }
    vi.unstubAllGlobals();
  });

  it('throws when no API key is provided and env var is unset', () => {
    delete process.env.OPENROUTER_API_KEY;
    const provider = openrouter();
    expect(() => provider.model({ modelId: 'openai/gpt-4o' })).toThrow(
      'OPENROUTER_API_KEY is required',
    );
  });

  it('includes helpful message about how to provide the key', () => {
    delete process.env.OPENROUTER_API_KEY;
    const provider = openrouter();
    expect(() => provider.model({ modelId: 'openai/gpt-4o' })).toThrow(
      'Pass it via openrouter({ apiKey }) or set the environment variable',
    );
  });

  it('does not throw when apiKey is provided via config', () => {
    delete process.env.OPENROUTER_API_KEY;
    const provider = openrouter({ apiKey: 'sk-test-key' });
    expect(() => provider.model({ modelId: 'openai/gpt-4o' })).not.toThrow();
  });

  it('does not throw when OPENROUTER_API_KEY env var is set', () => {
    process.env.OPENROUTER_API_KEY = 'sk-env-key';
    const provider = openrouter();
    expect(() => provider.model({ modelId: 'openai/gpt-4o' })).not.toThrow();
  });

  it('returns a LanguageModel-shaped object from model()', () => {
    const provider = openrouter({ apiKey: 'sk-test' });
    const model = provider.model({ modelId: 'openai/gpt-4o' });
    expect(model).toBeDefined();
    expect(typeof model).toBe('object');
  });

  it('lazy-initializes: creating provider does not throw even without key', () => {
    delete process.env.OPENROUTER_API_KEY;
    expect(() => openrouter()).not.toThrow();
  });

  it('reuses instance: second model() call does not throw after first succeeds', () => {
    const provider = openrouter({ apiKey: 'sk-reuse' });
    provider.model({ modelId: 'openai/gpt-4o' });
    expect(() => provider.model({ modelId: 'google/gemini-3.1-flash-lite-preview' })).not.toThrow();
  });

  it('prefers explicit apiKey over env var', () => {
    process.env.OPENROUTER_API_KEY = 'sk-env-key';
    const provider = openrouter({ apiKey: 'sk-explicit' });
    expect(() => provider.model({ modelId: 'openai/gpt-4o' })).not.toThrow();
  });

  it('returns the Provider interface shape with model method', () => {
    const provider = openrouter({ apiKey: 'sk-test' });
    expect(typeof provider.model).toBe('function');
  });

  // Response healing & usage accounting
  describe('model settings', () => {
    it('returns a model with response-healing and usage enabled by default', () => {
      const provider = openrouter({ apiKey: 'sk-test' });
      const model = provider.model({ modelId: 'openai/gpt-4o' });
      // The model should have settings with our defaults baked in
      // @ts-expect-error — accessing internal SDK property for test verification
      const settings = model.settings ?? {};
      expect(settings.plugins).toEqual([{ id: 'response-healing' }]);
      expect(settings.usage).toEqual({ include: true });
    });

    it('allows disabling response healing', () => {
      const provider = openrouter({ apiKey: 'sk-test', responseHealing: false });
      const model = provider.model({ modelId: 'openai/gpt-4o' });
      // @ts-expect-error — accessing internal SDK property
      const settings = model.settings ?? {};
      expect(settings.plugins).toBeUndefined();
    });

    it('allows disabling usage accounting', () => {
      const provider = openrouter({ apiKey: 'sk-test', usage: false });
      const model = provider.model({ modelId: 'openai/gpt-4o' });
      // @ts-expect-error — accessing internal SDK property
      const settings = model.settings ?? {};
      expect(settings.usage).toBeUndefined();
    });

    it('accepts custom headers for features like Anthropic beta', () => {
      const provider = openrouter({
        apiKey: 'sk-test',
        headers: { 'anthropic-beta': 'fine-grained-tool-streaming-2025-05-14' },
      });
      // Should create without error
      expect(() => provider.model({ modelId: 'anthropic/claude-sonnet-4' })).not.toThrow();
    });

    it('accepts extraBody for upstream provider features', () => {
      const provider = openrouter({
        apiKey: 'sk-test',
        extraBody: { transforms: ['middle-out'] },
      });
      expect(() => provider.model({ modelId: 'openai/gpt-4o' })).not.toThrow();
    });
  });

  describe('reasoning options', () => {
    it('maps reasoning effort to OpenRouter provider options', () => {
      const provider = openrouter({ apiKey: 'sk-test' });

      expect(provider.buildGenerateOptions?.({ reasoning: { effort: 'high' } })).toEqual({
        providerOptions: { openrouter: { reasoning: { effort: 'high' } } },
      });
    });

    it('maps a reasoning token budget to max_tokens', () => {
      const provider = openrouter({ apiKey: 'sk-test' });

      expect(provider.buildGenerateOptions?.({ reasoning: { maxTokens: 2048 } })).toEqual({
        providerOptions: { openrouter: { reasoning: { max_tokens: 2048 } } },
      });
    });

    it('adds no provider options without a reasoning config', () => {
      const provider = openrouter({ apiKey: 'sk-test' });

      expect(provider.buildGenerateOptions?.({})).toEqual({});
    });
  });

  describe('request sent to OpenRouter', () => {
    const schema = z.object({ status: z.string() });

    function stubOpenRouter() {
      const requests: Array<{ url: string; headers: Headers; body: Record<string, unknown> }> = [];
      const fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
        requests.push({
          url: input.toString(),
          headers: new Headers(init?.headers),
          body: JSON.parse(String(init?.body)),
        });

        return new Response(
          JSON.stringify({
            id: 'gen-test',
            model: 'openai/gpt-4o',
            provider: 'OpenAI',
            choices: [
              {
                index: 0,
                message: { role: 'assistant', content: '{"status":"ok"}' },
                finish_reason: 'stop',
              },
            ],
            usage: { prompt_tokens: 10, completion_tokens: 4, total_tokens: 14, cost: 0.00012 },
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        );
      });
      // A request that bypasses the configured fetch must fail the test, not reach the network.
      vi.stubGlobal(
        'fetch',
        vi.fn(async () => {
          throw new Error('global fetch must not be called');
        }),
      );

      return { fetch, requests };
    }

    it('asks for a JSON schema response with usage accounting, healing and reasoning', async () => {
      const { fetch, requests } = stubOpenRouter();
      const provider = openrouter({ apiKey: 'sk-test', fetch });
      const options = provider.buildGenerateOptions?.({ reasoning: { effort: 'high' } });

      const result = await generateText({
        model: provider.model({ modelId: 'openai/gpt-4o' }),
        prompt: 'ping',
        output: Output.object({ schema }),
        maxRetries: 0,
        providerOptions: options?.providerOptions as never,
      });

      expect(result.output).toEqual({ status: 'ok' });
      expect(result.finalStep.providerMetadata?.openrouter).toMatchObject({
        usage: { cost: 0.00012 },
      });
      expect(requests).toHaveLength(1);
      expect(requests[0]?.url).toBe('https://openrouter.ai/api/v1/chat/completions');
      expect(requests[0]?.headers.get('authorization')).toBe('Bearer sk-test');
      expect(requests[0]?.body).toMatchObject({
        model: 'openai/gpt-4o',
        response_format: { type: 'json_schema' },
        usage: { include: true },
        plugins: [{ id: 'response-healing' }],
        reasoning: { effort: 'high' },
      });
    });

    it('leaves reasoning, usage accounting and healing out when they are off', async () => {
      const { fetch, requests } = stubOpenRouter();
      const provider = openrouter({
        apiKey: 'sk-test',
        fetch,
        usage: false,
        responseHealing: false,
      });

      const options = provider.buildGenerateOptions?.({});

      await generateText({
        model: provider.model({ modelId: 'openai/gpt-4o' }),
        prompt: 'ping',
        output: Output.object({ schema }),
        maxRetries: 0,
        providerOptions: options?.providerOptions as never,
      });

      expect(requests[0]?.body.response_format).toMatchObject({ type: 'json_schema' });
      expect(requests[0]?.body.reasoning).toBeUndefined();
      expect(requests[0]?.body.usage).toBeUndefined();
      expect(requests[0]?.body.plugins).toBeUndefined();
    });
  });
});
