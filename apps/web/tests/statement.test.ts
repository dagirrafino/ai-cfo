import { describe, expect, it } from 'vitest';
import { csvCell, decodeFile, parseCsv } from '@/lib/import/csv';
import {
  parseAmount,
  parseDate,
  readRows,
  readStatement,
  withoutKnown,
} from '@/lib/import/statement';

const read = (csv: string) => {
  const statement = readStatement(parseCsv(csv));
  return { ...statement, ...readRows(statement) };
};

describe('parseCsv', () => {
  it('reads quotes, line breaks inside cells and doubled quotes', () => {
    expect(parseCsv('a,b\r\n"x, ""y""\nz",2\r\n')).toEqual([
      ['a', 'b'],
      ['x, "y"\nz', '2'],
    ]);
  });
  it.each([',', ';', '\t', '|'])('detects %j as the delimiter', (d) => {
    expect(parseCsv(`date${d}text${d}amount\n2026-01-01${d}a${d}1`)[1]).toEqual([
      '2026-01-01',
      'a',
      '1',
    ]);
  });
  it('is not misled by decimal commas', () => {
    expect(
      parseCsv('Datum;Naam;Bedrag\n01-02-2026;Jan, Piet;1,50\n02-02-2026;Kees;2,75')[1],
    ).toHaveLength(3);
  });
  it('drops the byte order mark and the Excel hint', () => {
    expect(parseCsv('\uFEFFsep=;\na;b')).toEqual([['a', 'b']]);
  });
  it('reads Windows-1252 files', () => {
    expect(decodeFile(new Uint8Array([0x43, 0x61, 0x66, 0xe9]).buffer)).toBe('Café');
  });
  it('stops formulas in exported cells', () => {
    expect(csvCell('=1+1')).toBe("'=1+1");
    expect(csvCell('a,"b"')).toBe('"a,""b"""');
    expect(csvCell(-12.5)).toBe('-12.5');
  });
});

describe('parseDate', () => {
  it.each([
    ['2026-03-04', 'ymd', '2026-03-04'],
    ['2026-03-04 12:30:00', 'ymd', '2026-03-04'],
    ['2026-03-04T12:30:00Z', 'ymd', '2026-03-04'],
    ['20260304', 'ymd', '2026-03-04'],
    ['04/03/2026', 'dmy', '2026-03-04'],
    ['03/04/2026', 'mdy', '2026-03-04'],
    ['4.3.26', 'dmy', '2026-03-04'],
    ['4 Mar 2026', 'dmy', '2026-03-04'],
    ['04-mrt-2026', 'dmy', '2026-03-04'],
    ['4 Agustus 2026', 'dmy', '2026-08-04'],
    ['Mar 4, 2026', 'mdy', '2026-03-04'],
  ] as const)('reads %s', (text, order, expected) => {
    expect(parseDate(text, order)).toBe(expected);
  });
  it.each(['31/02/2026', '13/13/2026', 'Total', '', '2026-00-10'])('refuses %j', (text) => {
    expect(parseDate(text, 'dmy')).toBeNull();
  });
});

describe('parseAmount', () => {
  it.each([
    ['1,234.56', '.', 123456],
    ['1.234,56', ',', 123456],
    ['1 234,56', ',', 123456],
    ["1'234.56", '.', 123456],
    ['-$1,200', '.', -120000],
    ['$-45.10', '.', -4510],
    ['(45.00)', '.', -4500],
    ['45,00-', ',', -4500],
    ['−12.50', '.', -1250],
    ['25,000.00 DB', '.', -2500000],
    ['25,000.00 CR', '.', 2500000],
    ['Rp 1.500.000', ',', 150000000],
    ['.5', '.', 50],
    ['0.29', '.', 29],
  ] as const)('reads %s', (text, decimal, expected) => {
    expect(parseAmount(text, decimal)).toBe(expected);
  });
  it.each(['', '-', 'n/a', '1.2.3'])('refuses %j', (text) => {
    expect(parseAmount(text, '.')).toBeNull();
  });
});

describe('bank formats', () => {
  it('reads a US statement with a running balance, newest first', () => {
    const r = read(
      'Details,Posting Date,Description,Amount,Type,Balance,Check or Slip #\nDEBIT,03/31/2026,AWS EMEA,-120.50,ACH_DEBIT,9879.50,\nCREDIT,03/02/2026,Stripe payout,1000.00,ACH_CREDIT,10000.00,',
    );
    expect(r.drafts).toEqual([
      { date: '2026-03-31', description: 'AWS EMEA', amount: -12050 },
      { date: '2026-03-02', description: 'Stripe payout', amount: 100000 },
    ]);
    expect(r.balance).toEqual({ date: '2026-03-31', amount: 987950 });
    expect(r.dateOrderUnsure).toBe(false);
  });
  it('reads ING with Af and Bij', () => {
    const r = read(
      '"Datum";"Naam / Omschrijving";"Rekening";"Tegenrekening";"Code";"Af Bij";"Bedrag (EUR)";"Mutatiesoort";"Mededelingen"\n"20260315";"Belastingdienst";"NL1";"NL2";"GT";"Af";"1.234,56";"Online";"BTW"\n"20260316";"Klant BV";"NL1";"NL3";"OV";"Bij";"500,00";"Overschrijving";"Factuur 1"',
    );
    expect(r.drafts.map((d) => d.amount)).toEqual([-123456, 50000]);
    expect(r.drafts[0]?.description).toBe('Belastingdienst');
  });
  it('reads separate debit and credit columns below a preamble', () => {
    const r = read(
      'Account,12345\nPeriod,March\n\nTanggal,Keterangan,Debet,Kredit,Saldo\n15/03/2026,Gaji karyawan,"5,000,000.00",,"20,000,000.00"\n16/03/2026,Transfer masuk,,"7,500,000.00","27,500,000.00"',
    );
    expect(r.drafts.map((d) => d.amount)).toEqual([-500000000, 750000000]);
    expect(r.balance).toEqual({ date: '2026-03-16', amount: 2750000000 });
  });
  it('reads German statements', () => {
    const r = read(
      'Buchungstag;Verwendungszweck;Betrag;Währung\n31.03.2026;Miete Büro;-890,00;EUR',
    );
    expect(r.drafts).toEqual([{ date: '2026-03-31', description: 'Miete Büro', amount: -89000 }]);
    expect(r.currencies).toEqual(['EUR']);
  });
  it('leaves out payments that failed', () => {
    const r = read(
      'Type,Started Date,Completed Date,Description,Amount,Fee,Currency,State,Balance\nCARD_PAYMENT,2026-03-01 10:00:00,2026-03-02 10:00:00,Figma,-15.00,0.00,EUR,COMPLETED,85.00\nCARD_PAYMENT,2026-03-03 10:00:00,,Slack,-9.00,0.00,EUR,DECLINED,',
    );
    expect(r.drafts).toHaveLength(1);
    expect(r.drafts[0]?.date).toBe('2026-03-02');
    expect(r.skipped).toEqual([{ row: 2, reason: 'Payment did not go through' }]);
  });
  it('uses the net amount of payment processors', () => {
    const r = read(
      'id,Type,Amount,Fee,Net,Currency,Created (UTC),Description\ntxn_1,charge,100.00,3.20,96.80,usd,2026-03-01 10:00,Order 1',
    );
    expect(r.drafts[0]?.amount).toBe(9680);
  });
  it('guesses the columns of a file without a header', () => {
    const r = read(
      '2026-03-01,Coffee bar,-4.50\n2026-03-02,Client payment,900.00\n2026-03-03,Train ticket,-12.00',
    );
    expect(r.drafts.map((d) => [d.description, d.amount])).toEqual([
      ['Coffee bar', -450],
      ['Client payment', 90000],
      ['Train ticket', -1200],
    ]);
  });
  it('reads Rabobank', () => {
    const r = read(
      '"IBAN/BBAN","Munt","BIC","Volgnr","Datum","Rentedatum","Bedrag","Saldo na trn","Tegenrekening IBAN/BBAN","Naam tegenpartij","Omschrijving-1"\n"NL1","EUR","RABO","1","2026-03-01","2026-03-01","-12,50","+987,50","NL2","Bakker Jansen","Brood"\n"NL1","EUR","RABO","2","2026-03-02","2026-03-02","+1.000,00","+1.987,50","NL3","Klant","Factuur"',
    );
    expect(r.drafts).toEqual([
      { date: '2026-03-01', description: 'Bakker Jansen', amount: -1250 },
      { date: '2026-03-02', description: 'Klant', amount: 100000 },
    ]);
    expect(r.balance).toEqual({ date: '2026-03-02', amount: 198750 });
  });
  it('does not take balances for amounts when there is no header', () => {
    const r = read(
      '123456789\tEUR\t20260301\t1000,00\t900,00\t20260301\t-100,00\tSEPA Overboeking Huur\n123456789\tEUR\t20260302\t900,00\t1400,00\t20260302\t500,00\tSEPA Overboeking Klant',
    );
    expect(r.drafts.map((d) => [d.description, d.amount])).toEqual([
      ['SEPA Overboeking Huur', -10000],
      ['SEPA Overboeking Klant', 50000],
    ]);
  });
  it('reads Wells Fargo, which has no header', () => {
    const r = read(
      '"03/31/2026","-12.00","*","","COFFEE SHOP"\n"03/14/2026","800.00","*","","CLIENT DEPOSIT"',
    );
    expect(r.drafts).toEqual([
      { date: '2026-03-31', description: 'COFFEE SHOP', amount: -1200 },
      { date: '2026-03-14', description: 'CLIENT DEPOSIT', amount: 80000 },
    ]);
  });
  it('finds a debit or credit mark in a column without a name', () => {
    const r = read(
      'Tanggal,Keterangan,Cabang,Jumlah,,Saldo\n15/03/2026,TARIKAN ATM,0000,"500,000.00",DB,"1,500,000.00"\n16/03/2026,SETORAN,0000,"250,000.00",CR,"1,750,000.00"',
    );
    expect(r.drafts.map((d) => d.amount)).toEqual([-50000000, 25000000]);
  });
  it('keeps a header with names it does not know', () => {
    const r = read('When,What,How much\n2026-03-01,Lunch,-12.50\n2026-03-02,Invoice,900.00');
    expect(r.header).toEqual(['When', 'What', 'How much']);
    expect(r.drafts).toHaveLength(2);
    expect(r.skipped).toEqual([]);
  });
  it('says when the order of day and month is unclear', () => {
    expect(
      read('Date,Description,Amount\n03/04/2026,A,1.00\n05/06/2026,B,2.00').dateOrderUnsure,
    ).toBe(true);
  });
  it('returns nothing for a file that is not a statement', () => {
    expect(read('hello world').drafts).toEqual([]);
    expect(read('').drafts).toEqual([]);
  });
});

describe('withoutKnown', () => {
  const a = { date: '2026-03-01', description: 'Coffee', amount: -450 };
  it('skips a file that was imported before', () => {
    expect(withoutKnown([a, a], [a, a])).toEqual({ fresh: [], known: 2 });
  });
  it('keeps two identical payments on one day', () => {
    expect(withoutKnown([a, a], []).fresh).toHaveLength(2);
    expect(withoutKnown([a, a], [a]).fresh).toHaveLength(1);
  });
});
