import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { filterActions, facets, totalAmount, formatUsd, validate, agencies } from '../src/index.js';

const data = JSON.parse(readFileSync(new URL('../data/actions.json', import.meta.url), 'utf8'));
const A = data.actions;

test('dataset is a valid starter set with official sources', () => {
  assert.equal(data.starter_set, true);
  assert.ok(A.length >= 10);
  assert.deepEqual(validate(A), []);
  assert.ok(validate([{ id: 'x', source_url: 'https://example.com/x' }]).some((e) => /official/.test(e)));
});

test('agency parsing covers joint and state actions', () => {
  assert.deepEqual(agencies({ agency: 'FTC + CFPB + States' }), ['FTC', 'CFPB', 'State AG']);
  assert.deepEqual(agencies({ agency: 'State AG (New York)' }), ['State AG']);
  assert.deepEqual(facets(A).agencies, ['CFPB', 'FTC', 'State AG']);
});

test('filters combine and sort newest first', () => {
  const r = filterActions(A, { agency: 'CFPB', violation: 'dispute handling' });
  assert.deepEqual(r.map((a) => a.company).sort(), ['Equifax', 'Experian']);
  assert.ok(filterActions(A, { law: 'ECOA' }).every((a) => a.laws.includes('ECOA')));
  const years = filterActions(A, { yearFrom: 2019, yearTo: 2022 }).map((a) => a.year);
  assert.ok(years.every((y) => y >= 2019 && y <= 2022));
  assert.deepEqual(years, [...years].sort((a, b) => b - a));
  assert.equal(filterActions(A, { q: 'spokeo' })[0].id, 'ftc-spokeo-fcra-2012');
  assert.equal(filterActions(A, { q: 'no such company' }).length, 0);
});

test('shared settlements are counted once in totals', () => {
  const eq = A.filter((a) => a.group === 'equifax-2019-breach');
  assert.equal(eq.length, 3);
  assert.equal(totalAmount(eq), 600000000);
  assert.equal(totalAmount([{ id: 'a', amount_usd: null }]), 0);
});

test('money formatting', () => {
  assert.equal(formatUsd(3700000000), '$3.7B');
  assert.equal(formatUsd(23100000), '$23.1M');
  assert.equal(formatUsd(800000), '$800,000');
  assert.equal(formatUsd(null), 'Not stated');
});

test('demo page has a static table row for every record', () => {
  const html = readFileSync(new URL('../demo/index.html', import.meta.url), 'utf8');
  for (const a of A) assert.ok(html.includes(`data-id="${a.id}"`), `missing row ${a.id}`);
  assert.equal((html.match(/data-id="/g) || []).length, A.length);
});
