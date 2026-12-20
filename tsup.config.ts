import { defineConfig } from 'tsup';

const shared = {
  format: ['esm'],
  target: 'node22',
  splitting: true,
  treeshake: true,
  removeNodeProtocol: false,
  outDir: 'dist',
} as const;

export default defineConfig([
  {
    ...shared,
    entry: {
      index: 'src/index.ts',
      'provider/openrouter': 'src/provider/openrouter/index.ts',
      'provider/cloudflare': 'src/provider/cloudflare/index.ts',
      'provider/typesafe': 'src/provider/typesafe/index.ts',
      'provider/lmstudio': 'src/provider/lmstudio/index.ts',
      'provider/ollama': 'src/provider/ollama/index.ts',
      'trace/langfuse': 'src/trace/langfuse.ts',
      'trace/posthog': 'src/trace/posthog.ts',
      'test/index': 'test/index.ts',
    },
    dts: true,
    clean: true,
  },
  {
    ...shared,
    entry: { 'bin/funcai': 'bin/funcai.ts' },
    dts: false,
  },
]);
