import type { Cents, CategoryRule } from './types';

/**
 * How a category counts:
 * - revenue, direct, operating and tax make up the profit and loss statement
 * - owner is cash that leaves the business but is not a business cost
 * - funding and transfer change the bank balance only, never burn or profit
 */
export type CategoryKind =
  'revenue' | 'direct' | 'operating' | 'tax' | 'owner' | 'funding' | 'transfer';

export const CATEGORIES = [
  { id: 'sales', name: 'Sales', kind: 'revenue' },
  { id: 'other_income', name: 'Other income', kind: 'revenue' },
  { id: 'hosting', name: 'Hosting', kind: 'direct' },
  { id: 'payment_fees', name: 'Payment fees', kind: 'direct' },
  { id: 'materials', name: 'Goods and materials', kind: 'direct' },
  { id: 'payroll', name: 'Payroll', kind: 'operating' },
  { id: 'contractors', name: 'Contractors', kind: 'operating' },
  { id: 'software', name: 'Software', kind: 'operating' },
  { id: 'marketing', name: 'Marketing', kind: 'operating' },
  { id: 'office', name: 'Office and rent', kind: 'operating' },
  { id: 'travel', name: 'Travel and meals', kind: 'operating' },
  { id: 'professional', name: 'Legal and accounting', kind: 'operating' },
  { id: 'insurance', name: 'Insurance', kind: 'operating' },
  { id: 'equipment', name: 'Equipment', kind: 'operating' },
  { id: 'bank_fees', name: 'Bank fees', kind: 'operating' },
  { id: 'other_expense', name: 'Other costs', kind: 'operating' },
  { id: 'taxes', name: 'Taxes', kind: 'tax' },
  { id: 'owner', name: 'Owner withdrawals', kind: 'owner' },
  { id: 'funding', name: 'Funding and loans', kind: 'funding' },
  { id: 'transfer', name: 'Transfers between accounts', kind: 'transfer' },
] as const satisfies readonly { id: string; name: string; kind: CategoryKind }[];

export type CategoryId = (typeof CATEGORIES)[number]['id'];
export const CATEGORY_IDS = CATEGORIES.map((c) => c.id) as [CategoryId, ...CategoryId[]];

const byId = new Map<string, { id: CategoryId; name: string; kind: CategoryKind }>(
  CATEGORIES.map((c) => [c.id, c]),
);

export const categoryName = (id: CategoryId): string => byId.get(id)?.name ?? id;
export const kindOf = (id: CategoryId): CategoryKind => byId.get(id)?.kind ?? 'operating';

/** Whether a category is part of day-to-day business, and so of burn. */
export const isOperational = (id: CategoryId): boolean =>
  kindOf(id) !== 'funding' && kindOf(id) !== 'transfer';

export const isCost = (id: CategoryId): boolean => isOperational(id) && kindOf(id) !== 'revenue';

type Direction = 'in' | 'out' | 'any';

/** Checked in order; the first match wins. Words match whole words only. */
const KEYWORDS: [CategoryId, Direction, string[]][] = [
  [
    'transfer',
    'any',
    [
      'internal transfer',
      'own account',
      'transfer to savings',
      'transfer from savings',
      'savings account',
      'spaarrekening',
      'pemindahan dana',
      'currency exchange',
      'exchanged to',
    ],
  ],
  [
    'funding',
    'in',
    [
      'seed round',
      'investment',
      'investor',
      'safe note',
      'loan',
      'capital',
      'grant',
      'convertible',
      'shareholder',
      'subsidie',
    ],
  ],
  ['funding', 'out', ['loan repayment', 'loan payment']],
  ['owner', 'out', ['owner draw', 'owners draw', 'dividend', 'prive', 'drawings']],
  [
    'taxes',
    'any',
    [
      'tax',
      'irs',
      'vat',
      'hmrc',
      'belastingdienst',
      'finanzamt',
      'btw',
      'iras',
      'gst',
      'pajak',
      'ppn',
      'pph',
      'franchise tax',
    ],
  ],
  [
    'payroll',
    'out',
    [
      'payroll',
      'salary',
      'salaries',
      'gusto',
      'rippling',
      'adp',
      'wages',
      'salaris',
      'gehalt',
      'gaji',
      'justworks',
      'cpf',
      'bpjs',
      'paychex',
    ],
  ],
  [
    'contractors',
    'out',
    [
      'contractor',
      'freelance',
      'freelancer',
      'upwork',
      'fiverr',
      'toptal',
      'deel',
      'remote.com',
      'consultant',
    ],
  ],
  [
    'payment_fees',
    'out',
    [
      'stripe fee',
      'stripe fees',
      'paypal fee',
      'mollie',
      'adyen',
      'processing fee',
      'midtrans',
      'xendit',
      'paddle fee',
    ],
  ],
  [
    'hosting',
    'out',
    [
      'aws',
      'amazon web services',
      'google cloud',
      'gcp',
      'azure',
      'vercel',
      'netlify',
      'digitalocean',
      'heroku',
      'cloudflare',
      'hetzner',
      'fly.io',
      'supabase',
      'mongodb',
      'render.com',
      'ovh',
    ],
  ],
  [
    'marketing',
    'out',
    [
      'google ads',
      'adwords',
      'facebook ads',
      'facebk',
      'meta ads',
      'meta platforms',
      'linkedin ads',
      'tiktok',
      'mailchimp',
      'hubspot',
      'advertising',
      'marketing',
      'sponsorship',
      'semrush',
      'ahrefs',
      'reddit ads',
    ],
  ],
  [
    'insurance',
    'out',
    ['insurance', 'verzekering', 'versicherung', 'asuransi', 'hiscox', 'embroker'],
  ],
  [
    'professional',
    'out',
    [
      'legal',
      'law',
      'attorney',
      'lawyer',
      'notary',
      'notaris',
      'accountant',
      'accounting',
      'bookkeeping',
      'boekhouder',
      'cpa',
      'audit',
      'clerky',
      'stripe atlas',
      'xero',
      'quickbooks',
    ],
  ],
  [
    'software',
    'out',
    [
      'github',
      'gitlab',
      'notion',
      'slack',
      'figma',
      'google workspace',
      'gsuite',
      'microsoft',
      'adobe',
      'atlassian',
      'jira',
      'linear',
      'zoom',
      'openai',
      'anthropic',
      'dropbox',
      'canva',
      '1password',
      'sentry',
      'datadog',
      'postman',
      'intercom',
      'zapier',
      'airtable',
      'loom',
      'miro',
      'godaddy',
      'namecheap',
      'apple.com/bill',
      'subscription',
      'software',
      'saas',
    ],
  ],
  [
    'office',
    'out',
    [
      'wework',
      'rent',
      'coworking',
      'office',
      'regus',
      'huur',
      'miete',
      'sewa',
      'utilities',
      'electricity',
      'pln',
      'internet',
      'telkom',
      'verizon',
      'comcast',
      'staples',
      'ikea',
      'postnl',
      'fedex',
      'dhl',
    ],
  ],
  [
    'travel',
    'out',
    [
      'airbnb',
      'booking.com',
      'hotel',
      'airlines',
      'airways',
      'klm',
      'singapore air',
      'garuda',
      'delta air',
      'united air',
      'ryanair',
      'easyjet',
      'uber',
      'lyft',
      'grab',
      'gojek',
      'taxi',
      'train',
      'trainline',
      'ns groep',
      'restaurant',
      'cafe',
      'coffee',
      'starbucks',
      'doordash',
      'deliveroo',
      'fuel',
      'shell',
      'parking',
      'travel',
    ],
  ],
  [
    'equipment',
    'out',
    [
      'apple store',
      'dell',
      'lenovo',
      'best buy',
      'bestbuy',
      'coolblue',
      'mediamarkt',
      'laptop',
      'equipment',
      'hardware',
      'logitech',
    ],
  ],
  [
    'bank_fees',
    'out',
    [
      'bank fee',
      'bank charge',
      'bank charges',
      'monthly fee',
      'account fee',
      'maintenance fee',
      'wire fee',
      'overdraft',
      'biaya admin',
      'biaya adm',
      'service charge',
      'kosten',
      'atm fee',
      'foreign transaction fee',
    ],
  ],
  [
    'materials',
    'out',
    ['inventory', 'supplier', 'wholesale', 'alibaba', 'raw material', 'packaging', 'manufacturing'],
  ],
  [
    'sales',
    'in',
    [
      'stripe',
      'paypal',
      'invoice',
      'payout',
      'shopify',
      'square',
      'gumroad',
      'paddle',
      'lemon squeezy',
      'factuur',
      'rechnung',
      'faktur',
      'customer',
      'app store',
      'google play',
    ],
  ],
  ['other_income', 'in', ['interest', 'cashback', 'rente', 'zinsen', 'bunga', 'reward']],
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const MATCHERS = KEYWORDS.map(([category, direction, words]) => ({
  category,
  direction,
  pattern: new RegExp(`(?:^|[^a-z0-9])(?:${words.map(escape).join('|')})(?![a-z0-9])`, 'i'),
}));

/** Suggests a category. Personal rules go before the built-in keywords. */
export function categorize(
  description: string,
  amount: Cents,
  rules: readonly CategoryRule[] = [],
): CategoryId {
  const text = description.toLowerCase();
  const rule = rules.find((r) => text.includes(r.contains.toLowerCase()));
  if (rule) return rule.category;

  const direction = amount >= 0 ? 'in' : 'out';
  const match = MATCHERS.find(
    (m) => (m.direction === 'any' || m.direction === direction) && m.pattern.test(text),
  );
  if (match) return match.category;
  return amount >= 0 ? 'sales' : 'other_expense';
}
