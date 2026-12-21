import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pnpm, run } from './process';

type PackResult = Array<{ filename: string }>;

const root = resolve(import.meta.dirname, '..');
/** Pass a spec such as `funcai@2.0.2` to test the package npm serves instead of this checkout. */
const publishedSpec = process.argv[2];

function parsePackResult(output: string): PackResult {
  const jsonStart = output.indexOf('[');
  const jsonEnd = output.lastIndexOf(']');

  if (jsonStart === -1 || jsonEnd === -1 || jsonEnd < jsonStart) {
    throw new Error(`Unable to parse npm pack output:\n${output.trim()}`);
  }

  return JSON.parse(output.slice(jsonStart, jsonEnd + 1)) as PackResult;
}

function packCheckout(): string {
  const output = run('npm', ['pack', '--json', '--ignore-scripts'], {
    cwd: root,
    encoding: 'utf-8',
    stdio: 'pipe',
  });
  const [{ filename }] = parsePackResult(String(output));
  return join(root, filename);
}

const packageSpec = publishedSpec ?? packCheckout();

// pnpm hands the repo's release-age rule to child installs, which would refuse a version published minutes ago.
const consumerInstall = ['--ignore-scripts', '--config.minimum-release-age=0'];

function smokeConsumer(label: string, zodSpec: string): void {
  const tempDir = mkdtempSync(join(tmpdir(), `funcai-package-smoke-${label}-`));
  console.log(`\nPackage smoke: ${label} consumer (${zodSpec})`);

  try {
    writeFileSync(join(tempDir, 'package.json'), '{"type":"module","private":true}\n');
    // Only the OpenRouter SDK is installed, so an entry that reaches for another provider fails here.
    pnpm(
      [
        'add',
        packageSpec,
        'ai',
        '@openrouter/ai-sdk-provider',
        zodSpec,
        'typescript',
        '@types/node',
        ...consumerInstall,
      ],
      {
        cwd: tempDir,
        stdio: 'pipe',
      },
    );

    writeFileSync(
      join(tempDir, 'esm.mjs'),
      `import { createAiFn, pdf, text } from 'funcai';
import { openrouter } from 'funcai/providers/openrouter';
import { langfuse } from 'funcai/trace/langfuse';
import { validateExamples } from 'funcai/test';

console.log(typeof createAiFn, typeof openrouter, text('x').type, pdf('x').mediaType, typeof langfuse, typeof validateExamples);
`,
    );

    writeFileSync(
      join(tempDir, 'cjs.cjs'),
      `const { createAiFn, text } = require('funcai');
const { openrouter } = require('funcai/providers/openrouter');
const { langfuse } = require('funcai/trace/langfuse');

console.log(typeof createAiFn, typeof openrouter, text('x').type, typeof langfuse);
`,
    );

    writeFileSync(
      join(tempDir, 'types.ts'),
      `import { createAiFn, definePrompt, text, type Example } from 'funcai';
import type { Provider } from 'funcai';
import { openrouter } from 'funcai/providers/openrouter';
import { langfuse } from 'funcai/trace/langfuse';
import { z } from 'zod';

const schema = z.object({ label: z.string() });
type Output = z.infer<typeof schema>;

const example: Example<Output> = {
  input: 'hello',
  output: { label: 'greeting' },
};

const prompt = definePrompt({
  id: 'compat',
  model: 'google/gemini-3.1-flash-lite',
  system: 'Return a label.',
});

const provider: Provider = openrouter({ apiKey: 'test-key' });
const ai = createAiFn({ provider, trace: langfuse({ metadata: { packageSmoke: true } }) });
const fn = ai.fn({
  prompt,
  schema,
  examples: [example],
  input: (value: string) => text(value).text,
});

const result: Promise<Output> = fn('hello');
void result;
`,
    );

    writeFileSync(
      join(tempDir, 'tsconfig.json'),
      JSON.stringify(
        {
          compilerOptions: {
            target: 'ES2022',
            module: 'NodeNext',
            moduleResolution: 'NodeNext',
            strict: true,
            types: ['node'],
            skipLibCheck: true,
            noEmit: true,
          },
          include: ['types.ts'],
        },
        null,
        2,
      ),
    );

    run(process.execPath, ['esm.mjs'], { cwd: tempDir, stdio: 'inherit' });
    run(process.execPath, ['cjs.cjs'], { cwd: tempDir, stdio: 'inherit' });
    pnpm(['exec', 'tsc', '--noEmit'], { cwd: tempDir, stdio: 'inherit' });
    run(
      process.execPath,
      [
        'node_modules/funcai/dist/bin/funcai.js',
        'models',
        'validate',
        'google/gemini-3.1-flash-lite',
        '--provider',
        'openrouter',
      ],
      { cwd: tempDir, stdio: 'inherit' },
    );
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

/** Installs the README's Langfuse packages and checks that a call's trace reaches a local collector. */
function smokeTracing(): void {
  const tempDir = mkdtempSync(join(tmpdir(), 'funcai-package-smoke-tracing-'));
  console.log('\nPackage smoke: Langfuse trace delivery');

  try {
    writeFileSync(join(tempDir, 'package.json'), '{"type":"module","private":true}\n');
    pnpm(
      [
        'add',
        packageSpec,
        'ai',
        'zod',
        '@langfuse/tracing',
        '@langfuse/otel',
        '@langfuse/vercel-ai-sdk',
        '@opentelemetry/sdk-node@0.223.x',
        ...consumerInstall,
      ],
      { cwd: tempDir, stdio: 'pipe' },
    );

    writeFileSync(
      join(tempDir, 'trace.mjs'),
      `import { createServer } from 'node:http';
import { MockLanguageModelV4 } from 'ai/test';
import { createAiFn, createProvider } from 'funcai';
import { langfuse, startLangfuseTelemetry } from 'funcai/trace/langfuse';
import { z } from 'zod';

const received = [];
const collector = createServer((request, response) => {
  received.push(request.url);
  request.resume();
  request.on('end', () => response.writeHead(200, { 'content-type': 'application/json' }).end('{}'));
});
await new Promise((ready) => collector.listen(0, '127.0.0.1', ready));

process.env.LANGFUSE_BASE_URL = 'http://127.0.0.1:' + collector.address().port;
process.env.LANGFUSE_PUBLIC_KEY = 'pk-lf-smoke';
process.env.LANGFUSE_SECRET_KEY = 'sk-lf-smoke';

const model = new MockLanguageModelV4({
  doGenerate: async () => ({
    content: [{ type: 'text', text: '{"ok":true}' }],
    finishReason: { unified: 'stop', raw: 'stop' },
    usage: { inputTokens: { total: 1 }, outputTokens: { total: 1 } },
    warnings: [],
  }),
});

const telemetry = startLangfuseTelemetry();
const ai = createAiFn({ provider: createProvider(() => model), trace: langfuse() });
const probe = ai.fn({
  id: 'smoke',
  model: 'mock',
  system: 'Answer.',
  schema: z.object({ ok: z.boolean() }),
  input: (value) => value,
});

const output = await probe('hello');
await telemetry.shutdown();
collector.closeAllConnections();
collector.close();

if (!output.ok || !received.some((url) => url.endsWith('/v1/traces'))) {
  throw new Error('No trace reached the collector. Requests: ' + JSON.stringify(received));
}
console.log('trace delivered');
`,
    );

    run(process.execPath, ['trace.mjs'], { cwd: tempDir, stdio: 'inherit', timeout: 60_000 });
  } finally {
    rmSync(tempDir, { recursive: true, force: true });
  }
}

try {
  smokeConsumer('latest-zod', 'zod@latest');
  smokeConsumer('zod3-peer-floor', 'zod@3.25.76');
  smokeTracing();
} finally {
  if (!publishedSpec) rmSync(packageSpec, { force: true });
}
