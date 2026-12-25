#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { filterActions, facets, totalAmount, formatUsd, validate } from '../src/index.js';

const args = process.argv.slice(2);
const json = args.includes('--json');
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const data = JSON.parse(readFileSync(flag('--data') ?? new URL('../data/actions.json', import.meta.url), 'utf8'));

const usage = `Usage:
  enforcement-atlas [--agency CFPB|FTC|"State AG"] [--violation "dispute handling"] [--law FCRA]
                    [--from 2015] [--to 2025] [--q text] [--json]
  enforcement-atlas facets      list the values you can filter on
  enforcement-atlas validate    check the dataset fields and source links
Options: --data file.json (use another dataset with the same shape)`;

if (args.includes('--help')) { console.log(usage); process.exit(0); }
const cmd = args[0];
if (cmd === 'facets') { console.log(JSON.stringify(facets(data.actions), null, 2)); process.exit(0); }
if (cmd === 'validate') {
  const errs = validate(data.actions);
  console.log(errs.length ? errs.join('\n') : `OK: ${data.actions.length} records`);
  process.exit(errs.length ? 1 : 0);
}

const rows = filterActions(data.actions, {
  agency: flag('--agency'), violation: flag('--violation'), law: flag('--law'),
  yearFrom: flag('--from') && Number(flag('--from')), yearTo: flag('--to') && Number(flag('--to')), q: flag('--q'),
});
if (json) console.log(JSON.stringify(rows, null, 2));
else {
  for (const a of rows) console.log(`${a.year}  ${a.agency.padEnd(22)} ${a.company}\n      ${a.violation_type}; ${formatUsd(a.amount_usd)}\n      ${a.source_url}`);
  console.log(`\n${rows.length} of ${data.actions.length} records. Total announced relief: ${formatUsd(totalAmount(rows))} (shared settlements counted once). Starter set; not complete.`);
}
