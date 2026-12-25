import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lookup, listCategory, CATEGORIES } from '../src/index.js';

test('exact code lookup across categories', () => {
  const r = lookup('97');
  assert.deepEqual(r.map((x) => x.category), ['accountStatus']);
  assert.match(r[0].meaning, /charge-off/);
  const one = lookup('1');
  assert.ok(one.some((x) => x.category === 'ecoa') && one.some((x) => x.category === 'paymentRating'));
});

test('code lookup is case-insensitive and can be limited to a category', () => {
  assert.equal(lookup('xb')[0].code, 'XB');
  const r = lookup('M', 'portfolioType');
  assert.equal(r.length, 1);
  assert.equal(r[0].meaning, 'Mortgage.');
});

test('word search needs every word', () => {
  const r = lookup('chapter 13 dismissed');
  assert.deepEqual(r.map((x) => x.code), ['L']);
  assert.ok(lookup('charge-off').length >= 3);
  assert.deepEqual(lookup('no such thing here'), []);
  assert.deepEqual(lookup('  '), []);
});

test('leading zero codes stay distinct', () => {
  assert.equal(lookup('00', 'accountType')[0].meaning, 'Auto loan.');
  assert.equal(lookup('0', 'accountType').length, 0);
  assert.equal(lookup('05', 'accountStatus')[0].code, '05');
});

test('unknown category throws', () => {
  assert.throws(() => lookup('11', 'nope'), /Unknown category/);
  assert.throws(() => listCategory('nope'), /Unknown category/);
});

test('every category is well formed', () => {
  for (const [k, c] of Object.entries(CATEGORIES)) {
    assert.ok(c.title && c.positions && typeof c.complete === 'boolean', k);
    for (const [code, meaning] of Object.entries(c.codes)) assert.ok(code && meaning.endsWith('.'), `${k} ${code}`);
  }
  assert.equal(listCategory('ecoa').length, 9);
});
