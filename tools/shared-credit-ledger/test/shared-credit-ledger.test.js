import { test } from 'node:test';
import assert from 'node:assert/strict';
import { reportingPlan, post, setStatus } from '../src/index.js';

const card = {
  id: 'CARD-1', type: 'revolving', balanceCents: 245000, creditLimitCents: 800000,
  participants: [
    { id: 'p1', name: 'Marisol Quint', role: 'primary', address: '12 Fernhill Rd, Dayton OH' },
    { id: 'p2', name: 'Theo Quint', role: 'joint', address: '12 FERNHILL RD., DAYTON, OH' },
    { id: 'p3', name: 'Ada Quint', role: 'authorized_user', address: '9 Lark Ct, Akron OH' },
  ],
};

test('joint card with an authorized user', () => {
  const plan = reportingPlan(card);
  const by = Object.fromEntries(plan.people.map((p) => [p.id, p]));
  assert.equal(by.p1.ecoa, '2');
  assert.equal(by.p2.ecoa, '2');
  assert.equal(by.p3.ecoa, '3');
  assert.equal(by.p1.segment, 'base');
  assert.equal(by.p2.segment, 'J1'); // same address after normalizing
  assert.equal(by.p3.segment, 'J2');
  assert.equal(by.p1.liabilityCents, 245000);
  assert.equal(by.p2.liabilityCents, 245000);
  assert.equal(by.p3.liabilityCents, 0);
  assert.equal(plan.totalExposureCents, 490000);
  assert.deepEqual(plan.segments, { base: ['p1'], J1: ['p2'], J2: ['p3'] });
});

test('co-signed loan: maker 7, co-maker 5', () => {
  const loan = {
    id: 'AUTO-9', type: 'installment', balanceCents: 1210050,
    participants: [
      { id: 'b', name: 'Dorian Pell', role: 'primary', address: '4 Main St' },
      { id: 'c', name: 'Ruth Pell', role: 'cosigner', address: '88 Elm Ave' },
    ],
  };
  const plan = reportingPlan(loan);
  assert.deepEqual(plan.people.map((p) => p.ecoa), ['7', '5']);
  assert.equal(plan.people[1].segment, 'J2');
  assert.equal(plan.people[1].liabilityCents, 1210050);
});

test('sole borrower is 1; posting and removing an AU', () => {
  let acct = { id: 'C2', type: 'revolving', balanceCents: 10000, participants: [
    { id: 'a', name: 'Kwame Osei', role: 'primary', address: '1 A St' },
    { id: 'u', name: 'Efua Osei', role: 'authorized_user', address: '1 A St' },
  ] };
  acct = post(acct, 2550);
  acct = post(acct, -550);
  assert.equal(acct.balanceCents, 12000);
  acct = setStatus(acct, 'u', 'terminated');
  const plan = reportingPlan(acct);
  assert.equal(plan.people[0].ecoa, '1');
  assert.equal(plan.people[0].liabilityCents, 12000);
  assert.equal(plan.people[1].ecoa, 'T');
  assert.equal(plan.people[1].liable, false);
});

test('credit balance means nobody owes; deceased joint leaves survivor as individual', () => {
  const acct = setStatus(post(card, -300000), 'p2', 'deceased');
  const plan = reportingPlan(acct);
  assert.equal(plan.balanceCents, -55000);
  assert.equal(plan.totalExposureCents, 0);
  const by = Object.fromEntries(plan.people.map((p) => [p.id, p]));
  assert.equal(by.p2.ecoa, 'X');
  assert.equal(by.p1.ecoa, '1');
});

test('validation', () => {
  assert.throws(() => reportingPlan({ id: 'x', balanceCents: 0, participants: [] }), /exactly one primary/);
  assert.throws(() => reportingPlan({ id: 'x', balanceCents: 1.5, participants: [{ id: 'a', role: 'primary' }] }), /integer/);
  assert.throws(() => reportingPlan({ id: 'x', balanceCents: 0, participants: [{ id: 'a', name: 'Z', role: 'owner' }] }), /unknown role/);
  assert.throws(() => post(card, 1.2), /integer/);
  const w = reportingPlan({ id: 'L', type: 'installment', balanceCents: 0, participants: [
    { id: 'a', name: 'A', role: 'primary' }, { id: 'b', name: 'B', role: 'authorized_user' }] });
  assert.equal(w.warnings.length, 1);
});
