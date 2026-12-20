/**
 * 19 — Decisions: typed answers with probabilities instead of generated text.
 *
 * `ai.decide` asks a decision model named questions about one state. A `choice`
 * picks from your options, a `score` places the state on your rubric, and a
 * `boolean` returns the probability of yes. Thresholds stay in your code.
 *
 * Run: set OPENROUTER_API_KEY in your shell or CI, then `pnpm decide`.
 */
import { createAiFn } from 'funcai';
import { openrouter } from 'funcai/providers/openrouter';

const ai = createAiFn({ provider: openrouter() });

type Ticket = { subject: string; body: string; plan: 'free' | 'pro' | 'enterprise' };

const triage = ai.decide({
  id: 'triage-ticket',
  model: 'typesafe/jev-1.14',
  fallback: ['google/gemini-decision-2'],
  questions: {
    urgent: { type: 'boolean', instructions: 'Is the customer blocked right now?' },
    team: {
      type: 'choice',
      instructions: 'Which team should handle this request?',
      criteria: {
        billing: 'Payments, invoices and refunds',
        technical: 'Outages, errors and configuration',
        sales: 'Plans and upgrades',
      },
    },
    severity: {
      type: 'score',
      instructions: 'How severe is the customer impact?',
      criteria: ['No impact', 'Minor', 'Major', 'Critical'],
    },
  },
  // Pre: shape your domain object into the state the questions are asked about.
  state: (ticket: Ticket) => ({ subject: ticket.subject, body: ticket.body, plan: ticket.plan }),
  // Post: turn probabilities into the decision your code acts on.
  transform: (answers, ticket) => ({
    queue: answers.team.choice,
    page: answers.urgent.probability >= 0.8 && ticket.plan !== 'free',
    severity: Math.round(answers.severity.score),
  }),
});

const ticket: Ticket = {
  subject: 'Checkout is down',
  body: 'Every customer fails at the payment step since 09:00. We are losing orders.',
  plan: 'enterprise',
};

console.log('Routing:', await triage(ticket));
// { queue: 'technical', page: true, severity: 3 }

const detailed = await triage.detailed(ticket);
console.log('Model:', detailed.model, 'Cost:', detailed.cost, 'Confidence:', detailed.confidence);
