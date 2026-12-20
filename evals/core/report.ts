import type { SuiteRun } from './run';

const percent = (value: number | undefined): string =>
  value === undefined ? '-' : `${Math.round(value * 100)}%`;

const usd = (value: number | undefined): string =>
  value === undefined ? '-' : `$${value.toFixed(5)}`;

const row = (cells: string[]): string => `| ${cells.join(' | ')} |`;

/** One markdown table per suite, best pass rate first, cheapest first among equals. */
export function scorecard(runs: SuiteRun[]): string {
  const suites = [...new Set(runs.map((run) => run.suite))];

  return suites
    .map((suite) => {
      const ranked = runs
        .filter((run) => run.suite === suite)
        .sort(
          (a, b) =>
            b.summary.passRate - a.summary.passRate ||
            (a.summary.costPerCorrectUsd ?? Number.POSITIVE_INFINITY) -
              (b.summary.costPerCorrectUsd ?? Number.POSITIVE_INFINITY),
        );
      const withBrier = ranked.some((run) => run.summary.brier !== undefined);
      const tiers = ([1, 2, 3, 4] as const).filter((tier) =>
        ranked.some((run) => run.summary.passRateByTier[tier] !== undefined),
      );

      const header = [
        'Model',
        'Pass',
        ...tiers.map((tier) => `T${tier}`),
        'First try',
        'Consistent',
        ...(withBrier ? ['Brier'] : []),
        'p50',
        'Cost per correct',
      ];
      const body = ranked.map((run) =>
        row([
          run.label,
          percent(run.summary.passRate),
          ...tiers.map((tier) => percent(run.summary.passRateByTier[tier])),
          percent(run.summary.firstTryValid),
          percent(run.summary.consistency),
          ...(withBrier ? [run.summary.brier?.toFixed(3) ?? '-'] : []),
          run.summary.latencyP50Ms === undefined ? '-' : `${run.summary.latencyP50Ms}ms`,
          usd(run.summary.costPerCorrectUsd),
        ]),
      );
      const misses = ranked.flatMap((run) =>
        run.failures.map(
          (failure) =>
            `- ${run.label}: ${failure.item} (${failure.failedChecks.join(', ')}${
              failure.failureMode ? `, ${failure.failureMode}` : ''
            })`,
        ),
      );

      return [
        `### ${suite}`,
        '',
        row(header),
        row(header.map(() => '---')),
        ...body,
        ...(misses.length > 0 ? ['', 'Misses:', ...misses] : []),
      ].join('\n');
    })
    .join('\n\n');
}
