/** Builds the eval dashboard through Langfuse's unstable dashboard API, which the SDK does not wrap. */

type Filter = { column: string; operator: '='; value: string; type: 'string' };

type Widget = {
  name: string;
  description: string;
  view: 'scores-numeric' | 'scores-categorical' | 'observations';
  chartType: 'HORIZONTAL_BAR' | 'LINE_TIME_SERIES' | 'PIE';
  dimensions: { field: string }[];
  metrics: { measure: string; agg: 'avg' | 'p50' | 'count' | 'sum' }[];
  filters: Filter[];
};

type Stored = { id: string; name: string };
type Paged<T> = { data: T[]; meta: { totalPages: number } };
type Dashboard = Stored & { definition?: { widgets?: { widgetId?: string }[] } };

export const DASHBOARD_NAME = 'funcai evals';

const scoreNamed = (name: string): Filter[] => [
  { column: 'name', operator: '=', value: name, type: 'string' },
];

/** Every chart groups by trace name, which the runner sets to `<suite> on <model>`. */
const perModel = (
  name: string,
  description: string,
  score: string,
  agg: 'avg' | 'p50' = 'avg',
): Widget => ({
  name: `evals: ${name}`,
  description,
  view: 'scores-numeric',
  chartType: 'HORIZONTAL_BAR',
  dimensions: [{ field: 'traceName' }],
  metrics: [{ measure: 'value', agg }],
  filters: scoreNamed(score),
});

export const WIDGETS: Widget[] = [
  perModel('pass rate', 'Share of repeats where every check passed', 'correct'),
  {
    ...perModel('pass rate over time', 'The same share per day, to spot a regression', 'correct'),
    chartType: 'LINE_TIME_SERIES',
  },
  perModel(
    'first-try valid',
    'Share of calls valid on the first attempt, retries off',
    'first_try_valid',
  ),
  perModel('cost per call (USD)', 'Mean cost of one call', 'cost_usd'),
  perModel('latency per call (ms)', 'Median latency of one call', 'latency_ms', 'p50'),
  perModel(
    'calibration (Brier)',
    'Squared error of returned probabilities; lower is better',
    'brier',
  ),
  {
    name: 'evals: failure modes',
    description: 'Why failing cases failed',
    view: 'scores-categorical',
    chartType: 'PIE',
    dimensions: [{ field: 'stringValue' }],
    metrics: [{ measure: 'count', agg: 'count' }],
    filters: scoreNamed('failure_mode'),
  },
  {
    name: 'evals: spend by model (USD)',
    description: 'What eval runs cost per model',
    view: 'observations',
    chartType: 'HORIZONTAL_BAR',
    dimensions: [{ field: 'providedModelName' }],
    metrics: [{ measure: 'totalCost', agg: 'sum' }],
    filters: [{ column: 'environment', operator: '=', value: 'sdk-experiment', type: 'string' }],
  },
];

const api = async <T>(path: string, method = 'GET', body?: unknown): Promise<T> => {
  const { LANGFUSE_BASE_URL, LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY } = process.env;
  const response = await fetch(`${LANGFUSE_BASE_URL}/api/public/unstable${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Basic ${Buffer.from(`${LANGFUSE_PUBLIC_KEY}:${LANGFUSE_SECRET_KEY}`).toString('base64')}`,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const json = await response.json();
  if (!response.ok)
    throw new Error(`${method} ${path} ${response.status}: ${JSON.stringify(json)}`);
  return json as T;
};

const listAll = async <T>(path: string): Promise<T[]> => {
  const first = await api<Paged<T>>(`${path}?limit=100&page=1`);
  const rest = await Promise.all(
    Array.from({ length: Math.max(first.meta.totalPages - 1, 0) }, (_, index) =>
      api<Paged<T>>(`${path}?limit=100&page=${index + 2}`),
    ),
  );
  return [first, ...rest].flatMap((page) => page.data);
};

/** Creates the widgets and tiles that are missing; a tile moved or resized by hand is left alone. */
export async function syncDashboard(): Promise<{ url: string; created: string[] }> {
  const existing = new Map(
    (await listAll<Stored>('/dashboard-widgets')).map((entry) => [entry.name, entry.id]),
  );
  const created: string[] = [];
  for (const widget of WIDGETS) {
    if (existing.has(widget.name)) continue;
    existing.set(widget.name, (await api<Stored>('/dashboard-widgets', 'POST', widget)).id);
    created.push(widget.name);
  }

  const found = (await listAll<Stored>('/dashboards')).find(
    (entry) => entry.name === DASHBOARD_NAME,
  );
  const dashboard =
    found ??
    (await api<Stored>('/dashboards', 'POST', {
      name: DASHBOARD_NAME,
      description:
        'Pass rate, reliability, cost and latency per suite and model, from pnpm evals run',
    }));

  const placed = new Set(
    (await api<Dashboard>(`/dashboards/${dashboard.id}`)).definition?.widgets?.map(
      (tile) => tile.widgetId,
    ),
  );
  for (const [index, widget] of WIDGETS.entries()) {
    const widgetId = existing.get(widget.name);
    if (!widgetId || placed.has(widgetId)) continue;
    await api(`/dashboards/${dashboard.id}/placements`, 'POST', {
      type: 'widget',
      widgetId,
      x: (index % 2) * 6,
      y: Math.floor(index / 2) * 6,
      width: 6,
      height: 6,
    });
  }

  const { LANGFUSE_BASE_URL, LANGFUSE_PUBLIC_KEY, LANGFUSE_SECRET_KEY } = process.env;
  const projects = (await (
    await fetch(`${LANGFUSE_BASE_URL}/api/public/projects`, {
      headers: {
        Authorization: `Basic ${Buffer.from(`${LANGFUSE_PUBLIC_KEY}:${LANGFUSE_SECRET_KEY}`).toString('base64')}`,
      },
    })
  ).json()) as { data: { id: string }[] };

  return {
    url: `${LANGFUSE_BASE_URL}/project/${projects.data[0]?.id}/dashboards/${dashboard.id}`,
    created,
  };
}
