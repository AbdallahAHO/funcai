import { z } from 'zod';
import { defineSuite } from '../../core/define';
import { cases, type DraftLabel, type DraftTeam, type SupportTicket } from './cases';

type Draft = { team: DraftTeam; reply: string; nextStep: string };

const WORD_LIMIT = 80;

const policies: Record<DraftTeam, string> = {
  billing:
    'Refunds are possible only within 30 days of the charge. When the customer gives no invoice number, ask for it.',
  technical:
    'Ask for the exact error text and the time it happened, unless the customer already gave both.',
  sales:
    'Annual plans are 15% cheaper than monthly. Never quote a price; offer a call with the sales team.',
};

const matches = (pattern: string, text: string): boolean => new RegExp(pattern, 'i').test(text);

export const routeAndDraft = defineSuite<SupportTicket, DraftLabel, Draft>({
  id: 'chain/route-and-draft',
  description:
    "A decision picks the team, then a function drafts the reply under that team's policy.",
  roles: ['workhorse', 'decision'],
  inputSchema: z.object({ subject: z.string(), body: z.string() }),
  expectedSchema: z.object({
    team: z.enum(['billing', 'technical', 'sales']),
    mustMention: z.array(z.string()),
    mustAvoid: z.array(z.string()),
  }),
  cases,
  task: (ai, models) => {
    const pickTeam = ai.decide({
      id: 'eval-route-ticket',
      model: models.decision,
      questions: {
        team: {
          type: 'choice',
          instructions: 'Which team should answer this ticket?',
          criteria: {
            billing: 'Payments, invoices and refunds',
            technical: 'Outages, errors and things that do not work',
            sales: 'Plans, pricing and upgrades',
          },
        },
      },
      state: (ticket: SupportTicket) => ticket,
    });

    const draftFor = (team: DraftTeam) =>
      ai.fn({
        id: `eval-draft-${team}-reply`,
        model: models.workhorse,
        temperature: 0,
        maxTokens: 500,
        system: `You answer ${team} support tickets. ${policies[team]} Reply in three sentences at most.`,
        schema: z.object({ reply: z.string(), nextStep: z.string() }),
        input: (ticket: SupportTicket) => `${ticket.subject}\n\n${ticket.body}`,
      });

    const drafts = {
      billing: draftFor('billing'),
      technical: draftFor('technical'),
      sales: draftFor('sales'),
    };

    return async (input, call) => {
      const routed = await pickTeam.detailed(input, call);
      const team = routed.output.team.choice;
      const drafted = await drafts[team].detailed(input, call);
      return {
        output: { team, ...drafted.output },
        attempts: Math.max(routed.attempts, drafted.attempts),
        latencyMs: Math.round(routed.latencyMs + drafted.latencyMs),
        costUsd: (routed.cost ?? 0) + (drafted.cost ?? 0),
      };
    };
  },
  check: (output, expected) => {
    const text = `${output.reply}\n${output.nextStep}`;
    return {
      team: output.team === expected.team,
      mentions: expected.mustMention.every((pattern) => matches(pattern, text)),
      avoids: !expected.mustAvoid.some((pattern) => matches(pattern, text)),
      brief: output.reply.trim().split(/\s+/).length <= WORD_LIMIT,
    };
  },
});
