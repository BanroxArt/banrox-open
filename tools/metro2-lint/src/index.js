// metro2-lint: checks a Metro 2 (CDIA, 426-character format) file before it goes to the bureaus.
// Pure functions only, no Node imports, so the browser demo can load this file directly.

// Base Segment, character format. [key, length, type, label]. N = zero-filled numeric, A = space-filled text.
// Positions are worked out from the lengths below; the total must be 426.
const BASE_DEF = [
  ['rdw', 4, 'N', 'Record Descriptor Word'],
  ['processingIndicator', 1, 'N', 'Processing Indicator'],
  ['timeStamp', 14, 'N', 'Time Stamp'],
  ['correctionIndicator', 1, 'N', 'Correction Indicator (reserved)'],
  ['identificationNumber', 20, 'A', 'Identification Number'],
  ['cycleIdentifier', 2, 'A', 'Cycle Identifier'],
  ['accountNumber', 30, 'A', 'Consumer Account Number'],
  ['portfolioType', 1, 'A', 'Portfolio Type'],
  ['accountType', 2, 'A', 'Account Type'],
  ['dateOpened', 8, 'N', 'Date Opened'],
  ['creditLimit', 9, 'N', 'Credit Limit'],
  ['highestCredit', 9, 'N', 'Highest Credit or Original Loan Amount'],
  ['termsDuration', 3, 'A', 'Terms Duration'],
  ['termsFrequency', 1, 'A', 'Terms Frequency'],
  ['scheduledPayment', 9, 'N', 'Scheduled Monthly Payment Amount'],
  ['actualPayment', 9, 'N', 'Actual Payment Amount'],
  ['accountStatus', 2, 'A', 'Account Status'],
  ['paymentRating', 1, 'A', 'Payment Rating'],
  ['paymentHistory', 24, 'A', 'Payment History Profile'],
  ['specialComment', 2, 'A', 'Special Comment'],
  ['complianceCode', 2, 'A', 'Compliance Condition Code'],
  ['currentBalance', 9, 'N', 'Current Balance'],
  ['amountPastDue', 9, 'N', 'Amount Past Due'],
  ['originalChargeOff', 9, 'N', 'Original Charge-off Amount'],
  ['dateAccountInfo', 8, 'N', 'Date of Account Information'],
  ['dofd', 8, 'N', 'Date of First Delinquency'],
  ['dateClosed', 8, 'N', 'Date Closed'],
  ['dateLastPayment', 8, 'N', 'Date of Last Payment'],
  ['interestType', 1, 'A', 'Interest Type Indicator'],
  ['reserved', 17, 'A', 'Reserved'],
  ['surname', 25, 'A', 'Surname'],
  ['firstName', 20, 'A', 'First Name'],
  ['middleName', 20, 'A', 'Middle Name'],
  ['generationCode', 1, 'A', 'Generation Code'],
  ['ssn', 9, 'N', 'Social Security Number'],
  ['dob', 8, 'N', 'Date of Birth'],
  ['phone', 10, 'N', 'Telephone Number'],
  ['ecoa', 1, 'A', 'ECOA Code'],
  ['cii', 2, 'A', 'Consumer Information Indicator'],
  ['countryCode', 2, 'A', 'Country Code'],
  ['address1', 32, 'A', 'First Line of Address'],
  ['address2', 32, 'A', 'Second Line of Address'],
  ['city', 20, 'A', 'City'],
  ['state', 2, 'A', 'State'],
  ['zip', 9, 'A', 'Postal/Zip Code'],
  ['addressIndicator', 1, 'A', 'Address Indicator'],
  ['residenceCode', 1, 'A', 'Residence Code'],
];

export const RECORD_LENGTH = 426;
export const FIELDS = {};
let pos = 1;
for (const [key, len, type, label] of BASE_DEF) { FIELDS[key] = { start: pos, end: pos + len - 1, len, type, label }; pos += len; }
if (pos - 1 !== RECORD_LENGTH) throw new Error(`Base Segment layout adds up to ${pos - 1}, not 426`);

// Header and trailer: only the fields this tool checks. Verify against the current CRRG.
const HEADER = { activityDate: [48, 8, 'Activity Date'], dateCreated: [56, 8, 'Date Created'] };
const TRAILER = { totalBase: [12, 9, 'Total Base Records'] };

const set = (s) => new Set(s.split(' '));
const STATUS = set('05 11 13 61 62 63 64 65 71 78 80 82 83 84 88 89 93 94 95 96 97 DA DF');
const DOFD_REQUIRED = set('71 78 80 82 83 84 88 89 93 94 95 96 97');
const DOFD_IF_PRIOR_DELINQUENT = set('61 62 63 64 65');
const PAST_DUE_STATUS = set('71 78 80 82 83 84');
const NO_PAST_DUE = set('11 13 61 62 63 64 65');
const ZERO_BALANCE = set('13 61 62 63 64 65');
const RATING_REQUIRED = set('05 13 65 88 89 94 95');
const CHARGE_OFF = set('64 97');
const PORTFOLIO = set('C I M O R');
const PAYMENT_RATING = set('0 1 2 3 4 5 6 G L');
const PHP_CHARS = /^[0-6BDEGHJKL]{24}$/;
const CCC = set('XA XB XC XD XE XF XG XH XJ XR');
const ECOA = set('1 2 3 5 7 T W X Z');
const TERMS_FREQ = set('D P W B E M L Q T S Y');
const INTEREST = set('F V');
const GENERATION = set('J S 2 3 4 5 6 7 8 9');
const ADDRESS_IND = set('C Y N M S B U D P');
const RESIDENCE = set('O R');
// Lists below are the common codes; a code missing here gives a warning, not an error. Verify against the current CRRG.
const ACCOUNT_TYPE = set('00 01 02 03 04 05 06 07 08 0A 0C 0F 0G 10 11 12 13 15 17 18 19 20 25 26 29 2A 2C 37 3A 43 47 48 4D 50 5A 5B 65 66 67 68 69 6A 6B 6D 70 71 72 73 74 75 77 7A 7B 89 8A 8B 90 91 92 93 95 9A 9B');
const SPECIAL_COMMENT = set('AB AC AH AI AM AN AO AS AT AU AV AW AX AZ B BA BB BC BD BE BF BG BH BI BJ BK BL BN BO BP BT C CH CI CJ CK CL CM CN CO CP I M O S V');
const CII = set('A B C D E F G H I J K L M N O P Q');
const STATES = set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR VI GU AS MP AA AE AP');

/** Read one field from a record line. Text fields are trimmed. */
export function field(line, key) {
  const f = FIELDS[key];
  const raw = line.slice(f.start - 1, f.end);
  return f.type === 'A' ? raw.trim() : raw;
}

/** Parse MMDDYYYY. Returns null for all zeros or blank (not reported), NaN for a bad date, else a sortable YYYYMMDD number. */
export function parseDate(s) {
  if (/^(0{8}| {8})$/.test(s)) return null;
  if (!/^\d{8}$/.test(s)) return NaN;
  const m = +s.slice(0, 2), d = +s.slice(2, 4), y = +s.slice(4);
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (y < 1900 || y > 2099 || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return NaN;
  return y * 10000 + m * 100 + d;
}

/** Split file text into records. Files with line breaks are split by line; a file with none is split by each record's RDW. */
export function splitRecords(text) {
  const t = text.replace(/^\uFEFF/, '');
  if (/\r?\n/.test(t)) {
    const lines = t.split(/\r?\n/);
    while (lines.length && lines[lines.length - 1] === '') lines.pop();
    return lines;
  }
  const out = [];
  for (let i = 0; i < t.length;) {
    const rdw = /^\d{4}$/.test(t.slice(i, i + 4)) ? +t.slice(i, i + 4) : 0;
    const len = rdw >= 4 ? rdw : t.length - i; // bad RDW: take the rest so the length check reports it
    out.push(t.slice(i, i + len)); i += len;
  }
  return out;
}

/**
 * Lint a Metro 2 file. Returns { records, errors, warnings, issues[] }.
 * Each issue: { line, severity: 'error'|'warning', code, field, positions, message }.
 */
export function lint(text) {
  const lines = splitRecords(text);
  const issues = [];
  const add = (line, severity, code, key, message) => {
    const f = FIELDS[key];
    issues.push({ line, severity, code, field: f ? f.label : key || '', positions: f ? `${f.start}-${f.end}` : '', message });
  };
  if (!lines.length) { add(0, 'error', 'EMPTY_FILE', '', 'The file is empty.'); return summarise(0, issues); }

  const isHeader = (l) => l.slice(4, 10) === 'HEADER';
  const isTrailer = (l) => l.slice(4, 11) === 'TRAILER';
  const seen = new Map();
  let baseCount = 0, trailerAt = -1;

  if (!isHeader(lines[0])) add(1, 'error', 'NO_HEADER', '', 'The first record must be a Header Record ("HEADER" in positions 5-10).');
  if (!isTrailer(lines[lines.length - 1])) add(lines.length, 'error', 'NO_TRAILER', '', 'The last record must be a Trailer Record ("TRAILER" in positions 5-11).');

  lines.forEach((l, i) => {
    const n = i + 1;
    if (!checkLength(l, n, add)) return;
    if (isHeader(l)) {
      if (i !== 0) add(n, 'error', 'HEADER_POSITION', '', 'A Header Record appears after the first record.');
      for (const [k, [start, len, label]] of Object.entries(HEADER)) {
        const d = parseDate(l.substr(start - 1, len));
        if (d === null || Number.isNaN(d)) add(n, 'error', 'HEADER_DATE', label, `${label} (positions ${start}-${start + len - 1}) must be a valid MMDDYYYY date.`);
      }
      return;
    }
    if (isTrailer(l)) { trailerAt = n; if (i !== lines.length - 1) add(n, 'error', 'TRAILER_POSITION', '', 'A Trailer Record appears before the last record.'); checkTrailerCount(l, n, add, () => baseCount); return; }
    baseCount++;
    checkBase(l, n, add, seen);
  });

  if (trailerAt > 0) checkTrailerCount(lines[trailerAt - 1], trailerAt, add, () => baseCount, true);
  return summarise(baseCount, issues);
}

function summarise(records, issues) {
  return { records, errors: issues.filter((x) => x.severity === 'error').length, warnings: issues.filter((x) => x.severity === 'warning').length, issues };
}

function checkLength(l, n, add) {
  const rdw = l.slice(0, 4);
  if (l.length < RECORD_LENGTH) { add(n, 'error', 'RECORD_LENGTH', 'rdw', `Record is ${l.length} characters; a Metro 2 record is at least 426. Other checks on this record were skipped.`); return false; }
  if (!/^\d{4}$/.test(rdw)) { add(n, 'error', 'RDW_INVALID', 'rdw', `Record Descriptor Word "${rdw}" is not a 4-digit number.`); return false; }
  if (+rdw !== l.length) { add(n, 'error', 'RDW_MISMATCH', 'rdw', `Record Descriptor Word says ${+rdw} characters but the record has ${l.length}.`); return false; }
  return true;
}

function checkTrailerCount(l, n, add, count, final = false) {
  if (!final) return; // counted once all base records are seen
  const [start, len, label] = TRAILER.totalBase;
  const v = l.substr(start - 1, len);
  if (!/^\d+$/.test(v)) add(n, 'error', 'TRAILER_COUNT', label, `${label} (positions ${start}-${start + len - 1}) is not numeric.`);
  else if (+v !== count()) add(n, 'error', 'TRAILER_COUNT', label, `Trailer says ${+v} base records but the file has ${count()}.`);
}

function checkBase(l, n, add, seen) {
  const v = (k) => field(l, k);
  const err = (code, k, m) => add(n, 'error', code, k, m);
  const warn = (code, k, m) => add(n, 'warning', code, k, m);

  // Numeric fields must be digits.
  for (const [k, f] of Object.entries(FIELDS)) {
    if (f.type === 'N' && k !== 'rdw' && !/^\d+$/.test(v(k))) err('NOT_NUMERIC', k, `${f.label} must be digits, zero-filled; found "${v(k)}".`);
  }
  const num = (k) => (/^\d+$/.test(v(k)) ? +v(k) : 0);

  if (v('processingIndicator') !== '1') err('PROCESSING_INDICATOR', 'processingIndicator', 'Processing Indicator must be 1.');
  if (!v('identificationNumber')) err('REQUIRED', 'identificationNumber', 'Identification Number is blank.');
  const acct = v('accountNumber');
  if (!acct) err('REQUIRED', 'accountNumber', 'Consumer Account Number is blank.');
  else {
    const key = v('identificationNumber') + '|' + acct;
    if (seen.has(key)) err('DUPLICATE_ACCOUNT', 'accountNumber', `Account ${acct} is also reported on line ${seen.get(key)}.`);
    else seen.set(key, n);
  }

  const status = v('accountStatus');
  const pt = v('portfolioType');
  if (!STATUS.has(status)) err('INVALID_CODE', 'accountStatus', `Account Status "${status}" is not a valid code.`);
  if (!PORTFOLIO.has(pt)) err('INVALID_CODE', 'portfolioType', `Portfolio Type "${pt}" must be C, I, M, O or R.`);
  if (!ACCOUNT_TYPE.has(v('accountType'))) warn('UNKNOWN_CODE', 'accountType', `Account Type "${v('accountType')}" is not in this tool's list. Verify against the current CRRG.`);
  if (v('termsFrequency') && !TERMS_FREQ.has(v('termsFrequency'))) err('INVALID_CODE', 'termsFrequency', `Terms Frequency "${v('termsFrequency')}" is not a valid code.`);
  if (!PHP_CHARS.test(l.slice(FIELDS.paymentHistory.start - 1, FIELDS.paymentHistory.end))) err('INVALID_CODE', 'paymentHistory', 'Payment History Profile must be 24 characters, each one of 0-6, B, D, E, G, H, J, K, L.');
  if (v('specialComment') && !SPECIAL_COMMENT.has(v('specialComment'))) warn('UNKNOWN_CODE', 'specialComment', `Special Comment "${v('specialComment')}" is not in this tool's list. Verify against the current CRRG.`);
  if (v('complianceCode') && !CCC.has(v('complianceCode'))) err('INVALID_CODE', 'complianceCode', `Compliance Condition Code "${v('complianceCode')}" is not valid.`);
  if (v('interestType') && !INTEREST.has(v('interestType'))) err('INVALID_CODE', 'interestType', 'Interest Type Indicator must be F, V or blank.');
  if (!ECOA.has(v('ecoa'))) err('INVALID_CODE', 'ecoa', `ECOA Code "${v('ecoa')}" is not valid.`);
  if (v('cii') && !CII.has(v('cii'))) warn('UNKNOWN_CODE', 'cii', `Consumer Information Indicator "${v('cii')}" is not in this tool's list. Verify against the current CRRG.`);
  if (v('generationCode') && !GENERATION.has(v('generationCode'))) err('INVALID_CODE', 'generationCode', `Generation Code "${v('generationCode')}" is not valid.`);
  if (v('addressIndicator') && !ADDRESS_IND.has(v('addressIndicator'))) err('INVALID_CODE', 'addressIndicator', `Address Indicator "${v('addressIndicator')}" is not valid.`);
  if (v('residenceCode') && !RESIDENCE.has(v('residenceCode'))) err('INVALID_CODE', 'residenceCode', 'Residence Code must be O, R or blank.');

  // Dates
  const dates = {};
  for (const k of ['dateOpened', 'dateAccountInfo', 'dofd', 'dateClosed', 'dateLastPayment', 'dob']) {
    dates[k] = parseDate(v(k));
    if (Number.isNaN(dates[k])) err('INVALID_DATE', k, `${FIELDS[k].label} "${v(k)}" is not a valid MMDDYYYY date.`);
  }
  if (Number.isNaN(parseDate(v('timeStamp').slice(0, 8)))) err('INVALID_DATE', 'timeStamp', 'Time Stamp must start with a valid MMDDYYYY date.');
  const dai = dates.dateAccountInfo;
  if (dai === null) err('REQUIRED', 'dateAccountInfo', 'Date of Account Information is required.');
  if (dates.dateOpened === null) err('REQUIRED', 'dateOpened', 'Date Opened is required.');
  const ok = (d) => typeof d === 'number' && !Number.isNaN(d);
  if (ok(dai)) for (const k of ['dateOpened', 'dofd', 'dateClosed', 'dateLastPayment']) {
    if (ok(dates[k]) && dates[k] > dai) err('DATE_AFTER_DAI', k, `${FIELDS[k].label} is later than the Date of Account Information.`);
  }
  if (ok(dates.dofd) && ok(dates.dateOpened) && dates.dofd < dates.dateOpened) err('DOFD_BEFORE_OPEN', 'dofd', 'Date of First Delinquency is earlier than Date Opened.');

  if (status === 'DA' || status === 'DF') return; // delete requests: identity fields only

  // Cross-field rules on status
  if (DOFD_REQUIRED.has(status) && dates.dofd === null) err('DOFD_REQUIRED', 'dofd', `Account Status ${status} is delinquent or derogatory, so Date of First Delinquency is required.`);
  if (DOFD_IF_PRIOR_DELINQUENT.has(status) && dates.dofd === null) warn('DOFD_CHECK', 'dofd', `Account Status ${status}: if the account was delinquent before it was paid, report the Date of First Delinquency.`);
  if (status === '11' && ok(dates.dofd)) warn('DOFD_ON_CURRENT', 'dofd', 'Account Status 11 (current) usually has Date of First Delinquency zero-filled. Check whether it should be cleared.');
  if (PAST_DUE_STATUS.has(status) && num('amountPastDue') === 0) err('PAST_DUE_REQUIRED', 'amountPastDue', `Account Status ${status} means past due, but Amount Past Due is zero.`);
  if (NO_PAST_DUE.has(status) && num('amountPastDue') > 0) err('PAST_DUE_NOT_ALLOWED', 'amountPastDue', `Account Status ${status} is not past due, but Amount Past Due is ${num('amountPastDue')}.`);
  if (ZERO_BALANCE.has(status) && num('currentBalance') > 0) err('BALANCE_NOT_ZERO', 'currentBalance', `Account Status ${status} is paid or closed, so Current Balance must be zero.`);
  if (RATING_REQUIRED.has(status) && !PAYMENT_RATING.has(v('paymentRating'))) err('PAYMENT_RATING_REQUIRED', 'paymentRating', `Account Status ${status} needs a Payment Rating (0-6, G or L).`);
  if (!RATING_REQUIRED.has(status) && v('paymentRating')) warn('PAYMENT_RATING_UNEXPECTED', 'paymentRating', `Payment Rating is only used with Account Status 05, 13, 65, 88, 89, 94, 95; it should be blank for ${status}.`);
  if (CHARGE_OFF.has(status) && num('originalChargeOff') === 0) err('CHARGE_OFF_AMOUNT_REQUIRED', 'originalChargeOff', `Account Status ${status} is a charge-off, so Original Charge-off Amount is required.`);

  // Portfolio rules
  const terms = v('termsDuration');
  if (pt === 'R' && terms !== 'REV') err('TERMS_DURATION', 'termsDuration', 'Revolving accounts (Portfolio Type R) report Terms Duration "REV".');
  if (pt === 'C' && terms !== 'LOC') err('TERMS_DURATION', 'termsDuration', 'Line of credit accounts (Portfolio Type C) report Terms Duration "LOC".');
  if ((pt === 'I' || pt === 'M') && !/^\d{3}$/.test(terms)) err('TERMS_DURATION', 'termsDuration', 'Installment and mortgage accounts report Terms Duration as the number of payments, e.g. "060".');
  if ((pt === 'R' || pt === 'C') && num('creditLimit') === 0) warn('CREDIT_LIMIT', 'creditLimit', 'Revolving and line of credit accounts normally report a Credit Limit.');

  // Identity
  if (!v('surname')) err('REQUIRED', 'surname', 'Surname is blank.');
  if (!v('firstName')) err('REQUIRED', 'firstName', 'First Name is blank.');
  const ssn = v('ssn');
  if (/^0+$/.test(ssn)) warn('SSN_MISSING', 'ssn', 'Social Security Number is zero-filled. Bureaus match on it, so report it when known.');
  else if (/^\d{9}$/.test(ssn) && (/^(000|666|9)/.test(ssn) || ssn.slice(3, 5) === '00' || ssn.slice(5) === '0000')) warn('SSN_NOT_ISSUED', 'ssn', 'Social Security Number is in a range that is never issued (test data?).');
  if (dates.dob === null) warn('DOB_MISSING', 'dob', 'Date of Birth is zero-filled. Report it when known.');
  if (!v('address1')) err('REQUIRED', 'address1', 'First Line of Address is blank.');
  if (!v('city')) err('REQUIRED', 'city', 'City is blank.');
  if (!STATES.has(v('state'))) err('INVALID_CODE', 'state', `State "${v('state')}" is not a US state or territory code.`);
  if (!/^\d{5}(\d{4})?$/.test(v('zip'))) err('INVALID_ZIP', 'zip', `Postal/Zip Code "${v('zip')}" must be 5 or 9 digits.`);
}

/** Build one 426-character Base Segment from field values (handy for test files). Unset fields are blank or zero. */
export function buildRecord(values = {}) {
  let out = '';
  for (const [key, f] of Object.entries(FIELDS)) {
    const val = key === 'rdw' ? '0426' : String(values[key] ?? '');
    if (val.length > f.len) throw new Error(`${key} is longer than ${f.len}`);
    out += f.type === 'N' ? val.padStart(f.len, '0') : val.padEnd(f.len, ' ');
  }
  return out;
}

/** Build a full file: Header, the given Base Segments, and a Trailer with the right count. */
export function buildFile(records, { activityDate = '11302026', dateCreated = '12012026', reporter = 'SAMPLE TEST LENDER' } = {}) {
  const header = ('0426HEADER' + '01').padEnd(47, ' ') + activityDate + dateCreated + '00000000'.repeat(2) + reporter.padEnd(40, ' ');
  const trailer = '0426TRAILER' + String(records.length).padStart(9, '0');
  return [header.padEnd(426, ' '), ...records, trailer.padEnd(426, ' ')].join('\n') + '\n';
}

/** A good synthetic record. All values are fake; SSNs start with 666, which is never issued. */
export const SAMPLE_RECORD = {
  processingIndicator: '1', timeStamp: '12012026120000', identificationNumber: 'BANROXDEMO01',
  accountNumber: 'TEST000001', portfolioType: 'R', accountType: '18', dateOpened: '01152020',
  creditLimit: '5000', highestCredit: '3200', termsDuration: 'REV', termsFrequency: 'M',
  scheduledPayment: '35', actualPayment: '35', accountStatus: '11', paymentHistory: '0'.repeat(24),
  currentBalance: '1200', dateAccountInfo: '11302026', dateLastPayment: '11202026',
  surname: 'SAMPLE', firstName: 'ALEX', ssn: '666120001', dob: '03031985', phone: '5550100123',
  ecoa: '1', countryCode: 'US', address1: '100 EXAMPLE ST', city: 'ANYTOWN', state: 'OH', zip: '43004',
  addressIndicator: 'Y', residenceCode: 'R',
};

/** A small synthetic file with a few deliberate mistakes, for demos. */
export function sampleFile() {
  const r = (o) => buildRecord({ ...SAMPLE_RECORD, ...o });
  return buildFile([
    r({}),
    r({ accountNumber: 'TEST000002', surname: 'EXAMPLE', firstName: 'JORDAN', ssn: '666120002', accountStatus: '71', amountPastDue: '70', paymentHistory: '1' + '0'.repeat(23) }),
    r({ accountNumber: 'TEST000003', surname: 'PLACEHOLDER', firstName: 'RILEY', ssn: '666120003', portfolioType: 'I', accountType: '00', termsDuration: '060', creditLimit: '0', highestCredit: '18000', accountStatus: '97', currentBalance: '9400', amountPastDue: '9400', dofd: '02302025' }),
    r({ accountNumber: 'TEST000004', surname: 'DEMO', firstName: 'CASEY', ssn: '666120004', accountStatus: '13', currentBalance: '0', paymentRating: '0', dateClosed: '10312026', state: 'XX' }),
  ]);
}
