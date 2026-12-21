# funcai

Turn a prompt and a Zod schema into a typed async function. You call it like any other function and get validated output back.

funcai handles retries, fallback models, caching, tracing and cost, and accepts images, PDFs and audio. It is built on the [Vercel AI SDK](https://ai-sdk.dev/) 7. It also wraps decision models, which answer typed questions with probabilities (see [Decisions](#decisions)).

## Install

```bash
pnpm add funcai ai zod @openrouter/ai-sdk-provider
```

Set `OPENROUTER_API_KEY` in your environment before you run the example below. Provider SDKs are optional peers, so you install only the one you use. [Providers](#providers) lists the package for each.

funcai needs Node.js 22.12 or later. See [Requirements](#requirements).

## Quick Start

```typescript
import { z } from "zod";
import { createAiFn } from "funcai";
import { openrouter } from "funcai/providers/openrouter";

const ai = createAiFn({ provider: openrouter() });

const classifySentiment = ai.fn({
  model: "anthropic/claude-sonnet-5.5",
  system: "Classify the sentiment of the given text.",
  schema: z.object({
    sentiment: z.enum(["positive", "negative", "neutral"]),
    confidence: z.number().min(0).max(1),
  }),
  input: (text: string) => text,
});

await classifySentiment("This product exceeded all my expectations!");
// → { sentiment: "positive", confidence: 0.95 }
```

## Examples

### Typed input objects

Pass structured data instead of plain strings — the `input` function formats it for the model.

```typescript
const analyzeReview = ai.fn({
  model: "google/gemini-3.1-flash-lite",
  system: "Analyze product reviews. Identify actionable feedback, sentiment, and suggest improvements.",
  schema: z.object({
    sentiment: z.enum(["positive", "negative", "mixed"]),
    topics: z.array(z.string()),
    actionable: z.boolean(),
    suggestedAction: z.string(),
  }),
  input: (review: { title: string; body: string; rating: number; category: string }) =>
    `Category: ${review.category}\nRating: ${review.rating}/5\nTitle: ${review.title}\n\n${review.body}`,
});

await analyzeReview({
  title: "Great features but slow loading",
  body: "The new dashboard is beautiful and the analytics are exactly what we needed. However, page load times have gotten noticeably worse since the last update.",
  rating: 3,
  category: "SaaS Analytics",
});
// → {
//     sentiment: "mixed",
//     topics: ["dashboard", "performance", "analytics"],
//     actionable: true,
//     suggestedAction: "Investigate page load regression in latest release"
//   }
```

### Multimodal: images, PDFs, audio

Return `ContentPart[]` from `input` to send images, files, or audio alongside text.

```typescript
const analyzeProductImage = ai.fn({
  model: "google/gemini-3.5-flash",
  system: "Analyze product images. Identify the product type, condition, and key visual features.",
  schema: z.object({
    productType: z.string(),
    condition: z.enum(["new", "like-new", "good", "fair", "poor"]),
    features: z.array(z.string()),
    backgroundQuality: z.enum(["professional", "decent", "poor"]),
  }),
  input: (photo: { url: string; productId: string }) => [
    { type: "text" as const, text: `Product ${photo.productId} — analyze this image:` },
    { type: "image" as const, image: photo.url },
  ],
});

await analyzeProductImage({ url: "https://example.com/products/42/photo.jpg", productId: "SKU-042" });
// → {
//     productType: "wireless headphones",
//     condition: "new",
//     features: ["noise cancelling", "over-ear", "foldable design"],
//     backgroundQuality: "professional"
//   }
```

<details>
<summary><strong>PDF extraction</strong>: parse invoices and documents</summary>

```typescript
const extractInvoice = ai.fn({
  model: "google/gemini-3.5-flash",
  system: "Extract structured data from invoice PDFs.",
  schema: z.object({
    vendor: z.string(),
    invoiceNumber: z.string(),
    date: z.string(),
    total: z.number(),
    currency: z.string(),
    lineItems: z.array(z.object({ description: z.string(), amount: z.number() })),
  }),
  input: (invoiceUrl: string) => [
    { type: "text" as const, text: "Extract all details from this invoice:" },
    { type: "file" as const, data: new URL(invoiceUrl), mediaType: "application/pdf" },
  ],
});

await extractInvoice("https://example.com/invoices/INV-2025-001.pdf");
// → {
//     vendor: "Acme Corp",
//     invoiceNumber: "INV-2025-001",
//     date: "2025-03-01",
//     total: 1250.00,
//     currency: "USD",
//     lineItems: [{ description: "Consulting services", amount: 1000 }, ...]
//   }
```

</details>

<details>
<summary><strong>Audio transcription</strong>: analyze support calls and recordings</summary>

```typescript
const analyzeCallRecording = ai.fn({
  model: "google/gemini-3.5-flash",
  system: "Transcribe and analyze customer support call recordings. Extract sentiment, key issues, and resolution status.",
  schema: z.object({
    transcript: z.string(),
    sentiment: z.enum(["very-positive", "positive", "neutral", "negative"]),
    keyIssues: z.array(z.string()),
    resolved: z.boolean(),
    followUpNeeded: z.boolean(),
  }),
  input: (recording: { audioUrl: string; ticketId: string }) => [
    { type: "text" as const, text: `Support call for ticket ${recording.ticketId}:` },
    { type: "file" as const, data: new URL(recording.audioUrl), mediaType: "audio/ogg" },
  ],
});

await analyzeCallRecording({
  audioUrl: "https://example.com/calls/ticket-8f3/recording.ogg",
  ticketId: "TKT-042",
});
// → {
//     transcript: "Customer reported login issues after the latest update...",
//     sentiment: "negative",
//     keyIssues: ["login failure", "password reset not working"],
//     resolved: false,
//     followUpNeeded: true
//   }
```

</details>

### Few-shot examples

Guide the model with input/output pairs. Injected into the system prompt automatically.

```typescript
const classifyEmail = ai.fn({
  model: "google/gemini-3.1-flash-lite",
  system: "Classify incoming emails by intent and urgency for the support queue.",
  schema: z.object({
    intent: z.enum(["support", "billing", "feature-request", "bug-report", "spam", "other"]),
    urgency: z.enum(["high", "medium", "low"]),
    suggestedAction: z.string(),
  }),
  input: (message: string) => message,
  examples: [
    {
      input: "Our entire team can't log in since this morning. Production is blocked.",
      output: { intent: "bug-report", urgency: "high", suggestedAction: "Escalate to engineering immediately — service outage" },
    },
    {
      input: "Can you add dark mode to the dashboard?",
      output: { intent: "feature-request", urgency: "low", suggestedAction: "Add to feature backlog, send acknowledgement" },
    },
    {
      input: "I was charged twice on my last invoice.",
      output: { intent: "billing", urgency: "high", suggestedAction: "Forward to billing team, respond within 2 hours" },
    },
  ],
});

await classifyEmail("We'd like to upgrade to the enterprise plan. Can someone walk us through pricing?");
// → {
//     intent: "billing",
//     urgency: "medium",
//     suggestedAction: "Route to sales team — expansion opportunity"
//   }
```

#### Chain-of-thought reasoning

Add optional `reasoning` to examples to teach the model *why* — not just *what* — to output. Improves accuracy on ambiguous inputs.

```typescript
const parseSearch = ai.fn({
  model: "google/gemini-3.5-flash",
  system: "Extract structured search filters from natural language product queries.",
  schema: searchFiltersSchema,
  input: (query: string) => query,
  examples: [
    {
      input: "Cheap wireless headphones under $50 with noise cancelling",
      reasoning:
        '"Cheap" + "under $50" both indicate price constraint — map to maxPrice: 50. ' +
        '"Wireless" and "noise cancelling" are feature filters, not categories.',
      output: {
        categories: ["headphones"],
        filters: { wireless: true, noiseCancelling: true },
        priceRange: { max: 50 },
        queryText: { must: ["headphones"], should: ["wireless", "noise cancelling"], mustNot: [] },
      },
    },
  ],
});
```

Reasoning is rendered between **Input** and **Output** in the system prompt. Examples without `reasoning` work exactly as before — the field is fully optional.

### Reasoning mode

Enable extended thinking for models that support it. Control reasoning effort or set a max token budget.

```typescript
const analyzeContract = ai.fn({
  model: "anthropic/claude-opus-5.5",
  system: "Analyze complex legal contracts. Identify risks, obligations, and key terms.",
  schema: contractSchema,
  input: (doc: string) => doc,
  reasoning: { effort: "high" }, // extended thinking for complex tasks
});

// Or set a token budget for reasoning
const classify = ai.fn({
  model: "openai/gpt-6.2-sol",
  system: "Classify support tickets.",
  schema: ticketSchema,
  input: (text: string) => text,
  reasoning: { maxTokens: 2048 },
});
```

Effort levels: `xhigh`, `high`, `medium`, `low`, `minimal`, `none`. Passed through to the provider via `providerOptions` — models that don't support reasoning ignore it.

### Retry + fallback

Automatic retries with exponential backoff, then fallback to alternative models.

```typescript
const generateDescription = ai.fn({
  model: "anthropic/claude-sonnet-5.5",
  system: "Write compelling product descriptions. Be specific, highlight key features, avoid cliches.",
  schema: z.object({
    headline: z.string(),
    description: z.string(),
    highlights: z.array(z.string()).max(5),
  }),
  input: (product: { name: string; details: string }) =>
    `${product.name}\n\n${product.details}`,
  retries: 2,
  fallback: ["openai/gpt-6.2-sol", "google/gemini-3.8-flash"],
  // Claude fails → try gpt-6.2-sol (with retries) → try gemini (with retries) → AiFnError
});
```

<details>
<summary><strong>Error handling</strong>: inspect attempt history on failure</summary>

```typescript
import { AiFnError } from "funcai";

try {
  await generateDescription({ name: "Widget Pro", details: "..." });
} catch (error) {
  if (error instanceof AiFnError) {
    error.attempts;
    // → [
    //     { model: "anthropic/claude-sonnet-5.5", error: RateLimitError, durationMs: 1200 },
    //     { model: "openai/gpt-6.2-sol", error: TimeoutError, durationMs: 5000 },
    //     ...
    //   ]
  }
}
```

</details>

### Result caching

Cache repeatable AI functions with any async KV store. Caching is opt-in per function, and cache hits return before the provider or trace wrapper runs.

```typescript
import { createAiFn, createMemoryCache } from "funcai";
import { openrouter } from "funcai/providers/openrouter";

const ai = createAiFn({
  provider: openrouter(),
  cache: createMemoryCache(), // use Redis/KV/etc. in production
  cachePolicy: {
    namespace: "support-ai",
    ttlSeconds: 300,
  },
});

const classifyTicket = ai.fn({
  id: "classify-ticket",
  model: "anthropic/claude-sonnet-5.5",
  system: "Classify support tickets by intent and urgency.",
  schema: ticketSchema,
  input: (ticket: { subject: string; body: string }) =>
    `${ticket.subject}\n\n${ticket.body}`,
  cache: {
    ttlSeconds: 600,
    version: "schema-v1",
  },
});

await classifyTicket(ticket); // cache miss → provider call

const again = await classifyTicket.detailed(ticket);
again.cache?.hit; // true
again.usage; // { inputTokens: 0, outputTokens: 0 } on cache hits
```

The cache key hashes the effective generation request: function id, provider id, model, fallback list, final system prompt, full message chain, final user content, model params, provider options, and `cache.version`. It does not include trace IDs, user IDs, timestamps, latency, or retry metadata.

Use `version` as your cache-busting knob when the prompt meaning, output schema, or `transform` logic changes.

```typescript
await classifyTicket(ticket, {
  cacheControl: { bypass: true }, // skip cache read/write once
});
```

Cache hits skip PostHog AI tracing because no model call happens. Misses and bypassed calls trace normally.

### Detailed metadata

`.detailed()` returns output alongside usage, cost, latency, and trace context.

```typescript
const result = await classifyEmail.detailed("Our team can't access the API since this morning", {
  traceId: "req-abc-123",
  userId: "user_sarah",
  sessionId: "sess_8f3a1b",
  properties: { env: "production", feature: "email-triage", ticketId: "TKT-042" },
});
// → {
//     output: { intent: "bug-report", urgency: "high", suggestedAction: "Escalate..." },
//     model: "google/gemini-3.1-flash-lite",
//     usage: { inputTokens: 142, outputTokens: 38 },
//     cost: 0.00018,
//     traceId: "req-abc-123",
//     latencyMs: 620,
//     attempts: 1,
//     cache: { hit: false, key: "support-ai:result:...", ttlSeconds: 600, ... },
//     providerMetadata: { ... },
//   }
```

<details>
<summary><strong>Post-process with transform</strong>: reshape or enrich output</summary>

`transform` receives the schema-validated output and original input. Can be async.

```typescript
const estimatePrice = ai.fn({
  model: "anthropic/claude-sonnet-5.5",
  system: "Estimate competitive market price based on product details and comparable items.",
  schema: z.object({
    estimatedPrice: z.number(),
    confidence: z.enum(["low", "medium", "high"]),
    reasoning: z.string(),
  }),
  input: (product: { name: string; msrp: number; category: string; condition: string }) =>
    `${product.name} — ${product.category}\nMSRP: $${product.msrp}\nCondition: ${product.condition}`,
  transform: (output, product) => ({
    ...output,
    productName: product.name,
    msrp: product.msrp,
    delta: output.estimatedPrice - product.msrp,
  }),
});

await estimatePrice({
  name: "Sony WH-1000XM5",
  msrp: 399,
  category: "Headphones",
  condition: "Like New",
});
// → {
//     estimatedPrice: 320,
//     confidence: "high",
//     reasoning: "Strong demand for XM5, like-new condition commands 80% of MSRP...",
//     productName: "Sony WH-1000XM5",
//     msrp: 399,
//     delta: -79
//   }
```

</details>

<details>
<summary><strong>Reusable prompts</strong>: <code>definePrompt()</code> with template variables</summary>

Separate prompt config from function logic. Supports `{{VARIABLE}}` injection — unresolved placeholders throw at runtime.

```typescript
const prompt = ai.definePrompt({
  id: "product-description",
  model: "google/gemini-3.1-flash-lite",
  system: "Write a product description in {{LANGUAGE}} for the {{MARKET}} market. Tone: {{TONE}}.",
  temperature: 0.7,
});

const describeProduct = ai.fn({
  prompt,
  schema: z.object({ headline: z.string(), body: z.string(), callToAction: z.string() }),
  input: (details: string) => details,
});

const system = ai.injectVariables(prompt.system, { LANGUAGE: "English", MARKET: "US", TONE: "professional" });
// → "Write a product description in English for the US market. Tone: professional."
```

</details>

### Runnable demos

Full working examples in [`examples/`](./examples/):

| # | Script | What it shows |
|---|--------|---------------|
| 01 | `pnpm basic` | String in, structured output out |
| 02 | `pnpm prompt` | `definePrompt()` with template variables |
| 03 | `pnpm typed-input` | Typed complex input objects |
| 04 | `pnpm messages` | Multi-turn conversation history |
| 05 | `pnpm few-shots` | Few-shot examples for model guidance |
| 06 | `pnpm transform` | Post-process output with `transform()` |
| 07 | `pnpm detailed` | `.detailed()` with metadata, cost, tracing |
| 08 | `pnpm retry` | Retry, fallback, and `AiFnError` |
| 09 | `pnpm codegen` | CLI `generate` from `.prompt.md` files |
| 10 | `pnpm multimodal` | Images, PDFs, and `ContentPart[]` input |
| 11 | `pnpm scaffold` | CLI `scaffold` — bootstrap a feature folder |
| 12 | `pnpm lmstudio:vision` | LM Studio + Gemma 4 vision for handwritten recipe-card intake triage |
| 13 | `pnpm ollama:vision` | Ollama + Gemma 4 vision for bakery prep briefs |
| 14 | `pnpm local:multilingual` | Local Gemma 4 multilingual support triage |
| 15 | `pnpm cache:memory` | Result caching with the in-memory store |
| 16 | `pnpm cache:redis` | Result caching with Redis |
| 17 | `pnpm cloudflare:basic` | Cloudflare AI Gateway + Workers AI structured ticket routing |
| 18 | `pnpm cloudflare:vision` | Cloudflare AI Gateway multimodal structured archive intake |
| 19 | `pnpm decide` | `ai.decide`: typed answers, thresholds and transforms |
| 20 | `pnpm decide:box` | Decisions on an image, with a `box` location |
| 21 | `pnpm decide:chain` | A decision routing into a function, and a decision checking a function's output |

From `examples/`, set the relevant environment variables in your shell or CI,
then run the matching script:

```bash
pnpm basic              # most hosted examples need OPENROUTER_API_KEY
pnpm cloudflare:basic   # needs Cloudflare account credentials
pnpm lmstudio:vision    # needs LMSTUDIO_BASE_URL and LMSTUDIO_MODEL
pnpm ollama:vision      # needs OLLAMA_BASE_URL and OLLAMA_MODEL
pnpm local:multilingual # needs LOCAL_PROVIDER plus the selected local provider config
pnpm cache:redis        # needs a running Redis (REDIS_URL)
pnpm codegen            # no API key needed
pnpm scaffold           # no API key needed
```

[`examples/README.md`](./examples/README.md) has the settings, exact commands and sample output for the local LM Studio and Ollama examples, which use [Gemma 4](https://deepmind.google/models/gemma/gemma-4/).

---

## Decisions

`ai.decide` asks a decision model named, typed questions about one state. You get an answer per question with probabilities, not generated text, so the result plugs straight into application logic.

```typescript
const triage = ai.decide({
  id: "triage-ticket",
  model: "typesafe/jev-1.16",
  fallback: ["google/gemini-decision-2"],
  questions: {
    urgent: { type: "boolean", instructions: "Is the customer blocked right now?" },
    team: {
      type: "choice",
      instructions: "Which team should handle this request?",
      criteria: {
        billing: "Payments, invoices and refunds",
        technical: "Outages, errors and configuration",
      },
    },
    severity: {
      type: "score",
      instructions: "How severe is the customer impact?",
      criteria: ["No impact", "Minor", "Major", "Critical"],
    },
  },
  state: (ticket: Ticket) => ({ subject: ticket.subject, body: ticket.body }),
});

const answers = await triage(ticket);
answers.team.choice;          // "billing" | "technical", typed from your criteria
answers.urgent.probability;   // 0.97, the probability of yes
answers.severity.score;       // 2.99, a position on the rubric
```

| Question | You define | You get |
|----------|-----------|---------|
| `boolean` | `instructions` | `probability` of yes, from 0 to 1 |
| `choice` | `criteria`: option names with descriptions | `choice`, plus `probabilities` per option |
| `score` | `criteria`: ordered rubric levels | `score`, a possibly fractional level index |
| `box` | `instructions` | `box` with `top`, `bottom`, `left`, `right` from 0 to 1 |

A probability is the model's estimate, not a guarantee. Pick thresholds against labeled examples from your own data, and keep exact rules (amounts, dates) in code.

### State and transforms

`state` turns your input into what the questions are asked about: a string, a JSON object, or ordered parts. `transform` turns the typed answers into the value your code acts on. It mirrors `transform` on `ai.fn`.

```typescript
const route = ai.decide({
  model: "typesafe/jev-1.16",
  questions,
  state: (ticket: Ticket) => ({ subject: ticket.subject, body: ticket.body, plan: ticket.plan }),
  transform: (answers, ticket) => ({
    queue: answers.team.choice,
    page: answers.urgent.probability >= 0.8 && ticket.plan !== "free",
  }),
});

await route(ticket); // { queue: "technical", page: true }
```

### Images and `box`

Pass images as `file` parts with their bytes and media type. A `box` question returns where something is, as edges measured from the image's top-left corner.

```typescript
import { file, text } from "funcai";

const inspectScan = ai.decide({
  model: "typesafe/jev-1.16",
  questions: {
    handwritten: { type: "boolean", instructions: "Is the document handwritten?" },
    title: { type: "box", instructions: "Where is the title of the document?" },
  },
  state: (scan: Uint8Array) => [text("A scanned page from an archive."), file(scan, "image/jpeg")],
});

(await inspectScan(scan)).title.box; // { top: 0.02, bottom: 0.1, left: 0.07, right: 0.88 }
```

### Which models answer what

| Provider | Models | Images | `box` |
|----------|--------|--------|-------|
| `openrouter()` | `typesafe/jev-1.16` | Yes | Yes |
| `openrouter()` | `google/gemini-decision-2` | Yes | No |
| `cloudflareAiGateway()` | `@cf/cloudflare/clef`, `clef-2`, `clef-flash`, `clef-omni` | Yes | No |
| `typesafe()` | `jev-latest`, `jev-preview`, `jev-1.16.0`, `jev-1.14.0`, `jev-1.13.0` | PNG and JPEG | Yes |

A question type the model cannot answer fails before any request is sent, so a `fallback` model can pick it up. Clef runs on the Workers AI REST API and needs `accountId` plus an API token, or email and Global API Key; a Gateway binding serves `ai.fn` only.

TypeSafe serves decision models only, so pass it next to the provider your functions use:

```typescript
import { typesafe } from "funcai/providers/typesafe"; // pnpm add @ai-sdk/typesafe-ai

const ai = createAiFn({ provider: openrouter(), decisionProvider: typesafe() });
```

### Chaining with `ai.fn`

A decision is cheap and returns probabilities; a function writes. They chain in both directions.

**Before a function**, a decision picks which function runs. Pass the same `sessionId` to tie both calls together in your traces.

```typescript
const pickTeam = ai.decide({
  model: "typesafe/jev-1.16",
  questions: { team: { type: "choice", instructions: "Which team?", criteria: { billing: "Payments", technical: "Outages" } } },
  state: (ticket: Ticket) => ticket,
  transform: (answers) => answers.team.choice,
});

const team = await pickTeam(ticket, { sessionId });   // "billing" | "technical"
const reply = await drafts[team](ticket, { sessionId });
```

**After a function**, `check` lets a decision accept or reject the output. A rejected output counts as a failed attempt, so retries and fallback models apply.

```typescript
const summarize = ai.fn({
  model: "google/gemini-3.1-flash-lite",
  fallback: ["google/gemini-3.5-flash"],
  system: "Summarize the support ticket in one sentence.",
  schema: z.object({ summary: z.string() }),
  input: (source: string) => source,
  check: async (output, source) =>
    (await judgeSummary({ source, summary: output.summary })).faithful.probability >= 0.7,
});
```

`check` takes any predicate, sync or async. When no output passes, the call fails with `FUNCAI_OUTPUT_REJECTED`.

`ai.decide` also has `.detailed()` (usage, cost, attempts, and the provider's `confidence` per question) and the same `mock`, `mockOnce` and `unmock` as `ai.fn`. The AI SDK marks its decision API as experimental; funcai's own types keep your code stable if it changes.

---

## CLI

| Command | What it does |
|---------|--------------|
| `funcai init [dir]` | Creates `.env.example` and a `prompts/` folder |
| `funcai doctor` | Checks your setup, provider keys and model registry. With `--provider lmstudio` or `ollama`, `--live` also pings the server |
| `funcai scaffold [name]` | Creates a feature folder with tests. `funcai new` is an alias |
| `funcai generate <dir>` | Turns `.prompt.md` files into TypeScript |
| `funcai models <command>` | `search`, `cheapest` or `validate` models that support structured output |
| `funcai try <dir>` | Runs a built feature once from the terminal |

```bash
npx funcai models search gemini --vision
npx funcai models validate google/gemini-3.1-flash-lite
```

### `funcai scaffold`: Generate a complete AI feature

Scaffolds a working feature folder with schema, prompt, few-shots, index, tests, and README.

```bash
npx funcai scaffold                    # interactive TUI (defaults work out of the box)
npx funcai scaffold --name invoice-parser --fields "vendor,amount,currency" -y
npx funcai scaffold --provider cloudflare --model @cf/meta/llama-3.3-70b-instruct-fp8-fast -y
npx funcai scaffold --provider ollama --model gemma4:latest -y
npx funcai scaffold --name ticket-triage --recipe support-ticket -y
npx funcai scaffold -y                 # accept all defaults, no prompts
```

<details>
<summary><strong>Output structure</strong></summary>

```
classify-sentiment/
├── schema.ts                                  # Zod schema with .describe() annotations
├── few-shots.ts                               # Typed input/output examples
├── classify-sentiment.prompt.md               # System prompt (YAML frontmatter + markdown)
├── classify-sentiment.prompt.ts               # Auto-generated TypeScript from prompt.md
├── index.ts                                   # Callable ai.fn() with JSDoc
├── README.md                                  # Quick start guide
└── tests/
    ├── classify-sentiment.test.ts             # Unit: schema + few-shot validation
    ├── classify-sentiment.integration.test.ts # Integration: MockLanguageModelV3
    └── classify-sentiment.e2e.test.ts         # E2E: live API (skipped without key)
```

</details>

Flags: `--name`, `--recipe`, `--provider`, `--fields`, `--model`, `--fallback`, `--cache`, `--description`, `--posthog`, `--ai`, `-y`

Recipes: `support-ticket`, `invoice-extractor`, `image-inspection`, `cached-classifier`, `fallback-chain`

### `funcai generate`: Prompt-as-code

Write system prompts in markdown, generate type-safe TypeScript modules.

```markdown
<!-- prompts/review-ticket.prompt.md -->
---
id: review-ticket
provider: openrouter
model: anthropic/claude-sonnet-5.5
temperature: 0.1
maxTokens: 200
---

You are a support ticket reviewer. Analyze the ticket for quality,
completeness, and urgency. Flag missing details and suggest next steps.
```

```bash
npx funcai generate prompts/           # one-time
npx funcai generate prompts/ --watch   # regenerate on save
```

```typescript
import { reviewTicket } from "./prompts/review-ticket.prompt";

const review = ai.fn({
  prompt: reviewTicket,
  schema: z.object({
    score: z.number().min(0).max(10),
    issues: z.array(z.string()),
    suggestion: z.string(),
  }),
  input: (description: string) => description,
});

await review("App crashes on login. Please fix.");
// → {
//     score: 3,
//     issues: ["No device/OS info", "No steps to reproduce", "No error message"],
//     suggestion: "Ask for device, OS version, and steps to reproduce the crash",
//   }
```

**Variants** for A/B testing: `review-ticket.concise.prompt.md` generates a group index with `getPrompt("concise")`.

---

## Testing

Built-in `.mock()` / `.unmock()` on every function. No test-runner dependency — works with Vitest, Jest, `node:test`.

```typescript
// Static mock — always returns this value
classifySentiment.mock({ sentiment: "positive", confidence: 0.95 });

await classifySentiment("anything");
// → { sentiment: "positive", confidence: 0.95 }

// Dynamic mock — output depends on input
classifySentiment.mock((text) => ({
  sentiment: text.includes("love") ? "positive" : "negative",
  confidence: 0.8,
}));

// Single-use queue — FIFO, then falls through to permanent mock or real call
classifySentiment.mockOnce({ sentiment: "positive", confidence: 1 });
classifySentiment.mockOnce({ sentiment: "negative", confidence: 0.9 });

await classifySentiment("a"); // → positive (from queue)
await classifySentiment("b"); // → negative (from queue)
await classifySentiment("c"); // → real LLM call (queue empty, no permanent mock)

// Cleanup
classifySentiment.unmock();
```

<details>
<summary><strong>Batch cleanup</strong>: track and unmock across tests</summary>

```typescript
import { track, unmockAll } from "funcai/test";

beforeEach(() => {
  track(classifySentiment).mock({ sentiment: "positive", confidence: 1 });
  track(analyzeReview).mock({ sentiment: "positive", topics: [], actionable: false, suggestedAction: "none" });
});

afterEach(() => unmockAll()); // unmocks all tracked functions, clears registry
```

</details>

<details>
<summary><strong>Validate few-shots</strong>: check examples against schema</summary>

```typescript
import { validateExamples } from "funcai/test";

validateExamples(examples, schema); // throws with descriptive error if any example mismatches
```

</details>

---

## Providers

Each provider has a focused setup guide:

- [OpenRouter](./src/provider/openrouter/README.md)
- [Cloudflare AI Gateway](./src/provider/cloudflare/README.md)
- [LM Studio](./src/provider/lmstudio/README.md)
- [Ollama](./src/provider/ollama/README.md)

Install the SDK for the provider you use:

| Provider | Install |
|----------|---------|
| OpenRouter | `pnpm add @openrouter/ai-sdk-provider` |
| Cloudflare AI Gateway, LM Studio | `pnpm add @ai-sdk/openai-compatible` |
| Ollama | `pnpm add ai-sdk-ollama` |
| TypeSafe (decisions only) | `pnpm add @ai-sdk/typesafe-ai` |

**OpenRouter** reads `OPENROUTER_API_KEY` from env or accepts it explicitly:

```typescript
import { openrouter } from "funcai/providers/openrouter";

createAiFn({ provider: openrouter() });
createAiFn({ provider: openrouter({ apiKey: "sk-or-..." }) });
```

<details>
<summary><strong>Response healing & usage accounting</strong>: enabled by default</summary>

- **Response healing** — auto-repairs malformed JSON responses before they reach your schema validation. A good fit here, since all funcai calls are non-streaming.
- **Usage accounting** — surfaces cost, cached tokens, and reasoning tokens in `providerMetadata`. Extracted automatically by `.detailed()`.

Both can be opted out if needed:

```typescript
openrouter({ responseHealing: false, usage: false });
```

</details>

<details>
<summary><strong>Advanced options</strong>: headers, extraBody, provider features</summary>

```typescript
openrouter({
  headers: { "anthropic-beta": "fine-grained-tool-streaming-2025-05-14" },
  extraBody: { transforms: ["middle-out"] },
});
```

</details>

<details>
<summary><strong>Model registry</strong>: 200+ models with pricing and capabilities</summary>

Typed model IDs with pricing, modalities and capabilities. The registry ships with the package and is refreshed weekly in this repo, so a new version brings current prices. Model IDs outside the registry still work at runtime.

```typescript
import {
  OPENROUTER_MODELS,           // full registry with metadata
  OPENROUTER_MODEL_IDS,        // all model ID strings
  MULTIMODAL_IMAGE_MODELS,     // models accepting image input
  MULTIMODAL_FILE_MODELS,      // models accepting file/PDF input
  REASONING_MODELS,            // models with reasoning capabilities
} from "funcai/providers/openrouter";
```

</details>

**Cloudflare AI Gateway** serves Workers AI models that explicitly support structured output. Reads `CLOUDFLARE_ACCOUNT_ID` plus either `CLOUDFLARE_AI_GATEWAY_API_KEY` / `CLOUDFLARE_API_TOKEN` or `CLOUDFLARE_EMAIL` + `CLOUDFLARE_GLOBAL_API_KEY` from env. API tokens need `AI Gateway Read`, `AI Gateway Write`, `AI Gateway Run`, and `Workers AI Read`. Uses Cloudflare's auto-created `default` gateway unless you pass `gatewayId` or set `CLOUDFLARE_AI_GATEWAY_ID`.

```typescript
import { cloudflareAiGateway } from "funcai/providers/cloudflare";

createAiFn({ provider: cloudflareAiGateway() });
createAiFn({
  provider: cloudflareAiGateway({
    accountId: "your-account-id",
    gatewayId: "production",
    apiKey: "cf-token",
    gatewayOptions: {
      skipCache: false,
      cacheTtl: 3600,
      metadata: { feature: "classify-ticket" },
    },
  }),
});

createAiFn({
  provider: cloudflareAiGateway({
    accountId: "your-account-id",
    gatewayId: "production",
    email: "you@example.com",
    globalApiKey: "global-key",
  }),
});
```

Inside a Cloudflare Worker, pass the AI Gateway binding instead of account/token fields:

```typescript
createAiFn({
  provider: cloudflareAiGateway({
    binding: env.AI.gateway("production"),
  }),
});
```

The Cloudflare model type is strict: `CloudflareModelId` only includes non-deprecated Workers AI text-generation models whose Cloudflare docs explicitly document structured output through the JSON Mode supported-model list or model-page controls such as `response_format` and `guided_json`. Multimodal models are included when they pass that same structured-output gate.

```typescript
import {
  CLOUDFLARE_MODELS,
  CLOUDFLARE_MODEL_IDS,
  CLOUDFLARE_MULTIMODAL_IMAGE_MODELS,
  CLOUDFLARE_REASONING_MODELS,
  CLOUDFLARE_TOOL_CALLING_MODELS,
} from "funcai/providers/cloudflare";
```

The same weekly refresh updates this registry from the Cloudflare docs.

**LM Studio** connects through its OpenAI-compatible local server:

```typescript
import { lmstudio } from "funcai/providers/lmstudio";

createAiFn({ provider: lmstudio() });
createAiFn({
  provider: lmstudio({
    baseURL: "http://127.0.0.1:1234/v1",
  }),
});
```

LM Studio supports schema-based output but rejects JSON-object mode, so keep to funcai's default schema output. With Gemma 4 vision, small schemas were more reliable than OCR-heavy ones in local tests. See [`12-lmstudio-gemma4-vision.ts`](./examples/src/12-lmstudio-gemma4-vision.ts) and [`examples/README.md`](./examples/README.md).

**Ollama** connects through the local Ollama API:

```typescript
import { ollama } from "funcai/providers/ollama";

createAiFn({ provider: ollama() });
createAiFn({
  provider: ollama({
    baseURL: "http://127.0.0.1:11434",
  }),
});
```

See the local Gemma 4 examples in [`examples/src/13-ollama-gemma4-vision.ts`](./examples/src/13-ollama-gemma4-vision.ts) and [`examples/src/14-local-gemma4-multilingual.ts`](./examples/src/14-local-gemma4-multilingual.ts), plus the exact commands and sample output in [`examples/README.md`](./examples/README.md).

<details>
<summary><strong>Custom provider</strong>: wrap any AI SDK-compatible model</summary>

```typescript
import { createProvider } from "funcai";
import { createAnthropic } from "@ai-sdk/anthropic";

const anthropic = createProvider(({ modelId }) =>
  createAnthropic({ apiKey: "sk-ant-..." })(modelId)
);
createAiFn({ provider: anthropic });
```

</details>

---

## Tracing

### PostHog

funcai sends PostHog traces as OpenTelemetry spans.

```bash
pnpm add @posthog/ai @ai-sdk/otel "@opentelemetry/sdk-node@^0.223.3" "@opentelemetry/exporter-trace-otlp-http@^0.223.3"
```

```typescript
import { posthog, startPostHogTelemetry } from "funcai/trace/posthog";

const telemetry = startPostHogTelemetry("phc_your_project_key");

const ai = createAiFn({
  provider: openrouter(),
  trace: posthog("phc_your_project_key"),
});

await classify.detailed("input", {
  userId: "user_2xK9mQ",       // → posthog.distinct_id
  sessionId: "sess_8f3a1b",    // → $session_id and $ai_session_id
  properties: { env: "prod" }, // → span attributes of the same name
});

await telemetry.shutdown();
```

`startPostHogTelemetry()` starts the exporter. If your app already runs OpenTelemetry, add `createPostHogSpanProcessor()` to its span processors instead. Without one of the two, nothing reaches PostHog.

The function id names the root span and is also sent as `feature`. The funcai trace id is sent as `funcaiTraceId`.

Spans are batched. Call `telemetry.shutdown()` before the process exits, or `telemetry.forceFlush()` at the end of a serverless request.

<details>
<summary><strong>Bring your own client</strong>: context and privacy mode</summary>

Pass your own `posthog-node` client as `client` to both `posthog()` and the helper. Each call then runs inside `client.withContext()`, and the client's privacy mode applies to the exported spans.

```typescript
import { PostHog } from "posthog-node";
import { posthog, startPostHogTelemetry } from "funcai/trace/posthog";

const client = new PostHog("phc_your_project_key", { host: "https://eu.i.posthog.com" });
const telemetry = startPostHogTelemetry({ apiKey: "phc_your_project_key", client });

const ai = createAiFn({
  provider: openrouter(),
  trace: posthog({ apiKey: "phc_your_project_key", client }),
});
```

</details>

### Langfuse

```bash
pnpm add @langfuse/tracing @langfuse/otel @langfuse/vercel-ai-sdk "@opentelemetry/sdk-node@^0.223.3"
```

The version matters: Langfuse does not support OpenTelemetry 0.300 or later yet.

```env
LANGFUSE_SECRET_KEY="sk-lf-..."
LANGFUSE_PUBLIC_KEY="pk-lf-..."
LANGFUSE_BASE_URL="https://cloud.langfuse.com"
```

```typescript
import { createAiFn } from "funcai";
import { openrouter } from "funcai/providers/openrouter";
import { langfuse, startLangfuseTelemetry } from "funcai/trace/langfuse";

const telemetry = startLangfuseTelemetry();

const ai = createAiFn({
  provider: openrouter(),
  trace: langfuse({
    tags: ["production"],
    metadata: { service: "support-api" },
  }),
});

await classify.detailed("input", {
  traceId: "trace_123",
  userId: "user_2xK9mQ",
  sessionId: "sess_8f3a1b",
  properties: { route: "ticket-classifier" },
});

await telemetry.shutdown();
```

Call `startLangfuseTelemetry()` once at startup and pass `trace: langfuse()` to `createAiFn`. If your app already runs OpenTelemetry, add `createLangfuseSpanProcessor()` to its span processors instead.

Each call writes one `CHAIN` observation named after the function id, with an `AGENT`, a `SPAN` and one `GENERATION` (`chat <model>`) under it. Token usage and Langfuse cost are on the generation. Provider-reported cost is on the chain as `funcaiCostUsd`. When the funcai `traceId` is already a valid 32-character OpenTelemetry trace id, Langfuse uses it as the trace id; otherwise the plugin derives one and keeps the original in `funcaiTraceId`.

An `ai.decide` call writes one `GENERATION` named after its id, with the model, the state and questions as input, the answers as output, and token usage and cost. An image in the state is recorded by its media type only.

A call made inside an active OpenTelemetry span joins that span's trace and sits under it, so a request handler that calls three functions shows them in one trace. Pass a 32-character `traceId` to start a separate trace instead.

Langfuse limits trace-level metadata to 200 characters per value, so longer values are cut and end in `...`. Each observation keeps the full value.

`startLangfuseTelemetry()` exports traces only. Set `OTEL_METRICS_EXPORTER` or `OTEL_LOGS_EXPORTER` to turn the OpenTelemetry metric or log exporter on. It sends no host name, user name or command line with the spans; name the detectors you want in `OTEL_NODE_RESOURCE_DETECTORS` (for example `host,process`) to add them. The service name is `funcai` unless you pass `serviceName` or set `OTEL_SERVICE_NAME`.

To see costs for OpenRouter models in Langfuse, clone this repo and run `pnpm langfuse:setup` once with the three `LANGFUSE_*` variables set. It adds the model pricing rules to your Langfuse project and is safe to run again.

### Your own telemetry integrations

Integrations you registered with `registerTelemetry()` still receive funcai calls when a trace plugin is set. The exception is a globally registered `OpenTelemetry` or `LangfuseVercelAiSdkIntegration`: both plugins skip those, because they would write every span twice. If your global `OpenTelemetry` uses its own tracer provider, it will not see funcai calls while a funcai trace plugin is set.

<details>
<summary><strong>Custom trace plugin</strong>: bring your own observability</summary>

```typescript
import type { TracePlugin } from "funcai";

const myTrace: TracePlugin = {
  wrap: (model, context) => {
    // context: { traceId, model, feature, userId?, sessionId?, properties? }
    return myObservabilityWrapper(model, context);
  },
  generateOptions: (context) => ({
    runtimeContext: { traceId: context.traceId },
    telemetry: {
      functionId: context.feature,
      includeRuntimeContext: { traceId: true },
      integrations: [myTelemetryIntegration],
    },
  }),
  run: (context, operation) => {
    return myObservabilityScope(context, operation);
  },
};

createAiFn({ provider: openrouter(), trace: myTrace });
```

</details>

---

## API Reference

### `ai.fn(options)`: all options

`schema` and `input` are always required. Provide either `model` + `system` or `prompt` — not both.

<details>
<summary><strong>model + system + prompt</strong></summary>

#### `id` *(recommended)*: stable feature id

Used for tracing and cache keys when no `prompt` is provided.

```typescript
id: "classify-ticket"
```

#### `model` *(required\*)*: OpenRouter model ID

```typescript
model: "anthropic/claude-sonnet-5.5"
model: "google/gemini-3.1-flash-lite"          // cheaper, faster
model: "google/gemini-3.5-flash"     // vision + PDF support
```

#### `system` *(required\*)*: System prompt

```typescript
system: "You are a product review analyst. Extract actionable insights from customer feedback."
```

> \* `model` and `system` are required unless you provide `prompt`, which bundles both.

#### `prompt` *(optional)*: Reusable prompt config (replaces `model` + `system`)

```typescript
const reviewPrompt = ai.definePrompt({
  id: "review-analysis",
  model: "google/gemini-3.1-flash-lite",
  system: "Analyze customer reviews for the {{CATEGORY}} department.",
  temperature: 0.2,
  maxTokens: 500,
});

const analyze = ai.fn({ prompt: reviewPrompt, schema, input });
```

</details>

<details>
<summary><strong>schema</strong>: Zod output schema</summary>

```typescript
schema: z.object({
  sentiment: z.enum(["positive", "negative", "neutral"]),
  confidence: z.number().min(0).max(1),
  topics: z.array(z.string()).max(5),
  actionable: z.boolean(),
})
```

</details>

<details>
<summary><strong>input</strong>: transform input data into a user message</summary>

String for text-only, `ContentPart[]` for multimodal:

```typescript
// Simple string
input: (text: string) => text

// Typed object → formatted string
input: (review: { title: string; body: string; rating: number }) =>
  `Title: ${review.title}\nRating: ${review.rating}/5\n\n${review.body}`

// Multimodal — image + text
input: (data: { imageUrl: string; notes: string }) => [
  { type: "text" as const, text: data.notes },
  { type: "image" as const, image: data.imageUrl },
]

// Multimodal — PDF
input: (pdfUrl: string) => [
  { type: "text" as const, text: "Extract key details:" },
  { type: "file" as const, data: new URL(pdfUrl), mediaType: "application/pdf" },
]
```

Part types: `TextPart`, `ImagePart`, `FilePart`, `AudioPart`. Binary input uses `Uint8Array | ArrayBuffer`; URL input uses `string | URL`.

</details>

<details>
<summary><strong>examples</strong>: few-shot input/output pairs with optional reasoning</summary>

Injected into the system prompt. Use `{{FEW_SHOTS}}` in the prompt to control placement. Add `reasoning` to teach the model *why* — rendered between Input and Output.

```typescript
examples: [
  {
    input: "App crashes every time I open settings on iOS 18.",
    reasoning: "Specific device/OS mentioned, reproducible steps — this is a high-urgency bug.",
    output: { category: "bug", urgency: "high", suggestedAction: "Escalate to mobile team" },
  },
  {
    input: "Would be nice to have dark mode.",
    output: { category: "feature-request", urgency: "low", suggestedAction: "Add to backlog" },
  },
]
```

</details>

<details>
<summary><strong>messages</strong>: conversation history</summary>

Static array or dynamic function. Prepended before the final user message.

```typescript
// Static context
messages: [
  { role: "user", content: "I'm looking at products in the electronics category." },
  { role: "assistant", content: "I'll focus on electronics pricing and features." },
]

// Dynamic — built from input
messages: (input: { history: Array<{ role: "user" | "assistant"; content: string }>; query: string }) =>
  input.history
```

</details>

<details>
<summary><strong>transform</strong>: post-process validated output</summary>

Receives the schema-validated output and the original input. Can be async.

```typescript
// Sort results by score
transform: (output, input) =>
  output.rankings.sort((a, b) => b.score - a.score)

// Enrich with input data
transform: (output, product) => ({
  ...output,
  productName: product.name,
  pricePerUnit: product.price / product.quantity,
})

// Async — fetch additional data
transform: async (output, input) => {
  const related = await fetchRelatedProducts(output.category);
  return { ...output, related };
}
```

</details>

<details>
<summary><strong>cache</strong>: opt-in result caching</summary>

Provide `cache` to `createAiFn`, then opt in per function.

```typescript
const ai = createAiFn({
  provider: openrouter(),
  cache: createMemoryCache(),
  cachePolicy: { namespace: "support-ai", ttlSeconds: 300 },
});

const classify = ai.fn({
  id: "classify-ticket",
  model,
  system,
  schema,
  input,
  cache: { ttlSeconds: 600, version: "v1" },
});
```

`cache: true` uses the factory policy. Function-level settings override factory settings. Per-call `cacheControl.ttlSeconds` overrides both for that write.

Only successful post-transform outputs are cached. Errors are never cached.

</details>

<details>
<summary><strong>reasoning</strong>: extended thinking mode</summary>

Enable reasoning/thinking for models that support it (their registry entry has `reasoning: true`).

```typescript
// By effort level
reasoning: { effort: "high" }   // xhigh | high | medium | low | minimal | none

// By token budget
reasoning: { maxTokens: 4096 }
```

Passed as `providerOptions.openrouter.reasoning` to the AI SDK. Models without reasoning support ignore it.

</details>

<details>
<summary><strong>retries + fallback</strong>: resilience options</summary>

#### `retries`: retry count per model

Exponential backoff with jitter (500ms–5s). Errors the provider marks retryable are retried: 408, 409, 429, 5xx, dropped connections and timeouts. A `retry-after` header is honoured up to 60 seconds.

```typescript
retries: 3    // 3 retries = 4 total attempts per model
retries: 0    // no retries, fail immediately
```

#### `fallback`: fallback model IDs

Tried in order after the primary model exhausts all retries.

```typescript
fallback: ["openai/gpt-6.2-sol", "google/gemini-3.8-flash"]
// Primary fails → try gpt-6.2-sol (with retries) → try gemini (with retries) → AiFnError
```

#### `timeout`: give up on a slow attempt

Applies to each attempt. A timed-out attempt is retried like any other retryable failure.

```typescript
timeout: 30_000
timeout: { totalMs: 30_000 }
```

#### `check`: judge an output before it is returned

Return `false` to reject the output. The attempt counts as failed, so the same model is retried and fallback models are tried next. See [Chaining with `ai.fn`](#chaining-with-aifn).

```typescript
check: (output) => output.summary.length <= 280
```

</details>

<details>
<summary><strong>Error codes</strong>: what a failed call tells you</summary>

`AiFnError.code` (and `FuncaiError.code`) names the cause of the last failure, and `.hint` says what to change.

| Code | Meaning |
|------|---------|
| `FUNCAI_MISSING_API_KEY` | The provider has no credentials. Thrown at once, without trying fallbacks |
| `FUNCAI_PROVIDER_AUTH_FAILED` | The provider answered 401 or 403 |
| `FUNCAI_PROVIDER_RATE_LIMITED` | The provider answered 429 |
| `FUNCAI_PROVIDER_UNAVAILABLE` | 5xx, 408, a dropped connection or a timeout |
| `FUNCAI_MODEL_UNSUPPORTED_SCHEMA` | The model is unknown to the provider, or cannot produce this structured output |
| `FUNCAI_SCHEMA_VALIDATION_FAILED` | The model answered, but not in the schema's shape |
| `FUNCAI_OUTPUT_TRUNCATED` | The model hit its output limit. Raise `maxTokens` |
| `FUNCAI_NO_OUTPUT` | The model returned nothing, often a content filter |
| `FUNCAI_OUTPUT_REJECTED` | `check` rejected every output |
| `FUNCAI_INVALID_CONTENT` | A content part is unusable, such as audio with no media type |
| `FUNCAI_ALL_FALLBACKS_FAILED` | Every model failed for a reason not listed above |

</details>

### `.detailed()`: full generation metadata

Returns output alongside usage, cost, latency, cache status, and trace context. Trace fields flow into your tracing plugin (e.g. PostHog).

```typescript
const result = await classifySentiment.detailed("The customer service was incredibly helpful", {
  traceId: "req-abc-123",          // correlate with request logs
  userId: "user_2xK9mQ",           // → posthog.distinct_id
  sessionId: "sess_8f3a1b",        // groups calls within a session
  properties: {                     // custom metadata for your trace
    env: "production",
    feature: "feedback-analysis",
  },
  cacheControl: { bypass: false },   // optional: bypass or override ttlSeconds
  abortSignal: controller.signal,    // optional: cancel the call, with no retries or fallbacks
});
// → {
//     output: { sentiment: "positive", confidence: 0.92 },
//     model: "anthropic/claude-sonnet-5.5",
//     usage: { inputTokens: 38, outputTokens: 12 },
//     cost: 0.00042,              // USD — when provider reports it (e.g. OpenRouter)
//     traceId: "req-abc-123",
//     latencyMs: 740,
//     attempts: 1,
//     providerMetadata: { ... },  // raw provider data (OpenRouter cost breakdown, etc.)
//   }
```

`cost` is extracted from `providerMetadata` when available. OpenRouter always includes it; other providers return `undefined`.

---

## Exports

| Path | Exports |
|------|---------|
| `funcai` | `createAiFn`, `createMemoryCache`, `AiFnError`, `FuncaiError`, `isFuncaiError`, `FUNCAI_ERROR_HINTS`, `definePrompt`, `createProvider`, `buildSystemPrompt`, `formatExamples`, `injectVariables`, content helpers, cache and decision types |
| `funcai/providers/openrouter` | `openrouter`, `OpenRouterModelId`, `OpenRouterDecisionModelId`, `OPENROUTER_MODELS`, model subsets |
| `funcai/providers/cloudflare` | `cloudflareAiGateway`, `CloudflareModelId`, `CloudflareDecisionModelId`, `CLOUDFLARE_MODELS`, `CLOUDFLARE_MODEL_IDS`, Cloudflare model subsets |
| `funcai/providers/typesafe` | `typesafe`, `TypeSafeDecisionModelId` |
| `funcai/providers/lmstudio` | `lmstudio` |
| `funcai/providers/ollama` | `ollama` |
| `funcai/trace/posthog` | `posthog`, `startPostHogTelemetry`, `createPostHogSpanProcessor` |
| `funcai/trace/langfuse` | `langfuse`, `createLangfuseSpanProcessor`, `startLangfuseTelemetry` |
| `funcai/test` | `track`, `unmockAll`, `isMocked`, `validateExamples` |

## Requirements

- Node.js >= 22.12
- `ai` 7.1.15 or later in the 7.x line, and `zod` >= 3.25.76 (peer dependencies)
- The SDK of the provider you use (optional peers, see [Providers](#providers))
- The packages of the trace plugin you use (optional peers, see [Tracing](#tracing))
- ESM only. `require("funcai")` works too

## Upgrading from v1

- **Node.js 22.12** is the minimum, and the package is ESM only.
- **Install `ai` and your provider's SDK** next to funcai, for example `pnpm add ai @openrouter/ai-sdk-provider`. v1 bundled all four provider SDKs.
- **Langfuse**: move `@langfuse/tracing` and `@langfuse/otel` to 6.x and add `@langfuse/vercel-ai-sdk`.
- **PostHog**: tracing now goes through OpenTelemetry. See [PostHog](#posthog) for the one-time setup.
- **Custom trace plugins**: return `telemetry` and `runtimeContext` from `generateOptions`; `experimental_telemetry` is gone.
- **Errors**: a missing API key now rejects with a `FuncaiError` before any fallback is tried. Truncated output, missing output and auth failures have their own codes.
- **Ollama** no longer returns a placeholder object when the model replies with nothing. The call fails and funcai retries it.

For internals and design decisions, see [HOW-IT-WORKS.md](./HOW-IT-WORKS.md).

## License

[MIT](./LICENSE)
