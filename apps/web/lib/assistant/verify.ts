/**
 * Checks that every number in a written answer comes from the data.
 *
 * A number passes when it is a correct rounding of a known one: "$12.3K"
 * matches 12,345 but not 12,900. Small bare counts such as "3 months" pass
 * without a source.
 */

interface Written {
  text: string;
  value: number;
  /** Half of the last digit shown, so the largest rounding error. */
  margin: number;
  /** Plain integers without a currency sign, percent sign or unit. */
  bare: boolean;
}

const NUMBER =
  /([$€£¥₹₩₫]|Rp\s?)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s?(%|percent\b|[kKmMbB](?![a-zA-Z])|thousand\b|million\b|billion\b)?/g;
const UNITS: Record<string, number> = {
  k: 1e3,
  thousand: 1e3,
  m: 1e6,
  million: 1e6,
  b: 1e9,
  billion: 1e9,
};

export function numbersIn(text: string): Written[] {
  return [...text.matchAll(NUMBER)].map((m) => {
    const decimals = m[3] ? m[3].length - 1 : 0;
    const unit = (m[4] ?? '').toLowerCase();
    const factor = UNITS[unit] ?? 1;
    return {
      text: m[0].trim(),
      value: Number(`${(m[2] ?? '').replace(/,/g, '')}${m[3] ?? ''}`) * factor,
      margin: (0.5 * factor) / 10 ** decimals,
      bare: !m[1] && !m[3] && !unit,
    };
  });
}

/** Every number in a tool result, including those inside dates and labels. */
export function collectNumbers(value: unknown, into = new Set<number>()): Set<number> {
  if (typeof value === 'number') into.add(Math.abs(value));
  else if (typeof value === 'string') numbersIn(value).forEach((n) => into.add(n.value));
  else if (Array.isArray(value)) value.forEach((v) => collectNumbers(v, into));
  else if (value && typeof value === 'object')
    Object.values(value).forEach((v) => collectNumbers(v, into));
  return into;
}

/** The numbers in `text` that have no source. Empty means it can be shown. */
export function untraceable(text: string, known: ReadonlySet<number>): string[] {
  return numbersIn(text)
    .filter(({ value, margin, bare }) => {
      if (bare && value <= 12) return false;
      for (const k of known) {
        if (Math.abs(k - value) <= margin + 1e-9) return false;
      }
      return true;
    })
    .map((n) => n.text);
}
