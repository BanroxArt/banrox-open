import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, addMonths, addBusinessDays, federalHolidays, holidayName, isBusinessDay, deadline, disputeClock, status, parseDate } from '../src/index.js';

test('30 calendar days across month ends and leap years', () => {
  assert.equal(addDays('2024-01-31', 30), '2024-03-01'); // leap February
  assert.equal(addDays('2025-01-31', 30), '2025-03-02');
  assert.equal(addDays('2026-12-15', 30), '2027-01-14'); // year end
  assert.equal(deadline('reinvestigation', '2026-03-02').due, '2026-04-01');
});

test('2026 federal holidays, observed dates', () => {
  const h = Object.fromEntries(federalHolidays(2026).map((x) => [x.name, x.date]));
  assert.equal(h['Birthday of Martin Luther King, Jr.'], '2026-01-19');
  assert.equal(h['Washington\'s Birthday'], '2026-02-16');
  assert.equal(h['Memorial Day'], '2026-05-25');
  assert.equal(h['Independence Day'], '2026-07-03'); // July 4 is a Saturday
  assert.equal(h['Labor Day'], '2026-09-07');
  assert.equal(h['Thanksgiving Day'], '2026-11-26');
  assert.equal(h['Christmas Day'], '2026-12-25');
});

test('Saturday New Year is observed on Dec 31 of the year before', () => {
  assert.equal(holidayName('2021-12-31'), 'New Year\'s Day');
  assert.equal(isBusinessDay('2021-12-31'), false);
  assert.equal(holidayName('2027-12-24'), 'Christmas Day');
  assert.equal(holidayName('2027-06-18'), 'Juneteenth National Independence Day');
  assert.equal(holidayName('2020-06-19'), null); // before Juneteenth became a holiday
});

test('business days skip weekends and holidays', () => {
  assert.equal(addBusinessDays('2026-12-23', 5), '2026-12-31'); // skips Christmas and the weekend
  assert.equal(addBusinessDays('2026-07-02', 5), '2026-07-10'); // skips observed July 3
  assert.equal(addBusinessDays('2026-12-23', 5, { holidays: false }), '2026-12-30');
  assert.equal(addBusinessDays('2026-12-31', 1), '2027-01-04'); // Jan 1 holiday, then weekend
  assert.equal(addBusinessDays('2026-03-07', 1), '2026-03-09'); // from a Saturday
});

test('45-day extension only when extra info arrives inside the 30 days', () => {
  const ext = disputeClock({ received: '2026-03-02', extraInfo: '2026-03-20' }).find((d) => d.id.startsWith('reinv'));
  assert.equal(ext.id, 'reinvestigationExtended');
  assert.equal(ext.due, '2026-04-16');
  const edge = disputeClock({ received: '2026-03-02', extraInfo: '2026-04-01' }).find((d) => d.id.startsWith('reinv'));
  assert.equal(edge.id, 'reinvestigationExtended'); // day 30 still counts
  const late = disputeClock({ received: '2026-03-02', extraInfo: '2026-04-05' }).find((d) => d.id.startsWith('reinv'));
  assert.equal(late.id, 'reinvestigation');
  assert.equal(late.due, '2026-04-01');
  assert.match(late.note, /outside the 30-day period/);
});

test('full dispute clock with later steps, sorted by due date', () => {
  const c = disputeClock({ received: '2026-11-20', completed: '2026-12-21', reinserted: '2026-12-22' });
  assert.deepEqual(c.map((d) => [d.id, d.due]), [
    ['notifyFurnisher', '2026-11-30'], // Thanksgiving Nov 26 skipped
    ['reinvestigation', '2026-12-20'],
    ['resultsNotice', '2026-12-29'],
    ['reinsertionNotice', '2026-12-30'],
  ]);
  assert.match(c[2].note, /1 day\(s\) after the 30-day limit/);
});

test('alert expiry clamps Feb 29', () => {
  assert.equal(addMonths('2024-02-29', 12), '2025-02-28');
  assert.equal(deadline('extendedFraudAlert', '2024-02-29').due, '2031-02-28');
  assert.equal(addMonths('2026-01-31', 1), '2026-02-28');
});

test('status and validation', () => {
  assert.deepEqual(status('2026-12-24', '2026-12-24'), { daysLeft: 0, state: 'due today' });
  assert.equal(status('2026-12-20', '2026-12-24').state, 'overdue');
  assert.throws(() => parseDate('2026-02-30'), /Invalid date/);
  assert.throws(() => deadline('nope', '2026-01-01'), /Unknown rule/);
});
