import type {
  FinishReason,
  LanguageModel,
  ModelMessage,
  ProviderMetadata,
  FilePart as SdkFilePart,
  TextPart as SdkTextPart,
  TelemetryOptions,
  TimeoutConfiguration,
  ToolSet,
} from 'ai';
import { generateText, NoOutputGeneratedError, Output } from 'ai';
import type { z } from 'zod';
import { resolveAudioMediaType, resolveImageMediaType } from '@/content/parts';
import type { ContentPart, Message, ProviderOptions } from './types';

type ExecuteOptions<TSchema extends z.ZodType> = {
  model: LanguageModel;
  systemPrompt: string;
  userContent: string | ContentPart[];
  messages?: Message[];
  schema: TSchema;
  temperature?: number;
  maxTokens?: number;
  timeout?: TimeoutConfiguration<ToolSet>;
  abortSignal?: AbortSignal;
  providerOptions?: ProviderOptions;
  telemetry?: TelemetryOptions;
  runtimeContext?: Record<string, unknown>;
};

type ExecuteResult<T> = {
  output: T;
  usage: { inputTokens: number; outputTokens: number };
  providerMetadata?: ProviderMetadata;
};

/** Converts a funcai content part to the AI SDK's text or file part. */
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

/**
 * Converts our Message type to AI SDK's ModelMessage format.
 */
function toSdkMessage({ role, content }: Message): ModelMessage {
  return role === 'user'
    ? { role: 'user', content: toSdkContent(content) }
    : { role: 'assistant', content: toSdkContent(content) };
}

/** Reads the parsed output; when the SDK has none, rethrows with the finish reason attached. */
function readOutput<T>(result: {
  readonly output: unknown;
  finalStep: { finishReason: FinishReason };
}): T {
  try {
    return result.output as T;
  } catch (error) {
    if (!NoOutputGeneratedError.isInstance(error)) throw error;
    throw Object.assign(error, { finishReason: result.finalStep.finishReason });
  }
}

/**
 * Assembles the message chain and calls AI SDK's `generateText` with an object output.
 *
 * Message ordering:
 *   1. System prompt (injected via `instructions` param)
 *   2. messages chain (if provided)
 *   3. Final user message (from `input:` function)
 */
export async function execute<TSchema extends z.ZodType>(
  options: ExecuteOptions<TSchema>,
): Promise<ExecuteResult<z.output<TSchema>>> {
  const { model, systemPrompt, userContent, messages = [], schema } = options;

  const sdkMessages = [...messages, { role: 'user' as const, content: userContent }].map(
    toSdkMessage,
  );

  const result = await generateText({
    model,
    instructions: systemPrompt,
    messages: sdkMessages,
    output: Output.object({ schema }),
    temperature: options.temperature,
    maxOutputTokens: options.maxTokens,
    maxRetries: 0,
    timeout: options.timeout,
    abortSignal: options.abortSignal,
    ...(options.providerOptions && { providerOptions: options.providerOptions }),
    ...(options.telemetry && { telemetry: options.telemetry }),
    ...(options.runtimeContext && { runtimeContext: options.runtimeContext }),
  });

  return {
    output: readOutput<z.output<TSchema>>(result),
    usage: {
      inputTokens: result.usage.inputTokens ?? 0,
      outputTokens: result.usage.outputTokens ?? 0,
    },
    providerMetadata: result.finalStep.providerMetadata ?? undefined,
  };
}
