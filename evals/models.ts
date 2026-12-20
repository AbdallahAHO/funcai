import type { Models, Role } from './core/define';

/** The model each suite uses for the role it is not ranking. */
export const DEFAULT_MODELS: Models = {
  workhorse: 'google/gemini-3.1-flash-lite',
  decision: 'typesafe/jev-1.16',
};

/** What `pnpm evals run` compares when no models are named. */
export const CANDIDATES: Record<Role, string[]> = {
  workhorse: [
    'google/gemini-3.1-flash-lite',
    'anthropic/claude-haiku-5.5',
    'openai/gpt-6-luna',
    'google/gemini-3.5-flash-lite',
  ],
  decision: [
    'typesafe/jev-1.16',
    'typesafe/jev-1.14',
    'google/gemini-decision-2',
    'openai/gpt-6-luna-decisions',
  ],
};
