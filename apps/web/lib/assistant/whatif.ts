import { CATEGORIES, type CategoryId, categoryName, isCost } from '../finance/categories';
import type { Ledger } from '../finance/ledger';
import type { Adjustment, Cents } from '../finance/types';

/** Everyday words for categories. */
const WORDS: Partial<Record<CategoryId, RegExp>> = {
  marketing: /\b(?:marketing|ads?|advertising|adverts)\b/i,
  software: /\b(?:software|saas|apps)\b/i,
  hosting: /\b(?:hosting|servers?|cloud|infrastructure)\b/i,
  payroll: /\b(?:payroll|salar(?:y|ies)|wages|staff|employees|team)\b/i,
  contractors: /\b(?:contractors?|freelancers?)\b/i,
  office: /\b(?:office|rent|coworking)\b/i,
  travel: /\b(?:travel|flights?|hotels?|meals?|food|restaurants?)\b/i,
  professional: /\b(?:legal|lawyers?|accountants?|accounting|bookkeeping)\b/i,
  insurance: /\binsurance\b/i,
  equipment: /\b(?:equipment|hardware|laptops?)\b/i,
  bank_fees: /\bbank (?:fees|charges|costs)\b/i,
  payment_fees: /\b(?:payment|processing|stripe|transaction) fees\b/i,
  taxes: /\btax(?:es)?\b/i,
  owner: /\b(?:owner|withdrawals|my own pay|draws?)\b/i,
  materials: /\b(?:materials|inventory|goods|stock)\b/i,
  funding: /\b(?:funding|investors?|investment|loans?)\b/i,
};

export function categoryIn(question: string): CategoryId | null {
  const byName = CATEGORIES.find((c) => question.toLowerCase().includes(c.name.toLowerCase()));
  if (byName) return byName.id;
  const entry = Object.entries(WORDS).find(([, pattern]) => pattern.test(question));
  return entry ? (entry[0] as CategoryId) : null;
}

interface Spoken {
  cents: Cents;
  per: 'month' | 'year' | 'week' | 'once' | null;
}

/** Reads "$5,000 a month", "60k per year" or "1.2m". */
export function amountIn(question: string): Spoken | null {
  const pattern =
    /(?:[$€£¥₹]|\brp\.?\s?|\b(?:usd|eur|gbp|sgd|idr)\s?)?(\d[\d,]*(?:\.\d+)?)\s*(k|m|mln|million|thousand|jt|juta)?\b(?!\s*(?:%|percent|months?\b|people|persons?|days?\b|weeks?\b|years?\b))([^.?!]*)/gi;
  for (const m of question.matchAll(pattern)) {
    const unit = (m[2] ?? '').toLowerCase();
    const factor = /^(?:m|mln|million|jt|juta)$/.test(unit) ? 1e6 : unit ? 1e3 : 1;
    const value = Number((m[1] ?? '').replace(/,/g, '')) * factor;
    if (!(value > 0)) continue;
    const rest = (m[3] ?? '').toLowerCase();
    const per = /^\s*(?:(?:a|per|each|every|\/)\s*(?:month|mo\b)|monthly)/.test(rest)
      ? 'month'
      : /^\s*(?:(?:a|per|each|every|\/)\s*(?:year|yr\b|annum)|yearly|annually|annual)/.test(rest)
        ? 'year'
        : /^\s*(?:(?:a|per|each|every|\/)\s*(?:week|wk\b)|weekly)/.test(rest)
          ? 'week'
          : /^\s*(?:once|one[- ]time|one[- ]off)/.test(rest)
            ? 'once'
            : null;
    return { cents: Math.round(value * 100), per };
  }
  return null;
}

const percentIn = (question: string): number | null => {
  const m = /(\d+(?:\.\d+)?)\s*(?:%|percent)/i.exec(question);
  return m ? Number(m[1]) : null;
};

export const isWhatIf = (q: string) =>
  /\bwhat (?:if|happens (?:if|when))\b|\bsuppose\b|\bafford\b|\bif (?:i|we|my|our|revenue|sales)\b|\bcan (?:i|we) (?:hire|buy|spend|raise)\b|\bshould (?:i|we) (?:hire|buy|cut|raise)\b/i.test(
    q,
  );

/** Average monthly spending on a category over the recent full months. */
export function usualSpending(ledger: Ledger, category: CategoryId): Cents {
  const months = ledger.months.filter((m) => m.complete).slice(-3);
  if (!months.length) return 0;
  const total = months.reduce((sum, m) => sum - (m.byCategory[category] ?? 0), 0);
  return Math.max(0, Math.round(total / months.length));
}

export type WhatIf = { adjustment: Adjustment; assumption?: string } | { missing: string };

/** Turns a question into one change to the forecast, or says what is missing. */
export function readWhatIf(question: string, ledger: Ledger): WhatIf | null {
  const q = question.toLowerCase();
  const overview = ledger.overview;
  if (!overview) return null;
  const amount = amountIn(question);
  const share = percentIn(question);
  const category = categoryIn(question);
  const change = (
    kind: Adjustment['kind'],
    label: string,
    value: number,
    assumption?: string,
  ): WhatIf => ({
    adjustment: { id: 'question', kind, label, value, startMonth: 1 },
    ...(assumption ? { assumption } : {}),
  });
  const monthly = (a: Spoken): Cents =>
    a.per === 'year'
      ? Math.round(a.cents / 12)
      : a.per === 'week'
        ? Math.round((a.cents * 52) / 12)
        : a.cents;

  const isLess =
    /\b(?:(?:cut|reduc|lower|drop|stop|cancel|halv|decreas|remov|fall|fell|shr[iau]nk|declin)\w*|less|fewer|sav(?:e|es|ing)|fir(?:e|ed|ing)|los(?:e|es|ing|t)|without|let go|down)\b/.test(
      q,
    );
  const aboutRevenue = /\b(?:revenue|sales|income|customers?|clients?|prices?|pricing|earn)\b/.test(
    q,
  );

  if (
    /\b(?:raise|raised|get|receive|borrow|invest\w*)\b/.test(q) &&
    amount &&
    !share &&
    !/\bprices?\b/.test(q) &&
    !amount.per
  ) {
    return change('one_off_income', 'Money raised', amount.cents, 'The money arrives next month.');
  }
  if (/\b(?:hire|hiring|employee|recruit)\b/.test(q)) {
    if (!amount)
      return {
        missing:
          'what the person would cost, for example "What if I hire someone for $5,000 a month?"',
      };
    // Nobody works for 60,000 a month in most currencies; without a period ask.
    if (!amount.per)
      return change(
        'monthly_cost',
        'New hire',
        amount.cents,
        'I read the amount as a cost per month.',
      );
    return change('monthly_cost', 'New hire', monthly(amount));
  }
  if (aboutRevenue && (share || amount)) {
    if (share && /\b(?:a|per|each|every) month\b|\bmonthly\b|\bmonth over month\b/.test(q)) {
      return change('revenue_growth', 'Revenue growth', isLess ? -share : share);
    }
    const value = share ? Math.round((overview.revenue * share) / 100) : monthly(amount as Spoken);
    return change(
      'monthly_revenue',
      'Revenue change',
      isLess ? -value : value,
      share ? 'Everything else stays the same.' : undefined,
    );
  }
  if (isLess && category && isCost(category)) {
    const usual = usualSpending(ledger, category);
    if (!usual)
      return {
        missing: `any recent spending on ${categoryName(category).toLowerCase()}, so there is nothing to cut`,
      };
    const cut = /\bhalve|\bin half\b/.test(q)
      ? usual / 2
      : share
        ? (usual * Math.min(100, share)) / 100
        : amount
          ? Math.min(usual, monthly(amount))
          : usual;
    return change(
      'monthly_saving',
      `Less ${categoryName(category).toLowerCase()}`,
      Math.round(cut),
    );
  }
  if (isLess && (share || amount)) {
    const value = share
      ? Math.round((overview.costs * Math.min(100, share)) / 100)
      : monthly(amount as Spoken);
    return change(
      'monthly_saving',
      'Lower costs',
      value,
      share ? 'The cut applies to all costs.' : undefined,
    );
  }
  if (amount) {
    const once =
      amount.per === 'once' ||
      (!amount.per && /\b(?:buy|purchase|afford|pay for|one[- ]time|once)\b/.test(q));
    if (once)
      return change(
        'one_off_cost',
        'One-off purchase',
        amount.cents,
        'It is paid once, next month.',
      );
    return change(
      'monthly_cost',
      'Extra cost',
      monthly(amount),
      amount.per ? undefined : 'I read the amount as a cost per month.',
    );
  }
  if (share && category && isCost(category)) {
    return change(
      'monthly_cost',
      `More ${categoryName(category).toLowerCase()}`,
      Math.round((usualSpending(ledger, category) * share) / 100),
    );
  }
  return { missing: 'an amount, for example "What if I spend $1,000 more a month?"' };
}
