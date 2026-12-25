#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { diffMetro2, SEVERITY } from '../src/index.js';

const { values: o, positionals: files } = parseArgs({
  allowPositionals: true,
  options: { json: { type: 'boolean' }, 'min-severity': { type: 'string', default: 'info' }, help: { type: 'boolean', short: 'h' } },
});
if (o.help || files.length !== 2 || !SEVERITY.includes(o['min-severity'])) {
  console.log(`furnishing-diff: compare last month's Metro 2 file with this month's

Usage: furnishing-diff <last-month-file> <this-month-file> [--json] [--min-severity high|medium|low|info]

Exit code is 1 when any high-severity finding is present, so it can gate a submission.`);
  process.exit(o.help ? 0 : 2);
}
let texts;
try { texts = files.map((f) => readFileSync(f, 'latin1')); } catch (e) { console.error(e.message); process.exit(2); }
const res = diffMetro2(texts[0], texts[1]);
const cut = SEVERITY.indexOf(o['min-severity']);
res.findings = res.findings.filter((f) => SEVERITY.indexOf(f.severity) <= cut);

if (o.json) console.log(JSON.stringify(res, null, 2));
else {
  console.log(`Last month: ${res.previous.accounts} accounts (${res.previous.activityDate ?? 'no date'})`);
  console.log(`This month: ${res.current.accounts} accounts (${res.current.activityDate ?? 'no date'})`);
  console.log(`Findings: ${SEVERITY.map((s) => `${res.counts[s]} ${s}`).join(', ')}\n`);
  for (const f of res.findings) {
    const change = f.field ? `  ${f.field}: ${f.before ?? '(blank)'} -> ${f.after ?? '(blank)'}` : '';
    console.log(`[${f.severity.toUpperCase()}] ${f.rule}  account ${f.account}${f.name ? ` (${f.name})` : ''}\n  ${f.message}${change ? '\n' + change : ''}`);
  }
  for (const [which, errs] of Object.entries(res.parseErrors)) for (const e of errs) console.log(`[PARSE] ${which} file line ${e.line}: ${e.message}`);
}
process.exit(res.counts.high ? 1 : 0);
