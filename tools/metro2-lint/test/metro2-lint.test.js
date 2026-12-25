import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lint, buildRecord, buildFile, parseDate, FIELDS, SAMPLE_RECORD, sampleFile } from '../src/index.js';

const rec = (o = {}) => buildRecord({ ...SAMPLE_RECORD, ...o });
const codes = (r) => r.issues.map((i) => i.code);
const errCodes = (r) => r.issues.filter((i) => i.severity === 'error').map((i) => i.code);

test('layout matches the published Base Segment positions', () => {
  assert.deepEqual([FIELDS.accountStatus.start, FIELDS.accountStatus.end], [124, 125]);
  assert.deepEqual([FIELDS.dofd.start, FIELDS.dofd.end], [190, 197]);
  assert.deepEqual([FIELDS.ssn.start, FIELDS.ssn.end], [298, 306]);
  assert.deepEqual([FIELDS.ecoa.start, FIELDS.residenceCode.end], [325, 426]);
  assert.equal(rec().length, 426);
});

test('clean file has no errors (test SSN gives only a warning)', () => {
  const r = lint(buildFile([rec(), rec({ accountNumber: 'TEST000002' })]));
  assert.equal(r.records, 2);
  assert.equal(r.errors, 0, JSON.stringify(r.issues));
  assert.deepEqual([...new Set(codes(r))], ['SSN_NOT_ISSUED']);
});

test('wrong record length and RDW mismatch', () => {
  let r = lint(buildFile([rec().slice(0, 400)]));
  assert.ok(errCodes(r).includes('RECORD_LENGTH'));
  r = lint(buildFile([rec() + 'X']));
  assert.ok(errCodes(r).includes('RDW_MISMATCH'));
});

test('missing header, trailer and wrong trailer count', () => {
  assert.ok(errCodes(lint(rec() + '\n')).includes('NO_HEADER'));
  const f = buildFile([rec()]).replace('TRAILER000000001', 'TRAILER000000005');
  assert.ok(errCodes(lint(f)).includes('TRAILER_COUNT'));
  assert.deepEqual(errCodes(lint('')), ['EMPTY_FILE']);
});

test('file without line breaks is split by RDW', () => {
  const f = buildFile([rec(), rec({ accountNumber: 'TEST000002' })]).replace(/\n/g, '');
  const r = lint(f);
  assert.equal(r.records, 2);
  assert.equal(r.errors, 0);
});

test('CRLF line endings are accepted', () => {
  assert.equal(lint(buildFile([rec()]).replace(/\n/g, '\r\n')).errors, 0);
});

test('bad dates: impossible day, future-dated fields, DOFD before open', () => {
  assert.equal(parseDate('02292024'), 20240229);
  assert.ok(Number.isNaN(parseDate('02292025')));
  assert.equal(parseDate('00000000'), null);
  assert.ok(errCodes(lint(buildFile([rec({ dateOpened: '13012020' })]))).includes('INVALID_DATE'));
  assert.ok(errCodes(lint(buildFile([rec({ dateLastPayment: '12152026' })]))).includes('DATE_AFTER_DAI'));
  const r = lint(buildFile([rec({ accountStatus: '71', amountPastDue: '50', dofd: '01012019' })]));
  assert.ok(errCodes(r).includes('DOFD_BEFORE_OPEN'));
});

test('DOFD required for delinquent statuses, flagged on current', () => {
  assert.ok(errCodes(lint(buildFile([rec({ accountStatus: '80', amountPastDue: '300' })]))).includes('DOFD_REQUIRED'));
  assert.ok(!codes(lint(buildFile([rec({ accountStatus: '80', amountPastDue: '300', dofd: '06012026' })]))).includes('DOFD_REQUIRED'));
  assert.ok(codes(lint(buildFile([rec({ dofd: '06012026' })]))).includes('DOFD_ON_CURRENT'));
});

test('invalid codes', () => {
  const r = lint(buildFile([rec({ accountStatus: '99', portfolioType: 'X', ecoa: '9', complianceCode: 'ZZ', paymentHistory: 'A'.repeat(24), state: 'XX', zip: '123' })]));
  const e = errCodes(r);
  for (const c of ['INVALID_CODE', 'INVALID_ZIP']) assert.ok(e.includes(c));
  assert.ok(r.issues.some((i) => i.field === 'Account Status'));
  assert.ok(r.issues.some((i) => i.field === 'Payment History Profile'));
  assert.ok(r.issues.some((i) => i.field === 'ECOA Code'));
});

test('cross-field rules on balances, past due, rating, charge-off, terms', () => {
  assert.ok(errCodes(lint(buildFile([rec({ accountStatus: '13', paymentRating: '0' })]))).includes('BALANCE_NOT_ZERO'));
  assert.ok(errCodes(lint(buildFile([rec({ accountStatus: '13', currentBalance: '0' })]))).includes('PAYMENT_RATING_REQUIRED'));
  assert.ok(errCodes(lint(buildFile([rec({ amountPastDue: '10' })]))).includes('PAST_DUE_NOT_ALLOWED'));
  assert.ok(errCodes(lint(buildFile([rec({ accountStatus: '78', dofd: '08012026' })]))).includes('PAST_DUE_REQUIRED'));
  assert.ok(errCodes(lint(buildFile([rec({ accountStatus: '97', dofd: '03012026', amountPastDue: '1200' })]))).includes('CHARGE_OFF_AMOUNT_REQUIRED'));
  assert.ok(errCodes(lint(buildFile([rec({ termsDuration: '060' })]))).includes('TERMS_DURATION'));
  assert.ok(errCodes(lint(buildFile([rec({ portfolioType: 'I', termsDuration: 'REV' })]))).includes('TERMS_DURATION'));
});

test('non-numeric amount and duplicate accounts', () => {
  const bad = rec().split('');
  bad.splice(FIELDS.currentBalance.start - 1, 9, ...'12,00.00 ');
  assert.ok(errCodes(lint(buildFile([bad.join('')]))).includes('NOT_NUMERIC'));
  const r = lint(buildFile([rec(), rec()]));
  assert.ok(errCodes(r).includes('DUPLICATE_ACCOUNT'));
});

test('delete requests (DA) skip status cross-checks', () => {
  assert.equal(lint(buildFile([rec({ accountStatus: 'DA', amountPastDue: '10' })])).errors, 0);
});

test('sample file shows its deliberate mistakes', () => {
  const r = lint(sampleFile());
  assert.equal(r.records, 4);
  const e = errCodes(r);
  for (const c of ['DOFD_REQUIRED', 'INVALID_DATE', 'CHARGE_OFF_AMOUNT_REQUIRED', 'INVALID_CODE']) assert.ok(e.includes(c), c);
});
