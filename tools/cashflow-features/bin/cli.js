#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseTransactions, parseCents, features, fmt } from '../src/index.js';

const args = process.argv.slice(2);
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const file = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--opening');

if (!file || args.includes('--help')) {
  console.log(`Usage: cashflow-features <transactions.csv|.json> [--opening 250.00] [--json]
Columns: date (YYYY-MM-DD), amount (signed, credits positive), description, optional balance.`);
  process.exit(args.includes('--help') ? 0 : 1);
}

try {
  const opts = flag('--opening') ? { openingBalanceCents: parseCents(flag('--opening')) } : {};
  const f = features(parseTransactions(readFileSync(file, 'utf8')), opts);
  if (args.includes('--json')) { const { dailyBalancesCents, ...rest } = f; console.log(JSON.stringify(rest, null, 2)); process.exit(0); }
  const pct = (x) => (x == null ? '-' : (x * 100).toFixed(1) + '%');
  const rows = [
    ['Period', `${f.period.start} to ${f.period.end} (${f.period.days} days, ${f.period.transactions} txns)`],
    ['Balance source', f.period.balanceSource],
    ['Average daily balance', fmt(f.averageDailyBalanceCents)],
    ['Min / max balance', `${fmt(f.minBalanceCents)} / ${fmt(f.maxBalanceCents)}`],
    ['Days with negative balance', f.daysNegative],
    ['Inflow / outflow', `${fmt(f.inflowCents)} / ${fmt(f.outflowCents)}`],
    ['Expense ratio', pct(f.expenseRatio)],
    ['Income (identified)', `${fmt(f.income.totalCents)} in ${f.income.deposits} deposits`],
    ['Monthly income estimate', fmt(f.income.monthlyEstimateCents)],
    ['Income cadence', `${f.income.cadence}${f.income.regular ? ' (regular)' : ''}`],
    ['NSF / overdraft events', `${f.nsfCount} / ${f.overdraftCount} (fees ${fmt(f.feeCents)})`],
    ['Balance volatility (SD)', `${fmt(f.balanceStdDevCents)} (CV ${f.balanceCv == null ? '-' : f.balanceCv.toFixed(2)})`],
  ];
  for (const [k, v] of rows) console.log(k.padEnd(30) + v);
} catch (e) {
  console.error(`error: ${e.message}`);
  process.exit(1);
}
