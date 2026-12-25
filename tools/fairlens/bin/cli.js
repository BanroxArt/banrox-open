#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseCSV, analyze } from '../src/index.js';

const args = process.argv.slice(2);
const valued = ['--group', '--outcome', '--score', '--reference', '--threshold', '--min-n'];
const flag = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
const file = args.find((a, i) => !a.startsWith('--') && !valued.includes(args[i - 1]));

if (!file || args.includes('--help')) {
  console.log(`Usage: fairlens <decisions.csv> [--group group] [--outcome approved] [--score score]
                [--reference <group>] [--threshold 0.8] [--min-n 30] [--json]
The outcome column takes approved/denied, yes/no or 1/0.`);
  process.exit(args.includes('--help') ? 0 : 1);
}

const pct = (x) => (x * 100).toFixed(1) + '%';
const num = (x, d = 3) => (x == null ? '-' : x.toFixed(d));

try {
  const res = analyze(parseCSV(readFileSync(file, 'utf8')), {
    group: flag('--group'), outcome: flag('--outcome'), score: flag('--score'), reference: flag('--reference'),
    threshold: flag('--threshold') ? Number(flag('--threshold')) : undefined,
    minN: flag('--min-n') ? Number(flag('--min-n')) : undefined,
  });
  if (args.includes('--json')) { console.log(JSON.stringify(res, null, 2)); process.exit(0); }
  console.log(`Reference group: ${res.reference}   Four-fifths threshold: ${res.threshold}\n`);
  console.log(['group', 'n', 'approval', 'AIR', 'denial gap', 'z', 'p', 'SMD'].map((h) => h.padEnd(11)).join(''));
  for (const g of res.groups) {
    console.log([
      g.group + (g.reference ? ' *' : ''), g.n, pct(g.approvalRate), num(g.air),
      (g.denialGapPts >= 0 ? '+' : '') + g.denialGapPts.toFixed(1) + ' pts', num(g.z, 2), num(g.p), num(g.smd),
    ].map((v) => String(v).padEnd(11)).join(''));
  }
  if (res.warnings.length) console.log('\nWarnings:\n' + res.warnings.map((w) => '  - ' + w).join('\n'));
  console.log('\nScreening aid only. Not a legal fair-lending determination.');
} catch (e) {
  console.error(`error: ${e.message}`);
  process.exit(1);
}
