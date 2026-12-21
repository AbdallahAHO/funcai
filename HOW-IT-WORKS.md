# How It Works — funcai Deep Internals

## Executive Summary

**What this is:** `funcai` turns any Zod schema into a callable, typed async function that returns validated structured output from an LLM. You define what you want back, and it handles the rest — model selection, retry with exponential backoff, fallback chains, opt-in result caching, multimodal input, cost tracking, and observability. `ai.decide` does the same for decision models: you define named, typed questions about one state and get an answer with probabilities for each.

**How it works in 30 seconds:**

1. `createAiFn({ provider, trace })` — bind a provider (OpenRouter, Cloudflare AI Gateway, LM Studio, Ollama, or your own) and optional tracing (PostHog or Langfuse)
2. `ai.fn({ model, system, schema, input })` — define a function: what model, what instructions, what output shape, how to format input
3. `await myFn(data)` — call it. Input gets formatted, system prompt gets assembled (with few-shots if any), an enabled cache is checked, the model is called via AI SDK's `generateText` with `Output.object` on misses, output is Zod-validated, optionally checked and transformed, and returned typed
4. If it fails → retry with backoff → fall back to next model → throw `AiFnError` with full attempt history

**The tech:** Built on [Vercel AI SDK](https://sdk.vercel.ai/) 7: `generateText` with `Output.object` for functions, `experimental_decide` for decisions. Provider entry points for OpenRouter, Cloudflare AI Gateway, LM Studio, Ollama and TypeSafe. PostHog and Langfuse tracing through AI SDK telemetry and OpenTelemetry. A small async KV cache contract for repeatable results. Factory functions and closures throughout; the only classes are the error types. ESM-only build via tsup, Node.js 22.12 or later.

**Who this doc is for:** Contributors, maintainers, and anyone wanting a deep understanding of the internals. If you just want to use the library, see [README.md](./README.md).

---

## Table of Contents

- [End-to-end sequence diagram](#end-to-end-sequence-diagram)
- [Architecture overview](#1-architecture-overview)
- [Design decisions](#2-design-decisions)
- [Content type system](#3-content-type-system)
- [Execution flow](#4-execution-flow)
- [Retry strategy](#5-retry-strategy)
- [Provider system](#6-provider-system)
- [Trace system](#7-trace-system)
- [Decisions](#8-decisions)
- [CLI codegen](#9-cli-codegen)
- [Build and distribution](#10-build-and-distribution)
- [Testing architecture](#11-testing-architecture)
- [Extending the library](#12-extending-the-library)

---

## End-to-end sequence diagram

This covers the full lifecycle of an `ai.fn` call: creating an instance, defining a function, invoking it, retry/fallback, OpenRouter integration, and PostHog tracing. [Decisions](#8-decisions) covers `ai.decide`.

```mermaid
sequenceDiagram
    participant App as Application Code
    participant Factory as createAiFn()
    participant Fn as ai.fn()
    participant Run as run() / fn.detailed()
    participant Build as buildSystemPrompt()
    participant Retry as withRetry()
    participant Provider as openrouter()
    participant Trace as posthog()
    participant SDK as AI SDK generateText()
    participant OR as OpenRouter API
    participant PH as PostHog

    Note over App,PH: Phase 1 — Setup (once at startup)

    App->>Trace: startPostHogTelemetry("phc_...")
    Note over Trace: Starts a NodeSDK with<br/>PostHog's span processor
    App->>Factory: createAiFn({ provider: openrouter(), trace: posthog("phc_...") })
    Factory-->>App: AiFnInstance { fn, decide, definePrompt, injectVariables }

    Note over App,PH: Phase 2 — Define function (once per feature)

    App->>Fn: ai.fn({ model, system, schema, input, examples?, retries?, fallback?, timeout?, check? })
    Fn->>Build: buildSystemPrompt({ system, examples })
    Build->>Build: formatExamples() → markdown block
    Build->>Build: injectVariables() if {{FEW_SHOTS}} present
    Build-->>Fn: assembled system prompt string
    Fn-->>App: AiFn<TInput, TOutput> (callable + .detailed + .mock)

    Note over App,PH: Phase 3 — Invoke (every call)

    App->>Run: myFn(input) or myFn.detailed(input, { userId, traceId, abortSignal })
    Run->>Run: Use options.traceId or crypto.randomUUID()
    Run->>Run: Check mock state (mockOnce queue → permanent mock)
    alt Mocked
        Run-->>App: { output, model: "mock", attempts: 0 }
    end
    Run->>Run: config.input(data) → string | ContentPart[]
    Run->>Run: Resolve messages (static array or dynamic fn)

    Run->>Retry: withRetry({ fn, primaryModel, retries, fallback, abortSignal })

    loop For each model in [primary, ...fallback]
        loop For each attempt (up to retries + 1)
            Retry->>Provider: provider.model({ modelId })
            Note over Provider: Lazy init: first call creates<br/>OpenRouter SDK instance
            Provider-->>Retry: LanguageModel

            Retry->>Trace: trace.generateOptions({ traceId, model, feature, userId, sessionId })
            Note over Trace: Lazy init: first call loads @ai-sdk/otel<br/>and creates one OpenTelemetry integration
            Trace-->>Retry: { telemetry, runtimeContext }

            Retry->>SDK: execute({ model, systemPrompt, userContent, messages, schema, timeout, telemetry, runtimeContext })
            SDK->>SDK: Assemble messages: [...history, { role: user, content }]
            SDK->>OR: generateText({ model, instructions, messages, output: Output.object({ schema }) })
            OR-->>SDK: { output, usage, providerMetadata }
            Note over SDK: The SDK validates the output<br/>against the Zod schema

            alt Success
                SDK-->>Retry: { output, usage, providerMetadata }
                Retry->>Retry: config.check(output, input) if configured
                Retry-->>Run: { result, model, attempts }
            else Retryable error (408, 409, 429, 5xx, network, timeout, rejected check)
                SDK-->>Retry: Error
                Retry->>Retry: sleep(retry-after up to 60s, else min(500ms × 2^attempt + jitter, 5s))
                Note over Retry: Continue retry loop
            else Non-retryable error (400, 401, 403, 404)
                SDK-->>Retry: Error
                Note over Retry: Break to next model
            else FuncaiError or caller abort
                SDK-->>Retry: Error
                Retry-->>Run: rethrow at once, no fallback
            end
        end
    end

    alt All models exhausted
        Retry-->>Run: throw AiFnError({ code, hint, attempts: [...] })
    end

    Run->>Run: config.transform(output, input) if configured
    Run->>Run: extractCost(providerMetadata)

    Note over SDK,PH: The OpenTelemetry integration writes gen_ai spans during the call.<br/>PostHog's span processor exports them in batches.
    SDK->>PH: Spans with user, session, feature and properties as attributes

    Run-->>App: { output, model, usage, cost, traceId, latencyMs, attempts }
    Note over App: fn() returns output only<br/>fn.detailed() returns full metadata
```

---

## 1. Architecture Overview

The library is organized into seven layers, each with a single responsibility. Core and decide never import a provider, a trace plugin, or the CLI; those depend on core.

```mermaid
graph TD
    subgraph "Public API"
        FACTORY["factory.ts<br/>createAiFn()"]
    end

    subgraph "Core"
        FN["fn.ts<br/>createFn()"]
        EXECUTE["execute.ts<br/>execute()"]
        RETRY["retry.ts<br/>withRetry()"]
        ERRORS["errors.ts<br/>FuncaiError, AiFnError"]
        CACHE["cache.ts<br/>CacheProvider + keys"]
        TYPES["types.ts<br/>Shared type definitions"]
    end

    subgraph "Decide"
        DECIDE["decide.ts<br/>createDecide()"]
        SYSTEM_ONE["system-one.ts<br/>Decision wire format"]
    end

    subgraph "Content"
        PARTS["parts.ts<br/>text(), image(), file(), pdf(), audio()"]
    end

    subgraph "Prompt"
        DEFINE["define.ts<br/>definePrompt()"]
        BUILD["build.ts<br/>buildSystemPrompt()"]
        FORMAT["format.ts<br/>injectVariables(), formatExamples()"]
    end

    subgraph "Provider"
        OPENROUTER["openrouter/<br/>openrouter()"]
        CLOUDFLARE["cloudflare/<br/>cloudflareAiGateway()"]
        LOCAL["lmstudio/, ollama/<br/>lmstudio(), ollama()"]
        TYPESAFE["typesafe/<br/>typesafe()"]
        PROVIDER_TYPES["types.ts<br/>createProvider()"]
    end

    subgraph "Trace"
        POSTHOG["posthog.ts<br/>posthog()"]
        LANGFUSE["langfuse.ts<br/>langfuse()"]
        TELEMETRY["telemetry.ts, optional-peer.ts<br/>Shared helpers"]
    end

    subgraph "CLI"
        GENERATE["generate.ts<br/>generatePrompts()"]
        SCAFFOLD["scaffold/<br/>runScaffold()"]
    end

    FACTORY --> FN
    FACTORY --> DECIDE
    FACTORY --> DEFINE
    FACTORY --> FORMAT
    FN --> EXECUTE
    FN --> RETRY
    FN --> BUILD
    FN --> CACHE
    EXECUTE --> PARTS
    DECIDE --> RETRY
    RETRY --> ERRORS
    BUILD --> FORMAT
    OPENROUTER --> SYSTEM_ONE
    CLOUDFLARE --> SYSTEM_ONE
    POSTHOG --> TELEMETRY
    LANGFUSE --> TELEMETRY
    SCAFFOLD --> GENERATE
    GENERATE --> OPENROUTER
    GENERATE --> CLOUDFLARE
```

### Layer descriptions

| Layer | Purpose | Key files |
|-------|---------|-----------|
| **Core** | The execution engine. Factory, function builder, result caching, retry logic, AI SDK integration, error types, all shared types. | `factory.ts`, `fn.ts`, `cache.ts`, `execute.ts`, `retry.ts`, `errors.ts`, `types.ts` |
| **Decide** | Decisions. Builds callable decisions on the AI SDK's `experimental_decide` and holds the wire format the decision adapters share. | `decide.ts`, `types.ts`, `system-one.ts` |
| **Content** | Content part helpers (`text`, `image`, `file`, `pdf`, `audio`) and media type resolution for image and audio parts. | `parts.ts` |
| **Prompt** | Prompt assembly. Create prompts (`definePrompt`), assemble with examples (`buildSystemPrompt`), template formatting (`injectVariables`, `formatExamples`). | `define.ts`, `build.ts`, `format.ts` |
| **Provider** | Model instantiation. Adapts AI services (OpenRouter, Cloudflare AI Gateway, local providers, custom) into the `Provider` interface that core consumes, and decision services into `DecisionProvider`. | `provider/*`, `types.ts` |
| **Trace** | Observability. Implements `TracePlugin` hooks that attach AI SDK telemetry integrations and surround each call. | `posthog.ts`, `langfuse.ts`, `telemetry.ts`, `optional-peer.ts` |
| **CLI** | Code generation and scaffolding. Reads `.prompt.md` files → TypeScript. Scaffolds feature folders. Standalone from runtime. | `generate.ts`, `scaffold/` |

### File tree

```
src/
├── index.ts                          # Public re-exports
├── core/
│   ├── factory.ts                    # createAiFn() — the entry point
│   ├── fn.ts                         # createFn() — builds callable AI functions
│   ├── cache.ts                      # CacheProvider, stable keys, memory cache
│   ├── execute.ts                    # execute() — calls AI SDK generateText with Output.object
│   ├── retry.ts                      # withRetry() — retry + fallback logic
│   ├── errors.ts                     # FuncaiError, AiFnError, error classification
│   └── types.ts                      # All shared TypeScript types
├── decide/
│   ├── decide.ts                     # createDecide() — builds callable decisions
│   ├── types.ts                      # Decision types, DecisionProvider
│   └── system-one.ts                 # Wire format shared by the decision adapters
├── content/
│   └── parts.ts                      # text(), image(), file(), pdf(), audio(), media type resolution
├── prompt/
│   ├── define.ts                     # definePrompt() — create prompt configs
│   ├── build.ts                      # buildSystemPrompt() — assemble with examples
│   └── format.ts                     # injectVariables(), formatExamples()
├── provider/
│   ├── types.ts                      # createProvider() helper
│   ├── cloudflare/
│   │   ├── provider.ts               # cloudflareAiGateway() — HTTP or binding transport
│   │   ├── decision.ts               # Clef decision model adapter
│   │   ├── models.ts                 # Workers AI model registry (auto-generated)
│   │   └── index.ts                  # Re-exports
│   ├── lmstudio/
│   ├── ollama/
│   ├── typesafe/                     # typesafe() — decision models only
│   └── openrouter/
│       ├── provider.ts               # openrouter() factory with lazy init
│       ├── decision.ts               # /systemone decision model adapter
│       ├── models.ts                 # Curated model registry (auto-generated)
│       └── index.ts                  # Re-exports
├── trace/
│   ├── langfuse.ts                   # Langfuse trace plugin and telemetry helpers
│   ├── posthog.ts                    # PostHog trace plugin and telemetry helpers
│   ├── telemetry.ts                  # Shared integration list and NodeSDK start-up
│   ├── optional-peer.ts              # requireOptionalPeer() — loads optional peers
│   └── types.ts                      # Re-exports TraceContext, TracePlugin
└── cli/
    ├── generate.ts                   # .prompt.md → .prompt.ts codegen
    ├── watcher.ts                    # --watch mode for generate
    ├── init.ts                       # funcai init
    ├── doctor.ts                     # funcai doctor
    ├── models.ts                     # funcai models
    ├── try.ts                        # funcai try
    ├── utils.ts                      # toCamelCase, shared CLI utilities
    └── scaffold/
        ├── index.ts                  # runScaffold() entry point
        ├── prompts.ts                # Interactive TUI prompts
        ├── recipes.ts                # Scaffold recipes
        ├── templates.ts              # File templates for scaffolded features
        ├── ai-generate.ts            # AI-powered content generation (dogfooding)
        └── types.ts                  # Scaffold config types
test/
├── index.ts                          # Re-exports test utilities
├── mock.ts                           # track(), unmockAll(), isMocked()
└── helpers.ts                        # validateExamples()
bin/
└── funcai.ts                           # CLI entry point
```

---

## 2. Design Decisions

### Factory pattern over class hierarchy

`createAiFn()` returns a plain object with four methods: `definePrompt`, `fn`, `decide`, and `injectVariables`. No classes, no inheritance, no `this` binding issues. The factory closes over shared context (provider, trace plugin, default retries, cache) and passes it to each `createFn` call; `createDecide` receives the decision provider, the trace plugin, and the default retries. This makes the instance immutable after creation and avoids the fragile base class problem.

### Phantom types for model ID propagation

The `Provider` type carries a phantom generic `TModelId`:

```typescript
type Provider<TModelId extends string = string> = {
  model: (config: { modelId: string }) => LanguageModel;
  __modelId?: TModelId;  // never set at runtime
};
```

`ModelIdOf<P>` extracts this type so that `definePrompt` can narrow the `model` field to the provider's known model IDs. The `openrouter()` factory returns `Provider<OpenRouterModelId>`, which means `ai.definePrompt({ model: "..." })` gets autocomplete for all OpenRouter model IDs. The phantom field `__modelId` is never assigned a value — it exists purely for the type system.

### Lazy initialization for providers

`openrouter()`, `cloudflareAiGateway()`, `lmstudio()` and `ollama()` create their SDK client on the first `model()` call and reuse it afterwards. OpenRouter and Cloudflare read and check their credentials at that point, not when the factory is called. The trace plugins load their packages on the first traced call. `typesafe()` is the exception: it creates its client when the factory is called.

The SDK module itself is a static import at the top of each provider entry point. It loads when the application imports that entry point, for example `funcai/providers/ollama`, and never through the root `funcai` entry.

### `require()` for optional trace peers

Every provider and trace SDK is an optional peer dependency, but the two groups load differently.

Provider SDKs are plain `import` statements in their own entry point. Importing `funcai/providers/ollama` without `ai-sdk-ollama` installed fails at import time with Node's module-not-found error.

Trace packages (`@ai-sdk/otel`, `@posthog/ai`, `@langfuse/*`, `@opentelemetry/sdk-node`) are loaded by `requireOptionalPeer()` in `src/trace/optional-peer.ts`, a synchronous `require()` created with `createRequire(import.meta.url)`. Two properties of the code depend on that:

1. **Synchronous hooks**: `TracePlugin.generateOptions` returns its options synchronously, so the package it needs cannot be loaded with `await import()`.
2. **Per-function packages**: each package is required by the function that uses it. `langfuse()` needs `@langfuse/vercel-ai-sdk` and `@langfuse/tracing`, `createLangfuseSpanProcessor()` needs `@langfuse/otel`, and only `startLangfuseTelemetry()` and `startPostHogTelemetry()` need `@opentelemetry/sdk-node`.

When the package is missing, `requireOptionalPeer()` throws an error whose message is the install command and whose `cause` is the original error. Any other load failure is rethrown unchanged.

### Separate `definePrompt` from `fn`

Prompts are decoupled from functions. A single `PromptConfig` object (id, model, system, temperature, maxTokens) can be shared across multiple `fn()` calls, or swapped at runtime for A/B testing. The `fn()` config also accepts inline `model` + `system` for one-off cases where a separate prompt definition adds no value.

### `{{FEW_SHOTS}}` placeholder pattern

`buildSystemPrompt` checks for a literal `{{FEW_SHOTS}}` string in the system prompt. If present, formatted examples are injected at that exact position. If absent, examples are appended to the end. This gives prompt authors control over where examples appear in the system prompt without requiring them to think about it if they do not care about placement.

### Closure-scoped mock state

Each `createFn` call creates a fresh closure with its own `mockImpl` and `mockOnceQueue`. This means mocking one AI function never interferes with another. `createDecide` keeps the same state, so a decision is mocked the same way. The `.mock()`, `.mockOnce()`, `.unmock()`, and `.isMocked` methods are attached directly to the callable function, so the test API is `myFn.mock(...)` — no wrapper objects, no test framework dependency.

### Cache as dependency injection, not infrastructure

`createAiFn({ cache })` accepts a tiny async KV contract (`get`, `set`, optional `delete`). The library does not know whether the backing store is Redis, Cloudflare KV, localStorage, D1, or the built-in `createMemoryCache()`. Functions still opt in individually with `cache: true` or `cache: { ttlSeconds, version }`, which avoids accidentally caching personalized or intentionally creative generations.

Cache keys hash the effective generation request:

- stable function id (`config.id` or `prompt.id`)
- provider id, primary model, and fallback list
- final system prompt after few-shot injection
- full message chain in order
- final user content returned by `input(...)`
- temperature, max tokens, reasoning, and provider options
- explicit cache version

Trace context (`traceId`, `userId`, `sessionId`, custom properties), latency, attempts, timestamps, and retry metadata are deliberately excluded so observability cannot fragment the cache.

Successful post-transform outputs are cached. Errors are never cached. Cache hits return before `provider.model()` and every trace hook, so a trace plugin only sees real provider calls. `timeout` and `check` are not part of the key. `ai.decide` has no cache.

---

## 3. Content Type System

The `input` function can return either a `string` (text-only) or a `ContentPart[]` (multimodal). The content type union covers four part types:

```typescript
type BinaryData = Uint8Array | ArrayBuffer;

type TextPart  = { type: 'text';  text: string };
type ImagePart = { type: 'image'; image: string | URL | BinaryData };
type AudioPart = { type: 'audio'; audio: BinaryData | string; mediaType?: string };
type FilePart  = { type: 'file';  data: string | URL | BinaryData; mediaType: string; filename?: string };

type ContentPart = TextPart | ImagePart | AudioPart | FilePart;
```

`src/content/parts.ts` exports one helper per part: `text()`, `image()`, `file()`, `pdf()` and `audio()`.

### How content flows through the pipeline

```
input(data) → string | ContentPart[]
    │
    ▼
toSdkMessage() → toSdkContent() → toSdkPart()
    │  A string passes through unchanged.
    │  Text and file parts pass through unchanged.
    │  Image and audio parts become AI SDK file parts:
    │  { type: 'file', data, mediaType }
    ▼
AI SDK generateText()
    │  The SDK and the provider SDK handle encoding and transport.
    │  A URL the model does not list in supportedUrls is
    │  downloaded by the SDK before the request is sent.
    ▼
Structured output (Zod-validated)
```

### Message conversion

`toSdkMessage()` in `src/core/execute.ts` converts our `Message` type to the AI SDK's `ModelMessage` format. `toSdkPart()` turns image and audio parts into AI SDK file parts and resolves the media type a file part requires. The SDK's own image part is deprecated in AI SDK 7 and logs a warning:

```typescript
function toSdkPart(part: ContentPart): SdkTextPart | SdkFilePart {
  switch (part.type) {
    case 'image':
      return { type: 'file', data: part.image, mediaType: resolveImageMediaType(part) };
    case 'audio':
      return { type: 'file', data: part.audio, mediaType: resolveAudioMediaType(part) };
    default:
      return part;
  }
}

const toSdkContent = (content: string | ContentPart[]) =>
  typeof content === 'string' ? content : content.map(toSdkPart);

function toSdkMessage({ role, content }: Message): ModelMessage {
  return role === 'user'
    ? { role: 'user', content: toSdkContent(content) }
    : { role: 'assistant', content: toSdkContent(content) };
}
```

The same conversion applies to the `messages` chain, so an image or audio part inside an assistant message is mapped the same way.

### Media type resolution

`resolveImageMediaType()` and `resolveAudioMediaType()` live in `src/content/parts.ts`.

| Part | Source of the media type |
|---|---|
| Image, an `http(s)` URL string or a `URL` object ending in `jpg`, `jpeg`, `png`, `gif` or `webp` | The matching `image/<subtype>` |
| Image, anything else (bytes, base64, data URL, URL without a known extension) | `image`, which leaves the subtype to the AI SDK |
| Audio with `mediaType` set | That value |
| Audio, data URL | The media type in the data URL |
| Audio, URL ending in `aac`, `flac`, `m4a`, `mp3`, `oga`, `ogg`, `wav` or `webm` | The matching audio type |
| Audio, bytes or a base64 string | Read from the file signature: WAV, Ogg, FLAC, or MP3 with an ID3 tag |

When none of these applies to an audio part, `resolveAudioMediaType()` throws a `FuncaiError` with code `FUNCAI_INVALID_CONTENT`. The error is thrown inside `execute()`, and the retry loop rethrows a `FuncaiError` at once, so the call fails without a retry or a fallback.

### FilePart details

`FilePart` is assignable to the AI SDK's file part, and `toSdkPart()` returns it unchanged. The `data` field accepts a `string`, a `URL`, a `Uint8Array` or an `ArrayBuffer`.

The `mediaType` field (e.g., `"application/pdf"`, `"image/png"`, `"audio/ogg"`) tells the provider what kind of file it is. The optional `filename` field is metadata — some providers use it for display but it does not affect processing.

### Model compatibility

Not all models support all content types. Provider behavior:

| Content type | Models that support it |
|---|---|
| `TextPart` | All models |
| `ImagePart` | Vision models: `openai/gpt-4o*`, `google/gemini-3.*`, `anthropic/claude-*` |
| `FilePart` (PDF) | `google/gemini-3.5-flash`, `google/gemini-3.1-pro-preview`, `anthropic/claude-*`, `openai/gpt-4o*` |
| `AudioPart` | `google/gemini-3.*` (native audio), models with Whisper pre-processing |

The library does not validate model capabilities — it passes content through and lets the provider return an error if the model does not support the content type. This keeps the library model-agnostic.

---

## 4. Execution Flow

When a consumer calls `fn(input)`, the following sequence executes:

```
fn(input)
  |
  v
1. Check mock state                -- mockOnce queue (FIFO) > permanent mock > real call
  |
  v
2. config.input(input)             -- Transform TInput into user content (string or ContentPart[])
  |
  v
3. config.messages                  -- Resolve message chain (static array or dynamic function)
  |
  v
4. provider.buildGenerateOptions   -- Provider options for reasoning mode (if the provider has the hook)
  |
  v
5. result cache lookup             -- If enabled, hash the effective request
  |
  v
6. withRetry({                     -- Wrap execution in retry + fallback logic
  |   fn: async (modelId) => {
  |     |
  |     v
  |   7. provider.model(modelId)   -- Create LanguageModel instance from provider
  |     |
  |     v
  |   8. trace hooks              -- Wrap model, add telemetry, surround operation
  |     |
  |     v
  |   9. execute({                 -- Call AI SDK's generateText with Output.object
  |        model, systemPrompt,
  |        userContent, messages,
  |        schema, temperature,
  |        maxTokens, timeout,
  |        abortSignal, providerOptions,
  |        telemetry, runtimeContext
  |      })
  |     |
  |     v
  |   10. Zod schema validation    -- AI SDK validates output against schema
  |     |
  |     v
  |   11. config.check(output, input) -- A false result throws OutputRejectedError (if configured)
  |   }
  | })
  |
  v
12. config.transform(output, input) -- Apply post-processing transform (if configured)
  |
  v
13. extractCost(providerMetadata)  -- Pull USD cost from OpenRouter metadata
  |
  v
14. write cache                    -- Store only successful post-transform outputs
  |
  v
15. Return TOutput (simple call) or DetailedResult<TOutput> (.detailed() call)
```

**Key details:**

- Cache hits short-circuit after step 5. They return `usage: { inputTokens: 0, outputTokens: 0 }`, `attempts: 0`, and `cache.hit: true`.
- Steps 7-11 happen inside the retry loop. Each retry (and each fallback model) re-creates the model instance and calls the trace hooks again, so the trace context names the model that was actually used.
- `execute()` calls `generateText({ model, instructions, messages, output: Output.object({ schema }), temperature, maxOutputTokens, maxRetries: 0, timeout, abortSignal })` and adds `providerOptions`, `telemetry` and `runtimeContext` when they are set. The system prompt travels as `instructions`.
- `timeout` comes from the function config and applies to each attempt separately. `abortSignal` comes from `CallOptions` and cancels the whole call.
- Reading `result.output` throws the SDK's `NoOutputGeneratedError` when the model produced nothing. `execute()` attaches the final step's finish reason to that error so it can be classified as truncated or empty output.
- `check` runs on the schema-validated output, before `transform`. A rejected output fails the attempt, so the same model is retried and fallback models follow.
- The system prompt is built once at function creation time (in `createFn`), outside the retry loop, since it does not change between attempts.
- `fn(input, options?)` delegates to `run(input, options)` and strips the metadata, returning only `output`.
- `fn.detailed(input, options?)` calls `run(input, options)` and returns the full `DetailedResult`.
- `traceId` is generated via `crypto.randomUUID()` unless provided in `CallOptions`.
- Multimodal content (images, PDFs, audio) passes through the same pipeline as text. `toSdkMessage()` maps image and audio parts to file parts and leaves encoding and transport to the AI SDK at step 9.
- Cost extraction reads `providerMetadata.openrouter.usage.cost` when present. The `openrouter()` provider asks for usage accounting by default, which is what puts the cost there; for other providers `cost` is `undefined`.

---

## 5. Retry Strategy

### Retryable vs non-retryable classification

`isRetryable(error)` in `src/core/retry.ts` decides whether another attempt on the same model can succeed. It checks in this order and stops at the first rule that applies:

| # | Error | Retried? |
|---|-------|----------|
| 1 | An AI SDK `APICallError`, unless its status is 200 | The SDK's own `isRetryable` flag. The SDK treats 408, 409, 429 and 5xx as transient, and a provider can mark a 5xx as final |
| 2 | Any error with a resolvable status (see below) | Yes for 408, 409, 429 and 5xx, no otherwise |
| 3 | `TimeoutError` (the `timeout` option fired) or `OutputRejectedError` (`check` returned `false`) | Yes |
| 4 | Anything else | Yes when the message matches `fetch failed`, `ECONNREFUSED`, `rate limit`, `too many requests`, `timeout` or a 5xx number |

`resolveStatusCode()` in `src/core/errors.ts` finds the status behind an error. It reads `statusCode`, then `status`, then `data.code` (some providers answer HTTP 200 with the real status inside the payload), then `cause.status_code` (the Ollama client leaves it there). A value of 200 never counts as a status, so a 200 response with no code in its payload is judged by its message.

Non-retryable errors immediately break out of the retry loop for the current model and advance to the next fallback (or throw).

### Exponential backoff with jitter

```
delay = min(500ms * 2^attempt + random(0..500ms), 5000ms)
```

- Base delay doubles each attempt: 500ms, 1000ms, 2000ms, 4000ms...
- Random jitter of 0-500ms prevents thundering herd on shared rate limits.
- Hard cap at 5000ms per wait.

### `retry-after`

When the failed attempt is an `APICallError` with response headers, `retryAfterDelay()` reads `retry-after-ms`, then `retry-after` (seconds or an HTTP date). That wait replaces the backoff delay and is capped at 60 seconds. A date in the past is ignored and the backoff delay applies.

### Model fallback chain

The retry system iterates through `[primaryModel, ...fallback]`. Each model gets `retries + 1` attempts (1 initial + N retries). When a model exhausts its attempts (either by hitting the retry limit on retryable errors, or by encountering a non-retryable error), the next model in the chain is tried.

### Errors that end the run at once

Two cases skip the remaining attempts and every fallback model. The error is rethrown as it is, not wrapped in an `AiFnError`:

- **A `FuncaiError` thrown inside an attempt.** A missing API key (`FUNCAI_MISSING_API_KEY`) or an audio part whose media type cannot be resolved (`FUNCAI_INVALID_CONTENT`) fails the same way on every model.
- **A caller abort.** `withRetry()` checks `abortSignal` before each attempt, rethrows whatever an attempt throws once the signal has aborted, and the backoff sleep rejects as soon as the signal fires.

### AiFnError accumulation

Every failed attempt is recorded as an `AttemptRecord` (model, error, durationMs). When all models are exhausted, `AiFnError` is thrown with the full attempt history. Consumers can inspect `error.attempts` for diagnostics and `error.lastError` for the most recent failure. `AiFnError` extends `FuncaiError`, so it also carries a `code` that names the cause of the last failure and a `hint` that says what to change.

```typescript
type AttemptRecord = {
  model: string;
  error: Error;
  durationMs: number;
};

class FuncaiError extends Error {
  readonly code: FuncaiErrorCode;
  readonly hint: string;
  readonly cause?: unknown;
}

class AiFnError extends FuncaiError {
  readonly attempts: AttemptRecord[];
  readonly lastError: Error;
}
```

### Error codes

`classifyProviderError()` in `src/core/errors.ts` maps the last error to a code. It looks at the error class first, then the HTTP status, and at the message only when neither settles it:

1. A `FuncaiError` keeps its own code.
2. `OutputRejectedError` → `FUNCAI_OUTPUT_REJECTED`.
3. The SDK's `NoOutputGeneratedError` or `NoObjectGeneratedError` → `FUNCAI_OUTPUT_TRUNCATED` when the finish reason is `length`; otherwise `FUNCAI_NO_OUTPUT` for the first and `FUNCAI_SCHEMA_VALIDATION_FAILED` for the second.
4. A resolvable status: 429 → `FUNCAI_PROVIDER_RATE_LIMITED`, 401 or 403 → `FUNCAI_PROVIDER_AUTH_FAILED`, 408 or 5xx → `FUNCAI_PROVIDER_UNAVAILABLE`, 404 or a message about unsupported structured output → `FUNCAI_MODEL_UNSUPPORTED_SCHEMA`, any other status → `FUNCAI_ALL_FALLBACKS_FAILED`.
5. A retryable `APICallError` with no status → `FUNCAI_PROVIDER_UNAVAILABLE` (a connection failure).
6. With no status, message patterns for rate limits, network failures, schema failures and unsupported models, and `FUNCAI_ALL_FALLBACKS_FAILED` when none matches.

AI SDK errors are matched by `error.name`, not `instanceof`, so `errors.ts` does not import `ai`.

| Code | Meaning |
|------|---------|
| `FUNCAI_MISSING_API_KEY` | The provider has no credentials. Thrown by the provider, never retried |
| `FUNCAI_PROVIDER_AUTH_FAILED` | The provider answered 401 or 403 |
| `FUNCAI_PROVIDER_RATE_LIMITED` | The provider answered 429 |
| `FUNCAI_PROVIDER_UNAVAILABLE` | 5xx, 408, a dropped connection or a timeout |
| `FUNCAI_MODEL_UNSUPPORTED_SCHEMA` | The model is unknown to the provider, or cannot produce this structured output |
| `FUNCAI_SCHEMA_VALIDATION_FAILED` | The model answered, but not in the schema's shape |
| `FUNCAI_OUTPUT_TRUNCATED` | The model hit its output limit |
| `FUNCAI_NO_OUTPUT` | The model returned nothing |
| `FUNCAI_OUTPUT_REJECTED` | `check` rejected every output |
| `FUNCAI_INVALID_CONTENT` | A content part is unusable. Thrown before the request, never retried |
| `FUNCAI_ALL_FALLBACKS_FAILED` | Every model failed for a reason not listed above |

### AI SDK retries are disabled

The AI SDK also has its own retry option. `funcai` sets `maxRetries: 0` on the `generateText` and `experimental_decide` calls so there is exactly one retry/fallback policy to reason about: `withRetry()`.

---

## 6. Provider System

### Interface contract

```typescript
type ProviderOptions = Record<string, Record<string, JSONValue | undefined>>;

type Provider<TModelId extends string = string> = {
  id?: string;
  model: (config: { modelId: string }) => LanguageModel;
  buildGenerateOptions?: (config: { reasoning?: ReasoningConfig }) => {
    providerOptions?: ProviderOptions;
  };
  __modelId?: TModelId;
};
```

A provider must implement a single method: `model()`, which takes a model ID string and returns an AI SDK `LanguageModel`. `id` is optional but recommended because it participates in cache keys. `buildGenerateOptions()` is optional: it turns the function's `reasoning` config into the provider options passed to `generateText`. Only `openrouter()` implements it.

A provider that also serves decision models adds `decisionModel()`. See [Decisions](#8-decisions).

### How `ModelIdOf<P>` propagates types

```typescript
type ModelIdOf<P> = P extends Provider<infer M> ? M : string;
```

When `createAiFn` receives a `Provider<OpenRouterModelId>`, the returned `AiFnInstance` parameterizes `definePrompt` and `fn` to accept only `OpenRouterModelId` for the `model` field. The `createProvider()` helper returns `Provider` (unparameterized, defaults to `string`), which means custom providers accept any model string.

### OpenRouter lazy initialization pattern

The `openrouter()` function captures a `let instance = null` in its closure. On the first call to `.model()`:

1. Reads API key from config or `OPENROUTER_API_KEY` env, and throws a `FuncaiError` (`FUNCAI_MISSING_API_KEY`) when there is none
2. Calls `createOpenRouter()` from `@openrouter/ai-sdk-provider` with the key and the optional `headers`, `extraBody` and `fetch` from the config
3. Caches the SDK instance in the closure

Subsequent calls reuse the cached instance. This means:

- No client is created if the provider is constructed but never used.
- API key validation happens at first use, not at construction time.

`@openrouter/ai-sdk-provider` itself is imported at the top of `funcai/providers/openrouter`, so a consumer who uses a custom provider and never imports that entry point never loads it.

### OpenRouter model settings

The provider applies two default plugins to every model:

- **Response healing** (`{ id: 'response-healing' }`) — auto-repairs malformed JSON responses before they reach schema validation. Enabled by default, opt out with `responseHealing: false`.
- **Usage accounting** (`{ include: true }`) — surfaces cost, cached tokens, and reasoning tokens in `providerMetadata`. Enabled by default, opt out with `usage: false`.

These are passed as the second argument to `instance.chat(modelId, modelSettings)`.

`buildGenerateOptions()` maps `reasoning: { effort }` to `providerOptions.openrouter.reasoning = { effort }` and `reasoning: { maxTokens }` to `{ max_tokens }`.

### Cloudflare AI Gateway

`cloudflareAiGateway()` builds its client on the first `.model()` call. Both transports use `createOpenAICompatible()` from `@ai-sdk/openai-compatible` with `supportsStructuredOutputs: true`:

| Transport | Chosen when | How the request travels |
|-----------|-------------|-------------------------|
| HTTP | No `binding` in the config | `https://gateway.ai.cloudflare.com/v1/{accountId}/{gatewayId}/compat`. Auth is `cf-aig-authorization: Bearer <apiKey>`, or `X-Auth-Email` plus `X-Auth-Key` for a Global API Key |
| Binding | `binding: env.AI.gateway(id)` | A custom `fetch` calls `binding.run()` with the endpoint, the headers and the parsed request body. No account ID or API token is needed |

`gatewayOptions` (such as cache, metadata, timeout, retries, BYOK alias and ZDR) become `cf-aig-*` request headers on both transports.

Both transports pass the response through `withObjectContentAsText()`. When a chat completion's `message.content` is an object and not a string, it is rewritten to JSON text, which is what the AI SDK expects.

`toCloudflareGatewayModelId()` prefixes Workers AI model IDs that start with `@` with `workers-ai/`. Missing account or auth config throws a `FuncaiError` with `FUNCAI_MISSING_API_KEY` on the first `.model()` call.

### LM Studio and Ollama

`lmstudio()` uses `createOpenAICompatible()` with `supportsStructuredOutputs: true` against `http://127.0.0.1:1234/v1` by default and returns `instance.chatModel(modelId)`.

`ollama()` uses `createOllama()` from `ai-sdk-ollama` against `http://127.0.0.1:11434` by default. It returns `instance.chat(modelId, { reliableObjectGeneration: false })`. With that option on, `ai-sdk-ollama` retries on its own and returns a schema-shaped placeholder object when the model replies with nothing. With it off, an empty reply fails the attempt and `withRetry()` handles it.

Both accept `baseURL`, `apiKey`, `headers` and `fetch`. Their model ID type is `string`, so any local model name is accepted.

### Model registry

`src/provider/openrouter/models.ts` contains a curated registry of models with typed IDs, pricing, modalities, and capabilities. The registry is auto-generated by `scripts/update-openrouter-models.ts` (run via `pnpm update:models`), which fetches model data from the OpenRouter API. The CLI `generate` command validates model IDs against this registry and provides typo suggestions, but arbitrary OpenRouter model IDs are still accepted at runtime so the baked-in list remains a DX snapshot rather than a hard platform boundary.

`src/provider/cloudflare/models.ts` is the same kind of registry for Workers AI models, generated by `scripts/update-cloudflare-models.ts` (`pnpm update:cloudflare-models`).

---

## 7. Trace System

### Plugin interface

```typescript
type TraceGenerateOptions = {
  telemetry?: TelemetryOptions;
  runtimeContext?: Record<string, unknown>;
};

type TracePlugin = {
  wrap?: (model: LanguageModel, context: TraceContext) => LanguageModel;
  generateOptions?: (context: TraceContext) => TraceGenerateOptions;
  run?: <T>(context: TraceContext, operation: () => Promise<T>) => Promise<T>;
};

type TraceContext = {
  traceId: string;
  model: string;
  feature: string;
  userId?: string;
  sessionId?: string;
  properties?: Record<string, unknown>;
};
```

Trace plugins are optional-capability based:

- `wrap()` receives a `LanguageModel` and returns a decorated `LanguageModel`. `ai.fn` calls it on every attempt. Neither built-in plugin uses it, and `ai.decide` does not call it.
- `generateOptions()` contributes the AI SDK `telemetry` options and a `runtimeContext`. The SDK passes the runtime context to telemetry integrations, and only the keys named in `telemetry.includeRuntimeContext`.
- `run()` surrounds the actual generation operation. This supports integrations like Langfuse that must propagate OpenTelemetry attributes before the AI SDK creates spans.

Both built-in plugins work the same way: they attach one AI SDK telemetry integration to each call through `telemetry.integrations`, and they leave exporting to an OpenTelemetry span processor that the application starts once.

### Shared helpers

`src/trace/telemetry.ts` holds what the two plugins share:

- `includeEveryKey(runtimeContext)` marks every key of the runtime context for telemetry.
- `withGlobalIntegrations(own)` builds the integration list for a call. Integrations passed in `telemetry.integrations` replace the ones the application registered with `registerTelemetry` for that call, so the helper lists the plugin's own integration first and appends the registered ones. It leaves out any registered integration whose class is named `OpenTelemetry` or `LangfuseVercelAiSdkIntegration`, because either would write the same GenAI spans a second time. A registered `LegacyOpenTelemetry` is kept.
- `startSpanProcessorTelemetry({ spanProcessor, serviceName })` starts an OpenTelemetry `NodeSDK` with that one span processor. Metrics and logs stay off unless `OTEL_METRICS_EXPORTER` or `OTEL_LOGS_EXPORTER` is set. It returns `{ sdk, spanProcessor, forceFlush, shutdown }`; `shutdown()` flushes the processor, then shuts the SDK down.

`src/trace/optional-peer.ts` holds `requireOptionalPeer()`, described under [Design decisions](#require-for-optional-trace-peers).

### PostHog plugin internals

The `posthog()` plugin accepts a string API key or a `{ apiKey, host?, client? }` config object. It does not wrap the model and does not send events itself.

On the first `generateOptions()` call it loads `@ai-sdk/otel` and creates one `OpenTelemetry` integration, which it reuses for every later call. The integration is configured with `agentSpanName: 'functionId'` and an `enrichSpan` callback that copies the runtime context onto every span it creates. Each call then returns:

- `runtimeContext`: the identity and properties from the table below
- `telemetry.functionId`: the feature id
- `telemetry.includeRuntimeContext`: every key
- `telemetry.integrations`: the result of `withGlobalIntegrations(integration)`

The AI SDK writes three spans per call: `invoke_agent <feature>`, `step 1` and `chat <model>`. All three carry the attributes.

Span attributes hold strings, numbers, booleans and same-typed arrays of those. `undefined`, `null` and empty strings are dropped, and any other value is sent as JSON text.

### PostHog context mapping

| TraceContext field | Span attribute |
|---|---|
| `userId` | `posthog.distinct_id` |
| `sessionId` | `$session_id`, `$ai_session_id` |
| `feature` | `feature` |
| `traceId` | `funcaiTraceId` |
| `properties` | One attribute per key, under the same name |

Caller `properties` are spread after `feature` and `funcaiTraceId`, so they can replace those two. They cannot replace the user or the session, which are written last.

### PostHog export

Spans reach PostHog through `PostHogSpanProcessor` from `@posthog/ai/otel`. Without one the plugin records nothing.

- `createPostHogSpanProcessor(keyOrConfig)` returns the processor for apps that already own OpenTelemetry setup. It passes `apiKey` as the project token, plus `host` and `client` when set.
- `startPostHogTelemetry(keyOrConfig)` creates that processor and hands it to `startSpanProcessorTelemetry()`.

When the config has a `client`, it must be a `posthog-node` client with `withContext()`; `posthog()` throws otherwise. The plugin then adds a `run()` hook that executes the call inside `client.withContext({ distinctId, sessionId, properties })`. funcai never creates a PostHog client and never imports `posthog-node`.

### Langfuse plugin internals

The `langfuse()` plugin does not wrap the model. On the first `generateOptions()` call it loads `@langfuse/vercel-ai-sdk` and creates one `LangfuseVercelAiSdkIntegration`, which it attaches to each call through `telemetry.integrations`, so no global registration is needed. The runtime context carries the static `metadata` from the config, the call's `properties`, and `feature`, `model`, `traceId`, `funcaiTraceId`, `userId` and `sessionId`. `recordInputs` and `recordOutputs` are passed to the AI SDK when set.

It also uses `run()` to call `propagateAttributes()` from `@langfuse/tracing` before `generateText()` executes, with the trace name, user, session, tags, version and metadata. Langfuse drops a propagated value whose JSON encoding is longer than 200 characters, so longer values are cut to fit and end in `...`. The observation metadata keeps the full value.

`run()` creates a parent Langfuse `CHAIN` observation for the full funcai call. The AI SDK spans sit underneath that chain, so Langfuse shows both the full funcai operation latency and the lower-level model generation. The chain metadata includes `funcaiTraceId`, `langfuseTraceId`, token totals, and provider-reported cost metadata such as `funcaiCostUsd` when OpenRouter returns usage cost. When the operation throws, the chain is marked `ERROR` with the error message and the error is rethrown.

Langfuse normalized cost is computed on the child `GENERATION`, not the parent `CHAIN`. `pnpm langfuse:setup` prepares the Langfuse project model definitions needed for OpenRouter generation model names, including dated upstream model suffixes, so new live E2E traces populate `totalCost` and `costDetails` while preserving `funcaiCostUsd` as the provider-reported audit value.

Langfuse's primary trace id comes from OpenTelemetry. If the funcai call-level `traceId` is already a valid 32-character OpenTelemetry trace id, the plugin uses it directly as the parent trace id. Otherwise it derives a deterministic Langfuse trace id and keeps the original value in `funcaiTraceId`.

Langfuse export is explicit. `createLangfuseSpanProcessor()` returns a `LangfuseSpanProcessor` from `@langfuse/otel` for apps that already own OpenTelemetry setup. `startLangfuseTelemetry()` hands that processor to `startSpanProcessorTelemetry()` for scripts, CLIs, tests, and small services.

---

## 8. Decisions

`ai.decide()` builds a callable decision: named, typed questions asked about one state. It is implemented by `createDecide()` in `src/decide/decide.ts` and runs on the AI SDK's `experimental_decide`.

### Types

`src/decide/types.ts` re-exports the SDK's experimental decision types under funcai's own names: `DecisionQuestion`, `DecisionQuestions`, `DecisionState`, `DecisionStatePart` and `DecisionAnswers`. A question is `boolean`, `choice`, `score` or `box`. The state is text, a JSON object, or ordered `text`, `json` and `file` parts. `DecisionAnswers<TQuestions>` maps each question id to the answer type of its question, so a `choice` answer is narrowed to the keys of its `criteria`.

### Decision providers

```typescript
type DecisionProvider<TDecisionModelId extends string = string> = {
  id?: string;
  decisionModel: (config: { modelId: string }) => DecisionModel;
  __decisionModelId?: TDecisionModelId;  // never set at runtime
};
```

`createAiFn` uses `config.decisionProvider` when it is set and `config.provider` otherwise. The `model` field of `ai.decide` is typed from whichever of the two serves decisions, with the same phantom-type technique as `ModelIdOf`. `openrouter()` and `cloudflareAiGateway()` return `Provider & DecisionProvider`, so one provider serves both `ai.fn` and `ai.decide`. `typesafe()` returns a `DecisionProvider` only and is passed as `decisionProvider`.

When the resolved provider has no `decisionModel`, `ai.decide()` throws a `FuncaiError` with `FUNCAI_MODEL_UNSUPPORTED_SCHEMA`. That happens when the decision is defined, not when it is first called.

### Execution flow

```
decide(input)
  |
  v
1. Check mock state                -- Same closure-scoped mock, mockOnce and unmock as ai.fn
  |
  v
2. config.state(input)             -- Build the state every question is asked about
  |
  v
3. withRetry({                     -- Same retry + fallback logic as ai.fn
  |   fn: async (modelId) => {
  |     |
  |     v
  |   4. trace.run()              -- Surrounds steps 5-6; wrap() is not called
  |     |
  |     v
  |   5. provider.decisionModel(modelId)
  |     |
  |     v
  |   6. experimental_decide({     -- maxRetries: 0, abortSignal from CallOptions,
  |        model, state, questions,   telemetry + runtimeContext from generateOptions()
  |        telemetry, runtimeContext
  |      })
  |   }
  | })
  |
  v
7. config.transform(answers, input) -- Map the typed answers (if configured)
  |
  v
8. Read cost and confidence from providerMetadata
  |
  v
9. Return TOutput (simple call) or DecisionDetailedResult<TOutput> (.detailed() call)
```

What `ai.decide` shares with `ai.fn`: `withRetry()` and therefore the same retry rules, fallback chain, abort handling and error codes; the mock state; `transform`; `CallOptions`; and the `generateOptions()` and `run()` trace hooks.

What it does not have: a result cache, `check`, `timeout`, a system prompt or few-shot examples, and the `wrap()` trace hook.

`DecisionDetailedResult` is `DetailedResult` plus `confidence`, a record of question id to number. `createDecide()` collects it from the `confidence` object of every entry in `providerMetadata`. `cost` is read from `providerMetadata.openrouter.usage.cost`.

Before calling the model, the AI SDK compares each question's type with the model's `supportedQuestionTypes` and throws when one is missing. No request is sent, the attempt is recorded as failed, and the fallback chain continues.

### Wire format

`src/decide/system-one.ts` holds the "System One" request and response format that OpenRouter's `/systemone` endpoint and Cloudflare's Clef models share:

- `toWireQuestions()` renames `boolean` questions to the wire's `noul` and drops `criteria` from `box` questions.
- `composeTextState()` collapses text and JSON parts into the single `state` value the wire expects. A single JSON part is sent as it is; otherwise text and stringified JSON are joined with newlines.
- `toDecidedImage()` reads an image file part as base64. A file that is not an image, or an image that is not embedded data, throws.
- `postSystemOne()` posts the request and validates the response against a Zod schema. A failed request or a response of the wrong shape throws an AI SDK `APICallError` with the status, headers and body, so the retry classification in [Retry strategy](#5-retry-strategy) applies to decisions unchanged.
- `fromWireAnswers()` splits the wire answers into SDK answers, the per-question `confidence`, and the `legend` of `score` answers.

### Adapters

| | `openrouter()` | `cloudflareAiGateway()` |
|---|---|---|
| Source | `src/provider/openrouter/decision.ts` | `src/provider/cloudflare/decision.ts` |
| Endpoint | `https://openrouter.ai/api/v1/systemone` | `https://api.cloudflare.com/client/v4/accounts/{accountId}/ai/run/{modelId}` |
| Question types | `choice`, `score`, `boolean`; `box` for model IDs that start with `typesafe/` | `choice`, `score`, `boolean` |
| Images | Ordered `image_url` content parts with data URLs | A separate `images` array of `{ content_type, base64 }` |
| Reported rounding | 2 decimals for `typesafe/` model IDs, none otherwise | 4 decimals |
| `providerMetadata` | `openrouter: { confidence, legend, usage: { cost } }` | `cloudflare: { confidence, legend }` |

The OpenRouter adapter reuses the provider's API key, `headers` and `fetch`. A missing key throws `FUNCAI_MISSING_API_KEY` inside the attempt, which ends the run at once.

The Clef adapter calls the Workers AI REST API, not the Gateway. It sends the last segment of the model ID as `model` and reads the answers from the `result` field of the response. It needs `accountId` plus an API token or a Global API Key. A provider configured with a Gateway `binding` throws `FUNCAI_MISSING_API_KEY` for `ai.decide`, because a binding cannot reach that API.

`typesafe()` wraps `createTypeSafeAi()` from `@ai-sdk/typesafe-ai` and returns `provider.decisionModel(modelId)`. It contains no wire code of its own: the endpoint, the supported question types and the metadata come from that package.

---

## 9. CLI Codegen

### Commands

| Command | Purpose |
|---------|---------|
| `funcai generate <dir> [--watch]` | Scan `.prompt.md` files → generate TypeScript modules |
| `funcai scaffold [--name] [--fields] [-y]` | Scaffold a complete AI feature folder |

### Markdown to TypeScript pipeline (generate)

```
.prompt.md files
  |
  v
gray-matter parse       -- Extract YAML frontmatter (id, model, temperature, maxTokens)
  |                        and markdown body (system prompt text)
  v
parsePromptFile()       -- Validate required fields (id, model), validate model against registry,
  |                        detect variant suffix from filename
  v
groupPrompts()          -- Group by base ID (e.g., search-filters.prompt.md + search-filters.exp.prompt.md)
  |
  v
generatePromptCode()    -- Emit TypeScript: import definePrompt, export const, template literal
  |
  v
generateGroupIndex()    -- For groups with variants: emit index with named exports + getPrompt() switcher
```

### Variant grouping logic

File naming convention: `{id}.prompt.md` (default) and `{id}.{variant}.prompt.md` (variant).

Example:
- `search-filters.prompt.md` — default
- `search-filters.exp.prompt.md` — variant "exp"

Both share the same frontmatter `id: search-filters`. The group index exports `searchFilters` (default) and `searchFiltersExp` (variant), plus a `getPrompt(version?)` function that dispatches by variant string.

### Model ID validation

`parsePromptFile` validates the `model` field in frontmatter against the OpenRouter model registry. If the model ID is not found, it computes string similarity (shared prefix length after the provider prefix) against same-provider models and prints a warning with up to 5 suggestions including pricing info. With `provider: cloudflare` in the frontmatter the Cloudflare registry is checked instead, and `lmstudio` and `ollama` prompts are not validated.

### Generated code structure

Each `.prompt.md` produces a `.prompt.ts` file:

```typescript
// AUTO-GENERATED from search-filters.prompt.md — do not edit
import { definePrompt } from "funcai";

export const searchFilters = definePrompt({
  id: "search-filters",
  model: "google/gemini-3.1-flash-lite",
  temperature: 0,
  system: `...escaped system prompt content...`,
});

export default searchFilters;
```

Groups with variants additionally produce a `{id}.prompts.ts` index file with a `getPrompt()` runtime switcher.

### Scaffold (scaffold)

The scaffold command generates a complete feature folder from templates:

- `schema.ts` — Zod schema with `.describe()` annotations
- `few-shots.ts` — Typed example pairs
- `{name}.prompt.md` — System prompt with YAML frontmatter
- `{name}.prompt.ts` — Auto-generated from the `.prompt.md`
- `index.ts` — Callable `ai.fn()` export
- `README.md` — Feature documentation
- `tests/` — Unit, integration, and E2E test files

With the `--ai` flag, the scaffold command dogfoods `funcai` itself to generate realistic content for the prompt, schema fields, and few-shot examples via an AI call.

---

## 10. Build and Distribution

### tsup ESM output

`tsup.config.ts` has two config blocks that share `format: ['esm']`, `target: 'node22'`, `splitting: true`, `treeshake: true` and `removeNodeProtocol: false`. The package ships no CommonJS build.

The first block builds the nine library entry points with declarations (`dts: true`) and cleans `dist` first:

| Entry | Output |
|-------|--------|
| `src/index.ts` | `dist/index.{js,d.ts}` |
| `src/provider/openrouter/index.ts` | `dist/provider/openrouter.{js,d.ts}` |
| `src/provider/cloudflare/index.ts` | `dist/provider/cloudflare.{js,d.ts}` |
| `src/provider/typesafe/index.ts` | `dist/provider/typesafe.{js,d.ts}` |
| `src/provider/lmstudio/index.ts` | `dist/provider/lmstudio.{js,d.ts}` |
| `src/provider/ollama/index.ts` | `dist/provider/ollama.{js,d.ts}` |
| `src/trace/langfuse.ts` | `dist/trace/langfuse.{js,d.ts}` |
| `src/trace/posthog.ts` | `dist/trace/posthog.{js,d.ts}` |
| `test/index.ts` | `dist/test/index.{js,d.ts}` |

The second block builds the CLI, `bin/funcai.ts` → `dist/bin/funcai.js`, without declarations.

`removeNodeProtocol: false` keeps `node:` on built-in imports such as `node:module` in the output.

### Package exports map

```json
{
  ".":                      { "types": "./dist/index.d.ts", "default": "./dist/index.js" },
  "./providers/openrouter": { "types": "...", "default": "..." },
  "./providers/cloudflare": { "types": "...", "default": "..." },
  "./providers/typesafe":   { "types": "...", "default": "..." },
  "./providers/lmstudio":   { "types": "...", "default": "..." },
  "./providers/ollama":     { "types": "...", "default": "..." },
  "./trace/langfuse":       { "types": "...", "default": "..." },
  "./trace/posthog":        { "types": "...", "default": "..." },
  "./test":                 { "types": "...", "default": "..." },
  "./package.json":         "./package.json"
}
```

Each export has a `types` condition followed by `default`. There are no separate `import` and `require` conditions, so a `require()` call resolves to the same ESM file, which Node.js 22.12 and later can load.

`engines.node` is `>=22.12`, the first release that loads ESM-only packages through `require()`, which is how the trace plugins load their optional peers. CI runs the gate on Node.js 22 and 24, on Linux and Windows, and weekly on macOS.

### Tree-shaking considerations

- The config has no `external` list. tsup leaves every `dependencies` and `peerDependencies` package as a bare import in `dist`, so nothing from `ai`, `zod` or a provider SDK is bundled.
- Each provider SDK is imported only by its own entry point: `@openrouter/ai-sdk-provider` by `funcai/providers/openrouter`, `@ai-sdk/openai-compatible` by `funcai/providers/cloudflare` and `funcai/providers/lmstudio`, `ai-sdk-ollama` by `funcai/providers/ollama`, `@ai-sdk/typesafe-ai` by `funcai/providers/typesafe`. Consumers who import only from `funcai` (the root) and use `createProvider()` with a custom model never load provider-specific code.
- The trace entry points load their packages with `require()` at the point of use, so they import none of them at module load.
- `splitting: true` means shared code between entry points (like the error classes) is extracted into shared chunks rather than duplicated.
- `package.json` declares `"sideEffects": false`.

### Peer dependency strategy

| Package | Required? | Why |
|---------|-----------|-----|
| `ai` | Required peer | funcai calls `generateText` and `experimental_decide` from the application's copy, and its public types (`LanguageModel`, `ProviderMetadata`, `TelemetryOptions`) come from it |
| `zod` | Required peer | Consumer defines schemas — must be the same instance to avoid `instanceof` mismatches |
| `@openrouter/ai-sdk-provider` | Optional peer | Only needed for `openrouter()` |
| `@ai-sdk/openai-compatible` | Optional peer | Only needed for `cloudflareAiGateway()` and `lmstudio()` |
| `ai-sdk-ollama` | Optional peer | Only needed for `ollama()` |
| `@ai-sdk/typesafe-ai` | Optional peer | Only needed for `typesafe()` |
| `@ai-sdk/otel` | Optional peer | Only needed if using `posthog()` trace plugin |
| `@posthog/ai` | Optional peer | Only needed for `createPostHogSpanProcessor()` and `startPostHogTelemetry()` |
| `@opentelemetry/exporter-trace-otlp-http` | Optional peer | Not imported by funcai; part of the PostHog telemetry install |
| `posthog-node` | Optional peer | Not imported by funcai; only relevant when passing your own client to `posthog()` |
| `@langfuse/vercel-ai-sdk` | Optional peer | Only needed if using `langfuse()` trace plugin |
| `@langfuse/tracing` | Optional peer | Only needed if using `langfuse()` trace plugin |
| `@langfuse/otel` | Optional peer | Only needed if using Langfuse OpenTelemetry export |
| `@opentelemetry/sdk-node` | Optional peer | Only needed if using `startLangfuseTelemetry()` or `startPostHogTelemetry()` |

The only runtime `dependencies` are `@clack/prompts` and `gray-matter`, both used by the CLI.

### Scripts

| Script | Purpose |
|--------|---------|
| `pnpm dev` | Watch mode build via tsup |
| `pnpm build` | Production build |
| `pnpm typecheck` | `tsc --noEmit` |
| `pnpm check` | Biome lint + format check |
| `pnpm fix` | Biome auto-fix |
| `pnpm test` | Unit + integration tests (vitest) |
| `pnpm test:e2e` | E2E tests with live API (needs `OPENROUTER_API_KEY`) |
| `pnpm test:coverage` | Tests with v8 coverage |
| `pnpm gate` | Full CI gate: check + typecheck + build + test |
| `pnpm package:check` | Build, then `publint`, `attw` with the `esm-only` profile, type tests and the package smoke test |
| `pnpm models:report` | Summarize model registry changes versus `HEAD` |
| `pnpm update:models` | Refresh OpenRouter model registry from API |

---

## 11. Testing Architecture

### Test pyramid

```
tests/
  unit/           -- One module at a time
    cli/
    content/
    core/
    decide/
    prompt/
    provider/
    scripts/
    test/
    trace/
  integration/    -- Full pipeline tests with MockLanguageModelV4
    mock-v4.ts                 -- Shared replies, errors and model helpers
  e2e/            -- Live calls (each suite is skipped unless its environment variables are set)
    openrouter-live.test.ts    -- Text-only structured output
    multimodal-live.test.ts    -- Image + PDF multimodal input
    lmstudio-live.test.ts      -- Local LM Studio server
    ollama-live.test.ts        -- Local Ollama server
    langfuse-live.test.ts      -- Traces written to a Langfuse project
```

| Level | What it tests | Mocking strategy | Speed |
|-------|---------------|------------------|-------|
| **Unit** | Individual functions: `isRetryable`, `calculateDelay`, `retryAfterDelay`, `classifyProviderError`, `formatExamples`, `injectVariables`, `buildSystemPrompt`, `definePrompt`, `AiFnError`, `track`/`unmockAll`, plus providers, decision adapters and trace plugins | Mostly none. Provider and adapter tests pass a fake `fetch`, decision tests use the SDK's `Experimental_DecisionMockModelV4`, and trace tests export spans to an in-memory exporter | Fast |
| **Integration** | Full `createAiFn` → `fn()` → result pipeline, including multimodal content parts, `check`, timeouts, aborts and decisions | `MockLanguageModelV4` from `ai/test` | Fast |
| **E2E** | Live OpenRouter, LM Studio, Ollama and Langfuse calls with real models, real images, real PDFs | None — real network calls | Slow, conditional |

### MockLanguageModelV4 pattern

Integration tests use AI SDK's built-in `MockLanguageModelV4` through the helpers in `tests/integration/mock-v4.ts`. The standard setup:

```typescript
import { apiError, jsonReply, modelThat } from './mock-v4';

const doGenerate = vi.fn().mockResolvedValue(jsonReply({ key: 'value' }));
const model = modelThat(doGenerate);
const provider = { model: () => model };
```

| Helper | Purpose |
|--------|---------|
| `jsonReply(json)` | A model reply whose text is the JSON-encoded value |
| `textReply(text, finishReason?)` | A reply with raw text; an empty string means the model produced no content |
| `apiError(statusCode, message, extra?)` | An AI SDK `APICallError`, for status and `retry-after` cases |
| `modelThat(doGenerate)` | A `MockLanguageModelV4` that accepts any URL, so tests never trigger the SDK's own downloads |
| `hangUntilAborted` | A model call that never answers and rejects only when its abort signal fires |

For retry tests, `doGenerate` is chained with `.mockRejectedValueOnce()` and `.mockResolvedValueOnce()` to simulate transient failures followed by success.

### Built-in test utilities

| Utility | Purpose |
|---------|---------|
| `fn.mock(impl)` | Set a permanent mock (static value or dynamic function) |
| `fn.mockOnce(impl)` | Queue a single-use mock (FIFO) |
| `fn.unmock()` | Clear all mocks |
| `fn.isMocked` | Check if function is mocked |
| `track(fn)` | Register for batch cleanup, returns fn for chaining |
| `unmockAll()` | Unmock all tracked functions, clear registry |
| `validateExamples(examples, schema)` | Validate few-shot outputs against Zod schema |

### Configuration

- `vitest.config.ts`: Runs `tests/unit/**` and `tests/integration/**`. Coverage via v8 on `src/**` excluding `src/cli/**`.
- `vitest.e2e.config.ts`: Runs `tests/e2e/**` only. 60-second timeout per test.
- Both configs alias `@` to `src/` for path resolution matching `tsconfig.json`.

---

## 12. Extending the Library

### Adding a new provider

Implement the `Provider` interface — a single `model()` method:

```typescript
// src/provider/azure/provider.ts
import { createAzure } from '@ai-sdk/azure';
import type { LanguageModel } from 'ai';
import type { Provider } from '@/core/types';

type AzureConfig = {
  resourceName: string;
  apiKey?: string;
};

export function azure(config: AzureConfig): Provider {
  let instance: ReturnType<typeof createAzure> | null = null;

  return {
    model: ({ modelId }): LanguageModel => {
      if (!instance) {
        instance = createAzure({
          resourceName: config.resourceName,
          apiKey: config.apiKey ?? process.env.AZURE_API_KEY,
        });
      }
      return instance(modelId);
    },
  };
}
```

Follow the lazy initialization pattern. Add the entry to the first config block in `tsup.config.ts` and to `package.json` exports if shipping as a subpath:

```typescript
// tsup.config.ts — add entry to the library block
entry: {
  // ...existing
  'provider/azure': 'src/provider/azure/index.ts',
}
```

```json
// package.json — add export
"./providers/azure": {
  "types": "./dist/provider/azure.d.ts",
  "default": "./dist/provider/azure.js"
}
```

Declare the provider's SDK the way the existing ones are declared: in `peerDependencies`, marked optional in `peerDependenciesMeta`, and in `devDependencies` for the tests.

For typed model IDs (autocomplete), add a phantom type parameter:

```typescript
type AzureModelId = 'gpt-4o' | 'gpt-4o-mini' | 'gpt-35-turbo';

export function azure(config: AzureConfig): Provider<AzureModelId> {
  // ...same implementation
}
```

### Adding a new trace plugin

Implement only the `TracePlugin` hooks your integration needs. The built-in plugins attach an AI SDK telemetry integration in `generateOptions()`; a new one can follow the same shape. The package and class names below are placeholders:

```typescript
// src/trace/datadog.ts
import type { Telemetry } from 'ai';
import type { TracePlugin } from '@/core/types';
import { requireOptionalPeer } from './optional-peer';
import { includeEveryKey, withGlobalIntegrations } from './telemetry';

type DatadogAiSdk = { DatadogIntegration: new () => Telemetry };

const INSTALL_HINT =
  'Datadog trace integration requires "datadog-ai-sdk". Install it: pnpm add datadog-ai-sdk';

export function datadog(): TracePlugin {
  let integration: Telemetry | undefined;

  return {
    generateOptions: (context) => {
      // Lazy-load the optional peer on the first traced call
      integration ??= new (requireOptionalPeer<DatadogAiSdk>(
        'datadog-ai-sdk',
        INSTALL_HINT,
      ).DatadogIntegration)();

      const runtimeContext = {
        ...context.properties,
        feature: context.feature,
        traceId: context.traceId,
        ...(context.userId && { userId: context.userId }),
      };

      return {
        runtimeContext,
        telemetry: {
          functionId: context.feature,
          includeRuntimeContext: includeEveryKey(runtimeContext),
          integrations: withGlobalIntegrations(integration),
        },
      };
    },
  };
}
```

The key contracts:

- `generateOptions()` is synchronous, so load an optional peer with `requireOptionalPeer()`, not `await import()`.
- Integrations returned in `telemetry.integrations` replace the globally registered ones for that call. Pass your integration through `withGlobalIntegrations()` to keep the ones the application registered.
- The AI SDK only shows a runtime context key to integrations when `telemetry.includeRuntimeContext` names it.
- Add `run()` when the integration needs a scope around the whole call, as Langfuse does.
- `wrap()` must return a valid `LanguageModel`, and only `ai.fn` calls it. A plugin that relies on `wrap()` alone does not trace `ai.decide`.
- Declare the integration's packages as optional peers in `package.json`.

### Adding a new content part type

To add a content part type (e.g., `VideoPart`):

1. Add the type to `src/core/types.ts`:
   ```typescript
   export type VideoPart = {
     type: 'video';
     data: string | URL | BinaryData;
     mediaType: string;
   };
   export type ContentPart = TextPart | ImagePart | AudioPart | FilePart | VideoPart;
   ```

2. Add a case to `toSdkPart()` in `src/core/execute.ts` that maps the part to an AI SDK text or file part. The function's return type is `SdkTextPart | SdkFilePart`, so the compiler reports the missing case:
   ```typescript
   case 'video':
     return { type: 'file', data: part.data, mediaType: part.mediaType };
   ```

3. Add a helper to `src/content/parts.ts` and export it, with the type, from `src/index.ts`.

### Adding a new `ai.fn()` option

To add a new option to `FnConfig`:

1. Add the field to `FnConfig` in `src/core/types.ts`:
   ```typescript
   export type FnConfig<...> = {
     // ...existing fields
     seed?: number;  // new option
   };
   ```

2. Consume it in `src/core/fn.ts` inside `createFn()`:
   ```typescript
   const seed = config.seed;
   ```

3. Pass it where needed (e.g., to `execute()` or `withRetry()`).

4. If the option changes what the model returns for the same input, add it to the `params` passed to `buildCacheKey()` in `fn.ts`. `timeout` and `check` are not in the key.

5. If the option affects the public API shape, update the type exports in `src/index.ts` (they are already re-exported from `types.ts`).

### Adding a new CLI command

1. Create the command handler in `src/cli/`:
   ```typescript
   // src/cli/my-command.ts
   export function runMyCommand(args: string[]): void {
     // ...
   }
   ```

2. Add the case to `bin/funcai.ts`:
   ```typescript
   case 'my-command': {
     runMyCommand(args.slice(1));
     break;
   }
   ```

3. Update the `USAGE` string in `bin/funcai.ts`.

### Updating the model registry

Run `pnpm update:models` to refresh the OpenRouter model registry from the API. This regenerates `src/provider/openrouter/models.ts` with the latest model IDs, pricing, and capabilities. The CLI scaffold picker and `generate` command model validation both read from this registry.

The scheduled `Refresh Models` GitHub Actions workflow runs weekly, regenerates the registry, and opens or updates a maintenance PR with an explicit added/removed/updated model summary generated by `pnpm models:report`. For local workflow validation with `act`, this repo pins the full GitHub runner image in `.actrc`.

### Development workflow

```bash
pnpm dev              # Watch mode — rebuilds on file changes
pnpm test:watch       # Vitest watch mode for unit + integration
pnpm gate             # Full CI check before committing: lint + typecheck + build + test
pnpm test:e2e         # Run E2E tests (needs OPENROUTER_API_KEY)
```

The `gate` script is the pre-merge check. If `pnpm gate` passes, the change is safe to ship.
