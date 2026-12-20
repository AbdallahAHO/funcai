import { createHash } from 'node:crypto';
import { type LangfuseClient, LangfuseMedia } from '@langfuse/client';
import { z } from 'zod';
import type { AnySuite, EvalCase } from './define';
import { FAILURE_MODES } from './scoring';

type CaseContent = Pick<EvalCase<unknown, unknown>, 'input' | 'expected' | 'tier' | 'tags' | 'why'>;

export type RemoteItem = {
  id: string;
  status: string;
  input?: unknown;
  expectedOutput?: unknown;
  metadata?: unknown;
};

export type ItemAction = 'create' | 'update' | 'archive' | 'unchanged';
export type ItemPlan = { id: string; action: ItemAction };

type ScoreConfigSpec = {
  name: string;
  dataType: 'NUMERIC' | 'BOOLEAN' | 'CATEGORICAL';
  description: string;
  minValue?: number;
  maxValue?: number;
  categories?: { label: string; value: number }[];
};

const share = (name: string, description: string): ScoreConfigSpec => ({
  name,
  dataType: 'NUMERIC',
  description,
  minValue: 0,
  maxValue: 1,
});

const amount = (name: string, description: string): ScoreConfigSpec => ({
  name,
  dataType: 'NUMERIC',
  description,
  minValue: 0,
});

/** Langfuse score configs cannot be edited, so a score that changes meaning gets a new name. */
export const SCORE_CONFIGS: ScoreConfigSpec[] = [
  share('correct', 'Share of repeats where every check on the output passed'),
  share('field_accuracy', 'Mean share of checks passed'),
  share('first_try_valid', 'Share of repeats that returned a schema-valid output on attempt one'),
  share('brier', 'Mean squared error of the returned probabilities; lower is better'),
  { name: 'consistent', dataType: 'BOOLEAN', description: 'Every repeat passed the same checks' },
  {
    name: 'failure_mode',
    dataType: 'CATEGORICAL',
    description: 'Why the first failing repeat failed',
    categories: FAILURE_MODES.map((label, value) => ({ label, value })),
  },
  amount('latency_ms', 'Median latency of one call'),
  amount('cost_usd', 'Mean cost of one call'),
  share('pass_rate', 'Mean of correct over every case in the run'),
  share('pass_rate_t1', 'Mean of correct over tier 1 cases'),
  share('pass_rate_t2', 'Mean of correct over tier 2 cases'),
  share('pass_rate_t3', 'Mean of correct over tier 3 cases'),
  share('pass_rate_t4', 'Mean of correct over tier 4 cases'),
  share('consistency', 'Share of cases whose repeats agreed'),
  amount('latency_p50_ms', 'Median over cases of the per-call latency'),
  amount(
    'cost_per_correct_usd',
    'Cost of one call per case divided by the cases answered correctly',
  ),
];

export const datasetName = (suite: AnySuite): string => `funcai/${suite.id}`;

export const itemId = (suite: AnySuite, caseId: string): string =>
  `${suite.id.replace('/', '-')}--${caseId}`;

const sortKeys = (value: unknown): unknown => {
  if (Array.isArray(value)) return value.map(sortKeys);
  if (value === null || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([key, entry]) => [key, sortKeys(entry)]),
  );
};

/** The same content gives the same hash whatever the key order, so an unchanged item is not rewritten. */
export const contentHash = ({ input, expected, tier, tags, why }: CaseContent): string =>
  createHash('sha256')
    .update(JSON.stringify(sortKeys({ input, expected, tier, tags, why })))
    .digest('hex')
    .slice(0, 12);

/** The attached preview is not part of a case, so it is left out before comparing. */
const withoutMedia = (suite: AnySuite, input: unknown): unknown => {
  const field = suite.cases[0] && suite.media?.(suite.cases[0].input).field;
  if (!field || input === null || typeof input !== 'object') return input;
  return Object.fromEntries(Object.entries(input).filter(([key]) => key !== field));
};

const remoteHash = (suite: AnySuite, item: RemoteItem): string => {
  const metadata = (item.metadata ?? {}) as Partial<CaseContent>;
  return contentHash({
    input: withoutMedia(suite, item.input),
    expected: item.expectedOutput,
    tier: metadata.tier as CaseContent['tier'],
    tags: metadata.tags ?? [],
    why: metadata.why ?? '',
  });
};

/** Compares the suite's cases with what Langfuse holds; the content decides, not a stored hash. */
export function planItems(suite: AnySuite, remote: RemoteItem[]): ItemPlan[] {
  const remoteById = new Map(remote.map((item) => [item.id, item]));
  const localIds = new Set(suite.cases.map((entry) => itemId(suite, entry.id)));

  const local = suite.cases.map((entry): ItemPlan => {
    const id = itemId(suite, entry.id);
    const existing = remoteById.get(id);
    if (!existing) return { id, action: 'create' };
    const unchanged =
      existing.status === 'ACTIVE' && remoteHash(suite, existing) === contentHash(entry);
    return { id, action: unchanged ? 'unchanged' : 'update' };
  });

  const removed = remote
    .filter((item) => item.status === 'ACTIVE' && !localIds.has(item.id))
    .map((item): ItemPlan => ({ id: item.id, action: 'archive' }));

  return [...local, ...removed];
}

export async function fetchRemoteItems(
  client: LangfuseClient,
  suite: AnySuite,
): Promise<RemoteItem[]> {
  const items: RemoteItem[] = [];
  for (let page = 1; ; page += 1) {
    const response = await client.api.datasetItems
      .list({ datasetName: datasetName(suite), page, limit: 100 })
      .catch(() => undefined);
    if (!response) return items;
    items.push(...response.data);
    if (page >= response.meta.totalPages) return items;
  }
}

/** Langfuse validates dataset schemas as draft-07 and rejects the 2020-12 default. */
const toJsonSchema = (schema: z.ZodType): unknown => z.toJSONSchema(schema, { target: 'draft-7' });

/** Writes the suite's dataset and only the items whose content changed. */
export async function applySuite(
  client: LangfuseClient,
  suite: AnySuite,
  plan: ItemPlan[],
): Promise<void> {
  await client.api.datasets.create({
    name: datasetName(suite),
    description: suite.description,
    metadata: { source: 'evals/suites', suite: suite.id, roles: suite.roles },
    inputSchema: toJsonSchema(suite.inputSchema),
    expectedOutputSchema: toJsonSchema(suite.expectedSchema),
  });

  const casesById = new Map(suite.cases.map((entry) => [itemId(suite, entry.id), entry]));
  for (const { id, action } of plan) {
    if (action === 'unchanged') continue;
    const entry = casesById.get(id);
    if (!entry) {
      await client.api.datasetItems.create({
        datasetName: datasetName(suite),
        id,
        status: 'ARCHIVED',
      });
      continue;
    }

    const media = suite.media?.(entry.input);
    await client.dataset.createItem({
      datasetName: datasetName(suite),
      id,
      status: 'ACTIVE',
      input: media
        ? {
            ...entry.input,
            [media.field]: new LangfuseMedia({
              source: 'bytes',
              contentBytes: media.bytes,
              contentType: media.contentType,
            }),
          }
        : entry.input,
      expectedOutput: entry.expected,
      metadata: { tier: entry.tier, tags: entry.tags, why: entry.why, hash: contentHash(entry) },
    });
  }
}

export async function fetchScoreConfigIds(client: LangfuseClient): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (let page = 1; ; page += 1) {
    const response = await client.api.scoreConfigs.get({ page, limit: 100 });
    for (const config of response.data) {
      if (!config.isArchived) ids.set(config.name, config.id);
    }
    if (page >= response.meta.totalPages) return ids;
  }
}

/** Creates the configs Langfuse does not have yet and returns the names it created. */
export async function applyScoreConfigs(
  client: LangfuseClient,
  existing: Map<string, string>,
): Promise<string[]> {
  const missing = SCORE_CONFIGS.filter((spec) => !existing.has(spec.name));
  for (const spec of missing) await client.api.scoreConfigs.create(spec);
  return missing.map((spec) => spec.name);
}
