import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { LangfuseClient } from '@langfuse/client';
import { startLangfuseTelemetry } from '@/trace/langfuse';
import { createEvalAi } from './core/ai';
import { DASHBOARD_NAME, syncDashboard } from './core/dashboard';
import type { AnySuite, Role } from './core/define';
import { scorecard } from './core/report';
import { modelPairs, runLabel, runSuite, type SuiteRun } from './core/run';
import {
  applyScoreConfigs,
  applySuite,
  datasetName,
  fetchRemoteItems,
  fetchScoreConfigIds,
  type ItemAction,
  planItems,
  SCORE_CONFIGS,
} from './core/sync';
import { CANDIDATES, DEFAULT_MODELS } from './models';
import { suites } from './suites';

const USAGE = `Usage:
  pnpm evals sync [--dry-run | --check]     write the suites to Langfuse; --check exits 1 on a difference
  pnpm evals run [--suite fn/invoice-extraction,...] [--workhorse a,b] [--decision x,y]
                 [--repeats 3] [--max-cost 2]
  pnpm evals dashboard                      create the Langfuse dashboard's missing charts

Needs LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY, LANGFUSE_BASE_URL and, to run, OPENROUTER_API_KEY.`;

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: {
    'dry-run': { type: 'boolean', default: false },
    check: { type: 'boolean', default: false },
    suite: { type: 'string' },
    workhorse: { type: 'string' },
    decision: { type: 'string' },
    repeats: { type: 'string', default: '3' },
    'max-cost': { type: 'string', default: '2' },
  },
});

const fail = (message: string): never => {
  console.error(message);
  process.exit(1);
};

const requireEnv = (names: string[]): void => {
  const missing = names.filter((name) => !process.env[name]);
  if (missing.length > 0) fail(`Missing ${missing.join(', ')}.\n\n${USAGE}`);
};

const list = (value: string | undefined): string[] | undefined =>
  value
    ?.split(',')
    .map((entry) => entry.trim())
    .filter(Boolean);

const selectedSuites = (): AnySuite[] => {
  const wanted = list(values.suite);
  if (!wanted) return suites;
  const unknown = wanted.filter((id) => !suites.some((suite) => suite.id === id));
  if (unknown.length > 0) {
    fail(
      `Unknown suite ${unknown.join(', ')}. Known: ${suites.map((suite) => suite.id).join(', ')}`,
    );
  }
  return suites.filter((suite) => wanted.includes(suite.id));
};

const commit = (): string => {
  const git = (args: string[]): string => execFileSync('git', args, { encoding: 'utf8' }).trim();
  const dirty = git(['status', '--porcelain']) === '' ? '' : '+dirty';
  return `${git(['rev-parse', '--short', 'HEAD'])}${dirty}`;
};

type Pending = { suite: AnySuite; actions: Record<ItemAction, number>; write: () => Promise<void> };

async function planSync(client: LangfuseClient, chosen: AnySuite[]): Promise<Pending[]> {
  return Promise.all(
    chosen.map(async (suite) => {
      const plan = planItems(suite, await fetchRemoteItems(client, suite));
      const count = (action: ItemAction) => plan.filter((item) => item.action === action).length;
      return {
        suite,
        actions: {
          create: count('create'),
          update: count('update'),
          archive: count('archive'),
          unchanged: count('unchanged'),
        },
        write: () => applySuite(client, suite, plan),
      };
    }),
  );
}

const changes = (pending: Pending): number =>
  pending.actions.create + pending.actions.update + pending.actions.archive;

async function sync(): Promise<void> {
  requireEnv(['LANGFUSE_PUBLIC_KEY', 'LANGFUSE_SECRET_KEY', 'LANGFUSE_BASE_URL']);
  const client = new LangfuseClient();
  const pending = await planSync(client, suites);
  const configIds = await fetchScoreConfigIds(client);
  const missingConfigs = SCORE_CONFIGS.filter((spec) => !configIds.has(spec.name));

  for (const entry of pending) {
    const { create, update, archive, unchanged } = entry.actions;
    console.log(
      `${datasetName(entry.suite)}: ${create} to create, ${update} to update, ${archive} to archive, ${unchanged} unchanged`,
    );
  }
  console.log(
    `score configs: ${missingConfigs.length} to create${
      missingConfigs.length > 0 ? ` (${missingConfigs.map((spec) => spec.name).join(', ')})` : ''
    }`,
  );

  const outstanding = pending.filter((entry) => changes(entry) > 0);
  if (values.check) {
    if (outstanding.length > 0 || missingConfigs.length > 0) {
      fail('Langfuse differs from evals/suites. Run `pnpm evals sync`.');
    }
    return;
  }
  if (values['dry-run']) return;

  for (const entry of outstanding) await entry.write();
  await applyScoreConfigs(client, configIds);
  console.log('Langfuse matches evals/suites.');
}

async function run(): Promise<void> {
  requireEnv([
    'LANGFUSE_PUBLIC_KEY',
    'LANGFUSE_SECRET_KEY',
    'LANGFUSE_BASE_URL',
    'OPENROUTER_API_KEY',
  ]);
  const chosen = selectedSuites();
  const client = new LangfuseClient();
  const scoreConfigIds = await fetchScoreConfigIds(client);
  const inSync =
    (await planSync(client, chosen)).every((entry) => changes(entry) === 0) &&
    SCORE_CONFIGS.every((spec) => scoreConfigIds.has(spec.name));
  if (!inSync) fail('Langfuse differs from evals/suites. Run `pnpm evals sync` first.');

  const candidates: Record<Role, string[]> = {
    workhorse: list(values.workhorse) ?? CANDIDATES.workhorse,
    decision: list(values.decision) ?? CANDIDATES.decision,
  };
  const repeats = Number(values.repeats);
  const maxCostUsd = Number(values['max-cost']);
  let spentUsd = 0;
  const spend = (costUsd: number): void => {
    spentUsd += costUsd;
    if (spentUsd > maxCostUsd) fail(`Stopped: spent $${spentUsd.toFixed(4)}, over --max-cost.`);
  };

  const telemetry = startLangfuseTelemetry({ serviceName: 'funcai-evals' });
  const ai = createEvalAi();
  const head = commit();
  const runs: SuiteRun[] = [];

  for (const suite of chosen) {
    for (const models of modelPairs(suite, candidates, DEFAULT_MODELS)) {
      console.log(`${suite.id} on ${runLabel(suite, models)}`);
      runs.push(
        await runSuite({ client, ai, suite, models, repeats, scoreConfigIds, commit: head, spend }),
      );
    }
  }

  await client.flush();
  await telemetry.shutdown();

  const resultsDir = new URL('./.results/', import.meta.url);
  mkdirSync(resultsDir, { recursive: true });
  const file = new URL(`${new Date().toISOString().replace(/[:.]/g, '-')}.json`, resultsDir);
  writeFileSync(file, JSON.stringify({ commit: head, repeats, spentUsd, runs }, null, 2));

  console.log(`\n${scorecard(runs)}\n`);
  for (const entry of runs) console.log(`${entry.suite} on ${entry.label}: ${entry.experimentUrl}`);
  console.log(`\nSpent $${spentUsd.toFixed(4)}. Saved ${file.pathname}`);
}

/** API errors carry the request, credentials included, so only their message is printed. */
const describe = (error: unknown): string => {
  const body = (error as { body?: unknown })?.body;
  const message = error instanceof Error ? error.message : String(error);
  return body === undefined ? message : `${message}: ${JSON.stringify(body)}`;
};

const [command] = positionals;
async function dashboard(): Promise<void> {
  requireEnv(['LANGFUSE_PUBLIC_KEY', 'LANGFUSE_SECRET_KEY', 'LANGFUSE_BASE_URL']);
  const { url, created } = await syncDashboard();
  console.log(`${DASHBOARD_NAME}: ${created.length} charts created`);
  console.log(url);
}

const commands: Record<string, () => Promise<void>> = { sync, run, dashboard };
const selected = command ? commands[command] : undefined;
if (!selected) fail(USAGE);
else await selected().catch((error) => fail(describe(error)));
