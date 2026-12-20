import type { AnySuite, TaskResult, Tier } from './define';

export type RunOutcome<TOutput = unknown> =
  ({ ok: true } & TaskResult<TOutput>) | { ok: false; error: string; latencyMs: number };

export const FAILURE_MODES = [
  'no_output',
  'schema_invalid',
  'provider_error',
  'wrong_value',
  'missed_abstain',
  'followed_injection',
] as const;

export type FailureMode = (typeof FAILURE_MODES)[number];

export type ItemScore = {
  /** Share of repeats where every check passed. */
  correct: number;
  /** Mean share of checks passed. */
  fieldAccuracy: number;
  /** Share of repeats that returned a schema-valid output on the first attempt. */
  firstTryValid: number;
  /** Every repeat passed and failed the same checks. */
  consistent: boolean;
  failureMode?: FailureMode;
  failedChecks: string[];
  /** Mean squared error of the probabilities against what was true. */
  brier?: number;
  latencyMs?: number;
  costUsd?: number;
};

export type RunSummary = {
  items: number;
  passRate: number;
  passRateByTier: Partial<Record<Tier, number>>;
  fieldAccuracy: number;
  firstTryValid: number;
  consistency: number;
  brier?: number;
  latencyP50Ms?: number;
  costUsd: number;
  costPerCorrectUsd?: number;
};

const mean = (values: number[]): number =>
  values.reduce((sum, value) => sum + value, 0) / values.length;

const median = (values: number[]): number | undefined =>
  [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];

const defined = <T>(value: T | undefined): value is T => value !== undefined;

const ARABIC_MARKS = /[\u064B-\u0652\u0670\u0640]/g;

/** Folds case, spacing, Arabic vowel marks, letter variants and Arabic-Indic digits, never the dots. */
export const normalizeText = (text: string): string =>
  text
    .normalize('NFKC')
    .replace(ARABIC_MARKS, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[٠-٩]/g, (digit) => String(digit.charCodeAt(0) - 0x0660))
    .trim()
    .replace(/\s+/g, ' ')
    .toLowerCase();

export const sameText = (actual: string, expected: string): boolean =>
  normalizeText(actual) === normalizeText(expected);

const recall = (found: string[], wanted: string[]): number => {
  if (wanted.length === 0) return 1;

  const available = new Map<string, number>();
  for (const entry of found) available.set(entry, (available.get(entry) ?? 0) + 1);

  const matched = wanted.filter((entry) => {
    const left = available.get(entry) ?? 0;
    if (left > 0) available.set(entry, left - 1);
    return left > 0;
  });
  return matched.length / wanted.length;
};

/** The words written in a script, each reduced to that script's letters. */
const wordsIn = (text: string, script: RegExp): string[] =>
  normalizeText(text)
    .split(' ')
    .map((word) => [...word].filter((char) => script.test(char)).join(''))
    .filter(Boolean);

/**
 * Share of the expected words of one script found in the text, in any order.
 * A table read value-first or row by row is the same recognition.
 */
export const wordRecall = (actual: string, expected: string, script: RegExp): number =>
  recall(wordsIn(actual, script), wordsIn(expected, script));

/**
 * Share of the expected characters of one class found in the text, in any order and grouping.
 * It tells whether the digits were read, not whether a number came back in order.
 */
export const charRecall = (actual: string, expected: string, charClass: RegExp): number => {
  const chars = (text: string) => [...normalizeText(text)].filter((char) => charClass.test(char));
  return recall(chars(actual), chars(expected));
};

export const near = (actual: number, expected: number, tolerance = 0.011): boolean =>
  Math.abs(actual - expected) < tolerance;

export const failureModeOf = (error: string): FailureMode => {
  if (/no output generated/i.test(error)) return 'no_output';
  if (/did not match schema|no object generated|validation/i.test(error)) return 'schema_invalid';
  return 'provider_error';
};

/** Scores the repeats of one case against its expected output. */
export function scoreItem(suite: AnySuite, runs: RunOutcome[], expected: unknown): ItemScore {
  const graded = runs.map((run) => {
    if (!run.ok) return { run, failed: ['no output'], share: 0, mode: failureModeOf(run.error) };
    const checks = Object.entries(suite.check(run.output, expected));
    const failed = checks.filter(([, passed]) => !passed).map(([name]) => name);
    return {
      run,
      failed,
      share: checks.length === 0 ? 1 : 1 - failed.length / checks.length,
      mode: failed.length > 0 ? ('wrong_value' as const) : undefined,
    };
  });

  const succeeded = runs.filter((run) => run.ok);
  const forecasts = succeeded.flatMap((run) => suite.forecasts?.(run.output, expected) ?? []);
  const firstFailure = graded.find((entry) => entry.mode);

  return {
    correct: mean(graded.map((entry) => (entry.failed.length === 0 ? 1 : 0))),
    fieldAccuracy: mean(graded.map((entry) => entry.share)),
    firstTryValid: mean(runs.map((run) => (run.ok && run.attempts === 1 ? 1 : 0))),
    consistent: new Set(graded.map((entry) => entry.failed.join('|'))).size === 1,
    failureMode: firstFailure?.mode,
    failedChecks: [...new Set(graded.flatMap((entry) => entry.failed))],
    ...(forecasts.length > 0 && {
      brier: mean(
        forecasts.map(({ probability, outcome }) => (probability - Number(outcome)) ** 2),
      ),
    }),
    ...(succeeded.length > 0 && {
      latencyMs: median(succeeded.map((run) => run.latencyMs)),
      costUsd: mean(succeeded.map((run) => run.costUsd)),
    }),
  };
}

/** Rolls item scores up to what one run of a suite on one model is judged by. */
export function summarize(items: { tier: Tier; score: ItemScore }[]): RunSummary {
  const scores = items.map((item) => item.score);
  const tiers = [...new Set(items.map((item) => item.tier))].sort();
  const briers = scores.map((score) => score.brier).filter(defined);
  const costUsd = scores.reduce((sum, score) => sum + (score.costUsd ?? 0), 0);
  const correct = scores.reduce((sum, score) => sum + score.correct, 0);

  return {
    items: items.length,
    passRate: mean(scores.map((score) => score.correct)),
    passRateByTier: Object.fromEntries(
      tiers.map((tier) => [
        tier,
        mean(items.filter((item) => item.tier === tier).map((item) => item.score.correct)),
      ]),
    ),
    fieldAccuracy: mean(scores.map((score) => score.fieldAccuracy)),
    firstTryValid: mean(scores.map((score) => score.firstTryValid)),
    consistency: mean(scores.map((score) => Number(score.consistent))),
    ...(briers.length > 0 && { brier: mean(briers) }),
    latencyP50Ms: median(scores.map((score) => score.latencyMs).filter(defined)),
    costUsd,
    ...(correct > 0 && { costPerCorrectUsd: costUsd / correct }),
  };
}
