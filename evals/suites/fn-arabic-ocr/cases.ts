import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { EvalCase } from '../../core/define';
import { documents, type OcrFields, printedLines } from './documents';

/** The image is named, not inlined; its hash makes a re-rendered fixture count as a changed case. */
export type OcrInput = { fixture: string; sha256: string };

export type OcrLabel = OcrFields & { lines: string[] };

export const readFixture = (name: string): Buffer =>
  readFileSync(fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url)));

export const cases: EvalCase<OcrInput, OcrLabel>[] = documents.map((document) => {
  const fixture = `${document.id}.png`;
  return {
    id: document.id,
    tier: document.tier,
    tags: document.tags,
    why: document.why,
    input: { fixture, sha256: createHash('sha256').update(readFixture(fixture)).digest('hex') },
    expected: { ...document.fields, lines: printedLines(document) },
  };
});
