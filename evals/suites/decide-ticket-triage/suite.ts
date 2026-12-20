import { z } from 'zod';
import { defineSuite } from '../../core/define';
import { cases, type Team, type Ticket, type TriageLabel } from './cases';

type Triage = { team: Team; urgentProbability: number; severity: number };

const teams = ['billing', 'technical', 'sales', 'security'] as const;

export const ticketTriage = defineSuite<Ticket, TriageLabel, Triage>({
  id: 'decide/ticket-triage',
  description:
    'Support tickets routed to a team, with urgency as a probability and a severity score.',
  roles: ['decision'],
  inputSchema: z.object({
    subject: z.string(),
    body: z.string(),
    plan: z.enum(['free', 'pro', 'enterprise']),
  }),
  expectedSchema: z.object({
    team: z.enum(teams),
    urgent: z.boolean(),
    severity: z.number().int().min(0).max(3).optional(),
  }),
  cases,
  task: (ai, models) => {
    const triage = ai.decide({
      id: 'eval-ticket-triage',
      model: models.decision,
      questions: {
        urgent: {
          type: 'boolean',
          instructions: 'Does a person have to answer this ticket within the hour?',
        },
        team: {
          type: 'choice',
          instructions: 'Which team should handle this ticket?',
          criteria: {
            billing: 'Payments, invoices and refunds',
            technical: 'Outages, errors and configuration',
            sales: 'Plans, pricing and upgrades',
            security: 'Account access, suspicious activity and data exposure',
          },
        },
        severity: {
          type: 'score',
          instructions: 'How severe is the impact on the customer?',
          criteria: ['No impact', 'Minor', 'Major', 'Critical'],
        },
      },
      state: (ticket: Ticket) => ticket,
      transform: (answers): Triage => ({
        team: answers.team.choice,
        urgentProbability: answers.urgent.probability,
        severity: answers.severity.score,
      }),
    });

    return async (input, call) => {
      const detailed = await triage.detailed(input, call);
      return {
        output: detailed.output,
        attempts: detailed.attempts,
        latencyMs: Math.round(detailed.latencyMs),
        costUsd: detailed.cost ?? 0,
      };
    };
  },
  check: (output, expected) => ({
    team: output.team === expected.team,
    urgent: output.urgentProbability >= 0.5 === expected.urgent,
    ...(expected.severity !== undefined && {
      severity: Math.abs(output.severity - expected.severity) <= 0.75,
    }),
  }),
  forecasts: (output, expected) => [
    { probability: output.urgentProbability, outcome: expected.urgent },
  ],
});
