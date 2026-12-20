import { describe, expect, it } from 'vitest';
import { file, text } from '@/content/parts';
import { createAiFn } from '@/core/factory';
import { cloudflareAiGateway } from '@/provider/cloudflare';
import { openrouter } from '@/provider/openrouter';

// 280x280 PNG with one black rectangle, from Cloudflare's Jev documentation.
const RECTANGLE_PNG = Uint8Array.from(
  atob(
    'iVBORw0KGgoAAAANSUhEUgAAARgAAAEYAQAAAACv9dQhAAAATklEQVR42u3ZoQ3AMAADwU8X6f47RkpJigqKI52pD5l6rH5zxTAMwzAMwzBMVWtnfpr7rWzIMAzDMAzDMAzDMMzpZvgQGYZhGIZhGKaqB4heFTaRz7VhAAAAAElFTkSuQmCC',
  ),
  (char) => char.charCodeAt(0),
);

const ticket = 'Checkout has been failing for every customer for the last hour.';

const triageQuestions = {
  urgent: { type: 'boolean', instructions: 'Is this support request urgent?' },
  team: {
    type: 'choice',
    instructions: 'Which team should handle this request?',
    criteria: {
      billing: 'Payments, invoices, and refunds',
      technical: 'Outages, errors, and configuration',
      sales: 'Plans and upgrades',
    },
  },
  severity: {
    type: 'score',
    instructions: 'How severe is the customer impact?',
    criteria: ['No impact', 'Minor', 'Major', 'Critical'],
  },
} as const;

describe.skipIf(!process.env.OPENROUTER_API_KEY)('Decisions E2E: OpenRouter', () => {
  const ai = createAiFn({ provider: openrouter(), retries: 1 });

  it.each(['typesafe/jev-1.16', 'google/gemini-decision-2'] as const)(
    '%s answers boolean, choice and score questions',
    async (model) => {
      const triage = ai.decide({
        id: 'e2e-decide-triage',
        model,
        questions: triageQuestions,
        state: (message: string) => ({ message }),
      });

      const detailed = await triage.detailed(ticket);

      expect(detailed.output.urgent.probability).toBeGreaterThan(0.7);
      expect(detailed.output.team.choice).toBe('technical');
      expect(detailed.output.severity.score).toBeGreaterThan(1.5);
      expect(detailed.usage.inputTokens).toBeGreaterThan(0);
      expect(detailed.cost).toBeGreaterThan(0);
      expect(detailed.confidence.team).toBeGreaterThan(0);
    },
  );

  it('locates a shape in an image with a box question', async () => {
    const locate = ai.decide({
      id: 'e2e-decide-box',
      model: 'typesafe/jev-1.16',
      questions: {
        visible: { type: 'boolean', instructions: 'Is there a black rectangle in the image?' },
        where: { type: 'box', instructions: 'Where is the black rectangle?' },
      },
      state: (image: Uint8Array) => [text('Inspect the image.'), file(image, 'image/png')],
    });

    const { visible, where } = await locate(RECTANGLE_PNG);

    expect(visible.probability).toBeGreaterThan(0.7);
    expect(where.box.bottom).toBeGreaterThan(where.box.top);
    expect(where.box.right).toBeGreaterThan(where.box.left);
    for (const edge of Object.values(where.box)) {
      expect(edge).toBeGreaterThanOrEqual(0);
      expect(edge).toBeLessThanOrEqual(1);
    }
  });

  it('falls back to a model that answers box questions', async () => {
    const locate = ai.decide({
      model: 'google/gemini-decision-2',
      fallback: ['typesafe/jev-1.16'],
      questions: { where: { type: 'box', instructions: 'Where is the black rectangle?' } },
      state: (image: Uint8Array) => [text('Inspect the image.'), file(image, 'image/png')],
    });

    const detailed = await locate.detailed(RECTANGLE_PNG);

    expect(detailed.model).toBe('typesafe/jev-1.16');
    expect(detailed.output.where.box.right).toBeGreaterThan(detailed.output.where.box.left);
  });
});

const hasCloudflareCredentials =
  Boolean(process.env.CLOUDFLARE_ACCOUNT_ID) && Boolean(process.env.CLOUDFLARE_API_TOKEN);

describe.skipIf(!hasCloudflareCredentials)('Decisions E2E: Cloudflare Clef', () => {
  const ai = createAiFn({ provider: cloudflareAiGateway(), retries: 1 });

  it('answers questions about an image', async () => {
    const inspect = ai.decide({
      id: 'e2e-decide-clef',
      model: '@cf/cloudflare/clef-2',
      questions: {
        visible: { type: 'boolean', instructions: 'Is there a black rectangle in the image?' },
        shape: {
          type: 'choice',
          instructions: 'What shape is shown?',
          criteria: { rectangle: 'four straight sides', circle: 'round', none: 'no shape' },
        },
      },
      state: (image: Uint8Array) => [text('Inspect the image.'), file(image, 'image/png')],
    });

    const answers = await inspect(RECTANGLE_PNG);

    expect(answers.visible.probability).toBeGreaterThan(0.7);
    expect(answers.shape.choice).toBe('rectangle');
  });
});
