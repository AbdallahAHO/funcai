import { createOpenAICompatible } from '@ai-sdk/openai-compatible';
import type { LanguageModel } from 'ai';
import { FuncaiError } from '@/core/errors';
import type { Provider } from '@/core/types';
import type { DecisionProvider } from '@/decide/types';
import { type CloudflareDecisionModelId, clefDecisionModel } from './decision';
import type { CloudflareModelId } from './models';

export type CloudflareAiGatewayRetries = {
  maxAttempts?: 1 | 2 | 3 | 4 | 5;
  retryDelayMs?: number;
  backoff?: 'constant' | 'linear' | 'exponential';
};

export type CloudflareAiGatewayOptions = {
  cacheKey?: string;
  /** Cache lifetime in seconds. */
  cacheTtl?: number;
  skipCache?: boolean;
  metadata?: Record<string, number | string | boolean | null | bigint>;
  collectLog?: boolean;
  eventId?: string;
  requestTimeoutMs?: number;
  retries?: CloudflareAiGatewayRetries;
  /** Alias of the stored BYOK key to authenticate with. */
  byokAlias?: string;
  /** Per-request Zero Data Retention override (Unified Billing only). */
  zdr?: boolean;
};

/** The object returned by `env.AI.gateway(id)` in a Worker. */
export type CloudflareAiGatewayBinding = {
  run(data: unknown, options?: { signal?: AbortSignal }): Promise<Response>;
};

export type CloudflareAiGatewayConfig = {
  /** Cloudflare account ID. Defaults to CLOUDFLARE_ACCOUNT_ID. */
  accountId?: string;
  /** Cloudflare Workers AI Gateway binding. Prefer this inside Workers. */
  binding?: CloudflareAiGatewayBinding;
  /**
   * AI Gateway name. Defaults to CLOUDFLARE_AI_GATEWAY_ID,
   * CLOUDFLARE_AI_GATEWAY_NAME, then Cloudflare's auto-created "default" gateway.
   */
  gatewayId?: string;
  /**
   * Cloudflare API token for AI Gateway and Workers AI. Defaults to
   * CLOUDFLARE_AI_GATEWAY_API_KEY, CLOUDFLARE_API_TOKEN, then CLOUDFLARE_AUTH_TOKEN.
   */
  apiKey?: string;
  /** Cloudflare account email for Global API Key auth. Defaults to CLOUDFLARE_EMAIL, then CLOUDFLARE_API_EMAIL. */
  email?: string;
  /** Cloudflare Global API Key. Defaults to CLOUDFLARE_GLOBAL_API_KEY, then CLOUDFLARE_API_KEY. */
  globalApiKey?: string;
  /** Optional upstream provider key for Gateway BYOK routes. Workers AI usually does not need this. */
  providerApiKey?: string;
  /** Headers passed to the underlying OpenAI-compatible unified provider. */
  headers?: Record<string, string>;
  /** Query params passed to the underlying OpenAI-compatible unified provider. */
  queryParams?: Record<string, string>;
  /** Per-request AI Gateway controls such as cache, metadata, timeout, and retries. */
  gatewayOptions?: CloudflareAiGatewayOptions;
};

const DEFAULT_GATEWAY_ID = 'default';
const GATEWAY_URL = 'https://gateway.ai.cloudflare.com/v1';
const GATEWAY_COMPAT_URL = `${GATEWAY_URL}/compat`;

type GatewayFetch = typeof globalThis.fetch;

function firstNonEmpty(values: Array<string | undefined>): string | undefined {
  return values.find((value): value is string => typeof value === 'string' && value.length > 0);
}

function readEnv(name: string): string | undefined {
  if (typeof process === 'undefined') return undefined;
  return process.env[name];
}

/** Maps Gateway options to the `cf-aig-*` request headers, leaving unset options out. */
function gatewayOptionHeaders(options?: CloudflareAiGatewayOptions): Record<string, string> {
  if (!options) return {};

  const asText = (value: string | number | boolean | undefined) =>
    value === undefined ? undefined : String(value);
  const headers: Record<string, string | undefined> = {
    'cf-aig-cache-ttl': asText(options.cacheTtl),
    'cf-aig-skip-cache': options.skipCache ? 'true' : undefined,
    'cf-aig-cache-key': options.cacheKey,
    'cf-aig-metadata': options.metadata && serializeMetadata(options.metadata),
    'cf-aig-collect-log': asText(options.collectLog),
    'cf-aig-event-id': options.eventId,
    'cf-aig-request-timeout': asText(options.requestTimeoutMs),
    'cf-aig-byok-alias': options.byokAlias,
    'cf-aig-zdr': asText(options.zdr),
    'cf-aig-max-attempts': asText(options.retries?.maxAttempts),
    'cf-aig-retry-delay': asText(options.retries?.retryDelayMs),
    'cf-aig-backoff': options.retries?.backoff,
  };

  return Object.fromEntries(
    Object.entries(headers).filter((entry): entry is [string, string] => entry[1] !== undefined),
  );
}

function serializeMetadata(metadata: NonNullable<CloudflareAiGatewayOptions['metadata']>): string {
  return JSON.stringify(metadata, (_key, value) =>
    typeof value === 'bigint' ? value.toString() : value,
  );
}

/** Rewrites chat completions whose `message.content` is an object into the JSON text the AI SDK expects. */
async function withObjectContentAsText(response: Response): Promise<Response> {
  const contentType = response.headers.get('content-type');
  if (!contentType?.includes('application/json')) return response;

  const payload = await response
    .clone()
    .json()
    .catch(() => null);
  if (
    !payload ||
    typeof payload !== 'object' ||
    !Array.isArray((payload as { choices?: unknown }).choices)
  ) {
    return response;
  }

  let changed = false;
  const normalized = {
    ...payload,
    choices: (payload as { choices: unknown[] }).choices.map((choice) => {
      if (!choice || typeof choice !== 'object' || !('message' in choice)) return choice;

      const message = (choice as { message?: { content?: unknown } }).message;
      if (!message || typeof message.content !== 'object' || message.content === null)
        return choice;

      changed = true;
      return {
        ...choice,
        message: {
          ...message,
          content: JSON.stringify(message.content),
        },
      };
    }),
  };

  if (!changed) return response;

  const headers = new Headers(response.headers);
  headers.delete('content-encoding');
  headers.delete('content-length');

  return new Response(JSON.stringify(normalized), {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

/** Sends the request through a Workers AI Gateway binding instead of the network. */
function bindingFetch(
  binding: CloudflareAiGatewayBinding,
  gatewayHeaders: Record<string, string>,
): GatewayFetch {
  return (input, init) =>
    binding.run(
      [
        {
          provider: 'compat',
          endpoint: String(input).replace(`${GATEWAY_COMPAT_URL}/`, ''),
          headers: { ...Object.fromEntries(new Headers(init?.headers)), ...gatewayHeaders },
          query: JSON.parse(String(init?.body)),
        },
      ],
      { signal: init?.signal ?? undefined },
    );
}

/** Applies the object-content rewrite to whatever the transport returns. */
function normalizingFetch(transport: GatewayFetch): GatewayFetch {
  return async (input, init) => withObjectContentAsText(await transport(input, init));
}

function readConfig(config?: CloudflareAiGatewayConfig) {
  if (config?.binding) {
    return {
      kind: 'binding' as const,
      binding: config.binding,
    };
  }

  const accountId = firstNonEmpty([config?.accountId, readEnv('CLOUDFLARE_ACCOUNT_ID')]);
  const gatewayId =
    firstNonEmpty([
      config?.gatewayId,
      readEnv('CLOUDFLARE_AI_GATEWAY_ID'),
      readEnv('CLOUDFLARE_AI_GATEWAY_NAME'),
    ]) ?? DEFAULT_GATEWAY_ID;
  const apiKey = firstNonEmpty([
    config?.apiKey,
    readEnv('CLOUDFLARE_AI_GATEWAY_API_KEY'),
    readEnv('CLOUDFLARE_API_TOKEN'),
    readEnv('CLOUDFLARE_AUTH_TOKEN'),
  ]);
  const email = firstNonEmpty([
    config?.email,
    readEnv('CLOUDFLARE_EMAIL'),
    readEnv('CLOUDFLARE_API_EMAIL'),
  ]);
  const globalApiKey = firstNonEmpty([
    config?.globalApiKey,
    readEnv('CLOUDFLARE_GLOBAL_API_KEY'),
    readEnv('CLOUDFLARE_API_KEY'),
  ]);

  if (!accountId) {
    throw new FuncaiError(
      'CLOUDFLARE_ACCOUNT_ID is required. Pass it via cloudflareAiGateway({ accountId }) or set the environment variable.',
      { code: 'FUNCAI_MISSING_API_KEY' },
    );
  }
  const hasGlobalAuth = Boolean(email || globalApiKey);
  if (!apiKey && !hasGlobalAuth) {
    throw new FuncaiError(
      'Cloudflare AI Gateway auth is required. Pass cloudflareAiGateway({ apiKey }) or cloudflareAiGateway({ email, globalApiKey }), or set CLOUDFLARE_API_TOKEN/CLOUDFLARE_AI_GATEWAY_API_KEY or CLOUDFLARE_EMAIL plus CLOUDFLARE_GLOBAL_API_KEY.',
      { code: 'FUNCAI_MISSING_API_KEY' },
    );
  }
  if (!apiKey && (!email || !globalApiKey)) {
    throw new FuncaiError(
      'CLOUDFLARE_EMAIL and CLOUDFLARE_GLOBAL_API_KEY must be set together for Global API Key auth.',
      { code: 'FUNCAI_MISSING_API_KEY' },
    );
  }

  return {
    kind: 'api' as const,
    accountId,
    gatewayId,
    apiKey,
    email,
    globalApiKey,
  };
}

/** Builds the OpenAI-compatible Gateway client for the configured transport: a binding or HTTP. */
/** Clef is served by the Workers AI REST API, which a Gateway binding cannot reach. */
function readClefConfig(config?: CloudflareAiGatewayConfig) {
  const resolved = readConfig(config);
  if (resolved.kind === 'binding') {
    throw new FuncaiError(
      'Cloudflare decision models need account credentials. Pass cloudflareAiGateway({ accountId, apiKey }) for ai.decide; a Gateway binding only serves ai.fn.',
      { code: 'FUNCAI_MISSING_API_KEY' },
    );
  }

  const headers: Record<string, string> = resolved.apiKey
    ? { authorization: `Bearer ${resolved.apiKey}` }
    : {
        'X-Auth-Email': resolved.email as string,
        'X-Auth-Key': resolved.globalApiKey as string,
      };

  return { accountId: resolved.accountId, headers };
}

function createGatewayModel(
  config?: CloudflareAiGatewayConfig,
): (modelId: string) => LanguageModel {
  const resolved = readConfig(config);
  const gatewayHeaders = gatewayOptionHeaders(config?.gatewayOptions);
  const shared = {
    name: 'Cloudflare AI Gateway',
    supportsStructuredOutputs: true,
    ...(config?.queryParams && { queryParams: config.queryParams }),
  };

  if (resolved.kind === 'binding') {
    const viaBinding = createOpenAICompatible({
      ...shared,
      baseURL: GATEWAY_COMPAT_URL,
      apiKey: config?.providerApiKey,
      ...(config?.headers && { headers: config.headers }),
      fetch: normalizingFetch(bindingFetch(resolved.binding, gatewayHeaders)),
    });
    return (modelId) => viaBinding(modelId) as LanguageModel;
  }

  const authHeaders: Record<string, string> = resolved.apiKey
    ? { 'cf-aig-authorization': `Bearer ${resolved.apiKey}` }
    : {
        'X-Auth-Email': resolved.email as string,
        'X-Auth-Key': resolved.globalApiKey as string,
      };
  const viaHttp = createOpenAICompatible({
    ...shared,
    baseURL: `${GATEWAY_URL}/${resolved.accountId}/${resolved.gatewayId}/compat`,
    apiKey: config?.providerApiKey ?? resolved.apiKey,
    headers: { ...authHeaders, ...gatewayHeaders, ...config?.headers },
    fetch: normalizingFetch((input, init) => fetch(input, init)),
  });
  return (modelId) => viaHttp(modelId) as LanguageModel;
}

/**
 * Converts Workers AI model IDs into the Cloudflare AI Gateway Unified API
 * model shape while keeping the public funcai model type strict.
 */
export function toCloudflareGatewayModelId(modelId: string): string {
  if (modelId.startsWith('workers-ai/')) return modelId;
  if (modelId.startsWith('@')) return `workers-ai/${modelId}`;
  return modelId;
}

/**
 * Cloudflare AI Gateway provider backed by Gateway's OpenAI-compatible
 * endpoint or a Workers AI Gateway binding.
 *
 * The model type is intentionally strict: only Workers AI text-generation
 * models with explicit structured-output support are included.
 *
 * @example
 * ```ts
 * import { createAiFn } from "funcai";
 * import { cloudflareAiGateway } from "funcai/providers/cloudflare";
 *
 * const ai = createAiFn({
 *   provider: cloudflareAiGateway({
 *     accountId: process.env.CLOUDFLARE_ACCOUNT_ID,
 *     apiKey: process.env.CLOUDFLARE_API_TOKEN,
 *   }),
 * });
 * ```
 */
export function cloudflareAiGateway(
  config?: CloudflareAiGatewayConfig,
): Provider<CloudflareModelId> & DecisionProvider<CloudflareDecisionModelId> {
  let gatewayModel: ((modelId: string) => LanguageModel) | null = null;

  return {
    id: 'cloudflare-ai-gateway',
    model: ({ modelId }): LanguageModel => {
      gatewayModel ??= createGatewayModel(config);
      return gatewayModel(toCloudflareGatewayModelId(modelId));
    },
    decisionModel: ({ modelId }) => clefDecisionModel(modelId, readClefConfig(config)),
  };
}
