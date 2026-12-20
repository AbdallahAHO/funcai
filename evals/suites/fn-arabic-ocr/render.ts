// Renders each record in documents.ts to fixtures/<id>.png with headless Chrome.
// Run: pnpm exec tsx evals/suites/fn-arabic-ocr/render.ts   (CHROME_PATH overrides the binary)
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { documents, type OcrDocument } from './documents';

const CHROME =
  process.env.CHROME_PATH ?? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const WIDTH = 860;
const HEIGHT = 760;

/** A value with no Arabic letter is set left to right, so digit groups keep their order. */
const direction = (value: string): 'ltr' | 'auto' =>
  /[\u0621-\u064A]/.test(value) ? 'auto' : 'ltr';

const escapeHtml = (text: string): string =>
  text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const GRAIN =
  "url(\"data:image/svg+xml;utf8,<svg xmlns='http://www.w3.org/2000/svg' width='300' height='300'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='2'/><feColorMatrix values='0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 0.32 0'/></filter><rect width='300' height='300' filter='url(%23n)'/></svg>\")";

const toHtml = ({ style, title, rows, footer }: OcrDocument): string => `<!doctype html>
<html dir="rtl" lang="ar"><head><meta charset="utf-8"><style>
  body { margin: 0; background: #6f6a63; }
  .page {
    position: relative; box-sizing: border-box; width: 720px; margin: 46px auto; padding: 40px 48px;
    background: ${style.paper}; color: #1b1b1b; font-family: '${style.font}'; font-size: ${style.fontSize}px; word-spacing: 0.25em;
    transform: rotate(${style.rotate ?? 0}deg); filter: blur(${style.blur ?? 0}px);
    box-shadow: 0 6px 22px rgba(0, 0, 0, 0.45);
  }
  h1 { margin: 0 0 22px; text-align: center; font-size: 1.5em; font-weight: 700; }
  .row { display: flex; justify-content: space-between; gap: 24px; padding: 9px 0; border-bottom: 1px dotted #8a8a8a; }
  .footer { margin-top: 22px; font-size: 0.82em; line-height: 1.8; }
  .grain { position: absolute; inset: 0; background-image: ${GRAIN}; mix-blend-mode: multiply; }
  .stamp {
    position: absolute; left: 96px; top: 236px; width: 150px; height: 150px; border-radius: 50%;
    border: 6px double rgba(170, 30, 40, 0.6); color: rgba(170, 30, 40, 0.6); transform: rotate(-17deg);
    display: flex; align-items: center; justify-content: center; font-size: 34px; font-weight: 700;
  }
</style></head><body><div class="page">
  <h1>${escapeHtml(title)}</h1>
  ${rows
    .map(
      ([label, value]) =>
        `<div class="row"><span>${escapeHtml(label)}</span><bdi dir="${direction(value)}">${escapeHtml(value)}</bdi></div>`,
    )
    .join('\n  ')}
  <div class="footer">${footer
    .map(
      ([label, value]) =>
        `<div>${escapeHtml(label)}: <bdi dir="ltr">${escapeHtml(value)}</bdi></div>`,
    )
    .join('')}</div>
  ${style.stamp ? `<div class="stamp">${escapeHtml(style.stamp)}</div>` : ''}
  ${style.noise ? '<div class="grain"></div>' : ''}
</div></body></html>`;

const fixtures = fileURLToPath(new URL('./fixtures/', import.meta.url));
const workdir = mkdtempSync(join(tmpdir(), 'funcai-ocr-'));

for (const document of documents) {
  const page = join(workdir, `${document.id}.html`);
  writeFileSync(page, toHtml(document));
  execFileSync(
    CHROME,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      `--force-device-scale-factor=${document.style.scale ?? 1}`,
      `--window-size=${WIDTH},${HEIGHT}`,
      `--screenshot=${join(fixtures, `${document.id}.png`)}`,
      `file://${page}`,
    ],
    { stdio: 'ignore' },
  );
  console.log(`rendered ${document.id}`);
}
