import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mapReasons, scoreDisclosure, noticeText, C1_REASONS } from '../src/index.js';

test('C-1 list has the 23 named sample reasons', () => {
  assert.equal(C1_REASONS.length, 23);
});

test('ranks by contribution and merges codes that share a reason', () => {
  const r = mapReasons([
    { code: 'inquiries_recent', contribution: 0.10 },
    { code: 'dti_high', contribution: 0.20 },
    { code: 'utilization_high', contribution: 0.15 }, // same reason as dti_high -> 0.35
    { code: 'delinquency_recent', contribution: 0.30 },
  ]);
  assert.deepEqual(r.principal.map((p) => p.reason), [
    'Excessive obligations in relation to income',
    'Delinquent past or present credit obligations with others',
    'Number of recent inquiries on credit bureau report',
  ]);
  assert.ok(Math.abs(r.principal[0].contribution - 0.35) < 1e-12);
  assert.deepEqual(r.principal[0].codes, ['dti_high', 'utilization_high']);
  assert.equal(r.warnings.length, 0);
});

test('keeps input order without contributions, caps at four, reports unmapped', () => {
  const r = mapReasons(['bankruptcy', 'mystery_x', 'collections', 'thin_file', 'income_low', 'residence_tenure']);
  assert.deepEqual(r.principal.map((p) => p.reason), [C1_REASONS[20], C1_REASONS[17], C1_REASONS[14], C1_REASONS[7]]);
  assert.equal(r.dropped.length, 1);
  assert.deepEqual(r.unmapped, ['mystery_x']);
  assert.equal(r.warnings.length, 2);
});

test('custom map replaces the default', () => {
  const r = mapReasons([{ code: 'F17' }], { map: { F17: 'Length of residence' } });
  assert.equal(r.principal[0].reason, 'Length of residence');
  assert.equal(mapReasons(['dti_high'], { map: {} }).principal.length, 0);
});

test('score disclosure adds inquiries as a fifth factor and flags gaps', () => {
  const d = scoreDisclosure({
    score: 598, rangeLow: 300, rangeHigh: 850, date: '2026-12-01', source: 'Example Bureau',
    keyFactors: ['Serious delinquency', 'Balances too high', 'Too few accounts', 'Recent account opened', 'Short history', 'Too many inquiries'],
  });
  assert.equal(d.keyFactors.length, 5);
  assert.equal(d.keyFactors[4], 'Too many inquiries');
  assert.ok(d.complete);
  const bad = scoreDisclosure({ score: 900, rangeLow: 300, rangeHigh: 850 });
  assert.equal(bad.complete, false);
  assert.ok(bad.warnings.some((w) => /outside/.test(w)));
  assert.ok(bad.warnings.some((w) => /date/.test(w)));
});

test('notice text lists reasons in order', () => {
  const t = noticeText(mapReasons(['no_file']), null);
  assert.match(t, /1\. No credit file/);
});
