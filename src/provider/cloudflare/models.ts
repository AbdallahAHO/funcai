// Auto-generated from Cloudflare Workers AI docs — run `pnpm update:cloudflare-models --write` to refresh
// Last updated: 2026-12-20

export type CloudflareInputModality = 'text' | 'image';

export type CloudflareModelInfo = {
  name: string;
  provider: string;
  description: string;
  contextLength: number | null;
  /** USD per million tokens when Cloudflare publishes token-based pricing */
  pricing: {
    promptPerMToken: number | null;
    cachedPromptPerMToken: number | null;
    completionPerMToken: number | null;
    raw: string;
  };
  modalities: readonly CloudflareInputModality[];
  capabilities: {
    structuredOutput: true;
    tools: boolean;
    reasoning: boolean;
    vision: boolean;
    batch: boolean;
  };
  structuredOutputSource: 'json-mode' | 'model-page';
  sourceUrl: string;
};

/**
 * Cloudflare Workers AI text-generation models with explicit structured-output support.
 *
 * Models only enter this registry when Cloudflare docs explicitly document
 * structured output support through the JSON Mode supported-model list or a
 * model page that exposes controls such as `response_format` or `guided_json`.
 * Non-chat, embeddings, image, speech, transcription, reranking,
 * planned-deprecation, missing-page, and unknown structured-output models are
 * intentionally excluded.
 */
export const CLOUDFLARE_MODELS = {
  /** PhoneLLM is an open model tuned for voice agents. The model is based on Nemotron Nano 30B base capabilities and excels at typical voice agent tasks with thinking disabled. */
  '@cf/daily-co/phonellm-mini-alpha-2': {
    name: 'phonellm-mini-alpha-2',
    provider: 'daily-co',
    description:
      'PhoneLLM is an open model tuned for voice agents. The model is based on Nemotron Nano 30B base capabilities and excels at typical voice agent tasks with thinking disabled.',
    contextLength: 262_140,
    pricing: {
      promptPerMToken: 0.06,
      cachedPromptPerMToken: null,
      completionPerMToken: 0.24,
      raw: '$0.06 per M input tokens, $0.24 per M output tokens',
    },
    modalities: ['text'],
    capabilities: {
      structuredOutput: true,
      tools: true,
      reasoning: false,
      vision: false,
      batch: false,
    },
    structuredOutputSource: 'model-page',
    sourceUrl: 'https://developers.cloudflare.com/workers-ai/models/phonellm-mini-alpha-2/',
  },

  /** We introduce DeepSeek-V4.1-Flash, a multimodal Mixture-of-Experts (MoE) model with 552B backbone parameters and support for contexts of up to one million tokens. The model natively processes images and text, and generates text autoregressively. */
  '@cf/deepseek-ai/deepseek-v4.1-flash-1017': {
    name: 'deepseek-v4.1-flash-1017',
    provider: 'DeepSeek',
    description:
      'We introduce DeepSeek-V4.1-Flash, a multimodal Mixture-of-Experts (MoE) model with 552B backbone parameters and support for contexts of up to one million tokens. The model natively processes images and text, and generates text autoregressively.',
    contextLength: 1_048_576,
    pricing: {
      promptPerMToken: 0.3,
      cachedPromptPerMToken: 0.006,
      completionPerMToken: 1.2,
      raw: '$0.30 per M input tokens, $1.20 per M output tokens, $0.006 per M cached input tokens',
    },
    modalities: ['text', 'image'],
    capabilities: {
      structuredOutput: true,
      tools: true,
      reasoning: false,
      vision: true,
      batch: false,
    },
    structuredOutputSource: 'model-page',
    sourceUrl: 'https://developers.cloudflare.com/workers-ai/models/deepseek-v4.1-flash-1017/',
  },

  /** We introduce DeepSeek-V4.1-Flash, a multimodal Mixture-of-Experts (MoE) model with 552B backbone parameters and support for contexts of up to one million tokens. The model natively processes images and text, and generates text autoregressively. */
  '@cf/deepseek-ai/deepseek-v4.1-flash-1214': {
    name: 'deepseek-v4.1-flash-1214',
    provider: 'DeepSeek',
    description:
      'We introduce DeepSeek-V4.1-Flash, a multimodal Mixture-of-Experts (MoE) model with 552B backbone parameters and support for contexts of up to one million tokens. The model natively processes images and text, and generates text autoregressively.',
    contextLength: 1_048_576,
    pricing: {
      promptPerMToken: 0.3,
      cachedPromptPerMToken: 0.006,
      completionPerMToken: 1.2,
      raw: '$0.30 per M input tokens, $1.20 per M output tokens, $0.006 per M cached input tokens',
    },
    modalities: ['text', 'image'],
    capabilities: {
      structuredOutput: true,
      tools: true,
      reasoning: false,
      vision: true,
      batch: false,
    },
    structuredOutputSource: 'model-page',
    sourceUrl: 'https://developers.cloudflare.com/workers-ai/models/deepseek-v4.1-flash-1214/',
  },

  /** Gemma 4 is Google\'s most intelligent family of open models, built from Gemini 3 research to maximize intelligence-per-parameter. */
  '@cf/google/gemma-4-26b-a4b-it': {
    name: 'gemma-4-26b-a4b-it',
    provider: 'Google',
    description:
      "Gemma 4 is Google's most intelligent family of open models, built from Gemini 3 research to maximize intelligence-per-parameter.",
    contextLength: 256_000,
    pricing: {
      promptPerMToken: 0.1,
      cachedPromptPerMToken: null,
      completionPerMToken: 0.3,
      raw: '$0.10 per M input tokens, $0.30 per M output tokens',
    },
    modalities: ['text', 'image'],
    capabilities: {
      structuredOutput: true,
      tools: true,
      reasoning: true,
      vision: true,
      batch: true,
    },
    structuredOutputSource: 'model-page',
    sourceUrl: 'https://developers.cloudflare.com/workers-ai/models/gemma-4-26b-a4b-it/',
  },

  /** Llama 3.3 70B quantized to fp8 precision, optimized to be faster. */
  '@cf/meta/llama-3.3-70b-instruct-fp8-fast': {
    name: 'llama-3.3-70b-instruct-fp8-fast',
    provider: 'Meta',
    description: 'Llama 3.3 70B quantized to fp8 precision, optimized to be faster.',
    contextLength: 24_000,
    pricing: {
      promptPerMToken: 0.293,
      cachedPromptPerMToken: null,
      completionPerMToken: 2.253,
      raw: '$0.293 per M input tokens, $2.253 per M output tokens',
    },
    modalities: ['text'],
    capabilities: {
      structuredOutput: true,
      tools: true,
      reasoning: false,
      vision: false,
      batch: true,
    },
    structuredOutputSource: 'json-mode',
    sourceUrl:
      'https://developers.cloudflare.com/workers-ai/models/llama-3.3-70b-instruct-fp8-fast/',
  },

  /** Meta\'s Llama 4 Scout is a 17 billion parameter model with 16 experts that is natively multimodal. These models leverage a mixture-of-experts architecture to offer industry-leading performance in text and image understanding. */
  '@cf/meta/llama-4-scout-17b-16e-instruct': {
    name: 'llama-4-scout-17b-16e-instruct',
    provider: 'Meta',
    description:
      "Meta's Llama 4 Scout is a 17 billion parameter model with 16 experts that is natively multimodal. These models leverage a mixture-of-experts architecture to offer industry-leading performance in text and image understanding.",
    contextLength: 131_000,
    pricing: {
      promptPerMToken: 0.27,
      cachedPromptPerMToken: null,
      completionPerMToken: 0.85,
      raw: '$0.27 per M input tokens, $0.85 per M output tokens',
    },
    modalities: ['text', 'image'],
    capabilities: {
      structuredOutput: true,
      tools: true,
      reasoning: false,
      vision: true,
      batch: true,
    },
    structuredOutputSource: 'model-page',
    sourceUrl:
      'https://developers.cloudflare.com/workers-ai/models/llama-4-scout-17b-16e-instruct/',
  },

  /** Building upon Mistral Small 3 (2501), Mistral Small 3.1 (2503) adds state-of-the-art vision understanding and enhances long context capabilities up to 128k tokens without compromising text performance. With 24 billion parameters, this model achieves top-tier capabilities in both text and vision tasks. */
  '@cf/mistralai/mistral-small-3.1-24b-instruct': {
    name: 'mistral-small-3.1-24b-instruct',
    provider: 'Mistral',
    description:
      'Building upon Mistral Small 3 (2501), Mistral Small 3.1 (2503) adds state-of-the-art vision understanding and enhances long context capabilities up to 128k tokens without compromising text performance. With 24 billion parameters, this model achieves top-tier capabilities in both text and vision tasks.',
    contextLength: 128_000,
    pricing: {
      promptPerMToken: 0.351,
      cachedPromptPerMToken: null,
      completionPerMToken: 0.555,
      raw: '$0.351 per M input tokens, $0.555 per M output tokens',
    },
    modalities: ['text'],
    capabilities: {
      structuredOutput: true,
      tools: true,
      reasoning: false,
      vision: false,
      batch: false,
    },
    structuredOutputSource: 'model-page',
    sourceUrl:
      'https://developers.cloudflare.com/workers-ai/models/mistral-small-3.1-24b-instruct/',
  },

  /** Qwen 3.8 27B is a 27-billion-parameter instruction-tuned language model from Alibaba\'s Qwen family, designed for vision, efficient general-purpose text generation and agentic workloads. */
  '@cf/qwen/qwen3.8-27b': {
    name: 'qwen3.8-27b',
    provider: 'Qwen',
    description:
      "Qwen 3.8 27B is a 27-billion-parameter instruction-tuned language model from Alibaba's Qwen family, designed for vision, efficient general-purpose text generation and agentic workloads.",
    contextLength: 262_144,
    pricing: {
      promptPerMToken: 0.45,
      cachedPromptPerMToken: 0.05,
      completionPerMToken: 3.2,
      raw: '$0.45 per M input tokens, $3.20 per M output tokens, $0.05 per M cached input tokens',
    },
    modalities: ['text', 'image'],
    capabilities: {
      structuredOutput: true,
      tools: true,
      reasoning: false,
      vision: true,
      batch: true,
    },
    structuredOutputSource: 'model-page',
    sourceUrl: 'https://developers.cloudflare.com/workers-ai/models/qwen3.8-27b/',
  },

  /** Inkling 2 Small is a multimodal Mixture-of-Experts model from Thinking Machines Lab with 594B total and 18B active parameters and up to 1M tokens of context. It accepts text and image inputs and generates text, with built-in reasoning and tool calling. */
  '@cf/thinkingmachines/inkling-2-small': {
    name: 'inkling-2-small',
    provider: 'Thinking Machines',
    description:
      'Inkling 2 Small is a multimodal Mixture-of-Experts model from Thinking Machines Lab with 594B total and 18B active parameters and up to 1M tokens of context. It accepts text and image inputs and generates text, with built-in reasoning and tool calling.',
    contextLength: 1_048_576,
    pricing: {
      promptPerMToken: 0.3,
      cachedPromptPerMToken: 0.1,
      completionPerMToken: 1,
      raw: '$0.30 per M input tokens, $1.00 per M output tokens, $0.10 per M cached input tokens',
    },
    modalities: ['text', 'image'],
    capabilities: {
      structuredOutput: true,
      tools: true,
      reasoning: false,
      vision: true,
      batch: false,
    },
    structuredOutputSource: 'model-page',
    sourceUrl: 'https://developers.cloudflare.com/workers-ai/models/inkling-2-small/',
  },

  /** GLM-4.7-Flash is a fast and efficient multilingual text generation model with a 131,072 token context window. Optimized for dialogue, instruction-following, and multi-turn tool calling across 100+ languages. */
  '@cf/zai-org/glm-4.7-flash': {
    name: 'glm-4.7-flash',
    provider: 'Z.ai',
    description:
      'GLM-4.7-Flash is a fast and efficient multilingual text generation model with a 131,072 token context window. Optimized for dialogue, instruction-following, and multi-turn tool calling across 100+ languages.',
    contextLength: 131_072,
    pricing: {
      promptPerMToken: 0.0605,
      cachedPromptPerMToken: null,
      completionPerMToken: 0.4,
      raw: '$0.0605 per M input tokens, $0.40 per M output tokens',
    },
    modalities: ['text'],
    capabilities: {
      structuredOutput: true,
      tools: true,
      reasoning: true,
      vision: false,
      batch: false,
    },
    structuredOutputSource: 'model-page',
    sourceUrl: 'https://developers.cloudflare.com/workers-ai/models/glm-4.7-flash/',
  },

  /** GLM-5.3 is Z.ai\'s flagship agentic coding model, pairing a 1M-token context window with reasoning, function calling, and structured outputs to power multi-step, tool-driven development workflows. */
  '@cf/zai-org/glm-5.3': {
    name: 'glm-5.3',
    provider: 'Z.ai',
    description:
      "GLM-5.3 is Z.ai's flagship agentic coding model, pairing a 1M-token context window with reasoning, function calling, and structured outputs to power multi-step, tool-driven development workflows.",
    contextLength: 1_048_576,
    pricing: {
      promptPerMToken: 1.4,
      cachedPromptPerMToken: 0.26,
      completionPerMToken: 4.4,
      raw: '$1.40 per M input tokens, $4.40 per M output tokens, $0.26 per M cached input tokens',
    },
    modalities: ['text'],
    capabilities: {
      structuredOutput: true,
      tools: true,
      reasoning: false,
      vision: false,
      batch: false,
    },
    structuredOutputSource: 'model-page',
    sourceUrl: 'https://developers.cloudflare.com/workers-ai/models/glm-5.3/',
  },
} as const satisfies Record<string, CloudflareModelInfo>;

export type CloudflareModelId = keyof typeof CLOUDFLARE_MODELS;

export const CLOUDFLARE_MODEL_IDS = Object.keys(CLOUDFLARE_MODELS) as CloudflareModelId[];

const hasModality = (id: CloudflareModelId, modality: CloudflareInputModality): boolean =>
  (CLOUDFLARE_MODELS[id].modalities as readonly string[]).includes(modality);

export const CLOUDFLARE_MULTIMODAL_IMAGE_MODELS = CLOUDFLARE_MODEL_IDS.filter((id) =>
  hasModality(id, 'image'),
);

export const CLOUDFLARE_REASONING_MODELS = CLOUDFLARE_MODEL_IDS.filter(
  (id) => CLOUDFLARE_MODELS[id].capabilities.reasoning,
);

export const CLOUDFLARE_TOOL_CALLING_MODELS = CLOUDFLARE_MODEL_IDS.filter(
  (id) => CLOUDFLARE_MODELS[id].capabilities.tools,
);
