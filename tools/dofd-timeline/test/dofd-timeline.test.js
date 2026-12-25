import { test } from 'node:test';
import assert from 'node:assert/strict';
import { findDofd, purgeDate, timeline, parseHistory, addDays, addYears } from '../src/index.js';

const cured_then_chargeoff = '2019-04:OK 2019-05:30 2019-06:60 2019-07:OK 2020-01:OK 2020-02:30 2020-03:60 2020-04:90 2020-05:120 2020-06:150 2020-07:CO';

test('DOFD is the start of the uncured run before the charge-off, not an earlier cured one', () => {
  const r = findDofd(cured_then_chargeoff, { dueDay: 15 });
  assert.equal(r.runStart, '2020-02');
  assert.equal(r.dofd, '2020-01-15'); // the payment due the month before the first 30
  assert.equal(r.terminal.status, 'CO');
});

test('7 years plus 180 days, through leap-year February', () => {
  const t = timeline(cured_then_chargeoff, { dueDay: 15 });
  assert.equal(t.item.clockStarts, '2020-07-13');
  assert.equal(t.item.purge, '2027-07-13');
  assert.deepEqual(t.lateMarks.map((l) => [l.month, l.dropsOff]), [['2019-05', '2026-05-01'], ['2019-06', '2026-06-01']]);
  assert.equal(t.events.at(-1).label, 'Must stop being reported');
});

test('180 days landing on Feb 29, then 7 years clamps to Feb 28', () => {
  assert.equal(addDays('2023-09-02', 180), '2024-02-29');
  assert.equal(purgeDate('collection', '2023-09-02').purge, '2031-02-28');
  assert.equal(addYears('2024-02-29', 4), '2028-02-29');
});

test('due day 31 clamps to the end of a short month', () => {
  assert.equal(findDofd('2021-02:OK 2021-03:30 2021-04:CL', { dueDay: 31 }).dofd, '2021-02-28');
  assert.equal(findDofd('2024-02:OK 2024-03:30 2024-04:CL', { dueDay: 31 }).dofd, '2024-02-29');
});

test('a run that starts at 60 days counts back two months; year boundary', () => {
  assert.equal(findDofd('2022-12:OK 2023-02:60 2023-03:90 2023-04:CO', { dueDay: 10 }).dofd, '2022-12-10');
});

test('collection with no late marks warns that the start is estimated', () => {
  const r = findDofd([{ month: '2024-01', status: 'ok' }, { month: '2024-05', status: 'cl' }]);
  assert.equal(r.dofd, '2024-04-01');
  assert.match(r.warnings[0], /estimated/);
});

test('history that is current has no DOFD', () => {
  assert.equal(findDofd('2024-01:OK 2024-02:OK').dofd, null);
  assert.equal(timeline('2024-01:OK 2024-02:30 2024-03:OK').lateMarks[0].dropsOff, '2031-02-01');
});

test('other reporting periods', () => {
  assert.equal(purgeDate('bankruptcy', '2016-02-29').purge, '2026-02-28');
  assert.equal(purgeDate('chapter13', '2020-06-30').purge, '2030-06-30');
  assert.equal(purgeDate('judgment', '2019-03-31').purge, '2026-03-31');
  assert.equal(purgeDate('judgment', '2019-03-31', { solYears: 10 }).purge, '2029-03-31'); // longer statute of limitations wins
  assert.equal(purgeDate('paidTaxLien', '2018-12-31').purge, '2025-12-31');
  assert.equal(purgeDate('conviction', '2010-01-01').purge, null);
});

test('given DOFD overrides the history (for example to check re-aging) and asOf', () => {
  const t = timeline('2023-01:OK 2023-02:CL', { dofd: '2019-08-01', asOf: '2026-12-24' });
  assert.equal(t.item.purge, '2027-01-28');
  assert.equal(t.stillReportable, true);
  assert.equal(timeline('2023-01:OK 2023-02:CL', { dofd: '2019-08-01', asOf: '2027-01-28' }).stillReportable, false);
});

test('input validation', () => {
  assert.throws(() => parseHistory('2024-13:OK'), /Invalid month/);
  assert.throws(() => parseHistory('2024-01:45'), /Unknown status/);
  assert.throws(() => parseHistory('2024-01:OK 2024-01:30'), /twice/);
  assert.throws(() => purgeDate('medical', '2024-01-01'), /Unknown item type/);
});
