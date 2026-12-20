import { collectDoctorChecks } from '@/cli/doctor';

describe('doctor CLI helpers', () => {
  const originalEnv = {
    OPENROUTER_API_KEY: process.env.OPENROUTER_API_KEY,
    CLOUDFLARE_ACCOUNT_ID: process.env.CLOUDFLARE_ACCOUNT_ID,
    CLOUDFLARE_API_TOKEN: process.env.CLOUDFLARE_API_TOKEN,
  };

  afterEach(() => {
    for (const [key, value] of Object.entries(originalEnv)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  });

  it('reports provider environment checks', async () => {
    delete process.env.OPENROUTER_API_KEY;

    const checks = await collectDoctorChecks(['--provider', 'openrouter']);

    expect(checks.some((check) => check.label === 'Node.js')).toBe(true);
    expect(checks.find((check) => check.label === 'OpenRouter')?.status).toBe('warn');
  });

  it.each([
    ['22.11.0', 'fail'],
    ['22.12.0', 'ok'],
    ['24.1.0', 'ok'],
  ])('reports Node.js %s as %s', async (version, status) => {
    const original = Object.getOwnPropertyDescriptor(process.versions, 'node');
    Object.defineProperty(process.versions, 'node', { value: version, configurable: true });
    try {
      const checks = await collectDoctorChecks([]);
      expect(checks.find((check) => check.label === 'Node.js')?.status).toBe(status);
    } finally {
      if (original) Object.defineProperty(process.versions, 'node', original);
    }
  });

  it('validates models against the registry', async () => {
    const checks = await collectDoctorChecks([
      '--provider',
      'openrouter',
      '--model',
      'google/gemini-3.1-flash-lite-preview',
    ]);

    expect(checks.find((check) => check.label === 'Model registry')?.status).toBe('ok');
  });
});
