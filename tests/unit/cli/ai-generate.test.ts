import { describe, expect, it, vi } from 'vitest';
import { generateWithAi } from '@/cli/scaffold/ai-generate';
import { DEFAULTS } from '@/cli/scaffold/types';

// The OpenRouter SDK is an optional peer, so the CLI can run without it installed.
vi.mock('@/provider/openrouter', () => {
  throw Object.assign(
    new Error("Cannot find package '@openrouter/ai-sdk-provider' imported from funcai"),
    { code: 'ERR_MODULE_NOT_FOUND' },
  );
});

describe('generateWithAi without the OpenRouter SDK', () => {
  it('names the package to install instead of failing silently', async () => {
    const result = await generateWithAi({ ...DEFAULTS, name: 'triage-ticket' });

    expect(result).toEqual({
      failure:
        'AI generation needs @openrouter/ai-sdk-provider (pnpm add @openrouter/ai-sdk-provider)',
    });
  });
});
