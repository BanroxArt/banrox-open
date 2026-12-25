#!/usr/bin/env node
import { disputeClock, deadline, status, RULES } from '../src/index.js';

const args = process.argv.slice(2);
const json = args.includes('--json');
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const opts = { holidays: !args.includes('--no-holidays') };
const today = flag('--today') ?? new Date().toISOString().slice(0, 10);

const usage = `Usage:
  fcra-clock dispute --received 2026-03-02 [--extra-info DATE] [--completed DATE] [--reinserted DATE] [--frivolous DATE]
  fcra-clock rule <rule-id> --from DATE
  fcra-clock rules
Options: --today DATE (for days left), --no-holidays (weekends only), --json`;

try {
  const cmd = args[0];
  let rows;
  if (cmd === 'rules') {
    rows = Object.entries(RULES).map(([id, r]) => ({ id, ...r }));
    if (json) console.log(JSON.stringify(rows, null, 2));
    else for (const r of rows) console.log(`${r.id.padEnd(24)} ${String(r.n).padStart(3)} ${r.unit.padEnd(14)} ${r.cite}`);
    process.exit(0);
  }
  if (cmd === 'dispute') {
    if (!flag('--received')) throw new Error('--received is required.');
    rows = disputeClock({ received: flag('--received'), extraInfo: flag('--extra-info'), completed: flag('--completed'), reinserted: flag('--reinserted'), frivolous: flag('--frivolous') }, opts);
  } else if (cmd === 'rule') {
    if (!args[1] || !flag('--from')) throw new Error('Give a rule id and --from DATE.');
    rows = [deadline(args[1], flag('--from'), opts)];
  } else {
    console.log(usage);
    process.exit(cmd === '--help' ? 0 : 1);
  }
  rows = rows.map((r) => ({ ...r, ...status(r.due, today) }));
  if (json) console.log(JSON.stringify(rows, null, 2));
  else for (const r of rows) {
    console.log(`${r.due}  ${r.label}`);
    console.log(`            ${r.n} ${r.unit} after ${r.from} (${r.start}). ${r.cite}. ${r.state}${r.state === 'open' ? `, ${r.daysLeft} days left` : ''}`);
    if (r.note) console.log(`            Note: ${r.note}`);
  }
} catch (e) {
  console.error(`error: ${e.message}\n\n${usage}`);
  process.exit(1);
}
