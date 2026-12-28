// Auto-generated from OpenRouter API — run `pnpm update:models` to refresh
// Last updated: 2026-12-28

export type InputModality = 'text' | 'image' | 'file' | 'audio' | 'video';

export type ModelInfo = {
  name: string;
  provider: string;
  description: string;
  contextLength: number;
  maxCompletionTokens: number | null;
  /** USD per million tokens */
  pricing: { promptPerMToken: number; completionPerMToken: number };
  modalities: readonly InputModality[];
  capabilities: { structuredOutput: boolean; tools: boolean; reasoning: boolean };
};

/**
 * Curated registry of popular OpenRouter models that support structured output.
 * Each entry contains pricing, modality flags, and capability metadata.
 *
 * Use `OpenRouterModelId` for typed model selection, or access this object
 * at runtime for CLI tooling, scaffold prompts, and model pickers.
 */
export const OPENROUTER_MODELS = {
  /** Claude Fable 5 is a Mythos-class model from Anthropic, built for autonomous knowledge work and coding. It supports text, */
  'anthropic/claude-fable-5': {
    name: 'Anthropic: Claude Fable 5',
    provider: 'Anthropic',
    description:
      'Claude Fable 5 is a Mythos-class model from Anthropic, built for autonomous knowledge work and coding. It supports text,',
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 10, completionPerMToken: 50 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Fable 5 is a Mythos-class model from Anthropic, built for autonomous knowledge work and coding. It supports text, */
  'anthropic/claude-fable-5:batch': {
    name: 'Anthropic: Claude Fable 5 (batch)',
    provider: 'Anthropic',
    description:
      'Claude Fable 5 is a Mythos-class model from Anthropic, built for autonomous knowledge work and coding. It supports text,',
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 5, completionPerMToken: 25 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Fable 5.1 improves on Claude Fable 5 across the board, with the biggest gains in agentic coding, long-running age */
  'anthropic/claude-fable-5.1': {
    name: 'Anthropic: Claude Fable 5.1',
    provider: 'Anthropic',
    description:
      'Claude Fable 5.1 improves on Claude Fable 5 across the board, with the biggest gains in agentic coding, long-running age',
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 10, completionPerMToken: 50 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Fable 5.1 improves on Claude Fable 5 across the board, with the biggest gains in agentic coding, long-running age */
  'anthropic/claude-fable-5.1:batch': {
    name: 'Anthropic: Claude Fable 5.1 (batch)',
    provider: 'Anthropic',
    description:
      'Claude Fable 5.1 improves on Claude Fable 5 across the board, with the biggest gains in agentic coding, long-running age',
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 5, completionPerMToken: 25 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Fable 5.2 is Anthropic\'s most capable model for the most demanding technical work, with gains over Fable 5.1 in c */
  'anthropic/claude-fable-5.2': {
    name: 'Anthropic: Claude Fable 5.2',
    provider: 'Anthropic',
    description:
      "Claude Fable 5.2 is Anthropic's most capable model for the most demanding technical work, with gains over Fable 5.1 in c",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 8, completionPerMToken: 40 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Fable 5.2 is Anthropic\'s most capable model for the most demanding technical work, with gains over Fable 5.1 in c */
  'anthropic/claude-fable-5.2:batch': {
    name: 'Anthropic: Claude Fable 5.2 (batch)',
    provider: 'Anthropic',
    description:
      "Claude Fable 5.2 is Anthropic's most capable model for the most demanding technical work, with gains over Fable 5.1 in c",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 4, completionPerMToken: 20 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Haiku 4.5 is Anthropic’s fastest and most efficient model, delivering near-frontier intelligence at a fraction of */
  'anthropic/claude-haiku-4.5': {
    name: 'Anthropic: Claude Haiku 4.5',
    provider: 'Anthropic',
    description:
      'Claude Haiku 4.5 is Anthropic’s fastest and most efficient model, delivering near-frontier intelligence at a fraction of',
    contextLength: 200_000,
    maxCompletionTokens: 64_000,
    pricing: { promptPerMToken: 1, completionPerMToken: 5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Haiku 4.5 is Anthropic’s fastest and most efficient model, delivering near-frontier intelligence at a fraction of */
  'anthropic/claude-haiku-4.5:batch': {
    name: 'Anthropic: Claude Haiku 4.5 (batch)',
    provider: 'Anthropic',
    description:
      'Claude Haiku 4.5 is Anthropic’s fastest and most efficient model, delivering near-frontier intelligence at a fraction of',
    contextLength: 200_000,
    maxCompletionTokens: 64_000,
    pricing: { promptPerMToken: 0.5, completionPerMToken: 2.5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Haiku 5.5 is Anthropic\'s small, fast model for high-volume, cost-sensitive work such as summarization, subagents, */
  'anthropic/claude-haiku-5.5': {
    name: 'Anthropic: Claude Haiku 5.5',
    provider: 'Anthropic',
    description:
      "Claude Haiku 5.5 is Anthropic's small, fast model for high-volume, cost-sensitive work such as summarization, subagents,",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.1, completionPerMToken: 0.5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Haiku 5.5 is Anthropic\'s small, fast model for high-volume, cost-sensitive work such as summarization, subagents, */
  'anthropic/claude-haiku-5.5:batch': {
    name: 'Anthropic: Claude Haiku 5.5 (batch)',
    provider: 'Anthropic',
    description:
      "Claude Haiku 5.5 is Anthropic's small, fast model for high-volume, cost-sensitive work such as summarization, subagents,",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.05, completionPerMToken: 0.25 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Mythos 5 is the same model as Claude Fable 5, offered by Anthropic to organizations verified through its verifica */
  'anthropic/claude-mythos-5': {
    name: 'Anthropic: Claude Mythos 5',
    provider: 'Anthropic',
    description:
      'Claude Mythos 5 is the same model as Claude Fable 5, offered by Anthropic to organizations verified through its verifica',
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 10, completionPerMToken: 50 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Mythos 5.1 is the same model as Claude Fable 5.1, offered by Anthropic to organizations verified through its veri */
  'anthropic/claude-mythos-5.1': {
    name: 'Anthropic: Claude Mythos 5.1',
    provider: 'Anthropic',
    description:
      'Claude Mythos 5.1 is the same model as Claude Fable 5.1, offered by Anthropic to organizations verified through its veri',
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 10, completionPerMToken: 50 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Mythos 5.2 is the same model as Claude Fable 5.2, offered by Anthropic to organizations verified through its veri */
  'anthropic/claude-mythos-5.2': {
    name: 'Anthropic: Claude Mythos 5.2',
    provider: 'Anthropic',
    description:
      'Claude Mythos 5.2 is the same model as Claude Fable 5.2, offered by Anthropic to organizations verified through its veri',
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 8, completionPerMToken: 40 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Opus 4.5 is Anthropic’s frontier reasoning model optimized for complex software engineering, agentic workflows, a */
  'anthropic/claude-opus-4.5': {
    name: 'Anthropic: Claude Opus 4.5',
    provider: 'Anthropic',
    description:
      'Claude Opus 4.5 is Anthropic’s frontier reasoning model optimized for complex software engineering, agentic workflows, a',
    contextLength: 200_000,
    maxCompletionTokens: 64_000,
    pricing: { promptPerMToken: 5, completionPerMToken: 25 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Opus 4.5 is Anthropic’s frontier reasoning model optimized for complex software engineering, agentic workflows, a */
  'anthropic/claude-opus-4.5:batch': {
    name: 'Anthropic: Claude Opus 4.5 (batch)',
    provider: 'Anthropic',
    description:
      'Claude Opus 4.5 is Anthropic’s frontier reasoning model optimized for complex software engineering, agentic workflows, a',
    contextLength: 200_000,
    maxCompletionTokens: 64_000,
    pricing: { promptPerMToken: 2.5, completionPerMToken: 12.5 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Opus 4.6 is Anthropic’s strongest model for coding and long-running professional tasks. It is built for agents that oper */
  'anthropic/claude-opus-4.6': {
    name: 'Anthropic: Claude Opus 4.6',
    provider: 'Anthropic',
    description:
      'Opus 4.6 is Anthropic’s strongest model for coding and long-running professional tasks. It is built for agents that oper',
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 5, completionPerMToken: 25 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Opus 4.6 is Anthropic’s strongest model for coding and long-running professional tasks. It is built for agents that oper */
  'anthropic/claude-opus-4.6:batch': {
    name: 'Anthropic: Claude Opus 4.6 (batch)',
    provider: 'Anthropic',
    description:
      'Opus 4.6 is Anthropic’s strongest model for coding and long-running professional tasks. It is built for agents that oper',
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2.5, completionPerMToken: 12.5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Opus 4.7 is the next generation of Anthropic\'s Opus family, built for long-running, asynchronous agents. Building on the */
  'anthropic/claude-opus-4.7': {
    name: 'Anthropic: Claude Opus 4.7',
    provider: 'Anthropic',
    description:
      "Opus 4.7 is the next generation of Anthropic's Opus family, built for long-running, asynchronous agents. Building on the",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 5, completionPerMToken: 25 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Opus 4.7 is the next generation of Anthropic\'s Opus family, built for long-running, asynchronous agents. Building on the */
  'anthropic/claude-opus-4.7:batch': {
    name: 'Anthropic: Claude Opus 4.7 (batch)',
    provider: 'Anthropic',
    description:
      "Opus 4.7 is the next generation of Anthropic's Opus family, built for long-running, asynchronous agents. Building on the",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2.5, completionPerMToken: 12.5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Opus 4.8 is Anthropic\'s most capable generally available model in the Opus family. It supports text, image, and f */
  'anthropic/claude-opus-4.8': {
    name: 'Anthropic: Claude Opus 4.8',
    provider: 'Anthropic',
    description:
      "Claude Opus 4.8 is Anthropic's most capable generally available model in the Opus family. It supports text, image, and f",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 5, completionPerMToken: 25 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Opus 4.8 is Anthropic\'s most capable generally available model in the Opus family. It supports text, image, and f */
  'anthropic/claude-opus-4.8:batch': {
    name: 'Anthropic: Claude Opus 4.8 (batch)',
    provider: 'Anthropic',
    description:
      "Claude Opus 4.8 is Anthropic's most capable generally available model in the Opus family. It supports text, image, and f",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2.5, completionPerMToken: 12.5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Opus 5 is Anthropic’s flagship model for demanding reasoning, coding, and long-horizon agentic work. It is partic */
  'anthropic/claude-opus-5': {
    name: 'Anthropic: Claude Opus 5',
    provider: 'Anthropic',
    description:
      'Claude Opus 5 is Anthropic’s flagship model for demanding reasoning, coding, and long-horizon agentic work. It is partic',
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 5, completionPerMToken: 25 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Opus 5 is Anthropic’s flagship model for demanding reasoning, coding, and long-horizon agentic work. It is partic */
  'anthropic/claude-opus-5:batch': {
    name: 'Anthropic: Claude Opus 5 (batch)',
    provider: 'Anthropic',
    description:
      'Claude Opus 5 is Anthropic’s flagship model for demanding reasoning, coding, and long-horizon agentic work. It is partic',
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2.5, completionPerMToken: 12.5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Opus 5.5 is Anthropic\'s flagship model for demanding reasoning, coding, and long-horizon agentic work, succeeding */
  'anthropic/claude-opus-5.5': {
    name: 'Anthropic: Claude Opus 5.5',
    provider: 'Anthropic',
    description:
      "Claude Opus 5.5 is Anthropic's flagship model for demanding reasoning, coding, and long-horizon agentic work, succeeding",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 4, completionPerMToken: 20 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Opus 5.5 is Anthropic\'s flagship model for demanding reasoning, coding, and long-horizon agentic work, succeeding */
  'anthropic/claude-opus-5.5:batch': {
    name: 'Anthropic: Claude Opus 5.5 (batch)',
    provider: 'Anthropic',
    description:
      "Claude Opus 5.5 is Anthropic's flagship model for demanding reasoning, coding, and long-horizon agentic work, succeeding",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2, completionPerMToken: 10 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Opus 5.6 is Anthropic\'s flagship model for demanding reasoning, coding, and long-horizon agentic work, succeeding */
  'anthropic/claude-opus-5.6': {
    name: 'Anthropic: Claude Opus 5.6',
    provider: 'Anthropic',
    description:
      "Claude Opus 5.6 is Anthropic's flagship model for demanding reasoning, coding, and long-horizon agentic work, succeeding",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 4, completionPerMToken: 20 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Opus 5.6 is Anthropic\'s flagship model for demanding reasoning, coding, and long-horizon agentic work, succeeding */
  'anthropic/claude-opus-5.6:batch': {
    name: 'Anthropic: Claude Opus 5.6 (batch)',
    provider: 'Anthropic',
    description:
      "Claude Opus 5.6 is Anthropic's flagship model for demanding reasoning, coding, and long-horizon agentic work, succeeding",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2, completionPerMToken: 10 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Sonnet 4.5 is Anthropic’s most advanced Sonnet model to date, optimized for real-world agents and coding workflow */
  'anthropic/claude-sonnet-4.5': {
    name: 'Anthropic: Claude Sonnet 4.5',
    provider: 'Anthropic',
    description:
      'Claude Sonnet 4.5 is Anthropic’s most advanced Sonnet model to date, optimized for real-world agents and coding workflow',
    contextLength: 1_000_000,
    maxCompletionTokens: 64_000,
    pricing: { promptPerMToken: 3, completionPerMToken: 15 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Sonnet 4.6 is Anthropic\'s most capable Sonnet-class model yet, with frontier performance across coding, agents, and prof */
  'anthropic/claude-sonnet-4.6': {
    name: 'Anthropic: Claude Sonnet 4.6',
    provider: 'Anthropic',
    description:
      "Sonnet 4.6 is Anthropic's most capable Sonnet-class model yet, with frontier performance across coding, agents, and prof",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 3, completionPerMToken: 15 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Sonnet 4.6 is Anthropic\'s most capable Sonnet-class model yet, with frontier performance across coding, agents, and prof */
  'anthropic/claude-sonnet-4.6:batch': {
    name: 'Anthropic: Claude Sonnet 4.6 (batch)',
    provider: 'Anthropic',
    description:
      "Sonnet 4.6 is Anthropic's most capable Sonnet-class model yet, with frontier performance across coding, agents, and prof",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1.5, completionPerMToken: 7.5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Sonnet 5 is Anthropic\'s most capable Sonnet-class model, with frontier performance across coding, agents, and profession */
  'anthropic/claude-sonnet-5': {
    name: 'Anthropic: Claude Sonnet 5',
    provider: 'Anthropic',
    description:
      "Sonnet 5 is Anthropic's most capable Sonnet-class model, with frontier performance across coding, agents, and profession",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2, completionPerMToken: 10 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Sonnet 5 is Anthropic\'s most capable Sonnet-class model, with frontier performance across coding, agents, and profession */
  'anthropic/claude-sonnet-5:batch': {
    name: 'Anthropic: Claude Sonnet 5 (batch)',
    provider: 'Anthropic',
    description:
      "Sonnet 5 is Anthropic's most capable Sonnet-class model, with frontier performance across coding, agents, and profession",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1, completionPerMToken: 5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Sonnet 5.5 is Anthropic\'s Sonnet-class model for well-scoped everyday work, succeeding Claude Sonnet 5 as a direc */
  'anthropic/claude-sonnet-5.5': {
    name: 'Anthropic: Claude Sonnet 5.5',
    provider: 'Anthropic',
    description:
      "Claude Sonnet 5.5 is Anthropic's Sonnet-class model for well-scoped everyday work, succeeding Claude Sonnet 5 as a direc",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2, completionPerMToken: 10 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Sonnet 5.5 is Anthropic\'s Sonnet-class model for well-scoped everyday work, succeeding Claude Sonnet 5 as a direc */
  'anthropic/claude-sonnet-5.5:batch': {
    name: 'Anthropic: Claude Sonnet 5.5 (batch)',
    provider: 'Anthropic',
    description:
      "Claude Sonnet 5.5 is Anthropic's Sonnet-class model for well-scoped everyday work, succeeding Claude Sonnet 5 as a direc",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1, completionPerMToken: 5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Sonnet 5.6 is Anthropic\'s Sonnet-class model for high-volume coding, agentic, and everyday knowledge work, succee */
  'anthropic/claude-sonnet-5.6': {
    name: 'Anthropic: Claude Sonnet 5.6',
    provider: 'Anthropic',
    description:
      "Claude Sonnet 5.6 is Anthropic's Sonnet-class model for high-volume coding, agentic, and everyday knowledge work, succee",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2, completionPerMToken: 10 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Claude Sonnet 5.6 is Anthropic\'s Sonnet-class model for high-volume coding, agentic, and everyday knowledge work, succee */
  'anthropic/claude-sonnet-5.6:batch': {
    name: 'Anthropic: Claude Sonnet 5.6 (batch)',
    provider: 'Anthropic',
    description:
      "Claude Sonnet 5.6 is Anthropic's Sonnet-class model for high-volume coding, agentic, and everyday knowledge work, succee",
    contextLength: 1_000_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1, completionPerMToken: 5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek-V3 is the latest model from the DeepSeek team, building upon the instruction following and coding abilities of  */
  'deepseek/deepseek-chat': {
    name: 'DeepSeek: DeepSeek V3',
    provider: 'DeepSeek',
    description:
      'DeepSeek-V3 is the latest model from the DeepSeek team, building upon the instruction following and coding abilities of ',
    contextLength: 163_840,
    maxCompletionTokens: 16_000,
    pricing: { promptPerMToken: 0.257, completionPerMToken: 1.029 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** DeepSeek-V3.1 is a large hybrid reasoning model (671B parameters, 37B active) that supports both thinking and non-thinki */
  'deepseek/deepseek-chat-v3.1': {
    name: 'DeepSeek: DeepSeek V3.1',
    provider: 'DeepSeek',
    description:
      'DeepSeek-V3.1 is a large hybrid reasoning model (671B parameters, 37B active) that supports both thinking and non-thinki',
    contextLength: 163_840,
    maxCompletionTokens: 147_456,
    pricing: { promptPerMToken: 0.25, completionPerMToken: 0.95 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** May 28th update to the [original DeepSeek R1](/deepseek/deepseek-r1) Performance on par with [OpenAI o1](/openai/o1), bu */
  'deepseek/deepseek-r1-0528': {
    name: 'DeepSeek: R1 0528',
    provider: 'DeepSeek',
    description:
      'May 28th update to the [original DeepSeek R1](/deepseek/deepseek-r1) Performance on par with [OpenAI o1](/openai/o1), bu',
    contextLength: 163_840,
    maxCompletionTokens: 32_768,
    pricing: { promptPerMToken: 0.5, completionPerMToken: 2.15 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek-V3.1 Terminus is an update to [DeepSeek V3.1](/deepseek/deepseek-chat-v3.1) that maintains the model\'s original */
  'deepseek/deepseek-v3.1-terminus': {
    name: 'DeepSeek: DeepSeek V3.1 Terminus',
    provider: 'DeepSeek',
    description:
      "DeepSeek-V3.1 Terminus is an update to [DeepSeek V3.1](/deepseek/deepseek-chat-v3.1) that maintains the model's original",
    contextLength: 163_840,
    maxCompletionTokens: 147_456,
    pricing: { promptPerMToken: 0.27, completionPerMToken: 1 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek-V3.2 is a large language model designed to harmonize high computational efficiency with strong reasoning and ag */
  'deepseek/deepseek-v3.2': {
    name: 'DeepSeek: DeepSeek V3.2',
    provider: 'DeepSeek',
    description:
      'DeepSeek-V3.2 is a large language model designed to harmonize high computational efficiency with strong reasoning and ag',
    contextLength: 163_840,
    maxCompletionTokens: 147_456,
    pricing: { promptPerMToken: 0.26, completionPerMToken: 0.38 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek-V3.2 is a large language model designed to harmonize high computational efficiency with strong reasoning and ag */
  'deepseek/deepseek-v3.2:tee': {
    name: 'DeepSeek: DeepSeek V3.2 (TEE)',
    provider: 'DeepSeek',
    description:
      'DeepSeek-V3.2 is a large language model designed to harmonize high computational efficiency with strong reasoning and ag',
    contextLength: 163_840,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 1.42, completionPerMToken: 4.7 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek V4 Flash is an efficiency-optimized Mixture-of-Experts model from DeepSeek with 284B total parameters and 13B a */
  'deepseek/deepseek-v4-flash': {
    name: 'DeepSeek: DeepSeek V4 Flash 0423',
    provider: 'DeepSeek',
    description:
      'DeepSeek V4 Flash is an efficiency-optimized Mixture-of-Experts model from DeepSeek with 284B total parameters and 13B a',
    contextLength: 1_048_576,
    maxCompletionTokens: 393_216,
    pricing: { promptPerMToken: 0.09, completionPerMToken: 0.18 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek V4 Flash 0731 is a sparse mixture-of-experts model from DeepSeek, with 13B active parameters out of 284B total. */
  'deepseek/deepseek-v4-flash-0731': {
    name: 'DeepSeek: DeepSeek V4 Flash 0731',
    provider: 'DeepSeek',
    description:
      'DeepSeek V4 Flash 0731 is a sparse mixture-of-experts model from DeepSeek, with 13B active parameters out of 284B total.',
    contextLength: 1_048_576,
    maxCompletionTokens: 384_000,
    pricing: { promptPerMToken: 0.06, completionPerMToken: 0.18 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek V4 Flash 0731 is a sparse mixture-of-experts model from DeepSeek, with 13B active parameters out of 284B total. */
  'deepseek/deepseek-v4-flash-0731:batch': {
    name: 'DeepSeek: DeepSeek V4 Flash 0731 (batch)',
    provider: 'DeepSeek',
    description:
      'DeepSeek V4 Flash 0731 is a sparse mixture-of-experts model from DeepSeek, with 13B active parameters out of 284B total.',
    contextLength: 1_048_576,
    maxCompletionTokens: 384_000,
    pricing: { promptPerMToken: 0.048, completionPerMToken: 0.144 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek V4 Flash Vision Exp is an experimental vision-enabled version of [DeepSeek V4 Flash 0731](https://openrouter.ai */
  'deepseek/deepseek-v4-flash-vision-exp': {
    name: 'DeepSeek: DeepSeek V4 Flash Vision Exp',
    provider: 'DeepSeek',
    description:
      'DeepSeek V4 Flash Vision Exp is an experimental vision-enabled version of [DeepSeek V4 Flash 0731](https://openrouter.ai',
    contextLength: 1_048_576,
    maxCompletionTokens: 262_144,
    pricing: { promptPerMToken: 0.216, completionPerMToken: 0.647 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek V4 Pro 0813 is a large-scale mixture-of-experts model from DeepSeek. This is the GA release of DeepSeek V4 Pro. */
  'deepseek/deepseek-v4-pro-0813': {
    name: 'DeepSeek: DeepSeek V4 Pro 0813',
    provider: 'DeepSeek',
    description:
      'DeepSeek V4 Pro 0813 is a large-scale mixture-of-experts model from DeepSeek. This is the GA release of DeepSeek V4 Pro.',
    contextLength: 1_048_576,
    maxCompletionTokens: 393_216,
    pricing: { promptPerMToken: 1.32, completionPerMToken: 3.96 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek V4.1 Flash is a sparse mixture-of-experts model from DeepSeek, and the first built on the company\'s Causal Enco */
  'deepseek/deepseek-v4.1-flash': {
    name: 'DeepSeek: DeepSeek V4.1 Flash',
    provider: 'DeepSeek',
    description:
      "DeepSeek V4.1 Flash is a sparse mixture-of-experts model from DeepSeek, and the first built on the company's Causal Enco",
    contextLength: 1_048_576,
    maxCompletionTokens: 943_718,
    pricing: { promptPerMToken: 0.05, completionPerMToken: 0.24 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek V4.1 Flash 1017 is the October 17, 2026 snapshot of DeepSeek V4.1 Flash, served by DeepSeek under the `deepseek */
  'deepseek/deepseek-v4.1-flash-1017': {
    name: 'DeepSeek: DeepSeek V4.1 Flash 1017',
    provider: 'DeepSeek',
    description:
      'DeepSeek V4.1 Flash 1017 is the October 17, 2026 snapshot of DeepSeek V4.1 Flash, served by DeepSeek under the `deepseek',
    contextLength: 1_048_576,
    maxCompletionTokens: 943_718,
    pricing: { promptPerMToken: 0.04, completionPerMToken: 0.3 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek V4.1 Flash 1017 is the October 17, 2026 snapshot of DeepSeek V4.1 Flash, served by DeepSeek under the `deepseek */
  'deepseek/deepseek-v4.1-flash-1017:batch': {
    name: 'DeepSeek: DeepSeek V4.1 Flash 1017 (batch)',
    provider: 'DeepSeek',
    description:
      'DeepSeek V4.1 Flash 1017 is the October 17, 2026 snapshot of DeepSeek V4.1 Flash, served by DeepSeek under the `deepseek',
    contextLength: 1_048_576,
    maxCompletionTokens: 943_718,
    pricing: { promptPerMToken: 0.035, completionPerMToken: 0.149 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek V4.1 Flash 1017 is the October 17, 2026 snapshot of DeepSeek V4.1 Flash, served by DeepSeek under the `deepseek */
  'deepseek/deepseek-v4.1-flash-1017:tee': {
    name: 'DeepSeek: DeepSeek V4.1 Flash 1017 (TEE)',
    provider: 'DeepSeek',
    description:
      'DeepSeek V4.1 Flash 1017 is the October 17, 2026 snapshot of DeepSeek V4.1 Flash, served by DeepSeek under the `deepseek',
    contextLength: 1_048_576,
    maxCompletionTokens: 943_718,
    pricing: { promptPerMToken: 0.3, completionPerMToken: 1.2 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek V4.1 Flash 1214 is DeepSeek’s December 14 update for coding agents and computer use. It can call tools in paral */
  'deepseek/deepseek-v4.1-flash-1214': {
    name: 'DeepSeek: DeepSeek V4.1 Flash 1214',
    provider: 'DeepSeek',
    description:
      'DeepSeek V4.1 Flash 1214 is DeepSeek’s December 14 update for coding agents and computer use. It can call tools in paral',
    contextLength: 1_048_576,
    maxCompletionTokens: 943_718,
    pricing: { promptPerMToken: 0.02, completionPerMToken: 0.1 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek V4.1 Flash 1214 is DeepSeek’s December 14 update for coding agents and computer use. It can call tools in paral */
  'deepseek/deepseek-v4.1-flash-1214:batch': {
    name: 'DeepSeek: DeepSeek V4.1 Flash 1214 (batch)',
    provider: 'DeepSeek',
    description:
      'DeepSeek V4.1 Flash 1214 is DeepSeek’s December 14 update for coding agents and computer use. It can call tools in paral',
    contextLength: 1_048_576,
    maxCompletionTokens: 943_718,
    pricing: { promptPerMToken: 0.023, completionPerMToken: 0.135 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek V4.1 Flash 1214 is DeepSeek’s December 14 update for coding agents and computer use. It can call tools in paral */
  'deepseek/deepseek-v4.1-flash-1214:tee': {
    name: 'DeepSeek: DeepSeek V4.1 Flash 1214 (TEE)',
    provider: 'DeepSeek',
    description:
      'DeepSeek V4.1 Flash 1214 is DeepSeek’s December 14 update for coding agents and computer use. It can call tools in paral',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.21, completionPerMToken: 1.1 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** DeepSeek V4.1 Flash is a sparse mixture-of-experts model from DeepSeek, and the first built on the company\'s Causal Enco */
  'deepseek/deepseek-v4.1-flash:batch': {
    name: 'DeepSeek: DeepSeek V4.1 Flash (batch)',
    provider: 'DeepSeek',
    description:
      "DeepSeek V4.1 Flash is a sparse mixture-of-experts model from DeepSeek, and the first built on the company's Causal Enco",
    contextLength: 1_048_576,
    maxCompletionTokens: 384_000,
    pricing: { promptPerMToken: 0.05, completionPerMToken: 0.15 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 2.5 Flash-Lite is a lightweight reasoning model in the Gemini 2.5 family, optimized for ultra-low latency and cos */
  'google/gemini-2.5-flash-lite': {
    name: 'Google: Gemini 2.5 Flash Lite',
    provider: 'Google',
    description:
      'Gemini 2.5 Flash-Lite is a lightweight reasoning model in the Gemini 2.5 family, optimized for ultra-low latency and cos',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_535,
    pricing: { promptPerMToken: 0.1, completionPerMToken: 0.4 },
    modalities: ['text', 'image', 'file', 'audio', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3 Flash Preview is a high speed, high value thinking model designed for agentic workflows, multi turn chat, and c */
  'google/gemini-3-flash-preview': {
    name: 'Google: Gemini 3 Flash Preview',
    provider: 'Google',
    description:
      'Gemini 3 Flash Preview is a high speed, high value thinking model designed for agentic workflows, multi turn chat, and c',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.5, completionPerMToken: 3 },
    modalities: ['text', 'image', 'file', 'audio', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3 Flash Preview is a high speed, high value thinking model designed for agentic workflows, multi turn chat, and c */
  'google/gemini-3-flash-preview:batch': {
    name: 'Google: Gemini 3 Flash Preview (batch)',
    provider: 'Google',
    description:
      'Gemini 3 Flash Preview is a high speed, high value thinking model designed for agentic workflows, multi turn chat, and c',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.25, completionPerMToken: 1.5 },
    modalities: ['text', 'image', 'file', 'audio', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.1 Flash Lite is Google’s GA high-efficiency multimodal model optimized for low-latency, high-volume workloads.  */
  'google/gemini-3.1-flash-lite': {
    name: 'Google: Gemini 3.1 Flash Lite',
    provider: 'Google',
    description:
      'Gemini 3.1 Flash Lite is Google’s GA high-efficiency multimodal model optimized for low-latency, high-volume workloads. ',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.25, completionPerMToken: 1.5 },
    modalities: ['text', 'image', 'video', 'file', 'audio'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.1 Flash Lite is Google’s GA high-efficiency multimodal model optimized for low-latency, high-volume workloads.  */
  'google/gemini-3.1-flash-lite:batch': {
    name: 'Google: Gemini 3.1 Flash Lite (batch)',
    provider: 'Google',
    description:
      'Gemini 3.1 Flash Lite is Google’s GA high-efficiency multimodal model optimized for low-latency, high-volume workloads. ',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.125, completionPerMToken: 0.75 },
    modalities: ['text', 'image', 'video', 'file', 'audio'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.1 Pro Preview is Google’s frontier reasoning model, delivering enhanced software engineering performance, impro */
  'google/gemini-3.1-pro-preview': {
    name: 'Google: Gemini 3.1 Pro Preview',
    provider: 'Google',
    description:
      'Gemini 3.1 Pro Preview is Google’s frontier reasoning model, delivering enhanced software engineering performance, impro',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 2, completionPerMToken: 12 },
    modalities: ['audio', 'file', 'image', 'text', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.1 Pro Preview Custom Tools is a variant of Gemini 3.1 Pro that improves tool selection behavior by preventing o */
  'google/gemini-3.1-pro-preview-customtools': {
    name: 'Google: Gemini 3.1 Pro Preview Custom Tools',
    provider: 'Google',
    description:
      'Gemini 3.1 Pro Preview Custom Tools is a variant of Gemini 3.1 Pro that improves tool selection behavior by preventing o',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 2, completionPerMToken: 12 },
    modalities: ['text', 'audio', 'image', 'video', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.1 Pro Preview is Google’s frontier reasoning model, delivering enhanced software engineering performance, impro */
  'google/gemini-3.1-pro-preview:batch': {
    name: 'Google: Gemini 3.1 Pro Preview (batch)',
    provider: 'Google',
    description:
      'Gemini 3.1 Pro Preview is Google’s frontier reasoning model, delivering enhanced software engineering performance, impro',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 1, completionPerMToken: 6 },
    modalities: ['audio', 'file', 'image', 'text', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.5 Flash is Google\'s high-efficiency multimodal model, bringing near-Pro level coding and reasoning at Flash-tie */
  'google/gemini-3.5-flash': {
    name: 'Google: Gemini 3.5 Flash',
    provider: 'Google',
    description:
      "Gemini 3.5 Flash is Google's high-efficiency multimodal model, bringing near-Pro level coding and reasoning at Flash-tie",
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 1.5, completionPerMToken: 9 },
    modalities: ['text', 'image', 'video', 'file', 'audio'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.5 Flash Lite is a high-efficiency model from Google with upgraded agentic capabilities. It is suited for subage */
  'google/gemini-3.5-flash-lite': {
    name: 'Google: Gemini 3.5 Flash Lite',
    provider: 'Google',
    description:
      'Gemini 3.5 Flash Lite is a high-efficiency model from Google with upgraded agentic capabilities. It is suited for subage',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.3, completionPerMToken: 2.5 },
    modalities: ['text', 'image', 'video', 'file', 'audio'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.5 Flash Lite is a high-efficiency model from Google with upgraded agentic capabilities. It is suited for subage */
  'google/gemini-3.5-flash-lite:batch': {
    name: 'Google: Gemini 3.5 Flash Lite (batch)',
    provider: 'Google',
    description:
      'Gemini 3.5 Flash Lite is a high-efficiency model from Google with upgraded agentic capabilities. It is suited for subage',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.15, completionPerMToken: 1.25 },
    modalities: ['text', 'image', 'video', 'file', 'audio'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.5 Flash is Google\'s high-efficiency multimodal model, bringing near-Pro level coding and reasoning at Flash-tie */
  'google/gemini-3.5-flash:batch': {
    name: 'Google: Gemini 3.5 Flash (batch)',
    provider: 'Google',
    description:
      "Gemini 3.5 Flash is Google's high-efficiency multimodal model, bringing near-Pro level coding and reasoning at Flash-tie",
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.75, completionPerMToken: 4.5 },
    modalities: ['text', 'image', 'video', 'file', 'audio'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.6 Flash is a high-efficiency model from Google for coding, agentic workflows, and web and app development. It i */
  'google/gemini-3.6-flash': {
    name: 'Google: Gemini 3.6 Flash',
    provider: 'Google',
    description:
      'Gemini 3.6 Flash is a high-efficiency model from Google for coding, agentic workflows, and web and app development. It i',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.75, completionPerMToken: 3.75 },
    modalities: ['text', 'image', 'video', 'file', 'audio'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.6 Flash is a high-efficiency model from Google for coding, agentic workflows, and web and app development. It i */
  'google/gemini-3.6-flash:batch': {
    name: 'Google: Gemini 3.6 Flash (batch)',
    provider: 'Google',
    description:
      'Gemini 3.6 Flash is a high-efficiency model from Google for coding, agentic workflows, and web and app development. It i',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.375, completionPerMToken: 1.875 },
    modalities: ['text', 'image', 'video', 'file', 'audio'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.7 Flash is a multimodal model from Google for fast agentic workflows, coding, and complex multi-step reasoning. */
  'google/gemini-3.7-flash': {
    name: 'Google: Gemini 3.7 Flash',
    provider: 'Google',
    description:
      'Gemini 3.7 Flash is a multimodal model from Google for fast agentic workflows, coding, and complex multi-step reasoning.',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.75, completionPerMToken: 3.75 },
    modalities: ['text', 'image', 'video', 'file', 'audio'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.7 Flash is a multimodal model from Google for fast agentic workflows, coding, and complex multi-step reasoning. */
  'google/gemini-3.7-flash:batch': {
    name: 'Google: Gemini 3.7 Flash (batch)',
    provider: 'Google',
    description:
      'Gemini 3.7 Flash is a multimodal model from Google for fast agentic workflows, coding, and complex multi-step reasoning.',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.375, completionPerMToken: 1.875 },
    modalities: ['text', 'image', 'video', 'file', 'audio'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.8 Flash is Google\'s most intelligent Flash model with significant gains from 3.7 Flash across software engineer */
  'google/gemini-3.8-flash': {
    name: 'Google: Gemini 3.8 Flash',
    provider: 'Google',
    description:
      "Gemini 3.8 Flash is Google's most intelligent Flash model with significant gains from 3.7 Flash across software engineer",
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.825, completionPerMToken: 4.125 },
    modalities: ['text', 'image', 'video', 'file', 'audio'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 3.8 Flash is Google\'s most intelligent Flash model with significant gains from 3.7 Flash across software engineer */
  'google/gemini-3.8-flash:batch': {
    name: 'Google: Gemini 3.8 Flash (batch)',
    provider: 'Google',
    description:
      "Gemini 3.8 Flash is Google's most intelligent Flash model with significant gains from 3.7 Flash across software engineer",
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.375, completionPerMToken: 1.875 },
    modalities: ['text', 'image', 'video', 'file', 'audio'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 4 Argon is Google\'s flagship reasoning model, built for complex software engineering, deep mathematical and scien */
  'google/gemini-4-argon': {
    name: 'Google: Gemini 4 Argon',
    provider: 'Google',
    description:
      "Gemini 4 Argon is Google's flagship reasoning model, built for complex software engineering, deep mathematical and scien",
    contextLength: 1_048_576,
    maxCompletionTokens: 943_718,
    pricing: { promptPerMToken: 4, completionPerMToken: 20 },
    modalities: ['audio', 'file', 'image', 'text', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 4 Argon is Google\'s flagship reasoning model, built for complex software engineering, deep mathematical and scien */
  'google/gemini-4-argon:batch': {
    name: 'Google: Gemini 4 Argon (batch)',
    provider: 'Google',
    description:
      "Gemini 4 Argon is Google's flagship reasoning model, built for complex software engineering, deep mathematical and scien",
    contextLength: 1_048_576,
    maxCompletionTokens: 32_768,
    pricing: { promptPerMToken: 2, completionPerMToken: 10 },
    modalities: ['audio', 'file', 'image', 'text', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 4 Carbon is a frontier Gemini 4 model from Google for coding, agentic and complex reasoning work. It takes text,  */
  'google/gemini-4-carbon': {
    name: 'Google: Gemini 4 Carbon',
    provider: 'Google',
    description:
      'Gemini 4 Carbon is a frontier Gemini 4 model from Google for coding, agentic and complex reasoning work. It takes text, ',
    contextLength: 1_048_576,
    maxCompletionTokens: 943_718,
    pricing: { promptPerMToken: 4, completionPerMToken: 20 },
    modalities: ['audio', 'file', 'image', 'text', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 4 Carbon is a frontier Gemini 4 model from Google for coding, agentic and complex reasoning work. It takes text,  */
  'google/gemini-4-carbon:batch': {
    name: 'Google: Gemini 4 Carbon (batch)',
    provider: 'Google',
    description:
      'Gemini 4 Carbon is a frontier Gemini 4 model from Google for coding, agentic and complex reasoning work. It takes text, ',
    contextLength: 1_048_576,
    maxCompletionTokens: 943_718,
    pricing: { promptPerMToken: 2, completionPerMToken: 10 },
    modalities: ['audio', 'file', 'image', 'text', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 4 Hydrogen is the high-efficiency workhorse model of the Gemini 4 family from Google, built for high-throughput a */
  'google/gemini-4-hydrogen': {
    name: 'Google: Gemini 4 Hydrogen',
    provider: 'Google',
    description:
      'Gemini 4 Hydrogen is the high-efficiency workhorse model of the Gemini 4 family from Google, built for high-throughput a',
    contextLength: 1_048_576,
    maxCompletionTokens: 943_718,
    pricing: { promptPerMToken: 1.5, completionPerMToken: 7.5 },
    modalities: ['audio', 'file', 'image', 'text', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 4 Hydrogen is the high-efficiency workhorse model of the Gemini 4 family from Google, built for high-throughput a */
  'google/gemini-4-hydrogen:batch': {
    name: 'Google: Gemini 4 Hydrogen (batch)',
    provider: 'Google',
    description:
      'Gemini 4 Hydrogen is the high-efficiency workhorse model of the Gemini 4 family from Google, built for high-throughput a',
    contextLength: 1_048_576,
    maxCompletionTokens: 943_718,
    pricing: { promptPerMToken: 0.75, completionPerMToken: 3.75 },
    modalities: ['audio', 'file', 'image', 'text', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 4 Neon is a fast, mid-priced model in the Gemini 4 family from Google, built for coding and agentic work. It is s */
  'google/gemini-4-neon': {
    name: 'Google: Gemini 4 Neon',
    provider: 'Google',
    description:
      'Gemini 4 Neon is a fast, mid-priced model in the Gemini 4 family from Google, built for coding and agentic work. It is s',
    contextLength: 1_048_576,
    maxCompletionTokens: 943_718,
    pricing: { promptPerMToken: 3, completionPerMToken: 15 },
    modalities: ['audio', 'file', 'image', 'text', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini 4 Neon is a fast, mid-priced model in the Gemini 4 family from Google, built for coding and agentic work. It is s */
  'google/gemini-4-neon:batch': {
    name: 'Google: Gemini 4 Neon (batch)',
    provider: 'Google',
    description:
      'Gemini 4 Neon is a fast, mid-priced model in the Gemini 4 family from Google, built for coding and agentic work. It is s',
    contextLength: 1_048_576,
    maxCompletionTokens: 943_718,
    pricing: { promptPerMToken: 1.5, completionPerMToken: 7.5 },
    modalities: ['audio', 'file', 'image', 'text', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini Helium is Google’s successor to Gemini Hydrogen. It accepts text, images, audio, PDFs and video and generates tex */
  'google/gemini-helium': {
    name: 'Google: Gemini Helium',
    provider: 'Google',
    description:
      'Gemini Helium is Google’s successor to Gemini Hydrogen. It accepts text, images, audio, PDFs and video and generates tex',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 1.5, completionPerMToken: 7.5 },
    modalities: ['audio', 'file', 'image', 'text', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Gemini Helium is Google’s successor to Gemini Hydrogen. It accepts text, images, audio, PDFs and video and generates tex */
  'google/gemini-helium:batch': {
    name: 'Google: Gemini Helium (batch)',
    provider: 'Google',
    description:
      'Gemini Helium is Google’s successor to Gemini Hydrogen. It accepts text, images, audio, PDFs and video and generates tex',
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.75, completionPerMToken: 3.75 },
    modalities: ['audio', 'file', 'image', 'text', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Nano Banana 2.1 (Gemini Nano Banana 2.1) is Google\'s image generation and editing model on the Flash tier, succeeding Na */
  'google/gemini-nano-banana-2.1': {
    name: 'Google: Nano Banana 2.1',
    provider: 'Google',
    description:
      "Nano Banana 2.1 (Gemini Nano Banana 2.1) is Google's image generation and editing model on the Flash tier, succeeding Na",
    contextLength: 65_536,
    maxCompletionTokens: 58_982,
    pricing: { promptPerMToken: 1.5, completionPerMToken: 7.5 },
    modalities: ['image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Nano Banana 2.1 (Gemini Nano Banana 2.1) is Google\'s image generation and editing model on the Flash tier, succeeding Na */
  'google/gemini-nano-banana-2.1:batch': {
    name: 'Google: Nano Banana 2.1 (batch)',
    provider: 'Google',
    description:
      "Nano Banana 2.1 (Gemini Nano Banana 2.1) is Google's image generation and editing model on the Flash tier, succeeding Na",
    contextLength: 65_536,
    maxCompletionTokens: 58_982,
    pricing: { promptPerMToken: 0.75, completionPerMToken: 3.75 },
    modalities: ['image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Llama 3.2 3B is a 3-billion-parameter multilingual large language model, optimized for advanced natural language process */
  'meta-llama/llama-3.2-3b-instruct': {
    name: 'Meta: Llama 3.2 3B Instruct',
    provider: 'Meta',
    description:
      'Llama 3.2 3B is a 3-billion-parameter multilingual large language model, optimized for advanced natural language process',
    contextLength: 131_072,
    maxCompletionTokens: 117_964,
    pricing: { promptPerMToken: 0.05, completionPerMToken: 0.33 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: false, reasoning: false },
  },

  /** The Meta Llama 3.3 multilingual large language model (LLM) is a pretrained and instruction tuned generative model in 70B */
  'meta-llama/llama-3.3-70b-instruct': {
    name: 'Meta: Llama 3.3 70B Instruct',
    provider: 'Meta',
    description:
      'The Meta Llama 3.3 multilingual large language model (LLM) is a pretrained and instruction tuned generative model in 70B',
    contextLength: 131_072,
    maxCompletionTokens: 32_768,
    pricing: { promptPerMToken: 0.59, completionPerMToken: 0.79 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** Llama 4 Maverick 17B Instruct (128E) is a high-capacity multimodal language model from Meta, built on a mixture-of-exper */
  'meta-llama/llama-4-maverick': {
    name: 'Meta: Llama 4 Maverick',
    provider: 'Meta',
    description:
      'Llama 4 Maverick 17B Instruct (128E) is a high-capacity multimodal language model from Meta, built on a mixture-of-exper',
    contextLength: 524_288,
    maxCompletionTokens: 32_768,
    pricing: { promptPerMToken: 0.35, completionPerMToken: 1 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** Llama 4 Scout 17B Instruct (16E) is a mixture-of-experts (MoE) language model developed by Meta, activating 17 billion p */
  'meta-llama/llama-4-scout': {
    name: 'Meta: Llama 4 Scout',
    provider: 'Meta',
    description:
      'Llama 4 Scout 17B Instruct (16E) is a mixture-of-experts (MoE) language model developed by Meta, activating 17 billion p',
    contextLength: 1_310_720,
    maxCompletionTokens: 16_384,
    pricing: { promptPerMToken: 0.1, completionPerMToken: 0.3 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** Mistral\'s cutting-edge language model for coding released end of July 2025. Codestral specializes in low-latency, high-f */
  'mistralai/codestral-2508': {
    name: 'Mistral: Codestral 2508',
    provider: 'Mistral',
    description:
      "Mistral's cutting-edge language model for coding released end of July 2025. Codestral specializes in low-latency, high-f",
    contextLength: 256_000,
    maxCompletionTokens: 204_800,
    pricing: { promptPerMToken: 0.3, completionPerMToken: 0.9 },
    modalities: ['text', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** Mistral\'s cutting-edge language model for coding released end of July 2025. Codestral specializes in low-latency, high-f */
  'mistralai/codestral-2508:batch': {
    name: 'Mistral: Codestral 2508 (batch)',
    provider: 'Mistral',
    description:
      "Mistral's cutting-edge language model for coding released end of July 2025. Codestral specializes in low-latency, high-f",
    contextLength: 256_000,
    maxCompletionTokens: 204_800,
    pricing: { promptPerMToken: 0.15, completionPerMToken: 0.45 },
    modalities: ['text', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** The largest model in the Ministral 3 family, Ministral 3 14B offers frontier capabilities and performance comparable to  */
  'mistralai/ministral-14b-2512': {
    name: 'Mistral: Ministral 3 14B 2512',
    provider: 'Mistral',
    description:
      'The largest model in the Ministral 3 family, Ministral 3 14B offers frontier capabilities and performance comparable to ',
    contextLength: 262_144,
    maxCompletionTokens: 209_715,
    pricing: { promptPerMToken: 0.2, completionPerMToken: 0.2 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** The smallest model in the Ministral 3 family, Ministral 3 3B is a powerful, efficient tiny language model with vision ca */
  'mistralai/ministral-3b-2512': {
    name: 'Mistral: Ministral 3 3B 2512',
    provider: 'Mistral',
    description:
      'The smallest model in the Ministral 3 family, Ministral 3 3B is a powerful, efficient tiny language model with vision ca',
    contextLength: 131_072,
    maxCompletionTokens: 104_857,
    pricing: { promptPerMToken: 0.1, completionPerMToken: 0.1 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** A balanced model in the Ministral 3 family, Ministral 3 8B is a powerful, efficient tiny language model with vision capa */
  'mistralai/ministral-8b-2512': {
    name: 'Mistral: Ministral 3 8B 2512',
    provider: 'Mistral',
    description:
      'A balanced model in the Ministral 3 family, Ministral 3 8B is a powerful, efficient tiny language model with vision capa',
    contextLength: 262_144,
    maxCompletionTokens: 209_715,
    pricing: { promptPerMToken: 0.15, completionPerMToken: 0.15 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** A balanced model in the Ministral 3 family, Ministral 3 8B is a powerful, efficient tiny language model with vision capa */
  'mistralai/ministral-8b-2512:batch': {
    name: 'Mistral: Ministral 3 8B 2512 (batch)',
    provider: 'Mistral',
    description:
      'A balanced model in the Ministral 3 family, Ministral 3 8B is a powerful, efficient tiny language model with vision capa',
    contextLength: 262_144,
    maxCompletionTokens: 209_715,
    pricing: { promptPerMToken: 0.075, completionPerMToken: 0.075 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** Mistral 5 Flash aka NemoChonk is a frontier multimodal (text and image input) model from Mistral AI built for reasoning, */
  'mistralai/mistral-5-flash': {
    name: 'Mistral: Mistral 5 Flash',
    provider: 'Mistral',
    description:
      'Mistral 5 Flash aka NemoChonk is a frontier multimodal (text and image input) model from Mistral AI built for reasoning,',
    contextLength: 1_048_576,
    maxCompletionTokens: 262_144,
    pricing: { promptPerMToken: 0.084, completionPerMToken: 0.24 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Mistral 5 Nano aka NemoChonk is a frontier multimodal (text and image input) model from Mistral AI built for reasoning,  */
  'mistralai/mistral-5-nano': {
    name: 'Mistral: Mistral 5 Nano',
    provider: 'Mistral',
    description:
      'Mistral 5 Nano aka NemoChonk is a frontier multimodal (text and image input) model from Mistral AI built for reasoning, ',
    contextLength: 1_048_576,
    maxCompletionTokens: 262_144,
    pricing: { promptPerMToken: 0.042, completionPerMToken: 0.12 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Mistral Large 3 2512 is Mistral’s most capable model to date, featuring a sparse mixture-of-experts architecture with 41 */
  'mistralai/mistral-large-2512': {
    name: 'Mistral: Mistral Large 3 2512',
    provider: 'Mistral',
    description:
      'Mistral Large 3 2512 is Mistral’s most capable model to date, featuring a sparse mixture-of-experts architecture with 41',
    contextLength: 262_144,
    maxCompletionTokens: 209_715,
    pricing: { promptPerMToken: 0.5, completionPerMToken: 1.5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** Mistral Large 3 2512 is Mistral’s most capable model to date, featuring a sparse mixture-of-experts architecture with 41 */
  'mistralai/mistral-large-2512:batch': {
    name: 'Mistral: Mistral Large 3 2512 (batch)',
    provider: 'Mistral',
    description:
      'Mistral Large 3 2512 is Mistral’s most capable model to date, featuring a sparse mixture-of-experts architecture with 41',
    contextLength: 262_144,
    maxCompletionTokens: 209_715,
    pricing: { promptPerMToken: 0.25, completionPerMToken: 0.75 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** Mistral Large 4 is a frontier multimodal (text and image input) model from Mistral AI built for reasoning, coding, and a */
  'mistralai/mistral-large-4-0': {
    name: 'Mistral: Mistral Large 4',
    provider: 'Mistral',
    description:
      'Mistral Large 4 is a frontier multimodal (text and image input) model from Mistral AI built for reasoning, coding, and a',
    contextLength: 1_048_576,
    maxCompletionTokens: 262_144,
    pricing: { promptPerMToken: 0.7, completionPerMToken: 2.1 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Mistral Medium 3.5 is a dense 128B instruction-following model from Mistral AI. It supports text and image inputs with t */
  'mistralai/mistral-medium-3-5': {
    name: 'Mistral: Mistral Medium 3.5',
    provider: 'Mistral',
    description:
      'Mistral Medium 3.5 is a dense 128B instruction-following model from Mistral AI. It supports text and image inputs with t',
    contextLength: 262_144,
    maxCompletionTokens: 209_715,
    pricing: { promptPerMToken: 1.5, completionPerMToken: 7.5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Mistral Medium 3.5 is a dense 128B instruction-following model from Mistral AI. It supports text and image inputs with t */
  'mistralai/mistral-medium-3-5:batch': {
    name: 'Mistral: Mistral Medium 3.5 (batch)',
    provider: 'Mistral',
    description:
      'Mistral Medium 3.5 is a dense 128B instruction-following model from Mistral AI. It supports text and image inputs with t',
    contextLength: 262_144,
    maxCompletionTokens: 209_715,
    pricing: { promptPerMToken: 0.75, completionPerMToken: 3.75 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** A 12B parameter model with a 128k token context length built by Mistral in collaboration with NVIDIA. The model is multi */
  'mistralai/mistral-nemo:tee': {
    name: 'Mistral: Mistral Nemo (TEE)',
    provider: 'Mistral',
    description:
      'A 12B parameter model with a 128k token context length built by Mistral in collaboration with NVIDIA. The model is multi',
    contextLength: 131_072,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.03, completionPerMToken: 0.03 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** GPT-4.1 is a flagship large language model optimized for advanced instruction following, real-world software engineering */
  'openai/gpt-4.1': {
    name: 'OpenAI: GPT-4.1',
    provider: 'OpenAI',
    description:
      'GPT-4.1 is a flagship large language model optimized for advanced instruction following, real-world software engineering',
    contextLength: 1_047_576,
    maxCompletionTokens: 32_768,
    pricing: { promptPerMToken: 2, completionPerMToken: 8 },
    modalities: ['image', 'text', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** GPT-4.1 Mini is a mid-sized model delivering performance competitive with GPT-4o at substantially lower latency and cost */
  'openai/gpt-4.1-mini': {
    name: 'OpenAI: GPT-4.1 Mini',
    provider: 'OpenAI',
    description:
      'GPT-4.1 Mini is a mid-sized model delivering performance competitive with GPT-4o at substantially lower latency and cost',
    contextLength: 1_047_576,
    maxCompletionTokens: 32_768,
    pricing: { promptPerMToken: 0.4, completionPerMToken: 1.6 },
    modalities: ['image', 'text', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** GPT-4.1 Mini is a mid-sized model delivering performance competitive with GPT-4o at substantially lower latency and cost */
  'openai/gpt-4.1-mini:batch': {
    name: 'OpenAI: GPT-4.1 Mini (batch)',
    provider: 'OpenAI',
    description:
      'GPT-4.1 Mini is a mid-sized model delivering performance competitive with GPT-4o at substantially lower latency and cost',
    contextLength: 1_047_576,
    maxCompletionTokens: 32_768,
    pricing: { promptPerMToken: 0.2, completionPerMToken: 0.8 },
    modalities: ['image', 'text', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** For tasks that demand low latency, GPT‑4.1 nano is the fastest and cheapest model in the GPT-4.1 series. It delivers exc */
  'openai/gpt-4.1-nano': {
    name: 'OpenAI: GPT-4.1 Nano',
    provider: 'OpenAI',
    description:
      'For tasks that demand low latency, GPT‑4.1 nano is the fastest and cheapest model in the GPT-4.1 series. It delivers exc',
    contextLength: 1_047_576,
    maxCompletionTokens: 942_818,
    pricing: { promptPerMToken: 0.1, completionPerMToken: 0.4 },
    modalities: ['image', 'text', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** GPT-4.1 is a flagship large language model optimized for advanced instruction following, real-world software engineering */
  'openai/gpt-4.1:batch': {
    name: 'OpenAI: GPT-4.1 (batch)',
    provider: 'OpenAI',
    description:
      'GPT-4.1 is a flagship large language model optimized for advanced instruction following, real-world software engineering',
    contextLength: 1_047_576,
    maxCompletionTokens: 32_768,
    pricing: { promptPerMToken: 1, completionPerMToken: 4 },
    modalities: ['image', 'text', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** GPT-4o ("o" for "omni") is OpenAI\'s latest AI model, supporting both text and image inputs with text outputs. It maintai */
  'openai/gpt-4o': {
    name: 'OpenAI: GPT-4o',
    provider: 'OpenAI',
    description:
      'GPT-4o ("o" for "omni") is OpenAI\'s latest AI model, supporting both text and image inputs with text outputs. It maintai',
    contextLength: 128_000,
    maxCompletionTokens: 16_384,
    pricing: { promptPerMToken: 2.5, completionPerMToken: 10 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** GPT-4o mini is OpenAI\'s newest model after [GPT-4 Omni](/models/openai/gpt-4o), supporting both text and image inputs wi */
  'openai/gpt-4o-mini': {
    name: 'OpenAI: GPT-4o-mini',
    provider: 'OpenAI',
    description:
      "GPT-4o mini is OpenAI's newest model after [GPT-4 Omni](/models/openai/gpt-4o), supporting both text and image inputs wi",
    contextLength: 128_000,
    maxCompletionTokens: 16_384,
    pricing: { promptPerMToken: 0.15, completionPerMToken: 0.6 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** GPT-4o mini is OpenAI\'s newest model after [GPT-4 Omni](/models/openai/gpt-4o), supporting both text and image inputs wi */
  'openai/gpt-4o-mini:batch': {
    name: 'OpenAI: GPT-4o-mini (batch)',
    provider: 'OpenAI',
    description:
      "GPT-4o mini is OpenAI's newest model after [GPT-4 Omni](/models/openai/gpt-4o), supporting both text and image inputs wi",
    contextLength: 128_000,
    maxCompletionTokens: 16_384,
    pricing: { promptPerMToken: 0.075, completionPerMToken: 0.3 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** GPT-4o ("o" for "omni") is OpenAI\'s latest AI model, supporting both text and image inputs with text outputs. It maintai */
  'openai/gpt-4o:batch': {
    name: 'OpenAI: GPT-4o (batch)',
    provider: 'OpenAI',
    description:
      'GPT-4o ("o" for "omni") is OpenAI\'s latest AI model, supporting both text and image inputs with text outputs. It maintai',
    contextLength: 128_000,
    maxCompletionTokens: 16_384,
    pricing: { promptPerMToken: 1.25, completionPerMToken: 5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** GPT-5 is OpenAI’s most advanced model, offering major improvements in reasoning, code quality, and user experience. It i */
  'openai/gpt-5': {
    name: 'OpenAI: GPT-5',
    provider: 'OpenAI',
    description:
      'GPT-5 is OpenAI’s most advanced model, offering major improvements in reasoning, code quality, and user experience. It i',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1.25, completionPerMToken: 10 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5 Mini is a compact version of GPT-5, designed to handle lighter-weight reasoning tasks. It provides the same instru */
  'openai/gpt-5-mini': {
    name: 'OpenAI: GPT-5 Mini',
    provider: 'OpenAI',
    description:
      'GPT-5 Mini is a compact version of GPT-5, designed to handle lighter-weight reasoning tasks. It provides the same instru',
    contextLength: 400_000,
    maxCompletionTokens: 360_000,
    pricing: { promptPerMToken: 0.25, completionPerMToken: 2 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5-Nano is the smallest and fastest variant in the GPT-5 system, optimized for developer tools, rapid interactions, a */
  'openai/gpt-5-nano': {
    name: 'OpenAI: GPT-5 Nano',
    provider: 'OpenAI',
    description:
      'GPT-5-Nano is the smallest and fastest variant in the GPT-5 system, optimized for developer tools, rapid interactions, a',
    contextLength: 400_000,
    maxCompletionTokens: 360_000,
    pricing: { promptPerMToken: 0.05, completionPerMToken: 0.4 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.1 is the latest frontier-grade model in the GPT-5 series, offering stronger general-purpose reasoning, improved in */
  'openai/gpt-5.1': {
    name: 'OpenAI: GPT-5.1',
    provider: 'OpenAI',
    description:
      'GPT-5.1 is the latest frontier-grade model in the GPT-5 series, offering stronger general-purpose reasoning, improved in',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1.25, completionPerMToken: 10 },
    modalities: ['image', 'text', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.1-Codex is a specialized version of GPT-5.1 optimized for software engineering and coding workflows. It is designe */
  'openai/gpt-5.1-codex': {
    name: 'OpenAI: GPT-5.1-Codex',
    provider: 'OpenAI',
    description:
      'GPT-5.1-Codex is a specialized version of GPT-5.1 optimized for software engineering and coding workflows. It is designe',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1.25, completionPerMToken: 10 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.1-Codex-Max is OpenAI’s latest agentic coding model, designed for long-running, high-context software development  */
  'openai/gpt-5.1-codex-max': {
    name: 'OpenAI: GPT-5.1-Codex-Max',
    provider: 'OpenAI',
    description:
      'GPT-5.1-Codex-Max is OpenAI’s latest agentic coding model, designed for long-running, high-context software development ',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1.25, completionPerMToken: 10 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.1-Codex-Mini is a smaller and faster version of GPT-5.1-Codex */
  'openai/gpt-5.1-codex-mini': {
    name: 'OpenAI: GPT-5.1-Codex-Mini',
    provider: 'OpenAI',
    description: 'GPT-5.1-Codex-Mini is a smaller and faster version of GPT-5.1-Codex',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.25, completionPerMToken: 2 },
    modalities: ['image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.1 is the latest frontier-grade model in the GPT-5 series, offering stronger general-purpose reasoning, improved in */
  'openai/gpt-5.1:batch': {
    name: 'OpenAI: GPT-5.1 (batch)',
    provider: 'OpenAI',
    description:
      'GPT-5.1 is the latest frontier-grade model in the GPT-5 series, offering stronger general-purpose reasoning, improved in',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.625, completionPerMToken: 5 },
    modalities: ['image', 'text', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.2 is the latest frontier-grade model in the GPT-5 series, offering stronger agentic and long context perfomance co */
  'openai/gpt-5.2': {
    name: 'OpenAI: GPT-5.2',
    provider: 'OpenAI',
    description:
      'GPT-5.2 is the latest frontier-grade model in the GPT-5 series, offering stronger agentic and long context perfomance co',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1.75, completionPerMToken: 14 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.2 Chat (AKA Instant) is the fast, lightweight member of the 5.2 family, optimized for low-latency chat while retai */
  'openai/gpt-5.2-chat': {
    name: 'OpenAI: GPT-5.2 Chat',
    provider: 'OpenAI',
    description:
      'GPT-5.2 Chat (AKA Instant) is the fast, lightweight member of the 5.2 family, optimized for low-latency chat while retai',
    contextLength: 128_000,
    maxCompletionTokens: 32_000,
    pricing: { promptPerMToken: 1.75, completionPerMToken: 14 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** GPT-5.2-Codex is an upgraded version of GPT-5.1-Codex optimized for software engineering and coding workflows. It is des */
  'openai/gpt-5.2-codex': {
    name: 'OpenAI: GPT-5.2-Codex',
    provider: 'OpenAI',
    description:
      'GPT-5.2-Codex is an upgraded version of GPT-5.1-Codex optimized for software engineering and coding workflows. It is des',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1.75, completionPerMToken: 14 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.2 Pro is OpenAI’s most advanced model, offering major improvements in agentic coding and long context performance  */
  'openai/gpt-5.2-pro:batch': {
    name: 'OpenAI: GPT-5.2 Pro (batch)',
    provider: 'OpenAI',
    description:
      'GPT-5.2 Pro is OpenAI’s most advanced model, offering major improvements in agentic coding and long context performance ',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 10.5, completionPerMToken: 84 },
    modalities: ['image', 'text', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.2 is the latest frontier-grade model in the GPT-5 series, offering stronger agentic and long context perfomance co */
  'openai/gpt-5.2:batch': {
    name: 'OpenAI: GPT-5.2 (batch)',
    provider: 'OpenAI',
    description:
      'GPT-5.2 is the latest frontier-grade model in the GPT-5 series, offering stronger agentic and long context perfomance co',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.875, completionPerMToken: 7 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.3-Codex is OpenAI’s most advanced agentic coding model, combining the frontier software engineering performance of */
  'openai/gpt-5.3-codex': {
    name: 'OpenAI: GPT-5.3-Codex',
    provider: 'OpenAI',
    description:
      'GPT-5.3-Codex is OpenAI’s most advanced agentic coding model, combining the frontier software engineering performance of',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1.75, completionPerMToken: 14 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.4 is OpenAI’s latest frontier model, unifying the Codex and GPT lines into a single system. It features a 1M+ toke */
  'openai/gpt-5.4': {
    name: 'OpenAI: GPT-5.4',
    provider: 'OpenAI',
    description:
      'GPT-5.4 is OpenAI’s latest frontier model, unifying the Codex and GPT lines into a single system. It features a 1M+ toke',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2.5, completionPerMToken: 15 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** [GPT-5.4](https://openrouter.ai/openai/gpt-5.4) Image 2 combines OpenAI\'s GPT-5.4 model with state-of-the-art image gene */
  'openai/gpt-5.4-image-2': {
    name: 'OpenAI: GPT-5.4 Image 2',
    provider: 'OpenAI',
    description:
      "[GPT-5.4](https://openrouter.ai/openai/gpt-5.4) Image 2 combines OpenAI's GPT-5.4 model with state-of-the-art image gene",
    contextLength: 272_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 8, completionPerMToken: 15 },
    modalities: ['image', 'text', 'file'],
    capabilities: { structuredOutput: true, tools: false, reasoning: true },
  },

  /** GPT-5.4 mini brings the core capabilities of GPT-5.4 to a faster, more efficient model optimized for high-throughput wor */
  'openai/gpt-5.4-mini': {
    name: 'OpenAI: GPT-5.4 Mini',
    provider: 'OpenAI',
    description:
      'GPT-5.4 mini brings the core capabilities of GPT-5.4 to a faster, more efficient model optimized for high-throughput wor',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.75, completionPerMToken: 4.5 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.4 mini brings the core capabilities of GPT-5.4 to a faster, more efficient model optimized for high-throughput wor */
  'openai/gpt-5.4-mini:batch': {
    name: 'OpenAI: GPT-5.4 Mini (batch)',
    provider: 'OpenAI',
    description:
      'GPT-5.4 mini brings the core capabilities of GPT-5.4 to a faster, more efficient model optimized for high-throughput wor',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.375, completionPerMToken: 2.25 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.4 nano is the most lightweight and cost-efficient variant of the GPT-5.4 family, optimized for speed-critical and  */
  'openai/gpt-5.4-nano': {
    name: 'OpenAI: GPT-5.4 Nano',
    provider: 'OpenAI',
    description:
      'GPT-5.4 nano is the most lightweight and cost-efficient variant of the GPT-5.4 family, optimized for speed-critical and ',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.2, completionPerMToken: 1.25 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.4 nano is the most lightweight and cost-efficient variant of the GPT-5.4 family, optimized for speed-critical and  */
  'openai/gpt-5.4-nano:batch': {
    name: 'OpenAI: GPT-5.4 Nano (batch)',
    provider: 'OpenAI',
    description:
      'GPT-5.4 nano is the most lightweight and cost-efficient variant of the GPT-5.4 family, optimized for speed-critical and ',
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.1, completionPerMToken: 0.625 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.4 Pro is OpenAI\'s most advanced model, building on GPT-5.4\'s unified architecture with enhanced reasoning capabili */
  'openai/gpt-5.4-pro:batch': {
    name: 'OpenAI: GPT-5.4 Pro (batch)',
    provider: 'OpenAI',
    description:
      "GPT-5.4 Pro is OpenAI's most advanced model, building on GPT-5.4's unified architecture with enhanced reasoning capabili",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 15, completionPerMToken: 90 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.4 is OpenAI’s latest frontier model, unifying the Codex and GPT lines into a single system. It features a 1M+ toke */
  'openai/gpt-5.4:batch': {
    name: 'OpenAI: GPT-5.4 (batch)',
    provider: 'OpenAI',
    description:
      'GPT-5.4 is OpenAI’s latest frontier model, unifying the Codex and GPT lines into a single system. It features a 1M+ toke',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1.25, completionPerMToken: 7.5 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.5 is OpenAI’s frontier model designed for complex professional workloads, building on GPT-5.4 with stronger reason */
  'openai/gpt-5.5': {
    name: 'OpenAI: GPT-5.5',
    provider: 'OpenAI',
    description:
      'GPT-5.5 is OpenAI’s frontier model designed for complex professional workloads, building on GPT-5.4 with stronger reason',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 5, completionPerMToken: 30 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.5 Pro is OpenAI’s high-capability model optimized for deep reasoning and accuracy on complex, high-stakes workload */
  'openai/gpt-5.5-pro:batch': {
    name: 'OpenAI: GPT-5.5 Pro (batch)',
    provider: 'OpenAI',
    description:
      'GPT-5.5 Pro is OpenAI’s high-capability model optimized for deep reasoning and accuracy on complex, high-stakes workload',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 15, completionPerMToken: 90 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.5 is OpenAI’s frontier model designed for complex professional workloads, building on GPT-5.4 with stronger reason */
  'openai/gpt-5.5:batch': {
    name: 'OpenAI: GPT-5.5 (batch)',
    provider: 'OpenAI',
    description:
      'GPT-5.5 is OpenAI’s frontier model designed for complex professional workloads, building on GPT-5.4 with stronger reason',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2.5, completionPerMToken: 15 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.6 Cyber is OpenAI\'s purpose-trained cybersecurity model for approved defenders conducting authorized vulnerability */
  'openai/gpt-5.6-cyber': {
    name: 'OpenAI: GPT-5.6 Cyber',
    provider: 'OpenAI',
    description:
      "GPT-5.6 Cyber is OpenAI's purpose-trained cybersecurity model for approved defenders conducting authorized vulnerability",
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 12.5, completionPerMToken: 75 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.6 Luna is a fast, cost-efficient model in OpenAI\'s GPT-5.6 series. It is suited for high-volume, latency-sensitive */
  'openai/gpt-5.6-luna': {
    name: 'OpenAI: GPT-5.6 Luna',
    provider: 'OpenAI',
    description:
      "GPT-5.6 Luna is a fast, cost-efficient model in OpenAI's GPT-5.6 series. It is suited for high-volume, latency-sensitive",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.2, completionPerMToken: 1.2 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.6 Luna Pro is the same underlying model as [GPT-5.6 Luna](https://openrouter.ai/openai/gpt-5.6-luna), served with  */
  'openai/gpt-5.6-luna-pro:batch': {
    name: 'OpenAI: GPT-5.6 Luna Pro (batch)',
    provider: 'OpenAI',
    description:
      'GPT-5.6 Luna Pro is the same underlying model as [GPT-5.6 Luna](https://openrouter.ai/openai/gpt-5.6-luna), served with ',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.1, completionPerMToken: 0.6 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.6 Luna is a fast, cost-efficient model in OpenAI\'s GPT-5.6 series. It is suited for high-volume, latency-sensitive */
  'openai/gpt-5.6-luna:batch': {
    name: 'OpenAI: GPT-5.6 Luna (batch)',
    provider: 'OpenAI',
    description:
      "GPT-5.6 Luna is a fast, cost-efficient model in OpenAI's GPT-5.6 series. It is suited for high-volume, latency-sensitive",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.1, completionPerMToken: 0.6 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.6 Sol is the flagship model in OpenAI\'s GPT-5.6 series. It is suited for complex reasoning, coding, and agentic wo */
  'openai/gpt-5.6-sol': {
    name: 'OpenAI: GPT-5.6 Sol',
    provider: 'OpenAI',
    description:
      "GPT-5.6 Sol is the flagship model in OpenAI's GPT-5.6 series. It is suited for complex reasoning, coding, and agentic wo",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 5.5, completionPerMToken: 33 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.6 Sol Pro is the same underlying model as [GPT-5.6 Sol](https://openrouter.ai/openai/gpt-5.6-sol), served with `re */
  'openai/gpt-5.6-sol-pro:batch': {
    name: 'OpenAI: GPT-5.6 Sol Pro (batch)',
    provider: 'OpenAI',
    description:
      'GPT-5.6 Sol Pro is the same underlying model as [GPT-5.6 Sol](https://openrouter.ai/openai/gpt-5.6-sol), served with `re',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2.5, completionPerMToken: 15 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.6 Sol is the flagship model in OpenAI\'s GPT-5.6 series. It is suited for complex reasoning, coding, and agentic wo */
  'openai/gpt-5.6-sol:batch': {
    name: 'OpenAI: GPT-5.6 Sol (batch)',
    provider: 'OpenAI',
    description:
      "GPT-5.6 Sol is the flagship model in OpenAI's GPT-5.6 series. It is suited for complex reasoning, coding, and agentic wo",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2.5, completionPerMToken: 15 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.6 Terra is a balanced model in OpenAI\'s GPT-5.6 series, positioned between the flagship Sol tier and the cost-effi */
  'openai/gpt-5.6-terra': {
    name: 'OpenAI: GPT-5.6 Terra',
    provider: 'OpenAI',
    description:
      "GPT-5.6 Terra is a balanced model in OpenAI's GPT-5.6 series, positioned between the flagship Sol tier and the cost-effi",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2, completionPerMToken: 12 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.6 Terra Pro is the same underlying model as [GPT-5.6 Terra](https://openrouter.ai/openai/gpt-5.6-terra), served wi */
  'openai/gpt-5.6-terra-pro:batch': {
    name: 'OpenAI: GPT-5.6 Terra Pro (batch)',
    provider: 'OpenAI',
    description:
      'GPT-5.6 Terra Pro is the same underlying model as [GPT-5.6 Terra](https://openrouter.ai/openai/gpt-5.6-terra), served wi',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1, completionPerMToken: 6 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-5.6 Terra is a balanced model in OpenAI\'s GPT-5.6 series, positioned between the flagship Sol tier and the cost-effi */
  'openai/gpt-5.6-terra:batch': {
    name: 'OpenAI: GPT-5.6 Terra (batch)',
    provider: 'OpenAI',
    description:
      "GPT-5.6 Terra is a balanced model in OpenAI's GPT-5.6 series, positioned between the flagship Sol tier and the cost-effi",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1, completionPerMToken: 6 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6 Astra is OpenAI\'s flagship model for demanding end-to-end work. It is suited for advanced analysis, software engin */
  'openai/gpt-6-astra': {
    name: 'OpenAI: GPT-6 Astra',
    provider: 'OpenAI',
    description:
      "GPT-6 Astra is OpenAI's flagship model for demanding end-to-end work. It is suited for advanced analysis, software engin",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 10, completionPerMToken: 50 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6 Astra Pro is the same underlying model as [GPT-6 Astra](https://openrouter.ai/openai/gpt-6-astra), served with `re */
  'openai/gpt-6-astra-pro:batch': {
    name: 'OpenAI: GPT-6 Astra Pro (batch)',
    provider: 'OpenAI',
    description:
      'GPT-6 Astra Pro is the same underlying model as [GPT-6 Astra](https://openrouter.ai/openai/gpt-6-astra), served with `re',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 5, completionPerMToken: 25 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6 Astra is OpenAI\'s flagship model for demanding end-to-end work. It is suited for advanced analysis, software engin */
  'openai/gpt-6-astra:batch': {
    name: 'OpenAI: GPT-6 Astra (batch)',
    provider: 'OpenAI',
    description:
      "GPT-6 Astra is OpenAI's flagship model for demanding end-to-end work. It is suited for advanced analysis, software engin",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 5, completionPerMToken: 25 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6 Luna is the fast, cost-efficient model in OpenAI\'s GPT-6 series, positioned below GPT-6 Sol. It is suited for high */
  'openai/gpt-6-luna': {
    name: 'OpenAI: GPT-6 Luna',
    provider: 'OpenAI',
    description:
      "GPT-6 Luna is the fast, cost-efficient model in OpenAI's GPT-6 series, positioned below GPT-6 Sol. It is suited for high",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.1, completionPerMToken: 0.5 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6 Luna Pro is the same underlying model as [GPT-6 Luna](https://openrouter.ai/openai/gpt-6-luna), served with `reaso */
  'openai/gpt-6-luna-pro:batch': {
    name: 'OpenAI: GPT-6 Luna Pro (batch)',
    provider: 'OpenAI',
    description:
      'GPT-6 Luna Pro is the same underlying model as [GPT-6 Luna](https://openrouter.ai/openai/gpt-6-luna), served with `reaso',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.05, completionPerMToken: 0.25 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6 Luna is the fast, cost-efficient model in OpenAI\'s GPT-6 series, positioned below GPT-6 Sol. It is suited for high */
  'openai/gpt-6-luna:batch': {
    name: 'OpenAI: GPT-6 Luna (batch)',
    provider: 'OpenAI',
    description:
      "GPT-6 Luna is the fast, cost-efficient model in OpenAI's GPT-6 series, positioned below GPT-6 Sol. It is suited for high",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.05, completionPerMToken: 0.25 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6 Sol is the cost-efficient high-end model in OpenAI\'s GPT-6 series, positioned below the flagship GPT-6 Astra and a */
  'openai/gpt-6-sol': {
    name: 'OpenAI: GPT-6 Sol',
    provider: 'OpenAI',
    description:
      "GPT-6 Sol is the cost-efficient high-end model in OpenAI's GPT-6 series, positioned below the flagship GPT-6 Astra and a",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2, completionPerMToken: 10 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6 Sol Pro is the same underlying model as [GPT-6 Sol](https://openrouter.ai/openai/gpt-6-sol), served with `reasonin */
  'openai/gpt-6-sol-pro:batch': {
    name: 'OpenAI: GPT-6 Sol Pro (batch)',
    provider: 'OpenAI',
    description:
      'GPT-6 Sol Pro is the same underlying model as [GPT-6 Sol](https://openrouter.ai/openai/gpt-6-sol), served with `reasonin',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1, completionPerMToken: 5 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6 Sol is the cost-efficient high-end model in OpenAI\'s GPT-6 series, positioned below the flagship GPT-6 Astra and a */
  'openai/gpt-6-sol:batch': {
    name: 'OpenAI: GPT-6 Sol (batch)',
    provider: 'OpenAI',
    description:
      "GPT-6 Sol is the cost-efficient high-end model in OpenAI's GPT-6 series, positioned below the flagship GPT-6 Astra and a",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1, completionPerMToken: 5 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6.1 Sol is an upgrade to GPT-6 Sol from OpenAI, positioned below the flagship GPT-6 Astra in the GPT-6 series. It is */
  'openai/gpt-6.1-sol': {
    name: 'OpenAI: GPT-6.1 Sol',
    provider: 'OpenAI',
    description:
      'GPT-6.1 Sol is an upgrade to GPT-6 Sol from OpenAI, positioned below the flagship GPT-6 Astra in the GPT-6 series. It is',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2, completionPerMToken: 10 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6.1 Sol Pro is the same underlying model as [GPT-6.1 Sol](https://openrouter.ai/openai/gpt-6.1-sol), served with `re */
  'openai/gpt-6.1-sol-pro:batch': {
    name: 'OpenAI: GPT-6.1 Sol Pro (batch)',
    provider: 'OpenAI',
    description:
      'GPT-6.1 Sol Pro is the same underlying model as [GPT-6.1 Sol](https://openrouter.ai/openai/gpt-6.1-sol), served with `re',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1, completionPerMToken: 5 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6.1 Sol is an upgrade to GPT-6 Sol from OpenAI, positioned below the flagship GPT-6 Astra in the GPT-6 series. It is */
  'openai/gpt-6.1-sol:batch': {
    name: 'OpenAI: GPT-6.1 Sol (batch)',
    provider: 'OpenAI',
    description:
      'GPT-6.1 Sol is an upgrade to GPT-6 Sol from OpenAI, positioned below the flagship GPT-6 Astra in the GPT-6 series. It is',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1, completionPerMToken: 5 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6.1 Terra is the mid-tier model in OpenAI\'s GPT-6.1 series, priced below GPT-6.1 Sol. It is suited for everyday agen */
  'openai/gpt-6.1-terra': {
    name: 'OpenAI: GPT-6.1 Terra',
    provider: 'OpenAI',
    description:
      "GPT-6.1 Terra is the mid-tier model in OpenAI's GPT-6.1 series, priced below GPT-6.1 Sol. It is suited for everyday agen",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1, completionPerMToken: 5 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6.1 Terra Pro is the same underlying model as [GPT-6.1 Terra](https://openrouter.ai/openai/gpt-6.1-terra), served wi */
  'openai/gpt-6.1-terra-pro:batch': {
    name: 'OpenAI: GPT-6.1 Terra Pro (batch)',
    provider: 'OpenAI',
    description:
      'GPT-6.1 Terra Pro is the same underlying model as [GPT-6.1 Terra](https://openrouter.ai/openai/gpt-6.1-terra), served wi',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.5, completionPerMToken: 2.5 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6.1 Terra is the mid-tier model in OpenAI\'s GPT-6.1 series, priced below GPT-6.1 Sol. It is suited for everyday agen */
  'openai/gpt-6.1-terra:batch': {
    name: 'OpenAI: GPT-6.1 Terra (batch)',
    provider: 'OpenAI',
    description:
      "GPT-6.1 Terra is the mid-tier model in OpenAI's GPT-6.1 series, priced below GPT-6.1 Sol. It is suited for everyday agen",
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 0.5, completionPerMToken: 2.5 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6.2 Astra is the flagship model in the GPT-6.2 series from OpenAI, built for the hardest projects. It is suited for  */
  'openai/gpt-6.2-astra': {
    name: 'OpenAI: GPT-6.2 Astra',
    provider: 'OpenAI',
    description:
      'GPT-6.2 Astra is the flagship model in the GPT-6.2 series from OpenAI, built for the hardest projects. It is suited for ',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 8, completionPerMToken: 40 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6.2 Astra Pro is the same underlying model as [GPT-6.2 Astra](https://openrouter.ai/openai/gpt-6.2-astra), served wi */
  'openai/gpt-6.2-astra-pro:batch': {
    name: 'OpenAI: GPT-6.2 Astra Pro (batch)',
    provider: 'OpenAI',
    description:
      'GPT-6.2 Astra Pro is the same underlying model as [GPT-6.2 Astra](https://openrouter.ai/openai/gpt-6.2-astra), served wi',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 4, completionPerMToken: 20 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6.2 Astra is the flagship model in the GPT-6.2 series from OpenAI, built for the hardest projects. It is suited for  */
  'openai/gpt-6.2-astra:batch': {
    name: 'OpenAI: GPT-6.2 Astra (batch)',
    provider: 'OpenAI',
    description:
      'GPT-6.2 Astra is the flagship model in the GPT-6.2 series from OpenAI, built for the hardest projects. It is suited for ',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 4, completionPerMToken: 20 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6.2 Cyber is a reasoning model from OpenAI for authorized security research. It can help maintainers review code, wr */
  'openai/gpt-6.2-cyber': {
    name: 'OpenAI: GPT-6.2 Cyber',
    provider: 'OpenAI',
    description:
      'GPT-6.2 Cyber is a reasoning model from OpenAI for authorized security research. It can help maintainers review code, wr',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 40, completionPerMToken: 200 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: false, reasoning: true },
  },

  /** GPT-6.2 Sol is an upgrade to GPT-6.1 Sol from OpenAI, positioned below the flagship GPT-6.2 Astra in the GPT-6.2 series. */
  'openai/gpt-6.2-sol': {
    name: 'OpenAI: GPT-6.2 Sol',
    provider: 'OpenAI',
    description:
      'GPT-6.2 Sol is an upgrade to GPT-6.1 Sol from OpenAI, positioned below the flagship GPT-6.2 Astra in the GPT-6.2 series.',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 2, completionPerMToken: 10 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6.2 Sol Pro is the same underlying model as [GPT-6.2 Sol](https://openrouter.ai/openai/gpt-6.2-sol), served with `re */
  'openai/gpt-6.2-sol-pro:batch': {
    name: 'OpenAI: GPT-6.2 Sol Pro (batch)',
    provider: 'OpenAI',
    description:
      'GPT-6.2 Sol Pro is the same underlying model as [GPT-6.2 Sol](https://openrouter.ai/openai/gpt-6.2-sol), served with `re',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1, completionPerMToken: 5 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6.2 Sol is an upgrade to GPT-6.1 Sol from OpenAI, positioned below the flagship GPT-6.2 Astra in the GPT-6.2 series. */
  'openai/gpt-6.2-sol:batch': {
    name: 'OpenAI: GPT-6.2 Sol (batch)',
    provider: 'OpenAI',
    description:
      'GPT-6.2 Sol is an upgrade to GPT-6.1 Sol from OpenAI, positioned below the flagship GPT-6.2 Astra in the GPT-6.2 series.',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 1, completionPerMToken: 5 },
    modalities: ['file', 'image', 'text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6.3 Astra is the flagship model in the GPT-6.3 series from OpenAI, built for the hardest work. It is suited for agen */
  'openai/gpt-6.3-astra': {
    name: 'OpenAI: GPT-6.3 Astra',
    provider: 'OpenAI',
    description:
      'GPT-6.3 Astra is the flagship model in the GPT-6.3 series from OpenAI, built for the hardest work. It is suited for agen',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 8, completionPerMToken: 40 },
    modalities: ['file', 'image', 'text', 'audio'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT-6.3 Astra is the flagship model in the GPT-6.3 series from OpenAI, built for the hardest work. It is suited for agen */
  'openai/gpt-6.3-astra:batch': {
    name: 'OpenAI: GPT-6.3 Astra (batch)',
    provider: 'OpenAI',
    description:
      'GPT-6.3 Astra is the flagship model in the GPT-6.3 series from OpenAI, built for the hardest work. It is suited for agen',
    contextLength: 1_050_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 4, completionPerMToken: 20 },
    modalities: ['file', 'image', 'text', 'audio'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** GPT Chat Latest points to OpenAI\'s stable API alias `chat-latest` that always resolves to the latest Instant chat model  */
  'openai/gpt-chat-latest': {
    name: 'OpenAI: GPT Chat Latest',
    provider: 'OpenAI',
    description:
      "GPT Chat Latest points to OpenAI's stable API alias `chat-latest` that always resolves to the latest Instant chat model ",
    contextLength: 400_000,
    maxCompletionTokens: 128_000,
    pricing: { promptPerMToken: 5, completionPerMToken: 30 },
    modalities: ['text', 'image', 'file'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** Qwen3-235B-A22B-Instruct-2507 is a multilingual, instruction-tuned mixture-of-experts language model based on the Qwen3- */
  'qwen/qwen3-235b-a22b-2507': {
    name: 'Qwen: Qwen3 235B A22B Instruct 2507',
    provider: 'Qwen',
    description:
      'Qwen3-235B-A22B-Instruct-2507 is a multilingual, instruction-tuned mixture-of-experts language model based on the Qwen3-',
    contextLength: 262_144,
    maxCompletionTokens: 235_929,
    pricing: { promptPerMToken: 0.14, completionPerMToken: 0.8 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** Qwen3-32B is a dense 32.8B parameter causal language model from the Qwen3 series, optimized for both complex reasoning a */
  'qwen/qwen3-32b': {
    name: 'Qwen: Qwen3 32B',
    provider: 'Qwen',
    description:
      'Qwen3-32B is a dense 32.8B parameter causal language model from the Qwen3 series, optimized for both complex reasoning a',
    contextLength: 131_072,
    maxCompletionTokens: 16_384,
    pricing: { promptPerMToken: 0.08, completionPerMToken: 0.28 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3-Coder-480B-A35B-Instruct is a Mixture-of-Experts (MoE) code generation model developed by the Qwen team. It is opt */
  'qwen/qwen3-coder': {
    name: 'Qwen: Qwen3 Coder 480B A35B',
    provider: 'Qwen',
    description:
      'Qwen3-Coder-480B-A35B-Instruct is a Mixture-of-Experts (MoE) code generation model developed by the Qwen team. It is opt',
    contextLength: 262_144,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.3, completionPerMToken: 1 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** Qwen3-Coder-Next is an open-weight causal language model optimized for coding agents and local development workflows. It */
  'qwen/qwen3-coder-next:tee': {
    name: 'Qwen: Qwen3 Coder Next (TEE)',
    provider: 'Qwen',
    description:
      'Qwen3-Coder-Next is an open-weight causal language model optimized for coding agents and local development workflows. It',
    contextLength: 262_144,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.11, completionPerMToken: 0.8 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: false },
  },

  /** The Qwen3.5 122B-A10B native vision-language model is built on a hybrid architecture that integrates a linear attention  */
  'qwen/qwen3.5-122b-a10b': {
    name: 'Qwen: Qwen3.5-122B-A10B',
    provider: 'Qwen',
    description:
      'The Qwen3.5 122B-A10B native vision-language model is built on a hybrid architecture that integrates a linear attention ',
    contextLength: 262_144,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.26, completionPerMToken: 2.08 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** The Qwen3.5 27B native vision-language Dense model incorporates a linear attention mechanism, delivering fast response t */
  'qwen/qwen3.5-27b': {
    name: 'Qwen: Qwen3.5-27B',
    provider: 'Qwen',
    description:
      'The Qwen3.5 27B native vision-language Dense model incorporates a linear attention mechanism, delivering fast response t',
    contextLength: 262_144,
    maxCompletionTokens: 81_920,
    pricing: { promptPerMToken: 0.26, completionPerMToken: 2.6 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** The Qwen3.5 27B native vision-language Dense model incorporates a linear attention mechanism, delivering fast response t */
  'qwen/qwen3.5-27b:tee': {
    name: 'Qwen: Qwen3.5-27B (TEE)',
    provider: 'Qwen',
    description:
      'The Qwen3.5 27B native vision-language Dense model incorporates a linear attention mechanism, delivering fast response t',
    contextLength: 262_144,
    maxCompletionTokens: 235_929,
    pricing: { promptPerMToken: 0.225, completionPerMToken: 1.88 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** The Qwen3.5 Series 35B-A3B is a native vision-language model designed with a hybrid architecture that integrates linear  */
  'qwen/qwen3.5-35b-a3b': {
    name: 'Qwen: Qwen3.5-35B-A3B',
    provider: 'Qwen',
    description:
      'The Qwen3.5 Series 35B-A3B is a native vision-language model designed with a hybrid architecture that integrates linear ',
    contextLength: 262_144,
    maxCompletionTokens: 81_920,
    pricing: { promptPerMToken: 0.14, completionPerMToken: 1 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** The Qwen3.5 series 397B-A17B native vision-language model is built on a hybrid architecture that integrates a linear att */
  'qwen/qwen3.5-397b-a17b': {
    name: 'Qwen: Qwen3.5 397B A17B',
    provider: 'Qwen',
    description:
      'The Qwen3.5 series 397B-A17B native vision-language model is built on a hybrid architecture that integrates a linear att',
    contextLength: 262_144,
    maxCompletionTokens: 235_929,
    pricing: { promptPerMToken: 0.5, completionPerMToken: 3.6 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.5-9B is a multimodal foundation model from the Qwen3.5 family, designed to deliver strong reasoning, coding, and v */
  'qwen/qwen3.5-9b': {
    name: 'Qwen: Qwen3.5-9B',
    provider: 'Qwen',
    description:
      'Qwen3.5-9B is a multimodal foundation model from the Qwen3.5 family, designed to deliver strong reasoning, coding, and v',
    contextLength: 262_144,
    maxCompletionTokens: 40_960,
    pricing: { promptPerMToken: 0.085, completionPerMToken: 0.125 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** The Qwen3.5 native vision-language Flash models are built on a hybrid architecture that integrates a linear attention me */
  'qwen/qwen3.5-flash-02-23': {
    name: 'Qwen: Qwen3.5-Flash',
    provider: 'Qwen',
    description:
      'The Qwen3.5 native vision-language Flash models are built on a hybrid architecture that integrates a linear attention me',
    contextLength: 1_000_000,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.065, completionPerMToken: 0.26 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** The Qwen3.5 native vision-language series Plus models are built on a hybrid architecture that integrates linear attentio */
  'qwen/qwen3.5-plus-02-15': {
    name: 'Qwen: Qwen3.5 Plus 2026-02-15',
    provider: 'Qwen',
    description:
      'The Qwen3.5 native vision-language series Plus models are built on a hybrid architecture that integrates linear attentio',
    contextLength: 1_000_000,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.26, completionPerMToken: 1.56 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.5 Plus (April 2026) is a large-scale multimodal language model from Alibaba. It accepts text, image, and video inp */
  'qwen/qwen3.5-plus-20260420': {
    name: 'Qwen: Qwen3.5 Plus 2026-04-20',
    provider: 'Qwen',
    description:
      'Qwen3.5 Plus (April 2026) is a large-scale multimodal language model from Alibaba. It accepts text, image, and video inp',
    contextLength: 1_000_000,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.3, completionPerMToken: 1.8 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.6 27B is a dense 27-billion-parameter language model from the Qwen Team at Alibaba, released in April 2026. It fea */
  'qwen/qwen3.6-27b': {
    name: 'Qwen: Qwen3.6 27B',
    provider: 'Qwen',
    description:
      'Qwen3.6 27B is a dense 27-billion-parameter language model from the Qwen Team at Alibaba, released in April 2026. It fea',
    contextLength: 262_144,
    maxCompletionTokens: 32_768,
    pricing: { promptPerMToken: 0.45, completionPerMToken: 3.2 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.6 27B is a dense 27-billion-parameter language model from the Qwen Team at Alibaba, released in April 2026. It fea */
  'qwen/qwen3.6-27b:tee': {
    name: 'Qwen: Qwen3.6 27B (TEE)',
    provider: 'Qwen',
    description:
      'Qwen3.6 27B is a dense 27-billion-parameter language model from the Qwen Team at Alibaba, released in April 2026. It fea',
    contextLength: 262_144,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.31, completionPerMToken: 3.04 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.6-35B-A3B is an open-weight multimodal model from Alibaba Cloud with 35 billion total parameters and 3 billion act */
  'qwen/qwen3.6-35b-a3b': {
    name: 'Qwen: Qwen3.6 35B A3B',
    provider: 'Qwen',
    description:
      'Qwen3.6-35B-A3B is an open-weight multimodal model from Alibaba Cloud with 35 billion total parameters and 3 billion act',
    contextLength: 262_144,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.12, completionPerMToken: 0.9 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.6 Flash is a fast, efficient language model from Alibaba\'s Qwen 3.6 series. It supports text, image, and video inp */
  'qwen/qwen3.6-flash': {
    name: 'Qwen: Qwen3.6 Flash',
    provider: 'Qwen',
    description:
      "Qwen3.6 Flash is a fast, efficient language model from Alibaba's Qwen 3.6 series. It supports text, image, and video inp",
    contextLength: 1_000_000,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.188, completionPerMToken: 1.125 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen 3.6 Plus builds on a hybrid architecture that combines efficient linear attention with sparse mixture-of-experts ro */
  'qwen/qwen3.6-plus': {
    name: 'Qwen: Qwen3.6 Plus',
    provider: 'Qwen',
    description:
      'Qwen 3.6 Plus builds on a hybrid architecture that combines efficient linear attention with sparse mixture-of-experts ro',
    contextLength: 1_000_000,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.325, completionPerMToken: 1.95 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.7-Max is the flagship model in Alibaba\'s Qwen3.7 series. It supports text input and output and is designed for age */
  'qwen/qwen3.7-max': {
    name: 'Qwen: Qwen3.7 Max',
    provider: 'Qwen',
    description:
      "Qwen3.7-Max is the flagship model in Alibaba's Qwen3.7 series. It supports text input and output and is designed for age",
    contextLength: 1_000_000,
    maxCompletionTokens: 131_072,
    pricing: { promptPerMToken: 1.475, completionPerMToken: 4.425 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.7-Plus is a cost-effective model in Alibaba\'s Qwen3.7 series. It supports text and image input with text output, b */
  'qwen/qwen3.7-plus': {
    name: 'Qwen: Qwen3.7 Plus',
    provider: 'Qwen',
    description:
      "Qwen3.7-Plus is a cost-effective model in Alibaba's Qwen3.7 series. It supports text and image input with text output, b",
    contextLength: 1_000_000,
    maxCompletionTokens: 131_072,
    pricing: { promptPerMToken: 0.32, completionPerMToken: 1.28 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.7-Plus is a cost-effective model in Alibaba\'s Qwen3.7 series. It supports text and image input with text output, b */
  'qwen/qwen3.7-plus:batch': {
    name: 'Qwen: Qwen3.7 Plus (batch)',
    provider: 'Qwen',
    description:
      "Qwen3.7-Plus is a cost-effective model in Alibaba's Qwen3.7 series. It supports text and image input with text output, b",
    contextLength: 262_144,
    maxCompletionTokens: 131_072,
    pricing: { promptPerMToken: 0.23, completionPerMToken: 0.92 },
    modalities: ['text', 'image'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.8 2.4T A95B is an open-weight sparse mixture-of-experts model from Qwen and the open-weight variant of [Qwen3.8 Ma */
  'qwen/qwen3.8-2.4t-a95b': {
    name: 'Qwen: Qwen3.8 2.4T A95B',
    provider: 'Qwen',
    description:
      'Qwen3.8 2.4T A95B is an open-weight sparse mixture-of-experts model from Qwen and the open-weight variant of [Qwen3.8 Ma',
    contextLength: 1_000_000,
    maxCompletionTokens: 900_000,
    pricing: { promptPerMToken: 2, completionPerMToken: 6 },
    modalities: ['text'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.8 27B is an open-weight dense vision-language model from Qwen. It is suited for coding, professional workflows, re */
  'qwen/qwen3.8-27b': {
    name: 'Qwen: Qwen3.8 27B',
    provider: 'Qwen',
    description:
      'Qwen3.8 27B is an open-weight dense vision-language model from Qwen. It is suited for coding, professional workflows, re',
    contextLength: 1_024_000,
    maxCompletionTokens: 235_929,
    pricing: { promptPerMToken: 0.06, completionPerMToken: 1.96 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.8 27B is an open-weight dense vision-language model from Qwen. It is suited for coding, professional workflows, re */
  'qwen/qwen3.8-27b:batch': {
    name: 'Qwen: Qwen3.8 27B (batch)',
    provider: 'Qwen',
    description:
      'Qwen3.8 27B is an open-weight dense vision-language model from Qwen. It is suited for coding, professional workflows, re',
    contextLength: 262_144,
    maxCompletionTokens: 235_929,
    pricing: { promptPerMToken: 0.16, completionPerMToken: 2 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.8 27B is an open-weight dense vision-language model from Qwen. It is suited for coding, professional workflows, re */
  'qwen/qwen3.8-27b:tee': {
    name: 'Qwen: Qwen3.8 27B (TEE)',
    provider: 'Qwen',
    description:
      'Qwen3.8 27B is an open-weight dense vision-language model from Qwen. It is suited for coding, professional workflows, re',
    contextLength: 262_144,
    maxCompletionTokens: 235_929,
    pricing: { promptPerMToken: 0.04, completionPerMToken: 1.25 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.8 Flash is a multimodal reasoning model from Alibaba. It is suited for coding assistance, agentic workflows, visua */
  'qwen/qwen3.8-flash': {
    name: 'Qwen: Qwen3.8 Flash',
    provider: 'Qwen',
    description:
      'Qwen3.8 Flash is a multimodal reasoning model from Alibaba. It is suited for coding assistance, agentic workflows, visua',
    contextLength: 1_000_000,
    maxCompletionTokens: 131_072,
    pricing: { promptPerMToken: 0.15, completionPerMToken: 0.47 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.8 Max 0902 is an updated snapshot of Qwen3.8 Max from Alibaba\'s Qwen team. It is a 2.4-trillion-parameter mixture- */
  'qwen/qwen3.8-max-0902': {
    name: 'Qwen: Qwen3.8 Max (0902)',
    provider: 'Qwen',
    description:
      "Qwen3.8 Max 0902 is an updated snapshot of Qwen3.8 Max from Alibaba's Qwen team. It is a 2.4-trillion-parameter mixture-",
    contextLength: 1_000_000,
    maxCompletionTokens: 131_072,
    pricing: { promptPerMToken: 2, completionPerMToken: 6 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.8 Max 0902 is an updated snapshot of Qwen3.8 Max from Alibaba\'s Qwen team. It is a 2.4-trillion-parameter mixture- */
  'qwen/qwen3.8-max-0902:batch': {
    name: 'Qwen: Qwen3.8 Max (0902) (batch)',
    provider: 'Qwen',
    description:
      "Qwen3.8 Max 0902 is an updated snapshot of Qwen3.8 Max from Alibaba's Qwen team. It is a 2.4-trillion-parameter mixture-",
    contextLength: 262_144,
    maxCompletionTokens: 131_072,
    pricing: { promptPerMToken: 1.15, completionPerMToken: 3.45 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.8 Max Prime is a higher-throughput variant of Qwen3.8 Max from Alibaba\'s Qwen team, served as a separate SKU at a  */
  'qwen/qwen3.8-max-prime': {
    name: 'Qwen: Qwen3.8 Max Prime',
    provider: 'Qwen',
    description:
      "Qwen3.8 Max Prime is a higher-throughput variant of Qwen3.8 Max from Alibaba's Qwen team, served as a separate SKU at a ",
    contextLength: 1_000_000,
    maxCompletionTokens: 131_072,
    pricing: { promptPerMToken: 4, completionPerMToken: 12 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen3.8 Omni Flash is an omni-modal reasoning model from Alibaba, the first Qwen model built around agentic capabilities */
  'qwen/qwen3.8-omni-flash': {
    name: 'Qwen: Qwen3.8 Omni Flash',
    provider: 'Qwen',
    description:
      'Qwen3.8 Omni Flash is an omni-modal reasoning model from Alibaba, the first Qwen model built around agentic capabilities',
    contextLength: 1_000_000,
    maxCompletionTokens: 131_072,
    pricing: { promptPerMToken: 0.15, completionPerMToken: 0.47 },
    modalities: ['text', 'image', 'audio', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen4-35B-A3B is an open-weight multimodal model from Alibaba\'s Qwen team, built on the same architecture as Qwen4 Max.  */
  'qwen/qwen4-35b-a3b': {
    name: 'Qwen: Qwen4 35B A3B',
    provider: 'Qwen',
    description:
      "Qwen4-35B-A3B is an open-weight multimodal model from Alibaba's Qwen team, built on the same architecture as Qwen4 Max. ",
    contextLength: 1_048_576,
    maxCompletionTokens: 65_536,
    pricing: { promptPerMToken: 0.02, completionPerMToken: 0.15 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen4-35B-A3B is an open-weight multimodal model from Alibaba\'s Qwen team, built on the same architecture as Qwen4 Max.  */
  'qwen/qwen4-35b-a3b:batch': {
    name: 'Qwen: Qwen4 35B A3B (batch)',
    provider: 'Qwen',
    description:
      "Qwen4-35B-A3B is an open-weight multimodal model from Alibaba's Qwen team, built on the same architecture as Qwen4 Max. ",
    contextLength: 1_048_576,
    maxCompletionTokens: 131_072,
    pricing: { promptPerMToken: 0.03, completionPerMToken: 0.18 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen4-35B-A3B is an open-weight multimodal model from Alibaba\'s Qwen team, built on the same architecture as Qwen4 Max.  */
  'qwen/qwen4-35b-a3b:tee': {
    name: 'Qwen: Qwen4 35B A3B (TEE)',
    provider: 'Qwen',
    description:
      "Qwen4-35B-A3B is an open-weight multimodal model from Alibaba's Qwen team, built on the same architecture as Qwen4 Max. ",
    contextLength: 1_048_576,
    maxCompletionTokens: 235_929,
    pricing: { promptPerMToken: 0.029, completionPerMToken: 0.175 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },

  /** Qwen4 Max is the flagship model in Alibaba\'s Qwen4 series. It accepts text, image, and video input and returns text, wit */
  'qwen/qwen4-max': {
    name: 'Qwen: Qwen4 Max',
    provider: 'Qwen',
    description:
      "Qwen4 Max is the flagship model in Alibaba's Qwen4 series. It accepts text, image, and video input and returns text, wit",
    contextLength: 1_000_000,
    maxCompletionTokens: 131_072,
    pricing: { promptPerMToken: 1.425, completionPerMToken: 4.275 },
    modalities: ['text', 'image', 'video'],
    capabilities: { structuredOutput: true, tools: true, reasoning: true },
  },
} as const satisfies Record<string, ModelInfo>;

// Type union of all known model IDs + catch-all for arbitrary models
export type OpenRouterModelId = keyof typeof OPENROUTER_MODELS | (string & {});

// All known model IDs as an array (useful for CLI pickers and validation)
export const OPENROUTER_MODEL_IDS = Object.keys(
  OPENROUTER_MODELS,
) as (keyof typeof OPENROUTER_MODELS)[];

const hasModality = (id: keyof typeof OPENROUTER_MODELS, modality: InputModality): boolean =>
  (OPENROUTER_MODELS[id].modalities as readonly string[]).includes(modality);

// Subset: models that accept image input
export const MULTIMODAL_IMAGE_MODELS = OPENROUTER_MODEL_IDS.filter((id) =>
  hasModality(id, 'image'),
);

// Subset: models that accept file/PDF input
export const MULTIMODAL_FILE_MODELS = OPENROUTER_MODEL_IDS.filter((id) => hasModality(id, 'file'));

// Subset: models that accept audio input
export const MULTIMODAL_AUDIO_MODELS = OPENROUTER_MODEL_IDS.filter((id) =>
  hasModality(id, 'audio'),
);

// Subset: models that accept video input
export const MULTIMODAL_VIDEO_MODELS = OPENROUTER_MODEL_IDS.filter((id) =>
  hasModality(id, 'video'),
);

// Subset: models with reasoning capabilities
export const REASONING_MODELS = OPENROUTER_MODEL_IDS.filter(
  (id) => OPENROUTER_MODELS[id].capabilities.reasoning,
);
