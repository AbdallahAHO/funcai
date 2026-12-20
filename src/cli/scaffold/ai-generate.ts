import type { AiContent, ScaffoldOptions } from './types';

export type AiGeneration = { content: AiContent } | { failure: string };

type CodedError = { code?: unknown; cause?: unknown } | null | undefined;

/** A missing optional package rejects the import itself, or sits on `cause` when a loader wraps it. */
const isMissingModule = (error: unknown): boolean =>
  [error as CodedError, (error as CodedError)?.cause as CodedError].some(
    (candidate) => candidate?.code === 'ERR_MODULE_NOT_FOUND',
  );

/**
 * Uses funcai itself to generate tailored content for a scaffold. On failure it
 * returns the reason, and the caller falls back to the static templates.
 */
export async function generateWithAi(opts: ScaffoldOptions): Promise<AiGeneration> {
  try {
    const { createAiFn } = await import('@/core/factory');
    const { openrouter } = await import('@/provider/openrouter');
    const { z } = await import('zod');

    const ai = createAiFn({ provider: openrouter(), retries: 1 });

    const generateContent = ai.fn({
      model: 'google/gemini-3.1-flash-lite-preview',
      system: `You design AI function configurations. Given a feature description and output fields,
generate a precise system prompt, realistic few-shot examples, and Zod type strings for each field.

Rules:
- System prompt should be concise but complete (max 200 words)
- Include a {{FEW_SHOTS}} placeholder in the system prompt where examples should go
- Few-shot examples must be realistic and diverse (2-4 examples)
- Field types should use valid Zod syntax (e.g., "z.string()", "z.enum(['a', 'b'])", "z.number().min(0).max(1)")
- Each example output must have all the specified fields`,
      schema: z.object({
        systemPrompt: z.string(),
        fewShots: z
          .array(
            z.object({
              input: z.string(),
              output: z.record(z.string(), z.unknown()),
            }),
          )
          .min(2)
          .max(4),
        fieldTypes: z.record(z.string(), z.string()),
      }),
      input: (data: ScaffoldOptions) =>
        `Feature: ${data.name}\nDescription: ${data.description}\nOutput fields: ${data.fields.join(', ')}`,
    });

    return { content: await generateContent(opts) };
  } catch (error) {
    return {
      failure: isMissingModule(error)
        ? 'AI generation needs @openrouter/ai-sdk-provider (pnpm add @openrouter/ai-sdk-provider)'
        : 'AI generation failed',
    };
  }
}
