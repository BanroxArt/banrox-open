import { test } from 'node:test';
import assert from 'node:assert/strict';
import { decode, decodeOne, SAMPLE_REPORT } from '../src/index.js';

test('DOFD reject is about DOFD, not account status', () => {
  const x = decodeOne('REC 000002 ACCT TEST000002 ERR DATE OF FIRST DELINQUENCY REQUIRED FOR ACCOUNT STATUS 71');
  assert.equal(x.topic, 'dofd');
  assert.equal(x.positions, '190-197');
  assert.equal(x.record, 2);
  assert.equal(x.account, 'TEST000002');
  assert.match(x.explanation, /missing or blank/);
});

test('account number token does not hijack the topic', () => {
  assert.equal(decodeOne('ACCT 12345 INVALID ECOA CODE').topic, 'ecoa');
  assert.equal(decodeOne('Account number 99-123: duplicate account').topic, 'accountNumber');
});

test('specific topics beat generic ones', () => {
  assert.equal(decodeOne('AMOUNT PAST DUE INCONSISTENT WITH STATUS').topic, 'pastDue');
  assert.equal(decodeOne('CURRENT BALANCE MUST BE ZERO FOR STATUS 13').topic, 'balance');
  assert.equal(decodeOne('ORIGINAL CHARGE-OFF AMOUNT MISSING').topic, 'chargeOff');
  assert.equal(decodeOne('Date of account information is in the future').topic, 'dai');
  assert.equal(decodeOne('DATE INVALID').topic, 'date');
  assert.equal(decodeOne('Record length not equal to RDW').topic, 'rdw');
});

test('reject kinds add a plain reason', () => {
  assert.match(decodeOne('invalid portfolio type').explanation, /not one the bureau accepts/);
  assert.match(decodeOne('payment rating conflicts with status').explanation, /does not agree/);
});

test('unknown codes are reported, not guessed', () => {
  const x = decodeOne('ERR CODE 0417');
  assert.equal(x.topic, 'unknown');
  assert.equal(x.fix, '');
});

test('decode skips blanks, comments and a CSV header, and counts topics', () => {
  const r = decode('record,account,message\n\n# note\n12,A1,SSN INVALID\n13,A2,SSN INVALID\n14,A3,ZZZ\n');
  assert.equal(r.rejects, 3);
  assert.equal(r.recognised, 2);
  assert.equal(r.unknown, 1);
  assert.deepEqual(r.byTopic, { ssn: 2, unknown: 1 });
  assert.equal(r.items[0].line, 4);
});

test('empty input', () => {
  assert.equal(decode('').rejects, 0);
});

test('sample report decodes', () => {
  const r = decode(SAMPLE_REPORT);
  assert.equal(r.rejects, 8);
  assert.equal(r.unknown, 1);
  assert.deepEqual(r.items.map((x) => x.topic), ['dofd', 'chargeOff', 'balance', 'ecoa', 'rdw', 'ssn', 'trailer', 'unknown']);
});
