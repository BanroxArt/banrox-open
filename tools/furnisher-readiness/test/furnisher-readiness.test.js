import { test } from 'node:test';
import assert from 'node:assert/strict';
import { score, template, SECTIONS } from '../src/index.js';

const all = (v) => Object.fromEntries(Object.keys(template()).map((k) => [k, v]));

test('every item id is unique and has a reference', () => {
  const items = SECTIONS.flatMap((s) => s.items);
  assert.equal(new Set(items.map((i) => i.id)).size, items.length);
  for (const i of items) { assert.ok(i.ref); assert.ok([1, 2, 3].includes(i.weight)); }
});

test('all yes is ready at 100', () => {
  const r = score(all('yes'));
  assert.equal(r.score, 100);
  assert.equal(r.level, 'ready');
  assert.deepEqual(r.gaps, []);
});

test('empty answers score 0, not ready, every critical item a blocker', () => {
  const r = score({});
  assert.equal(r.score, 0);
  assert.equal(r.level, 'not-ready');
  assert.equal(r.answered, 0);
  assert.equal(r.blockers.length, SECTIONS.flatMap((s) => s.items).filter((i) => i.critical).length);
});

test('one critical no blocks readiness despite a high score', () => {
  const r = score({ ...all('yes'), 'dofd-logic': 'no' });
  assert.ok(r.score > 90);
  assert.equal(r.level, 'not-ready');
  assert.deepEqual(r.blockers.map((b) => b.id), ['dofd-logic']);
});

test('a critical partial caps the level at nearly ready', () => {
  const r = score({ ...all('yes'), 'eoscar': 'partial' });
  assert.equal(r.level, 'nearly-ready');
  assert.equal(r.blockers.length, 0);
});

test('partial gives half credit and na is left out of the denominator', () => {
  const ids = SECTIONS.find((s) => s.id === 'audit').items.map((i) => i.id);
  const r = score({ ...all('yes'), [ids[0]]: 'partial', [ids[1]]: 'na' });
  const audit = r.sections.find((s) => s.id === 'audit');
  // weights: sample-audit 2 (partial = 1), complaints 1 (na), reject-review 1 (yes) -> 2 of 3
  assert.equal(audit.score, 67);
});

test('gaps are sorted critical first, then by weight', () => {
  const r = score(all('no'));
  const firstNonCritical = r.gaps.findIndex((g) => !g.critical);
  assert.ok(r.gaps.slice(firstNonCritical).every((g) => !g.critical));
  assert.ok(r.gaps.slice(firstNonCritical).every((g, i, a) => i === 0 || a[i - 1].weight >= g.weight));
});

test('rejects bad answers and reports unknown keys', () => {
  assert.throws(() => score({ 'eoscar': 'maybe' }), /must be one of/);
  assert.deepEqual(score({ nope: 'yes' }).unknown, ['nope']);
});

test('all na gives a score of 0 with no sections scored', () => {
  const r = score(all('na'));
  assert.equal(r.score, 0);
  assert.ok(r.sections.every((s) => s.score === null));
});
