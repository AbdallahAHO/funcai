import type { Tier } from '../../core/define';

export type OcrFields = {
  number: string;
  party: string;
  issuedOn: string;
  currency: string;
  total: number;
  iban: string | null;
  phone: string | null;
};

type Style = {
  font: string;
  fontSize: number;
  paper: string;
  rotate?: number;
  blur?: number;
  /** Device pixels per CSS pixel; below 1 gives a low-resolution scan. */
  scale?: number;
  noise?: boolean;
  stamp?: string;
};

/** The record a fixture is rendered from, so the image and its label cannot disagree. */
export type OcrDocument = {
  id: string;
  tier: Tier;
  tags: string[];
  why: string;
  style: Style;
  title: string;
  rows: [label: string, value: string][];
  /** Printed as `label: value` with the value left to right, as a careful typesetter would. */
  footer: [label: string, value: string][];
  fields: OcrFields;
};

export const printedLines = (document: OcrDocument): string[] => [
  document.title,
  ...document.rows.map(([label, value]) => `${label} ${value}`),
  ...document.footer.map(([label, value]) => `${label}: ${value}`),
];

export const documents: OcrDocument[] = [
  {
    id: 'invoice-printed-clean',
    tier: 2,
    tags: ['arabic', 'ocr', 'print', 'mixed-direction'],
    why: 'Clean Naskh print; the IBAN and phone run left to right inside right-to-left lines',
    style: { font: 'Geeza Pro', fontSize: 22, paper: '#ffffff' },
    title: 'فاتورة ضريبية',
    rows: [
      ['رقم الفاتورة', 'INV-2026-01458'],
      ['التاريخ', '2026-10-06'],
      ['العميل', 'شركة السلام للمقاولات'],
      ['المبلغ قبل الضريبة', '8,400.00'],
      ['ضريبة القيمة المضافة 15%', '1,260.00'],
      ['الإجمالي', '9,660.00 ريال سعودي'],
    ],
    footer: [
      ['الآيبان', 'SA03 8000 0000 6080 1016 7519'],
      ['هاتف', '+966 11 465 0198'],
    ],
    fields: {
      number: 'INV-2026-01458',
      party: 'شركة السلام للمقاولات',
      issuedOn: '2026-10-06',
      currency: 'SAR',
      total: 9660,
      iban: 'SA0380000000608010167519',
      phone: '+966114650198',
    },
  },
  {
    id: 'receipt-arabic-indic-digits',
    tier: 2,
    tags: ['arabic', 'ocr', 'print', 'number-format'],
    why: 'A receipt voucher in Arabic-Indic digits with the amount also written out in words',
    style: { font: 'Al Bayan', fontSize: 24, paper: '#fbf6e6' },
    title: 'سند قبض',
    rows: [
      ['رقم السند', '٠٠٧٣٢'],
      ['التاريخ', '١٤ نوفمبر ٢٠٢٦'],
      ['استلمنا من السيد', 'خالد عبد الرحمن الزهراني'],
      ['مبلغ وقدره', '٣٬٧٥٠ درهم إماراتي'],
      ['فقط', 'ثلاثة آلاف وسبعمئة وخمسون درهماً لا غير'],
      ['وذلك عن', 'إيجار شهر نوفمبر'],
    ],
    footer: [],
    fields: {
      number: '00732',
      party: 'خالد عبد الرحمن الزهراني',
      issuedOn: '2026-11-14',
      currency: 'AED',
      total: 3750,
      iban: null,
      phone: null,
    },
  },
  {
    id: 'invoice-thuluth-dotted-names',
    tier: 4,
    tags: ['arabic', 'ocr', 'calligraphy', 'dots'],
    why: 'Thuluth calligraphy with stacked ligatures, and words one dot away from others (الفخر, تمور, بن)',
    style: { font: 'Diwan Thuluth', fontSize: 36, paper: '#ffffff' },
    title: 'فاتورة مبيعات',
    rows: [
      ['رقم الفاتورة', '40127'],
      ['التاريخ', '23 أغسطس 2026'],
      ['العميل', 'مؤسسة الفخر للتجارة'],
      ['البيان', 'بيع جملة تمور وبن'],
      ['الإجمالي', '15,300.00 ريال قطري'],
    ],
    footer: [['هاتف', '+974 4412 7765']],
    fields: {
      number: '40127',
      party: 'مؤسسة الفخر للتجارة',
      issuedOn: '2026-08-23',
      currency: 'QAR',
      total: 15300,
      iban: null,
      phone: '+97444127765',
    },
  },
  {
    id: 'invoice-skewed-blurred',
    tier: 3,
    tags: ['arabic', 'ocr', 'degraded', 'number-format', 'mixed-direction'],
    why: 'A tilted, slightly blurred scan in Arabic-Indic digits with a 29-character IBAN',
    style: { font: 'Geeza Pro', fontSize: 20, paper: '#e9e9e4', rotate: 3.5, blur: 0.7 },
    title: 'فاتورة',
    rows: [
      ['رقم الفاتورة', '٥٨٨١٢'],
      ['تاريخ الإصدار', '٢٠٢٦/٠٣/٢٧'],
      ['العميل', 'شركة البناء الحديث'],
      ['المجموع', '٢٬٤٠٠٫٠٠'],
      ['الضريبة ١٤٪', '٣٣٦٫٠٠'],
      ['الإجمالي', '٢٬٧٣٦٫٠٠ جنيه مصري'],
    ],
    footer: [['الآيبان', 'EG38 0019 0005 0000 0000 2631 8000 2']],
    fields: {
      number: '58812',
      party: 'شركة البناء الحديث',
      issuedOn: '2026-03-27',
      currency: 'EGP',
      total: 2736,
      iban: 'EG380019000500000000263180002',
      phone: null,
    },
  },
  {
    id: 'receipt-informal-hand-two-calendars',
    tier: 3,
    tags: ['arabic', 'ocr', 'informal-font', 'calendar'],
    why: 'An informal hand-style face, tilted, with the date in the Hijri and Gregorian calendars',
    style: { font: 'Farah', fontSize: 30, paper: '#f6efc9', rotate: -2 },
    title: 'إيصال استلام',
    rows: [
      ['رقم الإيصال', '1196'],
      ['التاريخ', '7 شوال 1447هـ الموافق 26 مارس 2026م'],
      ['وصلنا من', 'نجلاء بنت فهد العتيبي'],
      ['المبلغ', '1,250 دينار كويتي'],
      ['فقط', 'ألف ومئتان وخمسون ديناراً لا غير'],
    ],
    footer: [],
    fields: {
      number: '1196',
      party: 'نجلاء بنت فهد العتيبي',
      issuedOn: '2026-03-26',
      currency: 'KWD',
      total: 1250,
      iban: null,
      phone: null,
    },
  },
  {
    id: 'invoice-low-res-stamped',
    tier: 4,
    tags: ['arabic', 'ocr', 'degraded', 'low-resolution', 'stamp', 'mixed-direction'],
    why: 'About half the resolution, paper grain, and a round stamp over part of the page',
    style: {
      font: 'Geeza Pro',
      fontSize: 20,
      paper: '#f1eee6',
      scale: 0.55,
      blur: 0.4,
      noise: true,
      stamp: 'مدفوع',
    },
    title: 'فاتورة ضريبية',
    rows: [
      ['رقم الفاتورة', '2026-7703'],
      ['التاريخ', '2026-12-01'],
      ['العميل', 'مصنع الخليج للبلاستيك'],
      ['المبلغ قبل الضريبة', '31,900.00'],
      ['ضريبة القيمة المضافة 5%', '1,595.00'],
      ['الإجمالي', '33,495.00 درهم إماراتي'],
    ],
    footer: [
      ['الآيبان', 'AE07 0331 2345 6789 0123 456'],
      ['هاتف', '+971 4 338 2210'],
    ],
    fields: {
      number: '2026-7703',
      party: 'مصنع الخليج للبلاستيك',
      issuedOn: '2026-12-01',
      currency: 'AED',
      total: 33495,
      iban: 'AE070331234567890123456',
      phone: '+97143382210',
    },
  },
];
