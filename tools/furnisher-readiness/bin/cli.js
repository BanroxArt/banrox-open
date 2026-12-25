#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { score, template } from '../src/index.js';

const { values: o, positionals: [file] } = parseArgs({
  allowPositionals: true, options: { json: { type: 'boolean' }, template: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } },
});
if (o.template) { console.log(JSON.stringify(template(), null, 2)); process.exit(0); }
if (o.help || !file) {
  console.log(`furnisher-readiness: score whether a company is ready to report to the credit bureaus

Usage:
  furnisher-readiness --template > answers.json   blank answer sheet (fill each with yes, partial, no or na)
  furnisher-readiness answers.json [--json]

Exit code is 1 unless the result is "Ready to report".`);
  process.exit(o.help ? 0 : 2);
}
let res;
try { res = score(JSON.parse(readFileSync(file, 'utf8'))); } catch (e) { console.error(e.message); process.exit(2); }
if (o.json) console.log(JSON.stringify(res, null, 2));
else {
  console.log(`${res.label}: ${res.score}/100 (${res.answered} of ${res.total} answered)\n`);
  for (const s of res.sections) console.log(`  ${String(s.score ?? 'n/a').padStart(3)}  ${s.title}`);
  if (res.blockers.length) { console.log('\nBlockers (must be fixed first):'); for (const b of res.blockers) console.log(`  - ${b.text} [${b.ref}]`); }
  const rest = res.gaps.filter((g) => !res.blockers.includes(g));
  if (rest.length) { console.log('\nOther gaps, most important first:'); for (const g of rest) console.log(`  - (${g.answer ?? 'unanswered'}) ${g.text} [${g.ref}]`); }
  if (res.unknown.length) console.log(`\nIgnored unknown keys: ${res.unknown.join(', ')}`);
}
process.exit(res.level === 'ready' ? 0 : 1);
