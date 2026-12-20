import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { type ContentPart, createAiFn, image, text } from '@/index';
import { openrouter } from '@/provider/openrouter';

const pngBytes = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00]);

/** Sends content through the real OpenRouter SDK and returns the user content it put on the wire. */
const wireContentFor = async (content: ContentPart[]) => {
  const fetch = vi.fn(
    async (_input: RequestInfo | URL, _init?: RequestInit) =>
      new Response(
        JSON.stringify({
          id: 'gen-1',
          object: 'chat.completion',
          created: 0,
          model: 'google/gemini-3.5-flash',
          choices: [
            {
              index: 0,
              message: { role: 'assistant', content: '{"summary":"ok"}' },
              finish_reason: 'stop',
            },
          ],
          usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
        }),
        { status: 200, headers: { 'content-type': 'application/json' } },
      ),
  );
  const ai = createAiFn({
    provider: openrouter({ apiKey: 'sk-test', fetch: fetch as unknown as typeof globalThis.fetch }),
    retries: 0,
  });
  const describeImage = ai.fn({
    model: 'google/gemini-3.5-flash',
    system: 'Describe.',
    schema: z.object({ summary: z.string() }),
    input: () => content,
  });

  await describeImage(undefined);

  const body = JSON.parse(String(fetch.mock.calls[0]?.[1]?.body));
  return body.messages.at(-1).content as Array<Record<string, unknown>>;
};

describe('multimodal-wire: images reach OpenRouter as images', () => {
  it('sends an image URL as an image_url part, not as a document', async () => {
    const url = 'https://example.com/photos/recipe.jpg';

    const content = await wireContentFor([text('Describe this photo.'), image(url)]);

    expect(content[1]).toEqual({ type: 'image_url', image_url: { url } });
  });

  it('sends a URL object the same way', async () => {
    const url = new URL('https://example.com/photos/scan.png?size=large');

    const content = await wireContentFor([text('Describe this scan.'), image(url)]);

    expect(content[1]).toEqual({ type: 'image_url', image_url: { url: url.toString() } });
  });

  it('sends image bytes as a data URL with the sniffed image type', async () => {
    const content = await wireContentFor([text('Describe this photo.'), image(pngBytes)]);

    expect(content[1]).toEqual({
      type: 'image_url',
      image_url: { url: expect.stringMatching(/^data:image\/png;base64,/) },
    });
  });

  it('keeps the type of an image passed as a data URL', async () => {
    const dataUrl = 'data:image/webp;base64,UklGRg==';

    const content = await wireContentFor([text('Describe this photo.'), image(dataUrl)]);

    expect(content[1]).toEqual({ type: 'image_url', image_url: { url: dataUrl } });
  });
});
