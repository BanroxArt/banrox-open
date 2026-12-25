// Compare two months of Metro 2 Base Segments and flag changes a furnisher should not make.
// Field positions follow the public CDIA Metro 2 character format as best known; verify against the current CRRG.

// [field, start (1-based), length, kind]  A = alphanumeric, N = numeric, D = MMDDYYYY date
const FIELDS = [
  ['identificationNumber', 21, 20, 'A'], ['consumerAccountNumber', 43, 30, 'A'], ['portfolioType', 73, 1, 'A'],
  ['accountType', 74, 2, 'A'], ['dateOpened', 76, 8, 'D'], ['creditLimit', 84, 9, 'N'], ['highestCredit', 93, 9, 'N'],
  ['accountStatus', 124, 2, 'A'], ['paymentRating', 126, 1, 'A'], ['paymentHistory', 127, 24, 'A'], ['specialComment', 151, 2, 'A'],
  ['complianceCondition', 153, 2, 'A'], ['currentBalance', 155, 9, 'N'], ['amountPastDue', 164, 9, 'N'], ['originalChargeOff', 173, 9, 'N'],
  ['dateAccountInfo', 182, 8, 'D'], ['dofd', 190, 8, 'D'], ['dateClosed', 198, 8, 'D'], ['dateLastPayment', 206, 8, 'D'],
  ['surname', 232, 25, 'A'], ['firstName', 257, 20, 'A'], ['ssn', 298, 9, 'A'], ['dob', 307, 8, 'D'], ['ecoa', 325, 1, 'A'],
];

export const LADDER = ['11', '71', '78', '80', '82', '83', '84']; // current, then 30, 60, 90, 120, 150, 180+ days past due
// Statuses where the FCRA date of first delinquency must be reported (verify the exact list against the CRRG).
const NEEDS_DOFD = new Set(['71', '78', '80', '82', '83', '84', '93', '94', '95', '96', '97', '61', '62', '63', '64', '65', '88', '89']);
const PAID_CLOSED = new Set(['13', '61', '62', '63', '64', '65']);
const DELETED = new Set(['DA', 'DF']);
export const SEVERITY = ['high', 'medium', 'low', 'info'];

function date(raw) {
  if (!raw.trim() || /^0+$/.test(raw)) return null;
  const m = /^(\d{2})(\d{2})(\d{4})$/.exec(raw);
  if (!m) return undefined;
  const iso = `${m[3]}-${m[1]}-${m[2]}`;
  const d = new Date(iso + 'T00:00:00Z');
  return d.getUTCMonth() + 1 === Number(m[1]) && d.getUTCDate() === Number(m[2]) ? iso : undefined;
}

/** Parse a Metro 2 character-format file. Header and trailer are recognized; segments after the 426-byte base are ignored. */
export function parseMetro2(text) {
  const out = { header: null, records: [], errors: [] };
  let lines = String(text).replace(/\r/g, '').split('\n').filter((l) => l.trim());
  if (lines.length === 1 && lines[0].length > 426 && lines[0].length % 426 === 0) lines = lines[0].match(/.{426}/g); // no line breaks
  lines.forEach((raw, i) => {
    const line = raw.padEnd(426); // editors often strip trailing blanks
    const n = i + 1;
    if (line.slice(4, 10) === 'HEADER') { out.header = { activityDate: date(line.slice(47, 55)) ?? null, reporterName: line.slice(79, 119).trim() }; return; }
    if (line.slice(4, 11) === 'TRAILER') return;
    if (raw.length < 300) { out.errors.push({ line: n, message: `Line is ${raw.length} characters; a Base Segment is 426` }); return; }
    const rec = { line: n };
    for (const [f, start, len, kind] of FIELDS) {
      const v = line.slice(start - 1, start - 1 + len);
      if (kind === 'A') rec[f] = v.trim();
      else if (kind === 'N') {
        if (/^\d+$/.test(v)) rec[f] = Number(v);
        else if (!v.trim()) rec[f] = 0;
        else { rec[f] = null; out.errors.push({ line: n, field: f, message: `${f} is not numeric: "${v}"` }); }
      } else {
        const d = date(v);
        if (d === undefined) { rec[f] = null; out.errors.push({ line: n, field: f, message: `${f} is not a valid MMDDYYYY date: "${v}"` }); }
        else rec[f] = d;
      }
    }
    if (!rec.consumerAccountNumber) out.errors.push({ line: n, field: 'consumerAccountNumber', message: 'Consumer Account Number is blank' });
    out.records.push(rec);
  });
  return out;
}

const keyOf = (r) => `${r.identificationNumber}|${r.consumerAccountNumber}`;
const monthsBetween = (a, b) => (Number(b.slice(0, 4)) - Number(a.slice(0, 4))) * 12 + Number(b.slice(5, 7)) - Number(a.slice(5, 7));

/**
 * Compare last month's file with this month's.
 * @param {string|object} previous Metro 2 text or the result of parseMetro2
 * @param {string|object} current  Metro 2 text or the result of parseMetro2
 */
export function diffMetro2(previous, current) {
  const P = typeof previous === 'string' ? parseMetro2(previous) : previous;
  const C = typeof current === 'string' ? parseMetro2(current) : current;
  const findings = [];
  const add = (severity, rule, r, message, field, before, after) =>
    findings.push({ severity, rule, account: r.consumerAccountNumber, name: [r.firstName, r.surname].filter(Boolean).join(' '), field, before, after, message });

  const index = (recs, label) => {
    const m = new Map();
    for (const r of recs) {
      if (m.has(keyOf(r))) add('high', 'DUPLICATE_ACCOUNT', r, `Account appears more than once in ${label} file (lines ${m.get(keyOf(r)).line} and ${r.line})`);
      else m.set(keyOf(r), r);
    }
    return m;
  };
  const prev = index(P.records, "last month's"), curr = index(C.records, "this month's");

  for (const [k, c] of curr) {
    // Checks that need only this month's record
    if (NEEDS_DOFD.has(c.accountStatus) && !c.dofd) add('high', 'DOFD_MISSING', c, `Status ${c.accountStatus} needs a date of first delinquency`, 'dofd', null, null);
    if (PAID_CLOSED.has(c.accountStatus) && c.currentBalance > 0) add('high', 'PAID_WITH_BALANCE', c, `Status ${c.accountStatus} means paid or zero balance, but the balance is ${c.currentBalance}`, 'currentBalance', null, c.currentBalance);
    if (c.accountStatus === '11' && c.amountPastDue > 0) add('medium', 'CURRENT_WITH_PAST_DUE', c, `Reported current with ${c.amountPastDue} past due`, 'amountPastDue', null, c.amountPastDue);

    const p = prev.get(k);
    if (!p) continue;
    if (DELETED.has(p.accountStatus)) add('medium', 'REPORTED_AFTER_DELETE', c, `Account was sent as ${p.accountStatus} last month and is reported again`, 'accountStatus', p.accountStatus, c.accountStatus);

    if (p.dofd && c.dofd && p.dofd !== c.dofd) add('high', 'DOFD_CHANGED', c, 'Date of first delinquency changed. Once set, it should not move while the delinquency continues (re-aging risk)', 'dofd', p.dofd, c.dofd);
    if (p.dofd && !c.dofd && NEEDS_DOFD.has(c.accountStatus)) add('high', 'DOFD_REMOVED', c, 'Date of first delinquency was dropped while the account is still derogatory', 'dofd', p.dofd, null);
    if (p.dateOpened && c.dateOpened && p.dateOpened !== c.dateOpened) add('high', 'DATE_OPENED_CHANGED', c, 'Date opened changed. It is fixed for the life of the account', 'dateOpened', p.dateOpened, c.dateOpened);
    if (p.portfolioType !== c.portfolioType || p.accountType !== c.accountType) add('medium', 'ACCOUNT_TYPE_CHANGED', c, 'Portfolio or account type changed', 'accountType', `${p.portfolioType}/${p.accountType}`, `${c.portfolioType}/${c.accountType}`);
    if (p.originalChargeOff > 0 && c.originalChargeOff > 0 && p.originalChargeOff !== c.originalChargeOff) add('medium', 'CHARGE_OFF_AMOUNT_CHANGED', c, 'Original charge-off amount changed. It should stay fixed', 'originalChargeOff', p.originalChargeOff, c.originalChargeOff);
    if (p.dateClosed && !c.dateClosed) add('medium', 'DATE_CLOSED_REMOVED', c, 'Date closed was removed. Closed accounts do not normally reopen', 'dateClosed', p.dateClosed, null);
    if (p.dateClosed && c.dateClosed && p.dateClosed !== c.dateClosed) add('medium', 'DATE_CLOSED_CHANGED', c, 'Date closed changed', 'dateClosed', p.dateClosed, c.dateClosed);
    if (p.dateAccountInfo && c.dateAccountInfo && c.dateAccountInfo < p.dateAccountInfo) add('medium', 'ACTIVITY_DATE_BACKWARD', c, 'Date of account information went backward', 'dateAccountInfo', p.dateAccountInfo, c.dateAccountInfo);
    if (p.ssn && c.ssn && p.ssn !== c.ssn) add('medium', 'SSN_CHANGED', c, 'SSN changed on an existing account. Confirm it is a correction and not a mixed file', 'ssn', 'xxxxx' + p.ssn.slice(-4), 'xxxxx' + c.ssn.slice(-4));
    if (p.dob && c.dob && p.dob !== c.dob) add('low', 'DOB_CHANGED', c, 'Date of birth changed', 'dob', p.dob, c.dob);

    // Status movement
    const pr = LADDER.indexOf(p.accountStatus), cr = LADDER.indexOf(c.accountStatus);
    if (pr >= 0 && cr > pr + 1) add('high', 'STATUS_SKIPPED_BUCKETS', c, `Delinquency jumped ${cr - pr} buckets in one cycle. It can age at most one bucket a month`, 'accountStatus', p.accountStatus, c.accountStatus);
    if (pr >= 0 && pr < 4 && c.accountStatus === '97') add('medium', 'EARLY_CHARGE_OFF', c, `Charged off from status ${p.accountStatus}, before 120 days past due. Expected for bankruptcy or a deceased borrower; otherwise check the aging`, 'accountStatus', p.accountStatus, c.accountStatus);
    if (PAID_CLOSED.has(p.accountStatus) && (cr >= 0 || ['93', '97'].includes(c.accountStatus))) add('high', 'STATUS_REOPENED', c, `Account was paid or closed (${p.accountStatus}) and is now ${c.accountStatus}`, 'accountStatus', p.accountStatus, c.accountStatus);
    if (p.accountStatus === '97' && cr >= 0) add('medium', 'CHARGE_OFF_REVERSED', c, `Charged-off account is now reported as ${c.accountStatus}. Confirm this is not re-aging`, 'accountStatus', p.accountStatus, c.accountStatus);

    // Balances
    const closed = p.dateClosed || PAID_CLOSED.has(p.accountStatus);
    if (closed && c.currentBalance > p.currentBalance) add('high', 'BALANCE_ROSE_ON_CLOSED', c, 'Balance went up on a closed account', 'currentBalance', p.currentBalance, c.currentBalance);
    else if (p.accountStatus === '97' && c.accountStatus === '97' && c.currentBalance > p.currentBalance) add('medium', 'BALANCE_ROSE_AFTER_CHARGE_OFF', c, 'Balance went up after charge-off. Check that post-charge-off interest or fees are allowed and disclosed', 'currentBalance', p.currentBalance, c.currentBalance);

    // Payment history should shift one position per month; anything else rewrites history
    if (p.dateAccountInfo && c.dateAccountInfo && monthsBetween(p.dateAccountInfo, c.dateAccountInfo) === 1 && p.paymentHistory.length === 24 && c.paymentHistory.length === 24
      && c.paymentHistory.slice(1) !== p.paymentHistory.slice(0, 23)) add('medium', 'HISTORY_REWRITTEN', c, 'Payment history did not shift by one month. Earlier months were changed', 'paymentHistory', p.paymentHistory, c.paymentHistory);
  }

  // Accounts that vanished, and new ones that may be the same account under a new number
  const missing = [...prev].filter(([k, p]) => !curr.has(k) && !DELETED.has(p.accountStatus)).map(([, p]) => p);
  const added = [...curr].filter(([k]) => !prev.has(k)).map(([, c]) => c);
  const renumbered = new Set();
  for (const p of missing) {
    const twin = added.find((c) => !renumbered.has(c) && c.ssn && c.ssn === p.ssn && c.dateOpened === p.dateOpened && c.accountType === p.accountType);
    if (twin) { renumbered.add(twin); add('medium', 'ACCOUNT_RENUMBERED', twin, `Looks like account ${p.consumerAccountNumber} under a new number. Report number changes with the L1 segment so the history carries over`, 'consumerAccountNumber', p.consumerAccountNumber, twin.consumerAccountNumber); }
    else add('medium', 'ACCOUNT_MISSING', p, 'Account was reported last month and is missing now. Send a final status or a DA delete instead of dropping it', null, p.accountStatus, null);
  }
  for (const c of added) if (!renumbered.has(c)) add('info', 'NEW_ACCOUNT', c, 'New account this month', null, null, c.accountStatus);

  findings.sort((a, b) => SEVERITY.indexOf(a.severity) - SEVERITY.indexOf(b.severity) || a.account.localeCompare(b.account));
  const counts = Object.fromEntries(SEVERITY.map((s) => [s, findings.filter((f) => f.severity === s).length]));
  return {
    previous: { accounts: P.records.length, activityDate: P.header?.activityDate ?? P.records[0]?.dateAccountInfo ?? null },
    current: { accounts: C.records.length, activityDate: C.header?.activityDate ?? C.records[0]?.dateAccountInfo ?? null },
    counts, findings, parseErrors: { previous: P.errors, current: C.errors },
  };
}
