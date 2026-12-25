// dofd-timeline: date of first delinquency and FCRA reporting-period end dates. Dates are 'YYYY-MM-DD', math in UTC.

const DAY = 86400000;

export function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? '').trim());
  if (!m) throw new Error(`Invalid date "${s}". Use YYYY-MM-DD.`);
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  if (iso(t) !== m[0]) throw new Error(`Invalid date "${s}".`);
  return t;
}
const iso = (t) => new Date(t).toISOString().slice(0, 10);

export const addDays = (s, n) => iso(parseDate(s) + n * DAY);

// Clamps to month end: Feb 29 + 1 year = Feb 28.
export function addMonths(s, n) {
  const d = new Date(parseDate(s));
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + n;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return iso(Date.UTC(y, m, Math.min(d.getUTCDate(), last)));
}
export const addYears = (s, n) => addMonths(s, 12 * n);

export const STATUSES = { OK: 0, 30: 1, 60: 2, 90: 3, 120: 4, 150: 5, 180: 6, CO: null, CL: null };
const TERMINAL = new Set(['CO', 'CL']);
const LABEL = { CO: 'charged off', CL: 'placed for collection' };

// Accepts [{ month: 'YYYY-MM', status }] or "2021-01:OK, 2021-02:30, ..." (comma, space or newline separated).
export function parseHistory(input) {
  const rows = typeof input === 'string'
    ? input.split(/[\s,]+/).filter(Boolean).map((p) => { const [month, status] = p.split(/[:=]/); return { month, status }; })
    : input;
  if (!Array.isArray(rows) || !rows.length) throw new Error('Payment history is empty.');
  const out = rows.map(({ month, status }) => {
    const s = String(status ?? '').trim().toUpperCase();
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(month))) throw new Error(`Invalid month "${month}". Use YYYY-MM.`);
    if (!(s in STATUSES)) throw new Error(`Unknown status "${status}" for ${month}. Use ${Object.keys(STATUSES).join(', ')}.`);
    return { month, status: s };
  }).sort((a, b) => (a.month < b.month ? -1 : 1));
  for (let i = 1; i < out.length; i++) if (out[i].month === out[i - 1].month) throw new Error(`Month ${out[i].month} appears twice.`);
  return out;
}

// Due date `back` months before `month`, on dueDay (clamped to the month's last day).
const dueDate = (month, dueDay, back) => {
  const first = addMonths(`${month}-01`, -back);
  const last = new Date(Date.UTC(+first.slice(0, 4), +first.slice(5, 7), 0)).getUTCDate();
  return first.slice(0, 8) + String(Math.min(dueDay, last)).padStart(2, '0');
};

// Date of first delinquency: start of the delinquency run that led to the charge-off or collection and was
// never cured (brought back to OK) first. A "30" in month M means the payment due in month M-1 was missed.
export function findDofd(history, { dueDay = 1 } = {}) {
  const h = parseHistory(history);
  if (!(dueDay >= 1 && dueDay <= 31)) throw new Error('dueDay must be 1 to 31.');
  const t = h.findIndex((r) => TERMINAL.has(r.status));
  const end = t >= 0 ? t : h.length - 1;
  if (t < 0 && h[end].status === 'OK') return { dofd: null, terminal: null, warnings: [] };
  let s = end;
  while (s > 0 && h[s - 1].status !== 'OK') s--;
  const start = h[s], warnings = [];
  let back = STATUSES[start.status];
  if (back === null) { back = 1; warnings.push(`The run starts with ${start.status} and no late marks, so the start is estimated as one month before ${start.month}. Check the creditor's records.`); }
  if (s === 0 && start.status !== 'OK') warnings.push('The history starts already delinquent, so the real delinquency may have begun earlier than shown.');
  return { dofd: dueDate(start.month, dueDay, back), runStart: start.month, terminal: t >= 0 ? h[t] : null, warnings };
}

export const PERIODS = {
  collection: { label: 'Collection account', years: 7, plus180: true, cite: '15 U.S.C. §1681c(a)(4), (c)(1)' },
  chargeoff: { label: 'Charged-off account', years: 7, plus180: true, cite: '15 U.S.C. §1681c(a)(4), (c)(1)' },
  late: { label: 'Late payment', years: 7, cite: '15 U.S.C. §1681c(a)(5)' },
  bankruptcy: { label: 'Bankruptcy (any chapter)', years: 10, cite: '15 U.S.C. §1681c(a)(1)', from: 'date of the order for relief or adjudication' },
  chapter13: { label: 'Chapter 13 bankruptcy', years: 10, cite: '15 U.S.C. §1681c(a)(1)', note: 'The statute allows 10 years. The national bureaus say they remove completed Chapter 13 cases after 7 years as a policy; verify current practice.' },
  judgment: { label: 'Civil suit or judgment', years: 7, sol: true, cite: '15 U.S.C. §1681c(a)(2)', from: 'date of entry' },
  arrest: { label: 'Record of arrest', years: 7, sol: true, cite: '15 U.S.C. §1681c(a)(2)', from: 'date of entry' },
  paidTaxLien: { label: 'Paid tax lien', years: 7, cite: '15 U.S.C. §1681c(a)(3)', from: 'date of payment' },
  conviction: { label: 'Criminal conviction', years: null, cite: '15 U.S.C. §1681c(a)(5)', note: 'Convictions are excluded from the time limits and may be reported indefinitely.' },
};

// When an item must stop being reported. For collection and charge-off items, date is the DOFD.
export function purgeDate(type, date, { solYears } = {}) {
  const p = PERIODS[type];
  if (!p) throw new Error(`Unknown item type "${type}". Known: ${Object.keys(PERIODS).join(', ')}`);
  parseDate(date);
  if (p.years === null) return { type, ...p, start: date, clockStarts: null, purge: null };
  const clockStarts = p.plus180 ? addDays(date, 180) : date;
  let purge = addYears(clockStarts, p.years);
  if (p.sol && solYears > p.years) purge = addYears(date, solYears); // "or until the governing statute of limitations has expired, whichever is the longer"
  return { type, ...p, start: date, clockStarts, purge };
}

// Full timeline for one account from its monthly payment history.
export function timeline(history, { dueDay = 1, dofd: given, asOf } = {}) {
  const h = parseHistory(history);
  const found = findDofd(h, { dueDay });
  const dofd = given ?? found.dofd;
  if (given) parseDate(given);
  const events = [];
  const termRun = found.terminal ? found.runStart : null;
  // Late marks outside the final uncured run age off on their own, 7 years from the month reported (estimate).
  const lateMarks = h.filter((r) => r.status !== 'OK' && !TERMINAL.has(r.status) && !(termRun && r.month >= termRun))
    .map((r) => ({ month: r.month, status: r.status, dropsOff: addYears(`${r.month}-01`, 7) }));
  let item = null;
  if (found.terminal && dofd) {
    const type = found.terminal.status === 'CO' ? 'chargeoff' : 'collection';
    item = purgeDate(type, dofd);
    events.push({ date: dofd, label: given ? 'Date of first delinquency (given)' : 'Delinquency began (date of first delinquency)', cite: '15 U.S.C. §1681s-2(a)(5)' });
    events.push({ date: `${found.terminal.month}-01`, label: `Account ${LABEL[found.terminal.status]} (month reported)` });
    events.push({ date: item.clockStarts, label: '180 days after the delinquency began: the 7-year period starts', cite: '15 U.S.C. §1681c(c)(1)' });
    events.push({ date: item.purge, label: 'Must stop being reported', cite: '15 U.S.C. §1681c(a)(4)' });
  } else if (dofd) {
    events.push({ date: dofd, label: 'Current delinquency began (not yet charged off or in collection)' });
  }
  for (const l of lateMarks) events.push({ date: l.dropsOff, label: `${l.status}-day late mark from ${l.month} ages off`, cite: '15 U.S.C. §1681c(a)(5)' });
  events.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const res = { dofd, dofdEstimated: !given, terminal: found.terminal, runStart: termRun, item, lateMarks, events, warnings: given ? [] : found.warnings };
  if (asOf) { parseDate(asOf); res.asOf = asOf; res.stillReportable = item ? asOf < item.purge : null; }
  return res;
}
