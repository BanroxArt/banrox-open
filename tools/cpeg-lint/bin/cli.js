#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { lint } from '../src/index.js';

const args = process.argv.slice(2);
if (args.includes('-h') || args.includes('--help') || (!args.some((a) => !a.startsWith('-')) && process.stdin.isTTY)) {
  console.log('Usage: cpeg-lint <file> [--json]\n       cat file | cpeg-lint [--json]\nChecks a fixed-length business credit (trade) file. See README for the layout. Exit code 1 when errors are found.');
  process.exit(0);
}
const file = args.find((a) => !a.startsWith('-'));
let text;
try { text = readFileSync(file ?? 0, 'latin1'); } catch (e) { console.error(`Cannot read ${file ?? 'stdin'}: ${e.message}`); process.exit(2); }
const r = lint(text);

if (args.includes('--json')) console.log(JSON.stringify(r, null, 2));
else {
  for (const i of r.issues) console.log(`line ${i.line}  ${i.severity.toUpperCase().padEnd(7)}  ${i.code}  ${i.field}${i.positions ? ` (${i.positions})` : ''}\n  ${i.message}`);
  console.log(`\n${r.records} detail record(s), ${r.errors} error(s), ${r.warnings} warning(s).`);
}
process.exit(r.errors ? 1 : 0);
