#!/usr/bin/env node
import { parseArgs } from 'node:util';
import { generateAccounts, nextMonth, formatMetro2File, generateReport, formatReportText } from '../src/index.js';

const HELP = `credit-fixtures: synthetic credit test data (all values invented)

Usage:
  credit-fixtures metro2 [--seed 1] [--count 10] [--as-of 2026-11-30] [--month 1] [--json]
  credit-fixtures report [--seed 1] [--as-of 2026-11-30] [--accounts N] [--json]

metro2   prints a Metro 2 file (426-character Base Segments with header and trailer).
         --month 2 rolls the same accounts forward one month, so month 1 and 2 make a diff pair.
report   prints a consumer report as plain text, or JSON with --json.`;

const { values: o, positionals: [cmd] } = parseArgs({
  allowPositionals: true,
  options: { seed: { type: 'string', default: '1' }, count: { type: 'string', default: '10' }, 'as-of': { type: 'string', default: '2026-11-30' },
    month: { type: 'string', default: '1' }, accounts: { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
});
const int = (s, name, min, max) => { const n = Number(s); if (!Number.isInteger(n) || n < min || n > max) { console.error(`--${name} must be a whole number from ${min} to ${max}`); process.exit(2); } return n; };
if (o['as-of'] && !/^\d{4}-\d{2}-\d{2}$/.test(o['as-of'])) { console.error('--as-of must be YYYY-MM-DD'); process.exit(2); }

if (cmd === 'metro2') {
  const seed = int(o.seed, 'seed', 0, 2 ** 32 - 1);
  let recs = generateAccounts({ seed, count: int(o.count, 'count', 1, 100000), asOf: o['as-of'] });
  for (let m = 1; m < int(o.month, 'month', 1, 120); m++) recs = nextMonth(recs, { seed: seed + m });
  process.stdout.write(o.json ? JSON.stringify(recs, null, 2) + '\n' : formatMetro2File(recs));
} else if (cmd === 'report') {
  const rep = generateReport({ seed: int(o.seed, 'seed', 0, 2 ** 32 - 1), asOf: o['as-of'], accounts: o.accounts ? int(o.accounts, 'accounts', 0, 50) : null });
  process.stdout.write(o.json ? JSON.stringify(rep, null, 2) + '\n' : formatReportText(rep));
} else { console.log(HELP); process.exit(o.help ? 0 : 2); }
