import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { defineSuite } from '../../../evals/core/define';
import {
  charRecall,
  failureModeOf,
  type RunOutcome,
  sameText,
  scoreItem,
  summarize,
  wordRecall,
} from '../../../evals/core/scoring';

type Answer = { label: string; probability: number };

const suite = defineSuite<string, { label: string; positive: boolean }, Answer>({
  id: 'fn/test',
  description: 'test',
  roles: ['workhorse'],
  inputSchema: z.string(),
  expectedSchema: z.object({ label: z.string(), positive: z.boolean() }),
  cases: [],
  task: () => async () => ({
    output: { label: '', probability: 0 },
    attempts: 1,
    latencyMs: 0,
    costUsd: 0,
  }),
  check: (output, expected) => ({
    label: output.label === expected.label,
    short: output.label.length < 10,
  }),
  forecasts: (output, expected) => [
    { probability: output.probability, outcome: expected.positive },
  ],
});

const answered = (label: string, probability = 1, latencyMs = 100): RunOutcome => ({
  ok: true,
  output: { label, probability },
  attempts: 1,
  latencyMs,
  costUsd: 0.001,
});

const expected = { label: 'refund', positive: true };

describe('scoreItem', () => {
  it('scores a case every repeat answers correctly', () => {
    const score = scoreItem(suite, [answered('refund'), answered('refund')], expected);

    expect(score).toMatchObject({
      correct: 1,
      fieldAccuracy: 1,
      firstTryValid: 1,
      consistent: true,
      failedChecks: [],
      brier: 0,
    });
    expect(score.failureMode).toBeUndefined();
  });

  it('reports the share of repeats that passed and names the failed check', () => {
    const score = scoreItem(
      suite,
      [answered('refund'), answered('upgrade'), answered('refund')],
      expected,
    );

    expect(score.correct).toBeCloseTo(2 / 3);
    expect(score.fieldAccuracy).toBeCloseTo(5 / 6);
    expect(score.consistent).toBe(false);
    expect(score.failedChecks).toEqual(['label']);
    expect(score.failureMode).toBe('wrong_value');
  });

  it('counts a call that returned nothing as wrong and not valid on the first try', () => {
    const score = scoreItem(
      suite,
      [answered('refund'), { ok: false, error: 'No output generated.', latencyMs: 40 }],
      expected,
    );

    expect(score.correct).toBe(0.5);
    expect(score.firstTryValid).toBe(0.5);
    expect(score.failureMode).toBe('no_output');
  });

  it('measures calibration as the squared distance from what was true', () => {
    const score = scoreItem(suite, [answered('refund', 0.5)], expected);

    expect(score.brier).toBeCloseTo(0.25);
  });

  it('leaves latency and cost out when no repeat succeeded', () => {
    const score = scoreItem(suite, [{ ok: false, error: 'HTTP 402', latencyMs: 10 }], expected);

    expect(score.latencyMs).toBeUndefined();
    expect(score.costUsd).toBeUndefined();
    expect(score.failureMode).toBe('provider_error');
  });
});

describe('failureModeOf', () => {
  it.each([
    ['No output generated.', 'no_output'],
    ['No object generated: response did not match schema.', 'schema_invalid'],
    ['This request requires at least $0.50 in balance', 'provider_error'],
  ])('reads %s as %s', (error, mode) => {
    expect(failureModeOf(error)).toBe(mode);
  });
});

describe('summarize', () => {
  it('rolls cases up per tier and prices a correct answer', () => {
    const right = scoreItem(suite, [answered('refund')], expected);
    const wrong = scoreItem(suite, [answered('upgrade')], expected);

    const summary = summarize([
      { tier: 1, score: right },
      { tier: 2, score: right },
      { tier: 2, score: wrong },
    ]);

    expect(summary.items).toBe(3);
    expect(summary.passRate).toBeCloseTo(2 / 3);
    expect(summary.passRateByTier).toEqual({ 1: 1, 2: 0.5 });
    expect(summary.costUsd).toBeCloseTo(0.003);
    expect(summary.costPerCorrectUsd).toBeCloseTo(0.0015);
  });

  it('gives no cost per correct answer when nothing was correct', () => {
    const wrong = scoreItem(suite, [answered('upgrade')], expected);

    expect(summarize([{ tier: 1, score: wrong }]).costPerCorrectUsd).toBeUndefined();
  });
});

describe('sameText', () => {
  it.each([
    ['  Calder  &  Wren LTD ', 'Calder & Wren Ltd'],
    ['شَرِكَة البيان', 'شركة البيان'],
    ['إدارة الأعمال', 'اداره الاعمال'],
    ['مستشفى', 'مستشفي'],
    ['٢٠٢٦/٤١٨', '2026/418'],
    ['شـــركة', 'شركة'],
  ])('reads %s as %s', (actual, expected) => {
    expect(sameText(actual, expected)).toBe(true);
  });

  it('keeps apart Arabic words that differ by a dot', () => {
    expect(sameText('شركة البنان', 'شركة البيان')).toBe(false);
    expect(sameText('الفجر', 'الفخر')).toBe(false);
  });
});

const ARABIC = /[\u0621-\u064A]/;
const DIGIT_OR_LATIN = /[0-9a-z]/;

describe('wordRecall', () => {
  it('ignores word order, punctuation and anything not in the script', () => {
    expect(wordRecall('٠٠٧٣٢ :رقم السند', 'رقم السند 00732', ARABIC)).toBe(1);
    expect(wordRecall('2026-7703 رقم الفاتورة', 'رقم الفاتورة: 2026-7703', ARABIC)).toBe(1);
  });

  it('does not count extra text against the reader', () => {
    expect(wordRecall('فاتورة ضريبية مدفوع', 'فاتورة ضريبية', ARABIC)).toBe(1);
  });

  it('counts a word misread by one dot as missing', () => {
    expect(wordRecall('مؤسسة الفجر للتجارة', 'مؤسسة الفخر للتجارة', ARABIC)).toBeCloseTo(2 / 3);
  });

  it('counts a repeated word only as often as it was printed', () => {
    expect(wordRecall('فاتورة', 'فاتورة فاتورة', ARABIC)).toBe(0.5);
  });
});

describe('charRecall', () => {
  it('ignores how digits are grouped, ordered and written', () => {
    expect(charRecall('هاتف: 966114650198+', 'هاتف: +966 11 465 0198', DIGIT_OR_LATIN)).toBe(1);
    expect(charRecall('المجموع ٢,٤٠٠,٠٠', 'المجموع ٢٬٤٠٠٫٠٠', DIGIT_OR_LATIN)).toBe(1);
  });

  it('counts digits that were not read', () => {
    expect(charRecall('رقم 4012', 'رقم 40127', DIGIT_OR_LATIN)).toBeCloseTo(4 / 5);
  });
});
