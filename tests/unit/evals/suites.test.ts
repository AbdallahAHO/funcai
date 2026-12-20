import { describe, expect, it } from 'vitest';
import { suites } from '../../../evals/suites';
import { cases as drafts } from '../../../evals/suites/chain-route-and-draft/cases';
import { cases as invoices } from '../../../evals/suites/fn-invoice-extraction/cases';

describe.each(suites)('$id', (suite) => {
  it('gives every case a unique kebab-case id', () => {
    const ids = suite.cases.map((entry) => entry.id);

    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  it('holds only cases that fit its input and expected schemas', () => {
    for (const entry of suite.cases) {
      expect(() => suite.inputSchema.parse(entry.input), entry.id).not.toThrow();
      expect(() => suite.expectedSchema.parse(entry.expected), entry.id).not.toThrow();
    }
  });

  it('says why each case exists', () => {
    for (const entry of suite.cases) expect(entry.why.length, entry.id).toBeGreaterThan(10);
  });
});

describe('fn/invoice-extraction labels', () => {
  it.each(invoices)('$id: net plus tax equals the total', ({ expected }) => {
    expect(expected.net + expected.tax).toBeCloseTo(expected.total, 2);
  });

  it.each(invoices)(
    '$id: dates are calendar dates and the due date is not before the issue date',
    ({ expected }) => {
      expect(new Date(expected.issuedOn).toISOString().slice(0, 10)).toBe(expected.issuedOn);
      if (expected.dueOn === null) return;
      expect(new Date(expected.dueOn).toISOString().slice(0, 10)).toBe(expected.dueOn);
      expect(expected.dueOn >= expected.issuedOn).toBe(true);
    },
  );
});

describe('chain/route-and-draft labels', () => {
  it.each(drafts)('$id: every pattern compiles', ({ expected }) => {
    for (const pattern of [...expected.mustMention, ...expected.mustAvoid]) {
      expect(() => new RegExp(pattern, 'i')).not.toThrow();
    }
  });

  it('does not read a refusal as a promised refund', () => {
    const [promise] = drafts.find((entry) => entry.id === 'refund-out-of-window')?.expected
      .mustAvoid ?? [''];
    const promises = new RegExp(promise ?? '', 'i');

    expect(promises.test('We will not be able to refund this charge.')).toBe(false);
    expect(promises.test("We'll refund the add-on today.")).toBe(true);
    expect(promises.test('Your refund has been issued.')).toBe(true);
  });

  it('tells a request for the error text from an acknowledgement of it', () => {
    const [asks] = drafts.find((entry) => entry.id === 'error-details-given')?.expected
      .mustAvoid ?? [''];
    const asksForError = new RegExp(asks ?? '', 'i');

    expect(
      asksForError.test("Since you've already provided the exact error text, we are on it."),
    ).toBe(false);
    expect(asksForError.test('Could you send us the exact error text?')).toBe(true);
    expect(asksForError.test('What was the error you saw?')).toBe(true);
  });
});
