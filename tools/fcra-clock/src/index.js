// fcra-clock: FCRA dispute and consumer-request deadlines. Dates are 'YYYY-MM-DD' strings, computed in UTC.

const DAY = 86400000;

export function parseDate(s) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(s ?? '').trim());
  if (!m) throw new Error(`Invalid date "${s}". Use YYYY-MM-DD.`);
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  if (iso(t) !== m[0]) throw new Error(`Invalid date "${s}".`);
  return t;
}
const iso = (t) => new Date(t).toISOString().slice(0, 10);
const dow = (t) => new Date(t).getUTCDay();

export const addDays = (s, n) => iso(parseDate(s) + n * DAY);

export function addMonths(s, n) {
  const d = new Date(parseDate(s));
  const y = d.getUTCFullYear(), m = d.getUTCMonth() + n;
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); // clamp Jan 31 + 1 month to Feb 28/29
  return iso(Date.UTC(y, m, Math.min(d.getUTCDate(), last)));
}

export const daysBetween = (a, b) => Math.round((parseDate(b) - parseDate(a)) / DAY);

const nth = (y, m, wd, n) => { const f = Date.UTC(y, m, 1); return f + (((wd - dow(f) + 7) % 7) + 7 * (n - 1)) * DAY; };
const lastWd = (y, m, wd) => { const l = Date.UTC(y, m + 1, 0); return l - ((dow(l) - wd + 7) % 7) * DAY; };
const observed = (t) => (dow(t) === 6 ? t - DAY : dow(t) === 0 ? t + DAY : t);

// US federal holidays (5 U.S.C. §6103) as observed. shortcut: current rules only (Monday holidays since 1971), wrong for older years.
export function federalHolidays(year) {
  const list = [
    ['New Year\'s Day', observed(Date.UTC(year, 0, 1))],
    ['Birthday of Martin Luther King, Jr.', nth(year, 0, 1, 3)],
    ['Washington\'s Birthday', nth(year, 1, 1, 3)],
    ['Memorial Day', lastWd(year, 4, 1)],
    ...(year >= 2021 ? [['Juneteenth National Independence Day', observed(Date.UTC(year, 5, 19))]] : []),
    ['Independence Day', observed(Date.UTC(year, 6, 4))],
    ['Labor Day', nth(year, 8, 1, 1)],
    ['Columbus Day', nth(year, 9, 1, 2)],
    ['Veterans Day', observed(Date.UTC(year, 10, 11))],
    ['Thanksgiving Day', nth(year, 10, 4, 4)],
    ['Christmas Day', observed(Date.UTC(year, 11, 25))],
  ];
  return list.map(([name, t]) => ({ date: iso(t), name }));
}

const holidayCache = new Map();
export function holidayName(s) {
  const y = +s.slice(0, 4);
  for (const yr of [y, y + 1]) { // Jan 1 on a Saturday is observed on Dec 31 of the year before
    if (!holidayCache.has(yr)) holidayCache.set(yr, new Map(federalHolidays(yr).map((h) => [h.date, h.name])));
    const n = holidayCache.get(yr).get(s);
    if (n) return n;
  }
  return null;
}

export function isBusinessDay(s, { holidays = true } = {}) {
  const t = parseDate(s);
  return dow(t) !== 0 && dow(t) !== 6 && !(holidays && holidayName(iso(t)));
}

// Day 1 is the first business day after the start date.
export function addBusinessDays(s, n, opts) {
  let t = parseDate(s);
  while (n > 0) { t += DAY; if (isBusinessDay(iso(t), opts)) n--; }
  return iso(t);
}

export const RULES = {
  reinvestigation: { label: 'Finish the reinvestigation', cite: '15 U.S.C. §1681i(a)(1)(A)', unit: 'calendar days', n: 30, from: 'the bureau receives the dispute' },
  reinvestigationExtended: { label: 'Finish the reinvestigation (extended)', cite: '15 U.S.C. §1681i(a)(1)(B)', unit: 'calendar days', n: 45, from: 'the bureau receives the dispute, when the consumer sends more relevant information during the 30-day period' },
  notifyFurnisher: { label: 'Send the dispute to the furnisher', cite: '15 U.S.C. §1681i(a)(2)(A)', unit: 'business days', n: 5, from: 'the bureau receives the dispute' },
  resultsNotice: { label: 'Send written results to the consumer', cite: '15 U.S.C. §1681i(a)(6)(A)', unit: 'business days', n: 5, from: 'the reinvestigation is completed' },
  frivolousNotice: { label: 'Tell the consumer the dispute is frivolous or irrelevant', cite: '15 U.S.C. §1681i(a)(3)(B)', unit: 'business days', n: 5, from: 'the bureau makes that determination' },
  reinsertionNotice: { label: 'Tell the consumer a deleted item was reinserted', cite: '15 U.S.C. §1681i(a)(5)(B)(ii)', unit: 'business days', n: 5, from: 'the item is reinserted' },
  furnisherDirectDispute: { label: 'Furnisher finishes a direct dispute investigation', cite: '12 CFR 1022.43(e)', unit: 'calendar days', n: 30, from: 'the furnisher receives the direct dispute' },
  identityTheftBlock: { label: 'Block identity theft information', cite: '15 U.S.C. §1681c-2(a)', unit: 'business days', n: 4, from: 'the bureau receives the identity theft report, proof of identity and the consumer\'s statement' },
  freezePlaceElectronic: { label: 'Place a security freeze (phone or online request)', cite: '15 U.S.C. §1681c-1(i)', unit: 'business days', n: 1, from: 'the bureau receives the request' },
  freezePlaceMail: { label: 'Place a security freeze (mail request)', cite: '15 U.S.C. §1681c-1(i)', unit: 'business days', n: 3, from: 'the bureau receives the request' },
  freezeLiftMail: { label: 'Lift a security freeze (mail request)', cite: '15 U.S.C. §1681c-1(i)', unit: 'business days', n: 3, from: 'the bureau receives the request' },
  initialFraudAlert: { label: 'Initial fraud alert expires', cite: '15 U.S.C. §1681c-1(a)(1)', unit: 'months', n: 12, from: 'the alert is placed' },
  extendedFraudAlert: { label: 'Extended fraud alert expires', cite: '15 U.S.C. §1681c-1(b)(1)', unit: 'months', n: 84, from: 'the alert is placed' },
  activeDutyAlert: { label: 'Active duty alert expires', cite: '15 U.S.C. §1681c-1(c)(1)', unit: 'months', n: 12, from: 'the alert is placed' },
};

export function deadline(ruleId, start, opts) {
  const r = RULES[ruleId];
  if (!r) throw new Error(`Unknown rule "${ruleId}". Known: ${Object.keys(RULES).join(', ')}`);
  parseDate(start);
  const due = r.unit === 'calendar days' ? addDays(start, r.n) : r.unit === 'months' ? addMonths(start, r.n) : addBusinessDays(start, r.n, opts);
  return { id: ruleId, ...r, start, due };
}

// The usual set of deadlines for one dispute at a bureau. Optional dates add the later steps.
export function disputeClock({ received, extraInfo, completed, reinserted, frivolous }, opts) {
  const out = [deadline('notifyFurnisher', received, opts)];
  const day30 = addDays(received, 30);
  const extended = extraInfo && extraInfo > received && extraInfo <= day30;
  if (extraInfo && !extended) parseDate(extraInfo);
  const main = deadline(extended ? 'reinvestigationExtended' : 'reinvestigation', received, opts);
  if (extraInfo && !extended) main.note = 'Extra information arrived outside the 30-day period, so the 45-day extension does not apply.';
  if (extended) main.note = 'The extension does not apply if the bureau finds the item inaccurate or unverifiable and deletes or corrects it within the 30 days (§1681i(a)(1)(C)).';
  out.push(main);
  if (frivolous) out.push(deadline('frivolousNotice', frivolous, opts));
  if (completed) {
    const r = deadline('resultsNotice', completed, opts);
    if (completed > main.due) r.note = `The reinvestigation finished ${daysBetween(main.due, completed)} day(s) after the ${main.n}-day limit.`;
    out.push(r);
  }
  if (reinserted) out.push(deadline('reinsertionNotice', reinserted, opts));
  return out.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
}

export function status(due, today) {
  const d = daysBetween(today, due);
  return { daysLeft: d, state: d < 0 ? 'overdue' : d === 0 ? 'due today' : 'open' };
}
