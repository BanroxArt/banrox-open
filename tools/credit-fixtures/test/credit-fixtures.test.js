import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rng, generateAccounts, nextMonth, formatBase, formatMetro2File, BASE_LAYOUT, generateReport, formatReportText, monthEnd } from '../src/index.js';

const DELINQ = ['11', '71', '78', '80', '82', '83', '84'];

test('rng is deterministic per seed', () => {
  const a = rng(42), b = rng(42), c = rng(43);
  const xs = [a(), a(), a()];
  assert.deepEqual(xs, [b(), b(), b()]);
  assert.notEqual(xs[0], c());
});

test('same seed gives identical files, different seed differs', () => {
  const f = (seed) => formatMetro2File(generateAccounts({ seed, count: 25 }));
  assert.equal(f(7), f(7));
  assert.notEqual(f(7), f(8));
});

test('base layout covers 426 bytes with no gaps', () => {
  let pos = 1;
  for (const [, start, len] of BASE_LAYOUT) { assert.equal(start, pos); pos += len; }
  assert.equal(pos - 1, 426);
});

test('every line is 426 chars; header, trailer count and fields line up', () => {
  const recs = generateAccounts({ seed: 3, count: 12 });
  const lines = formatMetro2File(recs).split('\n').slice(0, -1);
  assert.equal(lines.length, 14);
  for (const l of lines) assert.equal(l.length, 426);
  assert.equal(lines[0].slice(4, 10), 'HEADER');
  assert.equal(lines.at(-1).slice(4, 11), 'TRAILER');
  assert.equal(Number(lines.at(-1).slice(11, 20)), 12);
  const base = lines[1], r = recs[0];
  assert.equal(base.slice(42, 72).trim(), r.consumerAccountNumber);
  assert.equal(base.slice(123, 125), r.accountStatus);
  assert.equal(Number(base.slice(154, 163)), r.currentBalance);
  assert.equal(base.slice(297, 306), r.ssn);
});

test('only synthetic 666 SSNs', () => {
  for (const r of generateAccounts({ seed: 9, count: 200 })) assert.match(r.ssn, /^666\d{6}$/);
  assert.match(generateReport({ seed: 9 }).consumer.ssn, /^666-\d{2}-\d{4}$/);
});

test('generated accounts are internally consistent', () => {
  for (const a of generateAccounts({ seed: 11, count: 300 })) {
    const k = DELINQ.indexOf(a.accountStatus);
    if (k === 0) { assert.equal(a.amountPastDue, 0); assert.equal(a.dofd, null); }
    if (k > 0) { assert.ok(a.amountPastDue > 0); assert.ok(a.dofd); assert.equal(a.paymentHistory[0], String(k)); }
    if (a.accountStatus === '13') { assert.equal(a.currentBalance, 0); assert.ok(a.dateClosed); }
    if (a.accountStatus === '97') { assert.ok(a.dofd); assert.ok(a.originalChargeOff > 0); assert.equal(a.paymentHistory[0], 'L'); }
    assert.equal(a.paymentHistory.length, 24);
    assert.ok(a.dateOpened < a.dateAccountInfo);
  }
});

test('nextMonth only makes logical moves', () => {
  const m1 = generateAccounts({ seed: 5, count: 400 });
  const m2 = nextMonth(m1, { seed: 6 });
  assert.equal(m2[0].dateAccountInfo, monthEnd(m1[0].dateAccountInfo, 1));
  m1.forEach((a, i) => {
    const b = m2[i];
    assert.equal(b.dateOpened, a.dateOpened);
    assert.equal(b.paymentHistory.slice(1), a.paymentHistory.slice(0, 23));
    const ka = DELINQ.indexOf(a.accountStatus), kb = DELINQ.indexOf(b.accountStatus);
    if (ka >= 0 && kb >= 0) assert.ok(kb <= ka + 1, `${a.accountStatus} -> ${b.accountStatus}`);
    if (a.dofd && b.dofd) assert.equal(b.dofd, a.dofd);
    if (['13', '97'].includes(a.accountStatus)) assert.equal(b.accountStatus, a.accountStatus);
    if (a.accountStatus === '13') assert.equal(b.currentBalance, 0);
  });
});

test('report JSON and text carry the same accounts', () => {
  const rep = generateReport({ seed: 21, accounts: 5 });
  assert.equal(rep.tradelines.length, 5);
  const txt = formatReportText(rep);
  for (const t of rep.tradelines) assert.ok(txt.includes(`Account Number: ${t.accountNumber}`));
  assert.ok(txt.includes('PERSONAL INFORMATION') && txt.includes('INQUIRIES'));
});

test('formatBase pads and truncates', () => {
  const line = formatBase({ surname: 'X'.repeat(40), currentBalance: 12.6, dateOpened: '2020-02-29' });
  assert.equal(line.length, 426);
  assert.equal(line.slice(231, 256), 'X'.repeat(25));
  assert.equal(line.slice(154, 163), '000000013');
  assert.equal(line.slice(75, 83), '02292020');
  assert.equal(line.slice(189, 197), '00000000');
});

test('generated Metro 2 files pass metro2-lint with no errors (same header layout)', async () => {
  const { lint } = await import('../../metro2-lint/src/index.js');
  const r = lint(formatMetro2File(generateAccounts({ seed: 7, count: 25 })));
  assert.deepEqual(r.issues.filter((i) => i.severity === 'error'), []);
});
