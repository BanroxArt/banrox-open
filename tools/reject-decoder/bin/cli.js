#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { decode } from '../src/index.js';

const args = process.argv.slice(2);
if (args.includes('-h') || args.includes('--help') || (!args.some((a) => !a.startsWith('-')) && process.stdin.isTTY)) {
  console.log('Usage: reject-decoder <reject-report.txt> [--json]\n       cat report.txt | reject-decoder [--json]\nExplains bureau reject messages in plain words. Exit code 1 when the report lists any rejects.');
  process.exit(0);
}
const file = args.find((a) => !a.startsWith('-'));
let text;
try { text = readFileSync(file ?? 0, 'utf8'); } catch (e) { console.error(`Cannot read ${file ?? 'stdin'}: ${e.message}`); process.exit(2); }
const r = decode(text);

if (args.includes('--json')) console.log(JSON.stringify(r, null, 2));
else {
  for (const x of r.items) {
    const where = [x.record != null && `record ${x.record}`, x.account && `account ${x.account}`].filter(Boolean).join(', ');
    console.log(`line ${x.line}${where ? ` (${where})` : ''}: ${x.field || 'Not recognized'}${x.positions ? ` [positions ${x.positions}]` : ''}`);
    console.log(`  ${x.explanation}`);
    if (x.fix) console.log(`  Fix: ${x.fix}`);
    console.log(`  Bureau said: ${x.raw}\n`);
  }
  console.log(`${r.rejects} reject(s), ${r.recognised} explained, ${r.unknown} not recognized.`);
}
process.exit(r.rejects ? 1 : 0);
