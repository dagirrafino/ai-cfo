import { makeDay } from '../finance/dates';
import type { BalanceAnchor, Cents, Day } from '../finance/types';

export type DateOrder = 'ymd' | 'dmy' | 'mdy';
export type DecimalMark = '.' | ',';
export type Field =
  | 'date'
  | 'description'
  | 'amount'
  | 'debit'
  | 'credit'
  | 'direction'
  | 'balance'
  | 'status'
  | 'currency';

/** Which column holds what. A missing field means there is no such column. */
export interface Mapping {
  columns: Partial<Record<Field, number>>;
  dateOrder: DateOrder;
  decimal: DecimalMark;
  /** For card statements, which show purchases as positive amounts. */
  flipSign: boolean;
}

export interface Statement {
  header: string[];
  rows: string[][];
  mapping: Mapping;
  /** True when every date also reads as a valid date in the other order. */
  dateOrderUnsure: boolean;
}

export interface Draft {
  date: Day;
  description: string;
  amount: Cents;
}

export interface ReadResult {
  drafts: Draft[];
  skipped: { row: number; reason: string }[];
  balance: BalanceAnchor | null;
  currencies: string[];
}

/** Column names from banks in English, Dutch, German and Indonesian. */
const HEADERS: Record<Field, string[]> = {
  date: [
    'date',
    'transactiondate',
    'bookingdate',
    'posteddate',
    'postingdate',
    'postdate',
    'completeddate',
    'transactiondateutc',
    'dateutc',
    'createdutc',
    'created',
    'datum',
    'boekdatum',
    'buchungstag',
    'buchungsdatum',
    'tanggal',
    'tanggaltransaksi',
    'tgl',
    'starteddate',
    'valuedate',
    'transdate',
    'time',
    'datetime',
  ],
  description: [
    'description',
    'transactiondescription',
    'details',
    'transactiondetails',
    'name',
    'merchant',
    'merchantname',
    'payee',
    'counterparty',
    'naamomschrijving',
    'naamtegenpartij',
    'omschrijving',
    'keterangan',
    'uraian',
    'beschreibung',
    'begunstigterzahlungspflichtiger',
    'beguenstigterzahlungspflichtiger',
    'verwendungszweck',
    'buchungstext',
    'narrative',
    'particulars',
    'memo',
    'reference',
    'mededelingen',
  ],
  amount: [
    'amount',
    'transactionamount',
    'bedrageur',
    'bedrag',
    'betrag',
    'umsatz',
    'jumlah',
    'nominal',
    'net',
    'value',
    'amt',
    'mutasi',
  ],
  debit: [
    'debit',
    'debitamount',
    'withdrawal',
    'withdrawals',
    'withdrawalamt',
    'moneyout',
    'paidout',
    'out',
    'debet',
    'soll',
    'spent',
  ],
  credit: [
    'credit',
    'creditamount',
    'deposit',
    'deposits',
    'depositamt',
    'moneyin',
    'paidin',
    'in',
    'kredit',
    'haben',
    'received',
  ],
  direction: [
    'afbij',
    'dc',
    'cd',
    'dbcr',
    'crdb',
    'drcr',
    'crdr',
    'debitcredit',
    'creditdebit',
    'creditdebitindicator',
    'direction',
    'type',
    'transactiontype',
  ],
  balance: [
    'balance',
    'runningbalance',
    'runningbal',
    'accountbalance',
    'closingbalance',
    'saldonamutatie',
    'saldonatrn',
    'saldo',
    'balans',
    'kontostand',
  ],
  status: ['status', 'state'],
  currency: [
    'currency',
    'transactioncurrency',
    'valuta',
    'munt',
    'wahrung',
    'waehrung',
    'matauang',
  ],
};

const FAILED = /^(?:declined|reverted|failed|cancell?ed|pending|void|expired)$/i;
const OUT = /^(?:af|d|db|dr|debit|debet|out|money out|withdrawal|soll)$/i;
const IN = /^(?:bij|c|k|cr|credit|kredit|in|money in|deposit|haben)$/i;

const MONTH_NAMES: Record<string, number> = {};
[
  ['jan', 'januari', 'january', 'januar'],
  ['feb', 'februari', 'february', 'februar'],
  ['mar', 'maret', 'march', 'mrt', 'maart', 'marz', 'mär', 'märz'],
  ['apr', 'april'],
  ['may', 'mei', 'mai'],
  ['jun', 'june', 'juni'],
  ['jul', 'july', 'juli'],
  ['aug', 'august', 'augustus', 'agu', 'agustus', 'ags'],
  ['sep', 'sept', 'september'],
  ['oct', 'okt', 'october', 'oktober'],
  ['nov', 'november', 'nop'],
  ['dec', 'des', 'dez', 'december', 'desember', 'dezember'],
].forEach((names, i) => names.forEach((name) => (MONTH_NAMES[name] = i + 1)));

const normalize = (s: string) =>
  s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[^a-z]/g, '');

const fullYear = (y: string) => (y.length === 2 ? 2000 + Number(y) : Number(y));

export function parseDate(text: string, order: DateOrder): Day | null {
  const s = text.trim();
  let m = /^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})(?!\d)/.exec(s);
  if (m) return makeDay(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
  if (m) return makeDay(Number(m[1]), Number(m[2]), Number(m[3]));
  m = /^(\d{1,2})[-/.\s](\d{1,2})[-/.\s](\d{4}|\d{2})(?!\d)/.exec(s);
  if (m) {
    const [day, month] = order === 'mdy' ? [m[2], m[1]] : [m[1], m[2]];
    return makeDay(fullYear(m[3] ?? ''), Number(month), Number(day));
  }
  m = /^(\d{1,2})[-\s.]+(\p{L}+)\.?[-\s,]+(\d{4}|\d{2})(?!\d)/u.exec(s);
  if (m)
    return makeDay(
      fullYear(m[3] ?? ''),
      MONTH_NAMES[(m[2] ?? '').toLowerCase()] ?? 0,
      Number(m[1]),
    );
  m = /^(?:\p{L}+,\s*)?(\p{L}+)\.?\s+(\d{1,2}),?\s+(\d{4})/u.exec(s);
  if (m) return makeDay(Number(m[3]), MONTH_NAMES[(m[1] ?? '').toLowerCase()] ?? 0, Number(m[2]));
  return null;
}

/** Reads an amount such as "1.234,56-", "(45.00)", "-$1,200" or "25,000.00 DB". */
export function parseAmount(text: string, decimal: DecimalMark): Cents | null {
  let s = text.trim().replace(/[−–]/g, '-');
  if (!/\d/.test(s)) return null;
  const negative =
    /^\(.*\)$/.test(s) || /-/.test(s.replace(/\d.*\d/, '0')) || /\b(?:DB|DR|D)$/i.test(s);
  s = s.replace(/[^\d.,]/g, '');
  const group = decimal === '.' ? ',' : '.';
  s = s.split(group).join('').replace(decimal, '.');
  if (!/^\d*\.?\d*$/.test(s)) return null;
  const cents = Math.round(Number(s) * 100);
  if (!Number.isSafeInteger(cents)) return null;
  return negative && cents !== 0 ? -cents : cents;
}

const column = (rows: string[][], index: number | undefined) =>
  index === undefined ? [] : rows.map((r) => r[index] ?? '').filter(Boolean);

function detectDecimal(values: string[]): DecimalMark {
  let dot = 0;
  let comma = 0;
  for (const value of values) {
    const s = value.replace(/[^\d.,]/g, '');
    const last = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
    if (last < 0) continue;
    const mark = s[last];
    const other = mark === '.' ? ',' : '.';
    const digits = s.length - last - 1;
    const repeated = s.indexOf(mark ?? '') !== last;
    // The last separator is a decimal mark unless it closes a group of three.
    const isDecimal = !repeated && (digits !== 3 || s.includes(other));
    if (isDecimal === (mark === '.')) dot++;
    else comma++;
  }
  return comma > dot ? ',' : '.';
}

function detectDateOrder(values: string[]): { order: DateOrder; unsure: boolean } {
  let numeric = 0;
  let dotted = false;
  for (const value of values) {
    const m = /^(\d{1,2})([-/.\s])(\d{1,2})[-/.\s]\d{2,4}/.exec(value.trim());
    if (!m) continue;
    numeric++;
    if (Number(m[1]) > 12) return { order: 'dmy', unsure: false };
    if (Number(m[3]) > 12) return { order: 'mdy', unsure: false };
    if (m[2] === '.') dotted = true;
  }
  if (numeric === 0) return { order: 'ymd', unsure: false };
  return { order: 'dmy', unsure: !dotted };
}

function matchHeader(row: string[]): Partial<Record<Field, number>> {
  const names = row.map(normalize);
  const found: Partial<Record<Field, number>> = {};
  const taken = new Set<number>();
  for (const field of Object.keys(HEADERS) as Field[]) {
    // "Amount (USD)" becomes "amountusd", so a known name may start the cell.
    const exact = HEADERS[field].map((h) => names.indexOf(h));
    const prefixed =
      field === 'amount' || field === 'balance' || field === 'debit' || field === 'credit'
        ? HEADERS[field]
            .filter((h) => h.length > 4)
            .map((h) => names.findIndex((n) => n.startsWith(h) && n.length <= h.length + 3))
        : [];
    const index = [...exact, ...prefixed].find((i) => i >= 0 && !taken.has(i));
    if (index !== undefined) {
      found[field] = index;
      taken.add(index);
    }
  }
  return found;
}

const isUsable = (c: Partial<Record<Field, number>>) =>
  c.date !== undefined &&
  (c.amount !== undefined || c.debit !== undefined || c.credit !== undefined);

/** For files without a header row: look at what the cells contain. */
function guessColumns(table: string[][]): Partial<Record<Field, number>> {
  // The first row may turn out to be a header.
  const sample = table.length > 1 ? table.slice(1, 50) : table;
  const width = Math.max(0, ...sample.map((r) => r.length));
  const share = (i: number, test: (cell: string) => boolean) =>
    sample.filter((r) => test(r[i] ?? '')).length / Math.max(1, sample.length);
  const columns: Partial<Record<Field, number>> = {};
  const numbers: number[] = [];
  let longest = 0;
  for (let i = 0; i < width; i++) {
    if (
      columns.date === undefined &&
      share(i, (c) => parseDate(c, 'dmy') !== null || parseDate(c, 'mdy') !== null) > 0.8
    ) {
      columns.date = i;
    } else if (
      share(i, (c) => /^[-+(]?\D{0,3}\d[\d.,\s]*\)?-?$/.test(c) && /[.,-]/.test(c)) > 0.8
    ) {
      numbers.push(i);
    } else if (share(i, (c) => /^\d+$/.test(c)) < 0.8) {
      const length = sample.reduce(
        (sum, r) => sum + (r[i] ?? '').replace(/[^\p{L}]/gu, '').length,
        0,
      );
      if (length > longest) {
        longest = length;
        columns.description = i;
      }
    }
  }
  // Balances can look like amounts, but amounts go below zero.
  const amount = numbers.find((i) => table.some((r) => /-|\(/.test(r[i] ?? ''))) ?? numbers[0];
  if (amount !== undefined) columns.amount = amount;
  return columns;
}

/** Finds the header and works out how to read the file. */
export function readStatement(table: string[][]): Statement {
  let headerIndex = -1;
  let columns: Partial<Record<Field, number>> = {};
  for (let i = 0; i < Math.min(table.length, 30); i++) {
    const candidate = matchHeader(table[i] ?? []);
    if (isUsable(candidate)) {
      headerIndex = i;
      columns = candidate;
      break;
    }
  }
  if (headerIndex < 0) {
    // Unknown names, or no names at all: then the first row holds a date too.
    columns = guessColumns(table);
    const first = table[0]?.[columns.date ?? -1];
    if (first && !parseDate(first, 'dmy') && !parseDate(first, 'mdy')) headerIndex = 0;
  }
  const rows = table.slice(headerIndex + 1);
  const width = Math.max(0, ...table.slice(0, 50).map((r) => r.length));

  // "Type" is only a direction when its cells say debit or credit.
  const directions = column(rows, columns.direction);
  if (!directions.length || !directions.every((d) => OUT.test(d) || IN.test(d))) {
    delete columns.direction;
  }
  if (columns.direction === undefined && columns.amount !== undefined) {
    // Some banks put debit or credit in a column without a name.
    const amounts = column(rows, columns.amount);
    const isMark = (i: number) => {
      const cells = column(rows, i);
      return (
        cells.length > 0 &&
        cells.length >= amounts.length &&
        cells.every((c) => OUT.test(c) || IN.test(c))
      );
    };
    if (!amounts.some((a) => /-|\(/.test(a))) {
      const mark = Array.from({ length: width }, (_, i) => i).find(isMark);
      if (mark !== undefined) columns.direction = mark;
    }
  }
  const header = table[headerIndex] ?? [];
  const names = header.map(normalize);
  // Payment processors list the fee separately; what reaches the bank is the net.
  if (names.includes('fee') && names.includes('net')) columns.amount = names.indexOf('net');
  if (columns.amount !== undefined) {
    delete columns.debit;
    delete columns.credit;
  }

  const amounts = [columns.amount, columns.debit, columns.credit, columns.balance].flatMap((i) =>
    column(rows, i),
  );
  const { order, unsure } = detectDateOrder(column(rows, columns.date));
  return {
    header: Array.from({ length: width }, (_, i) => header[i] || `Column ${i + 1}`),
    rows,
    mapping: { columns, dateOrder: order, decimal: detectDecimal(amounts), flipSign: false },
    dateOrderUnsure: unsure,
  };
}

function rowAmount(row: string[], { columns, decimal, flipSign }: Mapping): Cents | null {
  const read = (i: number | undefined) =>
    i === undefined ? null : parseAmount(row[i] ?? '', decimal);
  let amount: Cents | null;
  if (columns.amount !== undefined) {
    amount = read(columns.amount);
    const direction = columns.direction === undefined ? '' : (row[columns.direction] ?? '');
    if (amount !== null && OUT.test(direction)) amount = -Math.abs(amount);
    if (amount !== null && IN.test(direction)) amount = Math.abs(amount);
  } else {
    const debit = read(columns.debit);
    const credit = read(columns.credit);
    amount =
      debit === null && credit === null ? null : Math.abs(credit ?? 0) - Math.abs(debit ?? 0);
  }
  if (amount === null) return null;
  return flipSign && amount !== 0 ? -amount : amount;
}

export function readRows({ rows, mapping }: Pick<Statement, 'rows' | 'mapping'>): ReadResult {
  const { columns } = mapping;
  const drafts: Draft[] = [];
  const skipped: ReadResult['skipped'] = [];
  const currencies = new Set<string>();
  const balances: BalanceAnchor[] = [];

  rows.forEach((row, i) => {
    const skip = (reason: string) => skipped.push({ row: i + 1, reason });
    if (columns.status !== undefined && FAILED.test(row[columns.status] ?? '')) {
      return skip('Payment did not go through');
    }
    const date = parseDate(row[columns.date ?? -1] ?? '', mapping.dateOrder);
    if (!date) return skip('No valid date');
    const amount = rowAmount(row, mapping);
    if (amount === null) return skip('No valid amount');

    const currency = (row[columns.currency ?? -1] ?? '').toUpperCase();
    if (/^[A-Z]{3}$/.test(currency)) currencies.add(currency);
    const balance = parseAmount(row[columns.balance ?? -1] ?? '', mapping.decimal);
    if (balance !== null) balances.push({ date, amount: balance });

    if (amount === 0) return skip('Amount is zero');
    const description = (row[columns.description ?? -1] ?? '').replace(/\s+/g, ' ').trim();
    drafts.push({ date, description: description || 'No description', amount });
  });

  // Files run oldest first or newest first; the closing balance is at the end
  // that has the latest date.
  const first = balances[0];
  const last = balances[balances.length - 1];
  const balance = first && last ? (first.date > last.date ? first : last) : null;
  return { drafts, skipped, balance, currencies: [...currencies] };
}

const keyOf = (d: Draft) => `${d.date}|${d.amount}|${d.description.toLowerCase()}`;

/**
 * Leaves out what was imported before. Two identical payments on one day are
 * both kept: a row only counts as known as often as it is already there.
 */
export function withoutKnown(drafts: Draft[], existing: readonly Draft[]) {
  const known = new Map<string, number>();
  for (const t of existing) known.set(keyOf(t), (known.get(keyOf(t)) ?? 0) + 1);
  const fresh = drafts.filter((draft) => {
    const left = known.get(keyOf(draft)) ?? 0;
    if (left > 0) known.set(keyOf(draft), left - 1);
    return left === 0;
  });
  return { fresh, known: drafts.length - fresh.length };
}
