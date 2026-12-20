import type { LanguageModel, ModelMessage, ProviderMetadata, TelemetryOptions } from 'ai';
import { generateText, Output } from 'ai';
import type { z } from 'zod';
import type { ContentPart, Message } from './types';

type ExecuteOptions<TSchema extends z.ZodType> = {
  model: LanguageModel;
  systemPrompt: string;
  userContent: string | ContentPart[];
  messages?: Message[];
  schema: TSchema;
  temperature?: number;
  maxTokens?: number;
  providerOptions?: Record<string, Record<string, unknown>>;
  telemetry?: TelemetryOptions;
  runtimeContext?: Record<string, unknown>;
};

type ExecuteResult<T> = {
  output: T;
  usage: { inputTokens: number; outputTokens: number };
  providerMetadata?: ProviderMetadata;
};

/**
 * Converts our Message type to AI SDK's ModelMessage format.
 */
function toSdkMessage(msg: {
  role: 'user' | 'assistant';
  content: string | ContentPart[];
}): ModelMessage {
  if (msg.role === 'user') {
    return { role: 'user', content: msg.content } as ModelMessage;
  }
  return { role: 'assistant', content: msg.content } as ModelMessage;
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
  const {
    model,
    systemPrompt,
    userContent,
    messages = [],
    schema,
    temperature,
    maxTokens,
  } = options;

  // Build the messages array for AI SDK
  const sdkMessages: ModelMessage[] = [];

  // Add message chain
  for (const msg of messages) {
    sdkMessages.push(toSdkMessage(msg));
  }

  // Add final user message
  sdkMessages.push(toSdkMessage({ role: 'user', content: userContent }));

  const result = await generateText({
    model,
    instructions: systemPrompt,
    messages: sdkMessages,
    output: Output.object({ schema }),
    temperature,
    maxOutputTokens: maxTokens,
    maxRetries: 0,
    ...(options.providerOptions && { providerOptions: options.providerOptions as never }),
    ...(options.telemetry && { telemetry: options.telemetry }),
    ...(options.runtimeContext && { runtimeContext: options.runtimeContext }),
  });

  return {
    output: result.output as z.output<TSchema>,
    usage: {
      inputTokens: result.usage.inputTokens ?? 0,
      outputTokens: result.usage.outputTokens ?? 0,
    },
    providerMetadata: result.finalStep.providerMetadata ?? undefined,
  };
}
