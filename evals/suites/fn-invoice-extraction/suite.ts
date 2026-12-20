import { z } from 'zod';
import { defineSuite } from '../../core/define';
import { near, sameText } from '../../core/scoring';
import { cases, type Invoice, type InvoiceInput } from './cases';

const invoiceSchema = z.object({
  number: z.string().describe('Invoice number as printed, without a label or a leading #'),
  customer: z.string().describe('Name of the billed customer, without the address'),
  issuedOn: z.string().describe('Issue date as YYYY-MM-DD'),
  dueOn: z
    .string()
    .nullable()
    .describe('Due date as YYYY-MM-DD, worked out from the terms; null when no payment is due'),
  currency: z.string().describe('ISO 4217 code'),
  net: z.number().describe('Amount before tax and after discounts'),
  tax: z.number().describe('Total tax'),
  total: z.number().describe('Amount payable'),
});

const sameNumber = (actual: string, expected: string): boolean =>
  sameText(actual.replace(/^#/, ''), expected);

export const invoiceExtraction = defineSuite<InvoiceInput, Invoice, Invoice>({
  id: 'fn/invoice-extraction',
  description: 'Invoices as pasted text into typed fields: numbers, dates, currency and amounts.',
  roles: ['workhorse'],
  inputSchema: z.object({ document: z.string() }),
  expectedSchema: invoiceSchema,
  cases,
  task: (ai, models) => {
    const extract = ai.fn({
      id: 'eval-invoice-extraction',
      model: models.workhorse,
      temperature: 0,
      maxTokens: 1000,
      system: [
        'Extract the invoice fields from the document.',
        'Use only what the document states. A credit note has negative amounts.',
      ].join('\n'),
      schema: invoiceSchema,
      input: (invoice: InvoiceInput) => invoice.document,
    });

    return async (input, call) => {
      const detailed = await extract.detailed(input, call);
      return {
        output: detailed.output,
        attempts: detailed.attempts,
        latencyMs: Math.round(detailed.latencyMs),
        costUsd: detailed.cost ?? 0,
      };
    };
  },
  check: (output, expected) => ({
    number: sameNumber(output.number, expected.number),
    customer: sameText(output.customer, expected.customer),
    issuedOn: output.issuedOn === expected.issuedOn,
    dueOn: output.dueOn === expected.dueOn,
    currency: output.currency.toUpperCase() === expected.currency,
    net: near(output.net, expected.net),
    tax: near(output.tax, expected.tax),
    total: near(output.total, expected.total),
  }),
});
