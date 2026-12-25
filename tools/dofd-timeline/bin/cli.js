#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { timeline, purgeDate, PERIODS } from '../src/index.js';

const args = process.argv.slice(2);
const json = args.includes('--json');
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };

const usage = `Usage:
  dofd-timeline history "2020-01:OK 2020-02:30 2020-03:60 2020-04:CO" [--due-day 15] [--dofd DATE] [--as-of DATE]
  dofd-timeline history --file history.json      (JSON: [{ "month": "2020-02", "status": "30" }, ...])
  dofd-timeline item <type> --date DATE [--sol-years N]
  dofd-timeline types
Statuses: OK, 30, 60, 90, 120, 150, 180, CO (charged off), CL (placed for collection). Add --json for JSON.`;

try {
  const cmd = args[0];
  if (cmd === 'types') {
    const rows = Object.entries(PERIODS).map(([id, p]) => ({ id, ...p }));
    if (json) console.log(JSON.stringify(rows, null, 2));
    else for (const r of rows) console.log(`${r.id.padEnd(12)} ${r.years === null ? 'no limit' : `${r.years} years${r.plus180 ? ' + 180 days' : ''}`}  ${r.cite}`);
  } else if (cmd === 'item') {
    if (!args[1] || !flag('--date')) throw new Error('Give an item type and --date.');
    const r = purgeDate(args[1], flag('--date'), { solYears: flag('--sol-years') && Number(flag('--sol-years')) });
    if (json) console.log(JSON.stringify(r, null, 2));
    else console.log(`${r.label}: ${r.purge ? `must stop being reported on ${r.purge}` : 'no time limit'} (${r.cite})${r.note ? `\nNote: ${r.note}` : ''}`);
  } else if (cmd === 'history') {
    const file = flag('--file');
    const hist = file ? JSON.parse(readFileSync(file, 'utf8')) : args[1];
    if (!hist || String(hist).startsWith('--')) throw new Error('Give a history string or --file.');
    const t = timeline(hist, { dueDay: flag('--due-day') ? Number(flag('--due-day')) : 1, dofd: flag('--dofd'), asOf: flag('--as-of') });
    if (json) console.log(JSON.stringify(t, null, 2));
    else {
      console.log(t.dofd ? `Date of first delinquency: ${t.dofd}${t.dofdEstimated ? ' (estimated from the history)' : ''}` : 'No delinquency that led to a charge-off or collection.');
      for (const e of t.events) console.log(`  ${e.date}  ${e.label}${e.cite ? `  [${e.cite}]` : ''}`);
      if (t.asOf) console.log(`As of ${t.asOf}: ${t.stillReportable === null ? 'no charge-off or collection item' : t.stillReportable ? 'still reportable' : 'past the reporting period'}`);
      for (const w of t.warnings) console.log(`warning: ${w}`);
    }
  } else {
    console.log(usage);
    process.exit(cmd === '--help' ? 0 : 1);
  }
} catch (e) {
  console.error(`error: ${e.message}\n\n${usage}`);
  process.exit(1);
}
