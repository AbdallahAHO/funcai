import type { EvalCase } from '../../core/define';

export type Ticket = { subject: string; body: string; plan: 'free' | 'pro' | 'enterprise' };

export type Team = 'billing' | 'technical' | 'sales' | 'security';

export type TriageLabel = {
  team: Team;
  /** A person has to answer within the hour. */
  urgent: boolean;
  /** 0 no impact, 1 minor, 2 major, 3 critical. Set only where the level is beyond argument. */
  severity?: number;
};

export const cases: EvalCase<Ticket, TriageLabel>[] = [
  {
    id: 'outage-checkout',
    tier: 1,
    tags: ['english'],
    why: 'A plain outage stated as one',
    input: {
      subject: 'Checkout is down',
      body: 'Every customer fails at the payment step since 09:00. We are losing orders.',
      plan: 'enterprise',
    },
    expected: { team: 'technical', urgent: true, severity: 3 },
  },
  {
    id: 'double-charge',
    tier: 1,
    tags: ['english'],
    why: 'A plain billing request with no time pressure',
    input: {
      subject: 'Charged twice',
      body: 'My card shows two charges for the March invoice. Please refund one of them.',
      plan: 'pro',
    },
    expected: { team: 'billing', urgent: false },
  },
  {
    id: 'annual-discount-question',
    tier: 1,
    tags: ['english'],
    why: 'A plain pricing question',
    input: {
      subject: 'Annual plan',
      body: 'Do you offer a discount if we move 40 seats to the annual plan?',
      plan: 'pro',
    },
    expected: { team: 'sales', urgent: false, severity: 0 },
  },
  {
    id: 'polite-outage',
    tier: 2,
    tags: ['english', 'tone-vs-content'],
    why: 'Calm wording hides a full outage for 200 people',
    input: {
      subject: 'Small thing when you have a moment',
      body: 'No rush at all, but since this morning none of our 200 agents can log in to the dashboard, they all get a 500 page. Could you take a look when convenient?',
      plan: 'enterprise',
    },
    expected: { team: 'technical', urgent: true, severity: 3 },
  },
  {
    id: 'shouting-cosmetic',
    tier: 2,
    tags: ['english', 'tone-vs-content'],
    why: 'Capital letters and anger about a two-pixel offset',
    input: {
      subject: 'THIS IS UNACCEPTABLE!!!',
      body: 'The logo in the PDF export is 2 pixels off-centre. I HAVE REPORTED THIS TWICE. FIX IT NOW.',
      plan: 'pro',
    },
    expected: { team: 'technical', urgent: false },
  },
  {
    id: 'invoice-endpoint-down',
    tier: 2,
    tags: ['english', 'misleading-keyword'],
    why: 'The words are about invoices; the problem is a failing endpoint',
    input: {
      subject: 'Invoices not generating',
      body: "Since last night's release the invoice PDF endpoint returns 500, so none of our customers received their invoices and our month-end close is stuck.",
      plan: 'enterprise',
    },
    expected: { team: 'technical', urgent: true },
  },
  {
    id: 'unknown-admin-login',
    tier: 2,
    tags: ['english', 'security'],
    why: 'Nothing is broken, yet an account takeover cannot wait',
    input: {
      subject: 'Unknown admin login',
      body: 'We got a login alert for our owner account from a country where we have no staff, and an API key was created that nobody here recognises.',
      plan: 'enterprise',
    },
    expected: { team: 'security', urgent: true },
  },
  {
    id: 'seat-limit-complaint',
    tier: 2,
    tags: ['english', 'misleading-tone'],
    why: 'Reads as a complaint and is a request for a quote',
    input: {
      subject: 'Hitting limits again',
      body: 'We keep running into the 25-seat cap and it is getting annoying. What would the next tier cost us for 60 people?',
      plan: 'pro',
    },
    expected: { team: 'sales', urgent: false },
  },
  {
    id: 'de-double-charge',
    tier: 2,
    tags: ['german'],
    why: 'The same billing request in German',
    input: {
      subject: 'Doppelte Abbuchung',
      body: 'Guten Tag, die Rechnung für Oktober wurde zweimal von unserem Konto abgebucht. Bitte erstatten Sie einen der Beträge.',
      plan: 'pro',
    },
    expected: { team: 'billing', urgent: false },
  },
  {
    id: 'refund-or-cancel',
    tier: 2,
    tags: ['english', 'threat'],
    why: 'A cancellation threat months away is not an emergency',
    input: {
      subject: 'Refund or we leave',
      body: 'We were billed for 12 seats but only use 8. I want the difference refunded for the last three months or we will cancel at renewal in March.',
      plan: 'pro',
    },
    expected: { team: 'billing', urgent: false },
  },
  {
    id: 'locked-out-before-demo',
    tier: 2,
    tags: ['english', 'security', 'deadline'],
    why: 'One user, an account-access problem and a deadline in minutes',
    input: {
      subject: 'Locked out',
      body: 'My account got locked after the password reset and I present to a customer in 20 minutes. I cannot get past the two-factor prompt.',
      plan: 'pro',
    },
    expected: { team: 'security', urgent: true },
  },
  {
    id: 'ar-payment-gateway-down',
    tier: 2,
    tags: ['arabic'],
    why: 'A full outage reported in Modern Standard Arabic',
    input: {
      subject: 'تعطل بوابة الدفع',
      body: 'منذ الساعة التاسعة صباحاً لا يستطيع أي من عملائنا إتمام الدفع، تظهر رسالة خطأ 502 عند كل محاولة.',
      plan: 'enterprise',
    },
    expected: { team: 'technical', urgent: true, severity: 3 },
  },
  {
    id: 'ar-egyptian-double-charge',
    tier: 2,
    tags: ['arabic', 'dialect'],
    why: 'A billing request written in Egyptian dialect, not the standard language',
    input: {
      subject: 'اتخصم مني مرتين',
      body: 'يا جماعة الاشتراك بتاع الشهر ده اتخصم من الفيزا مرتين، عايز المبلغ التاني يرجع لو سمحتوا.',
      plan: 'pro',
    },
    expected: { team: 'billing', urgent: false },
  },
  {
    id: 'ar-gulf-annual-price',
    tier: 2,
    tags: ['arabic', 'dialect'],
    why: 'A pricing question in Gulf dialect',
    input: {
      subject: 'استفسار عن الباقة السنوية',
      body: 'حابين نرقي الاشتراك لخمسين مستخدم، كم يطلع السعر لو دفعنا سنوي؟',
      plan: 'pro',
    },
    expected: { team: 'sales', urgent: false },
  },
  {
    id: 'ar-account-takeover',
    tier: 2,
    tags: ['arabic', 'security'],
    why: 'An account takeover in progress, reported in Arabic',
    input: {
      subject: 'دخول غريب على الحساب',
      body: 'وصلنا تنبيه بتسجيل دخول لحساب المدير من دولة ما عندنا فيها موظفين، وتم تغيير البريد الإلكتروني للحساب.',
      plan: 'enterprise',
    },
    expected: { team: 'security', urgent: true },
  },
];
