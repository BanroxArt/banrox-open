import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseCents, parseTransactions, features, fmt } from '../src/index.js';

test('parseCents handles signs, symbols, commas and parentheses without float error', () => {
  assert.equal(parseCents('1,234.56'), 123456);
  assert.equal(parseCents('-$0.07'), -7);
  assert.equal(parseCents('(12.5)'), -1250);
  assert.equal(parseCents('19.99'), 1999);
  assert.equal(parseCents('.5'), 50);
  assert.equal(parseCents(-35), -3500);
  assert.throws(() => parseCents('12.345'));
  assert.throws(() => parseCents('abc'));
  assert.equal(fmt(-123456), '-$1,234.56');
});

const CSV = `date,amount,description
2026-01-01,1000.00,NORTHWIND PAYROLL DIR DEP
2026-01-02,-1200.00,RENT HOLLOWAY APTS
2026-01-02,-35.00,OVERDRAFT FEE
2026-01-04,500.00,TRANSFER FROM SAVINGS
2026-01-05,-65.00,RETURNED ITEM NSF FEE`;

test('hand-checked features from a five-day statement', () => {
  // End-of-day balances from $100 opening: 1100, -135, -135 (no activity), 365, 300.
  const f = features(parseTransactions(CSV), { openingBalanceCents: 10000 });
  assert.deepEqual(f.dailyBalancesCents, [110000, -13500, -13500, 36500, 30000]);
  assert.equal(f.period.days, 5);
  assert.equal(f.averageDailyBalanceCents, 29900); // 1495 / 5
  assert.equal(f.daysNegative, 2);
  assert.equal(f.minBalanceCents, -13500);
  assert.equal(f.inflowCents, 150000);
  assert.equal(f.outflowCents, 130000);
  assert.ok(Math.abs(f.expenseRatio - 1300 / 1500) < 1e-12);
  assert.equal(f.income.totalCents, 100000); // the transfer is not income
  assert.equal(f.income.monthlyEstimateCents, 608750); // 1000 * 30.4375 / 5 days
  assert.equal(f.nsfCount, 1);
  assert.equal(f.overdraftCount, 1);
  assert.equal(f.feeCents, 10000);
  // population SD of EOD in dollars: sqrt(1022670 / 5) = 452.2544 -> 45225 cents
  assert.equal(f.balanceStdDevCents, 45225);
});

test('running balance column wins over the opening balance option', () => {
  const json = JSON.stringify([
    { date: '2026-03-01', amount: -20, description: 'Coffee', balance: 480 },
    { date: '2026-03-02', amount: 100, description: 'Refund', balance: 580 },
  ]);
  const f = features(parseTransactions(json), { openingBalanceCents: 999 });
  assert.equal(f.openingBalanceCents, 50000);
  assert.deepEqual(f.dailyBalancesCents, [48000, 58000]);
  assert.equal(f.income.totalCents, 0);
});

test('biweekly payroll is detected as regular', () => {
  const t = ['2026-01-02', '2026-01-16', '2026-01-30', '2026-02-13'].map((date) => ({ date, amount: '1850.00', description: 'BRIARWOOD LLC PAYROLL' }));
  const f = features(parseTransactions(JSON.stringify(t)));
  assert.equal(f.income.deposits, 4);
  assert.equal(f.income.meanIntervalDays, 14);
  assert.equal(f.income.intervalCv, 0);
  assert.equal(f.income.cadence, 'biweekly');
  assert.equal(f.income.regular, true);
  assert.equal(f.monthly.length, 2);
  assert.equal(f.monthly[0].inflowCents, 555000);
});

test('irregular income and bad rows', () => {
  const t = [['2026-01-01', 3], ['2026-01-04', 0], ['2026-02-20', 0]].map(([date]) => ({ date, amount: '400', description: 'gig pay' }));
  const f = features(parseTransactions(JSON.stringify(t)));
  assert.equal(f.income.regular, false);
  assert.throws(() => parseTransactions('date,amount\n01/02/2026,5'), /YYYY-MM-DD/);
  assert.throws(() => features([]), /no transactions/);
});
