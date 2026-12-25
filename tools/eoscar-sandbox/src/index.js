// eoscar-sandbox: practice answering a simulated ACDV (automated dispute) and get feedback.
// Not affiliated with e-OSCAR. Codes here are sandbox codes, not the real e-OSCAR code list.
import { SCENARIOS } from './scenarios.js';

export { SCENARIOS };

export const DISPUTE_CODES = {
  S01: 'Consumer says the account is not theirs',
  S02: 'Consumer says the account was opened through identity theft',
  S03: 'Consumer disputes the payment history or a late payment',
  S04: 'Consumer disputes the balance or amount owed',
  S05: 'Consumer disputes the account status',
  S06: 'Consumer disputes a date, such as the date of first delinquency',
};

export const RESPONSES = {
  verify: 'Verified as reported',
  update: 'Updated (change specific fields)',
  delete: 'Deleted',
  delete_fraud: 'Deleted due to fraud',
};

export const FIELDS = ['status', 'balance', 'dofd', 'history.<YYYY-MM>'];

export const getScenario = (id) => {
  const s = SCENARIOS.find((x) => x.id === id);
  if (!s) throw new Error(`Unknown scenario "${id}". Known: ${SCENARIOS.map((x) => x.id).join(', ')}`);
  return s;
};

const norm = (field, v) => {
  if (field === 'balance') { const n = Number(String(v).replace(/[$,\s]/g, '')); return Number.isFinite(n) ? n : NaN; }
  return String(v).trim().toLowerCase();
};
const matches = (field, want, got) => [want].flat().some((w) => norm(field, w) === norm(field, got));

// Score: 50 for the right response type, 50 spread over the expected field changes, minus 10 per unneeded change.
export function grade(scenarioOrId, { response, changes = {} } = {}) {
  const s = typeof scenarioOrId === 'string' ? getScenario(scenarioOrId) : scenarioOrId;
  if (!RESPONSES[response]) throw new Error(`Unknown response "${response}". Use one of: ${Object.keys(RESPONSES).join(', ')}`);
  const want = s.answer;
  const feedback = [];
  const given = Object.fromEntries(Object.entries(changes).filter(([, v]) => v !== '' && v != null));
  if (response !== want.response) {
    feedback.push(s.wrong?.[response] ?? `The expected response was "${RESPONSES[want.response]}".`);
    feedback.push(s.explain);
    return { correct: false, score: 0, expected: want, feedback };
  }
  let score = 50, extras = 0;
  if (response === 'update') {
    const keys = Object.keys(want.changes);
    for (const k of keys) {
      if (!(k in given)) feedback.push(`Missing change: ${k} should be ${[want.changes[k]].flat().join(' or ')}.`);
      else if (!matches(k, want.changes[k], given[k])) feedback.push(`${k}: you entered "${given[k]}", expected ${[want.changes[k]].flat().join(' or ')}.`);
      else score += 50 / keys.length;
    }
    for (const k of Object.keys(given)) if (!keys.includes(k)) { extras++; feedback.push(`Unneeded change to ${k}. Change only what your records show is wrong.`); }
  } else {
    score = 100;
    if (Object.keys(given).length) feedback.push('Field changes are ignored for this response type.');
  }
  score = Math.max(0, Math.round(score - 10 * extras));
  feedback.unshift(score === 100 ? 'Correct.' : 'Right response type, but the changes need work.');
  feedback.push(s.explain);
  return { correct: score === 100, score, expected: want, feedback };
}
