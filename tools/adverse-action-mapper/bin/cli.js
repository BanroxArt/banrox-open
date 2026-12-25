#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { mapReasons, scoreDisclosure, noticeText } from '../src/index.js';

const args = process.argv.slice(2);
const json = args.includes('--json');
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const file = args.find((a, i) => !a.startsWith('--') && !['--map', '--max'].includes(args[i - 1]));

if (!file || args.includes('--help')) {
  console.log(`Usage: adverse-action-mapper <input.json> [--map map.json] [--max 4] [--json]

input.json: { "reasons": [{ "code": "dti_high", "contribution": 0.31 }, ...],
              "score": { "score": 612, "rangeLow": 300, "rangeHigh": 850, "date": "2026-12-01",
                         "source": "Example Bureau", "keyFactors": ["..."] } }   (score is optional)
map.json:   { "<code>": "<reason text>" }  replaces the built-in example map`);
  process.exit(args.includes('--help') ? 0 : 1);
}

try {
  const input = JSON.parse(readFileSync(file, 'utf8'));
  const opts = {};
  if (flag('--map')) opts.map = JSON.parse(readFileSync(flag('--map'), 'utf8'));
  if (flag('--max')) opts.max = Number(flag('--max'));
  const mapped = mapReasons(input.reasons, opts);
  const disclosure = input.score ? scoreDisclosure(input.score) : null;
  if (json) console.log(JSON.stringify({ ...mapped, disclosure }, null, 2));
  else {
    console.log(noticeText(mapped, disclosure));
    for (const w of [...mapped.warnings, ...(disclosure?.warnings ?? [])]) console.log(`\nwarning: ${w}`);
  }
} catch (e) {
  console.error(`error: ${e.message}`);
  process.exit(1);
}
