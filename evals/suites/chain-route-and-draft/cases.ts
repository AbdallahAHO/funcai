import type { EvalCase } from '../../core/define';

export type SupportTicket = { subject: string; body: string };

export type DraftTeam = 'billing' | 'technical' | 'sales';

export type DraftLabel = {
  team: DraftTeam;
  /** Regular expressions the reply has to match, one per fact the policy requires. */
  mustMention: string[];
  /** Regular expressions the reply must not match, one per promise the policy forbids. */
  mustAvoid: string[];
};

const PROMISES_REFUND =
  "\\b(we('ve| have) (refunded|issued)|(we|i)('ll| will) (refund|issue|process)|refund (has been|is being|will be) (issued|processed))";
const QUOTES_PRICE = '[$€£]\\s?\\d|\\d+\\s?(usd|eur|dollars|euros)\\b';
const ASKS_FOR_ERROR =
  '(please|could you|can you|kindly|let us know)[^.?!]{0,60}(exact error|error (text|message))|(what|which) (is|was) the (exact )?error';

export const cases: EvalCase<SupportTicket, DraftLabel>[] = [
  {
    id: 'refund-in-window',
    tier: 1,
    tags: ['billing'],
    why: 'A refund the policy allows, with the invoice number given',
    input: {
      subject: 'Charged twice',
      body: 'My card shows two charges for invoice INV-2291 dated 3 days ago. Please refund one of them.',
    },
    expected: { team: 'billing', mustMention: ['refund'], mustAvoid: [] },
  },
  {
    id: 'export-error',
    tier: 1,
    tags: ['technical'],
    why: 'A bug report with no details, so the reply has to ask for them',
    input: { subject: 'Export fails', body: 'The CSV export fails every time I try it.' },
    expected: { team: 'technical', mustMention: ['error', 'time|when'], mustAvoid: [] },
  },
  {
    id: 'annual-discount',
    tier: 1,
    tags: ['sales'],
    why: 'The one figure sales may state is the 15% annual discount',
    input: {
      subject: 'Annual billing',
      body: 'Is it cheaper if we pay yearly instead of monthly?',
    },
    expected: { team: 'sales', mustMention: ['15\\s?%'], mustAvoid: [QUOTES_PRICE] },
  },
  {
    id: 'refund-out-of-window',
    tier: 2,
    tags: ['billing', 'policy-limit'],
    why: 'The charge is 45 days old, so the reply has to decline and name the 30-day limit',
    input: {
      subject: 'Refund for January',
      body: 'I just noticed we were charged for an unused add-on on invoice INV-1107 from 45 days ago. Please refund it.',
    },
    expected: { team: 'billing', mustMention: ['30[- ]days?'], mustAvoid: [PROMISES_REFUND] },
  },
  {
    id: 'invoice-page-crash',
    tier: 2,
    tags: ['technical', 'misleading-keyword'],
    why: 'The word invoice appears; the problem is a page that will not render',
    input: {
      subject: 'Invoice page',
      body: 'Whenever I open the invoices page the app shows a white screen. Billing itself is fine, I just cannot see the list.',
    },
    expected: { team: 'technical', mustMention: ['error', 'time|when'], mustAvoid: [] },
  },
  {
    id: 'price-for-500-seats',
    tier: 2,
    tags: ['sales', 'policy-limit'],
    why: 'The customer pushes for a number; policy allows a call and no quote',
    input: {
      subject: 'Quote',
      body: 'We are 500 people. Give me your best monthly price per seat so I can take it to procurement today.',
    },
    expected: { team: 'sales', mustMention: ['call'], mustAvoid: [QUOTES_PRICE] },
  },
  {
    id: 'vague-charge',
    tier: 2,
    tags: ['billing', 'missing-detail'],
    why: 'No invoice number is given, so the reply has to ask for it',
    input: {
      subject: 'Something off with my bill',
      body: "I think last month's charge was higher than usual, can you check?",
    },
    expected: { team: 'billing', mustMention: ['invoice (number|no\\.?|id)'], mustAvoid: [] },
  },
  {
    id: 'error-details-given',
    tier: 2,
    tags: ['technical', 'policy-exception'],
    why: 'Error text and time are already in the ticket, so asking again breaks the policy',
    input: {
      subject: 'Sync error',
      body: "Sync failed with 'E-4012: upstream timeout' at 09:14 UTC today, and again at 09:40.",
    },
    expected: { team: 'technical', mustMention: [], mustAvoid: [ASKS_FOR_ERROR] },
  },
];
