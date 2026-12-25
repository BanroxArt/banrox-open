import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lint, buildRecord, buildFile, LAYOUT, SAMPLE_DETAIL, sampleFile } from '../src/index.js';

const d = (o = {}) => ({ ...SAMPLE_DETAIL, ...o });
const errCodes = (r) => r.issues.filter((i) => i.severity === 'error').map((i) => i.code);
const warnCodes = (r) => r.issues.filter((i) => i.severity === 'warning').map((i) => i.code);

test('layout fits in the record length', () => {
  const last = Object.values(LAYOUT.detail).at(-1);
  assert.ok(last.end <= LAYOUT.recordLength);
  assert.equal(buildRecord('detail', d()).length, 300);
});

test('clean file passes with no issues', () => {
  const r = lint(buildFile([d(), d({ accountNumber: 'BIZ0002' })]));
  assert.equal(r.records, 2);
  assert.deepEqual(r.issues, []);
});

test('wrong record length and unknown record type', () => {
  const f = buildFile([d()]).split('\n');
  f[1] = f[1].slice(0, 290);
  assert.ok(errCodes(lint(f.join('\n'))).includes('RECORD_LENGTH'));
  const g = buildFile([d()]).split('\n');
  g[1] = 'Z' + g[1].slice(1);
  assert.ok(errCodes(lint(g.join('\n'))).includes('RECORD_TYPE'));
});

test('header, trailer, trailer count and balance', () => {
  const lines = buildFile([d()]).trim().split('\n');
  assert.ok(errCodes(lint(lines.slice(1).join('\n'))).includes('NO_HEADER'));
  assert.ok(errCodes(lint(lines.slice(0, -1).join('\n'))).includes('NO_TRAILER'));
  lines[2] = buildRecord('trailer', { recordCount: 3, balanceTotal: 1 });
  const e = errCodes(lint(lines.join('\n')));
  assert.ok(e.includes('TRAILER_COUNT') && e.includes('TRAILER_BALANCE'));
  assert.deepEqual(errCodes(lint('')), ['EMPTY_FILE']);
});

test('aging buckets must add up to total balance', () => {
  assert.ok(errCodes(lint(buildFile([d({ current: '5000' })]))).includes('AGING_MISMATCH'));
});

test('bad dates and date order', () => {
  assert.ok(errCodes(lint(buildFile([d({ dateOpened: '02302021' })]))).includes('INVALID_DATE'));
  assert.ok(errCodes(lint(buildFile([d({ dateLastSale: '12152026' })]))).includes('DATE_AFTER_REPORTED'));
  assert.ok(errCodes(lint(buildFile([d({ dateLastSale: '01012020' })]))).includes('SALE_BEFORE_OPEN'));
  assert.ok(errCodes(lint(buildFile([d({ dateReported: '' })]))).includes('REQUIRED'));
});

test('EIN prefix, missing EIN, state, zip, status, required name', () => {
  assert.ok(errCodes(lint(buildFile([d({ taxId: '070000001' })]))).includes('TAX_ID_PREFIX'));
  assert.ok(warnCodes(lint(buildFile([d({ taxId: '' })]))).includes('TAX_ID_MISSING'));
  const e = errCodes(lint(buildFile([d({ state: 'ZZ', zip: '4300', accountStatus: 'Q', businessName: '' })])));
  for (const c of ['INVALID_CODE', 'INVALID_ZIP', 'REQUIRED']) assert.ok(e.includes(c), c);
});

test('non-numeric amount and duplicate accounts', () => {
  const lines = buildFile([d()]).split('\n');
  const f = LAYOUT.detail.creditLimit;
  lines[1] = lines[1].slice(0, f.start - 1) + '25,000.00' + lines[1].slice(f.end);
  assert.ok(errCodes(lint(lines.join('\n'))).includes('NOT_NUMERIC'));
  assert.ok(errCodes(lint(buildFile([d(), d()]))).includes('DUPLICATE_ACCOUNT'));
});

test('status warnings', () => {
  assert.ok(warnCodes(lint(buildFile([d({ accountStatus: 'C' })]))).includes('CLOSED_WITH_BALANCE'));
  assert.ok(warnCodes(lint(buildFile([d({ accountStatus: 'X', totalBalance: '0', current: '0', days1to30: '0' })]))).includes('DEROGATORY_ZERO_BALANCE'));
  assert.ok(warnCodes(lint(buildFile([d({ totalBalance: '30000', current: '30000', days1to30: '0' })]))).includes('OVER_LIMIT'));
});

test('a custom layout is honoured', () => {
  const layout = { ...LAYOUT, recordLength: 280 };
  const r = lint(buildFile([d()], {}, layout), layout);
  assert.equal(r.errors, 0);
});

test('sample file shows its deliberate mistakes', () => {
  const e = errCodes(lint(sampleFile()));
  for (const c of ['TAX_ID_PREFIX', 'AGING_MISMATCH', 'INVALID_DATE']) assert.ok(e.includes(c), c);
});
