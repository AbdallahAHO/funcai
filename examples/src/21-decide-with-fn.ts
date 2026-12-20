/**
 * 21 — Chaining decisions and functions.
 *
 * A decision is cheap and returns probabilities; a function writes. Chain them
 * both ways:
 *   1. Before a function: a decision picks which function runs.
 *   2. After a function: `check` lets a decision accept or reject the output.
 *      A rejected output counts as a failed attempt, so retries and fallback
 *      models apply.
 *
 * Run: set OPENROUTER_API_KEY in your shell or CI, then `pnpm decide:chain`.
 */
import { createAiFn } from 'funcai';
import { openrouter } from 'funcai/providers/openrouter';
import { z } from 'zod';

const ai = createAiFn({ provider: openrouter() });

type Ticket = { subject: string; body: string };

// ---------------------------------------------------------------------------
// 1. Decide, then run the matching function
// ---------------------------------------------------------------------------

const pickTeam = ai.decide({
  id: 'pick-team',
  model: 'typesafe/jev-1.14',
  questions: {
    team: {
      type: 'choice',
      instructions: 'Which team should answer this ticket?',
      criteria: { billing: 'Payments, invoices and refunds', technical: 'Outages and errors' },
    },
  },
  state: (ticket: Ticket) => ticket,
  transform: (answers) => answers.team.choice,
});

const replySchema = z.object({ reply: z.string(), nextStep: z.string() });
const draftFor = (team: string, policy: string) =>
  ai.fn({
    id: `draft-${team}-reply`,
    model: 'google/gemini-3.1-flash-lite-preview',
    system: `You answer ${team} support tickets. ${policy} Reply in three sentences at most.`,
    schema: replySchema,
    input: (ticket: Ticket) => `${ticket.subject}\n\n${ticket.body}`,
  });

const drafts = {
  billing: draftFor('billing', 'Refunds are possible within 30 days of the charge.'),
  technical: draftFor('technical', 'Ask for the exact error text and the time it happened.'),
};

const ticket: Ticket = {
  subject: 'Charged twice',
  body: 'My card shows two charges for the March invoice. Please refund one of them.',
};

// One sessionId ties the decision and the draft together in your traces.
const session = { sessionId: 'ticket-4821' };
const team = await pickTeam(ticket, session);
const draft = await drafts[team](ticket, session);
console.log(`Routed to ${team}:`, draft);

// ---------------------------------------------------------------------------
// 2. Run a function, then let a decision judge its output
// ---------------------------------------------------------------------------

const judgeSummary = ai.decide({
  id: 'judge-summary',
  model: 'typesafe/jev-1.14',
  questions: {
    faithful: {
      type: 'boolean',
      instructions: 'Does `summary` state only facts that appear in `source`?',
    },
  },
  state: (pair: { source: string; summary: string }) => pair,
});

const summarize = ai.fn({
  id: 'summarize-ticket',
  model: 'google/gemini-3.1-flash-lite-preview',
  fallback: ['google/gemini-3.5-flash'],
  system: 'Summarize the support ticket in one sentence for the on-call engineer.',
  schema: z.object({ summary: z.string() }),
  input: (source: string) => source,
  // Reject summaries the judge does not trust; funcai retries, then falls back.
  check: async (output, source) =>
    (await judgeSummary({ source, summary: output.summary })).faithful.probability >= 0.7,
});

console.log('Checked summary:', await summarize(`${ticket.subject}. ${ticket.body}`));
