const NOISE =
  /\b(?:pos|card|purchase|payout|payouts|payment|payments|recurring|sepa|ach|debit|credit|direct|incasso|overboeking|transfer|online|visa|mastercard|contactless|ref|reference|id|inv|invoice|subscription|membership|nr|no|trx|txn|from|to|via|inc|llc|ltd|gmbh|bv|pte|pt|corp)\b/gi;

/**
 * The name of the other party without the reference numbers and bank jargon
 * around it, so that "AWS EMEA 8123" and "AWS EMEA 9044" count as one.
 */
export function merchantOf(description: string): string {
  const cleaned = description
    .replace(/[*#_/|:,;()]+/g, ' ')
    .replace(NOISE, ' ')
    .replace(/\S*\d\S*/g, ' ')
    .replace(/\s[-–.]\s/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  const words = (cleaned || description.trim()).split(' ').slice(0, 3);
  return words
    .map((w) =>
      w.length > 3 || !/^[A-Z]+$/.test(w)
        ? w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()
        : w,
    )
    .join(' ');
}
