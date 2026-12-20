/**
 * 20 — Decisions on images: yes/no checks, choices and `box` locations.
 *
 * State can mix text, JSON and images. A `box` question returns where something
 * is, as edges from 0 to 1 measured from the image's top-left corner. Jev
 * answers `box` questions; Google's decision model and Cloudflare's Clef read
 * images but answer `boolean`, `choice` and `score` only.
 *
 * Run: set OPENROUTER_API_KEY in your shell or CI, then `pnpm decide:box`.
 */
import { createAiFn, file, text } from 'funcai';
import { openrouter } from 'funcai/providers/openrouter';

const ai = createAiFn({ provider: openrouter() });

// 200-year-old pound cake recipe — handwritten by Nelle Tilford Noland, Truman Library / NARA
const RECIPE_IMAGE =
  'https://upload.wikimedia.org/wikipedia/commons/thumb/6/64/200_Year_Old_Pound_Cake_Recipe_-_DPLA_-_91d61ff625fdea7abb64e327b2bd7354_%28page_1%29.jpg/960px-200_Year_Old_Pound_Cake_Recipe_-_DPLA_-_91d61ff625fdea7abb64e327b2bd7354_%28page_1%29.jpg';

const inspectScan = ai.decide({
  id: 'inspect-scan',
  model: 'typesafe/jev-1.14',
  questions: {
    handwritten: { type: 'boolean', instructions: 'Is the document handwritten?' },
    kind: {
      type: 'choice',
      instructions: 'What kind of document is this?',
      criteria: {
        recipe: 'Ingredients and cooking steps',
        letter: 'A personal letter',
        form: 'A printed form',
      },
    },
    title: { type: 'box', instructions: 'Where is the title of the document?' },
  },
  // Decision models take embedded images, so pass bytes with their media type.
  state: (scan: Uint8Array) => [text('A scanned page from an archive.'), file(scan, 'image/jpeg')],
});

const scan = new Uint8Array(await (await fetch(RECIPE_IMAGE)).arrayBuffer());
const answers = await inspectScan(scan);

console.log('Handwritten:', answers.handwritten.probability);
console.log('Kind:', answers.kind.choice);
console.log('Title box:', answers.title.box);
// { top: 0.04, bottom: 0.12, left: 0.2, right: 0.8 } — crop with these edges times the image size
