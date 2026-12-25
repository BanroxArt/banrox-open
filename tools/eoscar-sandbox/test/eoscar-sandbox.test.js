import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SCENARIOS, DISPUTE_CODES, RESPONSES, grade, getScenario } from '../src/index.js';

test('every scenario is complete and its answer passes its own grader', () => {
  const ids = new Set();
  for (const s of SCENARIOS) {
    assert.ok(!ids.has(s.id), `duplicate id ${s.id}`); ids.add(s.id);
    assert.ok(DISPUTE_CODES[s.acdv.code], `${s.id} has unknown code`);
    assert.ok(RESPONSES[s.answer.response], `${s.id} has unknown answer`);
    assert.ok(s.acdv.received < s.acdv.responseDue);
    const changes = Object.fromEntries(Object.entries(s.answer.changes).map(([k, v]) => [k, [v].flat()[0]]));
    assert.equal(grade(s, { response: s.answer.response, changes }).score, 100, s.id);
    for (const r of Object.keys(RESPONSES)) if (r !== s.answer.response) assert.ok(s.wrong[r], `${s.id} lacks feedback for ${r}`);
  }
});

test('wrong response type scores 0 with a specific reason', () => {
  const r = grade('mixed-file', { response: 'verify' });
  assert.equal(r.score, 0);
  assert.match(r.feedback[0], /different SSN/);
});

test('update: partial, missing and extra changes', () => {
  assert.equal(grade('paid-balance', { response: 'update', changes: { balance: '$0', status: 'closed' } }).score, 100);
  assert.equal(grade('paid-balance', { response: 'update', changes: { balance: '0' } }).score, 75);
  const extra = grade('late-mark-error', { response: 'update', changes: { 'history.2025-09': 'ok', balance: 0 } });
  assert.equal(extra.score, 90);
  assert.ok(extra.feedback.some((f) => /Unneeded change to balance/.test(f)));
  const wrong = grade('re-aged-dofd', { response: 'update', changes: { dofd: '2025-06-01' } });
  assert.equal(wrong.score, 50);
  assert.equal(wrong.correct, false);
});

test('blank change fields are ignored, and errors are clear', () => {
  assert.equal(grade('valid-chargeoff', { response: 'verify', changes: { balance: '' } }).score, 100);
  assert.throws(() => grade('valid-chargeoff', { response: 'approve' }), /Unknown response/);
  assert.throws(() => getScenario('nope'), /Unknown scenario/);
});
