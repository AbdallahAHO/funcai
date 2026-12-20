import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

const MISSING_MODULE_CODES = new Set(['MODULE_NOT_FOUND', 'ERR_MODULE_NOT_FOUND']);

function isMissingModule(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && MISSING_MODULE_CODES.has(code);
}

/** Loads an optional peer; only a missing module becomes the install hint. */
export function requireOptionalPeer<T>(name: string, installHint: string): T {
  try {
    return require(name) as T;
  } catch (error) {
    if (isMissingModule(error)) throw new Error(installHint, { cause: error });
    throw error;
  }
}
