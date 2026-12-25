#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { parseReport, extractPdfText } from '../src/index.js';

const { values: o, positionals: [file] } = parseArgs({ allowPositionals: true, options: { json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' } } });
if (o.help || !file) {
  console.log(`credit-report-parser: turn credit report text into structured data

Usage: credit-report-parser <report.txt | report.pdf | -> [--json]

Use - to read text from stdin. PDF support is best effort (standard fonts only);
if a PDF comes back empty, copy its text out of a PDF viewer and pass that instead.`);
  process.exit(o.help ? 0 : 2);
}
let text;
try {
  const bytes = readFileSync(file === '-' ? 0 : file);
  text = bytes.subarray(0, 4).toString('latin1') === '%PDF' ? await extractPdfText(new Uint8Array(bytes)) : bytes.toString('utf8');
} catch (e) { console.error(e.message); process.exit(2); }
if (!text.trim()) { console.error('No text could be read. If this is a PDF, copy its text and pass it as a .txt file.'); process.exit(1); }

const r = parseReport(text);
if (o.json) { console.log(JSON.stringify(r, null, 2)); process.exit(0); }
const money = (n) => (n == null ? '-' : '$' + n.toLocaleString('en-US'));
const P = r.personal, s = r.summary;
console.log(`Report date: ${r.reportDate ?? 'not found'}`);
console.log(`Name: ${P.names.join(' / ') || 'not found'}${P.ssnLast4 ? `   SSN: ${P.ssnLast4}` : ''}${P.dob ? `   DOB: ${P.dob}` : ''}`);
for (const a of P.addresses) console.log(`${a.current ? 'Address' : 'Previous'}: ${a.text}`);
console.log(`\nAccounts: ${s.tradelines} (${s.open} open, ${s.negative} negative)  Balance ${money(s.totalBalance)}  Past due ${money(s.totalPastDue)}${s.revolvingUtilization != null ? `  Revolving use ${s.revolvingUtilization}%` : ''}`);
for (const t of r.tradelines) console.log(`  ${t.negative ? '!' : ' '} ${(t.creditor ?? '(no name)').padEnd(32)} ${(t.accountNumber ?? '').padEnd(14)} ${money(t.balance).padStart(10)}  ${t.status ?? ''}`);
console.log(`\nInquiries: ${r.inquiries.length}`);
for (const q of r.inquiries) console.log(`    ${q.date ?? '?'}  ${q.creditor ?? ''}`);
console.log(`\nPublic records: ${r.publicRecords.length}`);
for (const p of r.publicRecords) console.log(`    ${p.dateFiled ?? '?'}  ${p.type ?? ''}  ${p.status ?? ''}`);
if (r.unparsed.length) console.log(`\nLines not understood (${r.unparsed.length}):\n` + r.unparsed.map((u) => `    [${u.section}] ${u.line}`).join('\n'));
for (const w of r.warnings) console.log(`\nWarning: ${w}`);
