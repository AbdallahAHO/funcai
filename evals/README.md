# Evals

Labelled cases that compare models on the jobs funcai is used for. The cases live in this folder and
are synced to Langfuse, where every run is an experiment you can open, compare and debug.

## Run

```sh
pnpm evals sync              # write the suites to Langfuse (add --dry-run to preview)
pnpm evals run               # every suite on the candidates in models.ts
pnpm evals run --suite fn/arabic-ocr --workhorse google/gemini-3.1-flash-lite,openai/gpt-6-luna
pnpm evals dashboard         # create the dashboard's missing charts
```

Set `LANGFUSE_PUBLIC_KEY`, `LANGFUSE_SECRET_KEY`, `LANGFUSE_BASE_URL` and `OPENROUTER_API_KEY`.
A run stops when it has spent `--max-cost` dollars (default 2). Each case runs `--repeats` times
(default 3), because the same model can answer differently twice at temperature 0.

`run` prints a scorecard per suite and saves the numbers under `evals/.results/`.

## Suites

| Suite | What it tests | Ranks |
| --- | --- | --- |
| `fn/invoice-extraction` | Invoices as text into typed fields, in five languages and five number formats | workhorse |
| `fn/arabic-ocr` | Arabic invoices and receipts as images: fields and a full transcription | workhorse |
| `decide/ticket-triage` | Team, urgency and severity for support tickets | decision |
| `chain/route-and-draft` | A decision picks the team, a function drafts the reply under that team's policy | both |

Every case has a tier. It is a guess when the case is written, and the scorecard shows whether it held.

| Tier | Meaning |
| --- | --- |
| 1 | Smoke. Every usable model passes; a miss disqualifies it. |
| 2 | Daily work: messy input, other languages, dates and amounts to work out. |
| 3 | Heavy: degraded scans, long input, instructions hidden in the document. |
| 4 | Frontier: cases today's best models still fail. |

## Scores

| Score | Meaning |
| --- | --- |
| `correct` | Share of repeats where every check passed |
| `field_accuracy` | Mean share of checks passed |
| `first_try_valid` | Share of repeats that returned schema-valid output on the first attempt |
| `consistent` | Every repeat passed the same checks |
| `failure_mode` | Why the first failing repeat failed |
| `brier` | Squared error of a returned probability, for decisions |
| `latency_ms`, `cost_usd` | Median latency and mean cost of one call |

Checks are code, not a judge model. A case is correct when every named check on its output passes.

## Add a case

1. Add it to the suite's `cases.ts` with an `id`, a `tier`, `tags` and one line on `why` it exists.
2. `pnpm test` checks ids, schemas and, for invoices, that net plus tax equals the total.
3. `pnpm evals sync` writes it to Langfuse.

Write the document from the answer, so the label is true by construction. When the strongest model
fails a case, check the label and the check before blaming the model.

The Arabic OCR images are rendered from the records in `suites/fn-arabic-ocr/documents.ts`:

```sh
pnpm exec tsx evals/suites/fn-arabic-ocr/render.ts
```

Rendering needs Chrome and the Arabic fonts that ship with macOS. The images are committed, so only
someone changing a document has to render.

## In Langfuse

| Here | There |
| --- | --- |
| A suite | Dataset `funcai/<suite id>`, with the suite's schemas enforced |
| A case | Dataset item with a fixed id; tier, tags and `why` in its metadata |
| A removed case | The item is archived, so earlier runs keep it |
| One `run` of a suite on a model | An experiment, and a session with the same name |
| One case in that run | A trace holding every funcai call: prompt, output, tokens and cost |

This folder is the source. An item edited in Langfuse shows up in `pnpm evals sync --check` and is
overwritten by the next sync.

To debug a miss, open the experiment, filter on `correct < 1`, and open the trace. The scorecard's
miss list names the checks that failed.
