import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { defineSuite, type EvalCase } from '../../../evals/core/define';
import { modelPairs } from '../../../evals/core/run';
import { contentHash, itemId, planItems, type RemoteItem } from '../../../evals/core/sync';

type Case = EvalCase<{ text: string }, { label: string }>;

const greeting: Case = {
  id: 'greeting',
  tier: 1,
  input: { text: 'hello' },
  expected: { label: 'greeting' },
  tags: ['english'],
  why: 'plain',
};

const suiteWith = (cases: Case[], roles: ('workhorse' | 'decision')[] = ['workhorse']) =>
  defineSuite<{ text: string }, { label: string }, { label: string }>({
    id: 'fn/test',
    description: 'test',
    roles,
    inputSchema: z.object({ text: z.string() }),
    expectedSchema: z.object({ label: z.string() }),
    cases,
    task: () => async () => ({ output: { label: '' }, attempts: 1, latencyMs: 0, costUsd: 0 }),
    check: () => ({}),
  });

const asRemote = (entry: Case, overrides: Partial<RemoteItem> = {}): RemoteItem => ({
  id: itemId(suiteWith([]), entry.id),
  status: 'ACTIVE',
  input: entry.input,
  expectedOutput: entry.expected,
  metadata: { tier: entry.tier, tags: entry.tags, why: entry.why, hash: contentHash(entry) },
  ...overrides,
});

describe('planItems', () => {
  it('creates a case Langfuse does not have', () => {
    expect(planItems(suiteWith([greeting]), [])).toEqual([
      { id: 'fn-test--greeting', action: 'create' },
    ]);
  });

  it('leaves an item alone when its content matches, whatever the key order', () => {
    const reordered = asRemote(greeting, {
      metadata: { why: greeting.why, tags: greeting.tags, tier: greeting.tier },
    });

    expect(planItems(suiteWith([greeting]), [reordered])).toEqual([
      { id: 'fn-test--greeting', action: 'unchanged' },
    ]);
  });

  it('updates an item edited by hand in Langfuse even when its stored hash still matches', () => {
    const edited = asRemote(greeting, { expectedOutput: { label: 'question' } });

    expect(planItems(suiteWith([greeting]), [edited])).toEqual([
      { id: 'fn-test--greeting', action: 'update' },
    ]);
  });

  it('archives an active item whose case left the code and ignores one already archived', () => {
    const removed = asRemote({ ...greeting, id: 'removed' });
    const archived = asRemote({ ...greeting, id: 'old' }, { status: 'ARCHIVED' });

    expect(planItems(suiteWith([]), [removed, archived])).toEqual([
      { id: 'fn-test--removed', action: 'archive' },
    ]);
  });

  it('brings back an archived item whose case returned', () => {
    const archived = asRemote(greeting, { status: 'ARCHIVED' });

    expect(planItems(suiteWith([greeting]), [archived])).toEqual([
      { id: 'fn-test--greeting', action: 'update' },
    ]);
  });
});

describe('modelPairs', () => {
  const defaults = { workhorse: 'w-default', decision: 'd-default' };
  const candidates = { workhorse: ['w-default', 'w-new'], decision: ['d-default', 'd-new'] };

  it('varies only the role a suite ranks', () => {
    expect(modelPairs(suiteWith([], ['decision']), candidates, defaults)).toEqual([
      { workhorse: 'w-default', decision: 'd-default' },
      { workhorse: 'w-default', decision: 'd-new' },
    ]);
  });

  it('runs the shared default pair once when a suite ranks both roles', () => {
    const pairs = modelPairs(suiteWith([], ['workhorse', 'decision']), candidates, defaults);

    expect(pairs).toEqual([
      { workhorse: 'w-default', decision: 'd-default' },
      { workhorse: 'w-new', decision: 'd-default' },
      { workhorse: 'w-default', decision: 'd-new' },
    ]);
  });
});
