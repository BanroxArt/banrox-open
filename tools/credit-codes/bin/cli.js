#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { lookup, listCategory, CATEGORIES } from '../src/index.js';

const args = process.argv.slice(2);
const opt = (name) => { const i = args.indexOf(name); return i >= 0 ? args.splice(i, 2)[1] : undefined; };
const json = args.includes('--json');
const category = opt('--category');
const file = opt('--file');
const positional = args.filter((a) => !a.startsWith('--'));

if (args.includes('-h') || args.includes('--help')) {
  console.log(`Usage: credit-codes <code or words>... [--category <name>] [--json]
       credit-codes --list                     list categories
       credit-codes --category ecoa            list every code in a category
       credit-codes --file codes.txt           one query per line (or pipe them on stdin)
Categories: ${Object.keys(CATEGORIES).join(', ')}
Exit code 1 when a query matches nothing.`);
  process.exit(0);
}
if (args.includes('--list')) {
  const rows = Object.entries(CATEGORIES).map(([k, c]) => ({ category: k, title: c.title, positions: c.positions, codes: Object.keys(c.codes).length, complete: c.complete }));
  console.log(json ? JSON.stringify(rows, null, 2) : rows.map((r) => `${r.category.padEnd(22)} ${r.title} (positions ${r.positions}), ${r.codes} codes${r.complete ? '' : ', partial list'}`).join('\n'));
  process.exit(0);
}

let queries = positional;
try {
  if (!queries.length && (file || !process.stdin.isTTY)) queries = readFileSync(file ?? 0, 'utf8').split(/\r?\n/).map((s) => s.trim()).filter(Boolean);
} catch (e) { console.error(`Cannot read ${file ?? 'stdin'}: ${e.message}`); process.exit(2); }

let results;
try {
  results = !queries.length && category ? [{ query: `--category ${category}`, matches: listCategory(category) }]
    : queries.map((q) => ({ query: q, matches: lookup(q, category) }));
} catch (e) { console.error(e.message); process.exit(2); }
if (!results.length) { console.error('Give a code or words to look up. Try --help.'); process.exit(2); }

if (json) console.log(JSON.stringify(results, null, 2));
else for (const r of results) {
  console.log(`${r.query}:`);
  if (!r.matches.length) console.log('  No match.');
  for (const m of r.matches) console.log(`  ${m.title} ${m.code} (positions ${m.positions}): ${m.meaning}`);
}
process.exit(results.some((r) => !r.matches.length) ? 1 : 0);
