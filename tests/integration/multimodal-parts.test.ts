import { afterEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import type { ContentPart, Message } from '@/index';
import { audio, createAiFn, FuncaiError, image, text } from '@/index';
import { jsonReply, modelThat } from './mock-v4';

const schema = z.object({ summary: z.string() });

const oggBytes = new Uint8Array([0x4f, 0x67, 0x67, 0x53, 0x00, 0x02, 0x00, 0x00, 0x00, 0x00, 0x00]);
const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00]);
const unknownBytes = new Uint8Array([0x01, 0x02, 0x03, 0x04, 0x05, 0x06, 0x07, 0x08]);

type SentPart = { type: string; mediaType?: string; data?: { type: string } };
type SentMessage = { role: string; content: SentPart[] };

/** Runs a function whose input and message chain are given, and returns the prompt the model saw. */
const promptSentFor = async (content: ContentPart[], messages: Message[] = []) => {
  const doGenerate = vi.fn().mockResolvedValue(jsonReply({ summary: 'ok' }));
  const ai = createAiFn({ provider: { model: () => modelThat(doGenerate) }, retries: 0 });
  const summarize = ai.fn({
    model: 'test-model',
    system: 'Summarize.',
    schema,
    messages,
    input: () => content,
  });

  await summarize(undefined);

  return doGenerate.mock.calls[0][0].prompt as SentMessage[];
};

describe('multimodal-parts: audio', () => {
  it('sends audio bytes as a file part with the media type read from the bytes', async () => {
    const prompt = await promptSentFor([text('Transcribe this call.'), audio(oggBytes)]);

    expect(prompt.at(-1)?.content).toContainEqual(
      expect.objectContaining({ type: 'file', mediaType: 'audio/ogg' }),
    );
  });

  it('sends an audio URL as a file part with the media type read from its extension', async () => {
    const prompt = await promptSentFor([audio('https://example.com/calls/ticket-8f3.mp3')]);

    expect(prompt.at(-1)?.content).toContainEqual(
      expect.objectContaining({
        type: 'file',
        mediaType: 'audio/mpeg',
        data: expect.objectContaining({ type: 'url' }),
      }),
    );
  });

  it('uses the media type the caller passed', async () => {
    const prompt = await promptSentFor([audio(unknownBytes, 'audio/aac')]);

    expect(prompt.at(-1)?.content).toContainEqual(
      expect.objectContaining({ type: 'file', mediaType: 'audio/aac' }),
    );
  });

  it('asks for a media type when it cannot tell which audio format it is', async () => {
    const doGenerate = vi.fn().mockResolvedValue(jsonReply({ summary: 'ok' }));
    const ai = createAiFn({ provider: { model: () => modelThat(doGenerate) }, retries: 2 });
    const summarize = ai.fn({
      model: 'test-model',
      system: 'Summarize.',
      schema,
      fallback: ['fallback-model'],
      input: () => [audio(unknownBytes)],
    });

    const error: FuncaiError = await summarize(undefined).then(
      () => expect.unreachable('should have thrown'),
      (reason) => reason,
    );

    expect(error).toBeInstanceOf(FuncaiError);
    expect(error.code).toBe('FUNCAI_INVALID_CONTENT');
    expect(error.message).toContain('media type');
    expect(doGenerate).not.toHaveBeenCalled();
  });
});

describe('multimodal-parts: images', () => {
  afterEach(() => {
    globalThis.AI_SDK_LOG_WARNINGS = undefined;
  });

  it('sends an image part without tripping the SDK deprecation warning', async () => {
    const logWarnings = vi.fn();
    globalThis.AI_SDK_LOG_WARNINGS = logWarnings;

    const prompt = await promptSentFor([text('Describe this photo.'), image(pngBytes)]);

    expect(prompt.at(-1)?.content).toContainEqual(
      expect.objectContaining({ type: 'file', mediaType: 'image/png' }),
    );
    expect(logWarnings).not.toHaveBeenCalled();
  });

  it('sends an image inside an assistant message', async () => {
    const prompt = await promptSentFor(
      [text('Is this the same product?')],
      [
        { role: 'user', content: 'Show me the reference photo.' },
        { role: 'assistant', content: [text('Here it is.'), image(pngBytes)] },
      ],
    );

    // The SDK reads the image subtype from the bytes in user messages only.
    const assistantMessage = prompt.find((message) => message.role === 'assistant');
    expect(assistantMessage?.content).toContainEqual(
      expect.objectContaining({ type: 'file', mediaType: expect.stringMatching(/^image/) }),
    );
  });

  it('sends audio inside an assistant message', async () => {
    const prompt = await promptSentFor(
      [text('What was said?')],
      [{ role: 'assistant', content: [audio(oggBytes)] }],
    );

    const assistantMessage = prompt.find((message) => message.role === 'assistant');
    expect(assistantMessage?.content).toContainEqual(
      expect.objectContaining({ type: 'file', mediaType: 'audio/ogg' }),
    );
  });
});
