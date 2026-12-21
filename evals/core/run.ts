import type { Evaluation, LangfuseClient } from '@langfuse/client';
import { getActiveTraceId } from '@langfuse/tracing';
import type { CallOptions } from '@/core/types';
import { type EvalAi, withTraceIdentity } from './ai';
import type { AnySuite, Models, Role, Tier } from './define';
import { type ItemScore, type RunOutcome, type RunSummary, scoreItem, summarize } from './scoring';
import { datasetName } from './sync';

export type SuiteRun = {
  suite: string;
  label: string;
  models: Models;
  summary: RunSummary;
  failures: { item: string; failedChecks: string[]; failureMode?: string }[];
  experimentUrl?: string;
};

type RunOptions = {
  client: LangfuseClient;
  ai: EvalAi;
  suite: AnySuite;
  models: Models;
  repeats: number;
  scoreConfigIds: Map<string, string>;
  commit: string;
  /** Called with the cost of each call; throwing stops the run. */
  spend: (costUsd: number) => void;
};

type ItemOutput = { runs: RunOutcome[] };

/** The model pairs a suite runs on: each candidate of a role it ranks, the other role at its default. */
export function modelPairs(
  suite: AnySuite,
  candidates: Record<Role, string[]>,
  defaults: Models,
): Models[] {
  const pairs = suite.roles.flatMap((role: Role) =>
    candidates[role].map((model): Models => ({ ...defaults, [role]: model })),
  );
  const seen = new Set<string>();
  return pairs.filter((pair) => {
    const key = `${pair.workhorse}|${pair.decision}`;
    return seen.has(key) ? false : Boolean(seen.add(key));
  });
}

export const runLabel = (suite: AnySuite, models: Models): string =>
  suite.roles.map((role: Role) => models[role]).join(' + ');

const errorMessage = (error: unknown): string => {
  const cause = (error as { cause?: unknown })?.cause;
  const message = error instanceof Error ? error.message : String(error);
  return cause instanceof Error ? `${message}: ${cause.message}` : message;
};

const toEvaluations = (score: ItemScore, ids: Map<string, string>): Evaluation[] => {
  const numeric = (name: string, value: number | undefined, comment?: string): Evaluation[] =>
    value === undefined
      ? []
      : [{ name, value, dataType: 'NUMERIC', configId: ids.get(name), comment }];

  return [
    ...numeric('correct', score.correct, score.failedChecks.join(', ') || undefined),
    ...numeric('field_accuracy', score.fieldAccuracy),
    ...numeric('first_try_valid', score.firstTryValid),
    ...numeric('brier', score.brier),
    ...numeric('latency_ms', score.latencyMs),
    ...numeric('cost_usd', score.costUsd),
    {
      name: 'consistent',
      value: Number(score.consistent),
      dataType: 'BOOLEAN',
      configId: ids.get('consistent'),
    },
    ...(score.failureMode
      ? [
          {
            name: 'failure_mode',
            value: score.failureMode,
            dataType: 'CATEGORICAL' as const,
            configId: ids.get('failure_mode'),
          },
        ]
      : []),
  ];
};

const toRunEvaluations = (summary: RunSummary, ids: Map<string, string>): Evaluation[] => {
  const values: Record<string, number | undefined> = {
    pass_rate: summary.passRate,
    pass_rate_t1: summary.passRateByTier[1],
    pass_rate_t2: summary.passRateByTier[2],
    pass_rate_t3: summary.passRateByTier[3],
    pass_rate_t4: summary.passRateByTier[4],
    consistency: summary.consistency,
    latency_p50_ms: summary.latencyP50Ms,
    cost_per_correct_usd: summary.costPerCorrectUsd,
  };
  return Object.entries(values).flatMap(([name, value]) =>
    value === undefined
      ? []
      : [{ name, value, dataType: 'NUMERIC' as const, configId: ids.get(name) }],
  );
};

/** Runs one suite on one pair of models as a Langfuse experiment and scores every case. */
export async function runSuite(options: RunOptions): Promise<SuiteRun> {
  const { client, ai, suite, models, repeats, scoreConfigIds, commit, spend } = options;
  const call = suite.task(ai, models);
  const label = runLabel(suite, models);

  const attempt = async (input: unknown, options: CallOptions): Promise<RunOutcome> => {
    const started = performance.now();
    try {
      const result = await call(input, options);
      spend(result.costUsd);
      return { ok: true, ...result };
    } catch (error) {
      return {
        ok: false,
        error: errorMessage(error),
        latencyMs: Math.round(performance.now() - started),
      };
    }
  };

  const grade = (output: ItemOutput, expected: unknown): ItemScore =>
    scoreItem(suite, output.runs, expected);

  const runName = `${label} @ ${commit} ${new Date().toISOString().slice(0, 16)}`;
  /** One Langfuse session per run, named like the experiment, so the two views line up. */
  const sessionId = `${suite.id} ${runName}`;
  const userId = process.env.CI ? 'evals-ci' : 'evals-local';
  /** Stable across runs and commits, so dashboards can group a model's history. */
  const traceName = `${suite.id} on ${label}`;
  const tags = ['evals', suite.id, ...new Set(suite.roles.map((role: Role) => models[role]))];
  /** Goes on every score, so a score row says where it came from without opening its trace. */
  const origin = { suite: suite.id, ...models, commit, repeats, run: runName };

  const dataset = await client.dataset.get(datasetName(suite));
  const result = await dataset.runExperiment({
    name: suite.id,
    runName,
    description: `${suite.id} on ${label}, ${repeats} repeats per case`,
    metadata: { ...models, repeats, commit, suite: suite.id },
    maxConcurrency: 4,
    task: (item): Promise<ItemOutput> => {
      const metadata = {
        suite: suite.id,
        case: (item as { id?: string }).id ?? 'unknown',
        tier: String((item.metadata as { tier: Tier }).tier),
        workhorse: models.workhorse,
        decision: models.decision,
        commit,
      };
      return withTraceIdentity({ traceName, sessionId, userId, tags, metadata }, async () => {
        const traceId = getActiveTraceId();
        const runs: RunOutcome[] = [];
        for (let repeat = 1; repeat <= repeats; repeat += 1) {
          const properties = { ...metadata, repeat };
          runs.push(await attempt(item.input, { traceId, sessionId, userId, properties }));
        }
        return { runs };
      });
    },
    evaluators: [
      async ({ output, expectedOutput, metadata }) =>
        toEvaluations(grade(output, expectedOutput), scoreConfigIds).map((evaluation) => ({
          ...evaluation,
          metadata: { ...origin, tier: (metadata as { tier: Tier }).tier },
        })),
    ],
    runEvaluators: [
      async ({ itemResults }) =>
        toRunEvaluations(
          summarize(
            itemResults.map((entry) => ({
              tier: (entry.item.metadata as { tier: Tier }).tier,
              score: grade(entry.output, entry.item.expectedOutput),
            })),
          ),
          scoreConfigIds,
        ).map((evaluation) => ({
          ...evaluation,
          comment: `${traceName}: ${itemResults.length} cases, repeats per case ${repeats}`,
          metadata: { ...origin, cases: itemResults.length },
        })),
    ],
  });

  const graded = result.itemResults.map((entry) => ({
    item: (entry.item as { id?: string }).id ?? 'unknown',
    tier: (entry.item.metadata as { tier: Tier }).tier,
    score: grade(entry.output, entry.item.expectedOutput),
  }));

  return {
    suite: suite.id,
    label,
    models,
    summary: summarize(graded),
    failures: graded
      .filter((entry) => entry.score.correct < 1)
      .map((entry) => ({
        item: entry.item,
        failedChecks: entry.score.failedChecks,
        failureMode: entry.score.failureMode,
      })),
    experimentUrl: result.experimentUrl,
  };
}
