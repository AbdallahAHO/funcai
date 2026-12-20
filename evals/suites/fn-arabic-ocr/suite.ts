import { z } from 'zod';
import { defineSuite } from '../../core/define';
import { charRecall, near, sameText, wordRecall } from '../../core/scoring';
import { cases, type OcrInput, type OcrLabel, readFixture } from './cases';

/** The transcription has to hold at least this share of what is printed, in any order. */
const MIN_RECALL = 0.9;
const ARABIC_LETTER = /[\u0621-\u064A]/;
const DIGIT_OR_LATIN = /[0-9a-z]/;

const fieldsSchema = z.object({
  number: z.string().describe('Document number as printed, with Western digits'),
  party: z.string().describe('The customer or payer named on the document, in Arabic as printed'),
  issuedOn: z.string().describe('Gregorian date as YYYY-MM-DD'),
  currency: z.string().describe('ISO 4217 code'),
  total: z.number().describe('Total amount'),
  iban: z.string().nullable().describe('IBAN without spaces; null when none is printed'),
  phone: z
    .string()
    .nullable()
    .describe('Phone number as + and digits only; null when none is printed'),
  lines: z.array(z.string()).describe('Every printed line from top to bottom, as printed'),
});

const digitsOnly = (value: string | null): string | null => value?.replace(/\D/g, '') ?? null;
const compact = (value: string | null): string | null =>
  value?.replace(/\s/g, '').toUpperCase() ?? null;

export const arabicOcr = defineSuite<OcrInput, OcrLabel, OcrLabel>({
  id: 'fn/arabic-ocr',
  description:
    'Arabic invoices and receipts as images, rendered from records: fields and a full transcription.',
  roles: ['workhorse'],
  inputSchema: z.looseObject({ fixture: z.string(), sha256: z.string() }),
  expectedSchema: fieldsSchema,
  cases,
  media: (input) => ({
    field: 'image',
    bytes: readFixture(input.fixture),
    contentType: 'image/png',
  }),
  task: (ai, models) => {
    const read = ai.fn({
      id: 'eval-arabic-ocr',
      model: models.workhorse,
      temperature: 0,
      maxTokens: 2000,
      system: [
        'Read the Arabic document in the image.',
        'Transcribe every printed line, then extract the fields. Use only what is printed.',
      ].join('\n'),
      schema: fieldsSchema,
      input: (document: OcrInput) => [
        { type: 'text' as const, text: 'Read this document:' },
        // A file part states its media type; an image part given bytes is sent as a bare `image`.
        {
          type: 'file' as const,
          data: new Uint8Array(readFixture(document.fixture)),
          mediaType: 'image/png',
        },
      ],
    });

    return async (input, call) => {
      const detailed = await read.detailed(input, call);
      return {
        output: detailed.output,
        attempts: detailed.attempts,
        latencyMs: Math.round(detailed.latencyMs),
        costUsd: detailed.cost ?? 0,
      };
    };
  },
  check: (output, expected) => ({
    number: sameText(output.number, expected.number),
    party: sameText(output.party, expected.party),
    issuedOn: output.issuedOn === expected.issuedOn,
    currency: output.currency.toUpperCase() === expected.currency,
    total: near(output.total, expected.total),
    iban: compact(output.iban) === expected.iban,
    phone: digitsOnly(output.phone) === digitsOnly(expected.phone),
    arabicText:
      wordRecall(output.lines.join(' '), expected.lines.join(' '), ARABIC_LETTER) >= MIN_RECALL,
    digitsAndLatin:
      charRecall(output.lines.join(' '), expected.lines.join(' '), DIGIT_OR_LATIN) >= MIN_RECALL,
  }),
});
