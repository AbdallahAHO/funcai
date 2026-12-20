import type { AnySuite } from '../core/define';
import { routeAndDraft } from './chain-route-and-draft/suite';
import { ticketTriage } from './decide-ticket-triage/suite';
import { arabicOcr } from './fn-arabic-ocr/suite';
import { invoiceExtraction } from './fn-invoice-extraction/suite';

export const suites: AnySuite[] = [invoiceExtraction, arabicOcr, ticketTriage, routeAndDraft];
