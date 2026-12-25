import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseMetro2, diffMetro2 } from '../src/index.js';
// Synthetic data from the sibling fixtures package (relative import keeps this tool dependency-free).
import { generateAccounts, nextMonth, formatMetro2File, formatBase } from '../../credit-fixtures/src/index.js';

const m1 = generateAccounts({ seed: 31, count: 60 });
const clean2 = nextMonth(m1, { seed: 32 });
const rules = (res) => res.findings.map((f) => f.rule);
const pick = (recs, pred) => recs.findIndex(pred);

test('parses what credit-fixtures writes', () => {
  const p = parseMetro2(formatMetro2File(m1));
  assert.equal(p.records.length, 60);
  assert.deepEqual(p.errors, []);
  assert.equal(p.header.activityDate, '2026-11-30');
  const a = p.records[0], b = m1[0];
  for (const f of ['consumerAccountNumber', 'accountStatus', 'dateOpened', 'currentBalance', 'dofd', 'paymentHistory', 'ssn']) assert.equal(a[f], b[f], f);
});

test('a logical month-over-month roll produces no warnings', () => {
  const res = diffMetro2(formatMetro2File(m1), formatMetro2File(clean2));
  const bad = res.findings.filter((f) => f.severity !== 'info');
  assert.deepEqual(bad, []);
  assert.equal(res.previous.accounts, 60);
});

function withChange(mutate) {
  const m2 = clean2.map((r) => ({ ...r }));
  mutate(m2);
  return diffMetro2(formatMetro2File(m1), formatMetro2File(m2));
}

test('flags a changed DOFD', () => {
  const i = pick(clean2, (r) => r.dofd && m1[clean2.indexOf(r)].dofd);
  assert.ok(i >= 0, 'fixture has a continuing delinquency');
  const res = withChange((m2) => { m2[i].dofd = '2026-01-15'; });
  assert.ok(rules(res).includes('DOFD_CHANGED'));
  assert.equal(res.findings.find((f) => f.rule === 'DOFD_CHANGED').severity, 'high');
});

test('flags a changed date opened', () => {
  assert.ok(rules(withChange((m2) => { m2[0].dateOpened = '2019-05-05'; })).includes('DATE_OPENED_CHANGED'));
});

test('flags a status that skips buckets', () => {
  const i = pick(clean2, (r, j) => r.accountStatus === '11' && m1[j].accountStatus === '11' && r.currentBalance > 0);
  const res = withChange((m2) => { Object.assign(m2[i], { accountStatus: '80', amountPastDue: 300, dofd: '2026-09-01' }); });
  assert.ok(rules(res).includes('STATUS_SKIPPED_BUCKETS'));
});

test('flags a balance rising on a closed account', () => {
  const i = pick(m1, (r) => r.accountStatus === '13');
  assert.ok(i >= 0);
  const res = withChange((m2) => { m2[i].currentBalance = 250; });
  assert.ok(rules(res).includes('BALANCE_ROSE_ON_CLOSED'));
  assert.ok(rules(res).includes('PAID_WITH_BALANCE'));
});

test('flags vanished, renumbered and new accounts', () => {
  const res = withChange((m2) => {
    m2.splice(5, 1); // vanished
    m2[6].consumerAccountNumber = 'RENUM000001'; // same consumer, same open date
    m2.push({ ...m2[7], consumerAccountNumber: 'BRANDNEW01', ssn: '666990001', dateOpened: '2026-12-10' });
  });
  const r = rules(res);
  assert.ok(r.includes('ACCOUNT_MISSING'));
  assert.ok(r.includes('ACCOUNT_RENUMBERED'));
  assert.ok(r.includes('NEW_ACCOUNT'));
});

test('flags rewritten payment history and duplicates', () => {
  const res = withChange((m2) => { const h = m2[2].paymentHistory; m2[2].paymentHistory = h.slice(0, 10) + (h[10] === '3' ? '0' : '3') + h.slice(11); m2.push({ ...m2[3] }); });
  assert.ok(rules(res).includes('HISTORY_REWRITTEN'));
  assert.ok(rules(res).includes('DUPLICATE_ACCOUNT'));
});

test('flags DOFD removed while still delinquent', () => {
  const i = pick(clean2, (r, j) => r.dofd && m1[j].dofd && r.accountStatus !== '11');
  const res = withChange((m2) => { m2[i].dofd = null; });
  assert.ok(rules(res).includes('DOFD_REMOVED'));
  assert.ok(rules(res).includes('DOFD_MISSING'));
});

test('reports bad fields and short lines instead of crashing', () => {
  const good = formatBase(m1[0]);
  const badDate = good.slice(0, 75) + '13452020' + good.slice(83);
  const badNum = good.slice(0, 154) + '12AB56789' + good.slice(163);
  const p = parseMetro2([badDate, badNum, 'too short'].join('\r\n'));
  assert.equal(p.records.length, 2);
  assert.equal(p.errors.length, 3);
  assert.equal(p.records[0].dateOpened, null);
});

test('accepts a file without line breaks and lines stripped of trailing blanks', () => {
  const lines = m1.slice(0, 3).map(formatBase);
  assert.equal(parseMetro2(lines.join('')).records.length, 3);
  assert.equal(parseMetro2(lines.map((l) => l.trimEnd()).join('\n')).records.length, 3);
});

test('empty input gives an empty result', () => {
  const res = diffMetro2('', '');
  assert.deepEqual(res.findings, []);
  assert.equal(res.current.accounts, 0);
});
