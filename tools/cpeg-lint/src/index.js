// cpeg-lint: checks a fixed-length business credit (trade) file in an Experian commercial layout before submission.
// Pure functions only, no Node imports, so the browser demo can load this file directly.
//
// Experian shares its commercial reporting specification with data furnishers directly; it is not public.
// The field map below is this tool's working layout. Line it up with the spec Experian gives you
// (verify every position) and pass your own layout to lint() if it differs.

const def = (fields) => {
  const out = {}; let pos = 1;
  for (const [key, len, type, label] of fields) { out[key] = { start: pos, end: pos + len - 1, len, type, label }; pos += len; }
  return { fields: out, length: pos - 1 };
};

export const LAYOUT = {
  recordLength: 300,
  header: def([
    ['recordType', 1, 'A', 'Record Type'], ['subscriberCode', 7, 'A', 'Subscriber Code'],
    ['reporterName', 50, 'A', 'Reporter Name'], ['fileDate', 8, 'N', 'File Date'],
  ]).fields,
  detail: def([
    ['recordType', 1, 'A', 'Record Type'],
    ['subscriberCode', 7, 'A', 'Subscriber Code'],
    ['accountNumber', 20, 'A', 'Account Number'],
    ['businessName', 50, 'A', 'Business Name'],
    ['address', 40, 'A', 'Street Address'],
    ['city', 25, 'A', 'City'],
    ['state', 2, 'A', 'State'],
    ['zip', 9, 'A', 'Zip Code'],
    ['phone', 10, 'N', 'Phone'],
    ['taxId', 9, 'N', 'Federal Tax ID (EIN)'],
    ['dateOpened', 8, 'N', 'Date Opened'],
    ['dateLastSale', 8, 'N', 'Date of Last Sale'],
    ['dateReported', 8, 'N', 'Date Reported'],
    ['creditLimit', 9, 'N', 'Credit Limit'],
    ['totalBalance', 9, 'N', 'Total Balance'],
    ['current', 9, 'N', 'Current (not yet due)'],
    ['days1to30', 9, 'N', '1-30 Days Past Due'],
    ['days31to60', 9, 'N', '31-60 Days Past Due'],
    ['days61to90', 9, 'N', '61-90 Days Past Due'],
    ['days91plus', 9, 'N', '91+ Days Past Due'],
    ['terms', 10, 'A', 'Terms'],
    ['accountStatus', 1, 'A', 'Account Status'],
  ]).fields,
  trailer: def([
    ['recordType', 1, 'A', 'Record Type'], ['recordCount', 9, 'N', 'Detail Record Count'], ['balanceTotal', 12, 'N', 'Total Balance of All Records'],
  ]).fields,
  types: { header: 'H', detail: 'D', trailer: 'T' },
  // O open, C closed, X charged off, P placed for collection. Verify against the Experian spec.
  statuses: { O: 'Open', C: 'Closed', X: 'Charged off', P: 'Placed for collection' },
};

const AGING = ['current', 'days1to30', 'days31to60', 'days61to90', 'days91plus'];
const STATES = new Set('AL AK AZ AR CA CO CT DE DC FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY PR VI GU AS MP'.split(' '));
// EIN prefixes the IRS has never assigned. Verify against the IRS list of valid EIN prefixes.
const BAD_EIN_PREFIX = new Set('00 07 08 09 17 18 19 28 29 49 69 70 78 79 89 96 97'.split(' '));

const get = (line, f) => { const raw = line.slice(f.start - 1, f.end); return f.type === 'A' ? raw.trim() : raw; };

/** Parse MMDDYYYY: null when zero-filled, NaN when invalid, else a sortable YYYYMMDD number. */
export function parseDate(s) {
  if (/^(0{8}| {8})$/.test(s)) return null;
  if (!/^\d{8}$/.test(s)) return NaN;
  const m = +s.slice(0, 2), d = +s.slice(2, 4), y = +s.slice(4);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return y < 1900 || y > 2099 || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d ? NaN : y * 10000 + m * 100 + d;
}

/**
 * Lint a commercial trade file. Returns { records, errors, warnings, issues[] }.
 * Each issue: { line, severity, code, field, positions, message }.
 */
export function lint(text, layout = LAYOUT) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  while (lines.length && lines[lines.length - 1] === '') lines.pop();
  const issues = [];
  const add = (line, severity, code, f, message) => issues.push({ line, severity, code, field: f ? f.label : '', positions: f ? `${f.start}-${f.end}` : '', message });
  const { types } = layout;
  if (!lines.length) { add(0, 'error', 'EMPTY_FILE', null, 'The file is empty.'); return done(0, issues); }
  if (lines[0][0] !== types.header) add(1, 'error', 'NO_HEADER', null, `The first record must be a header (record type "${types.header}").`);
  if (lines[lines.length - 1][0] !== types.trailer) add(lines.length, 'error', 'NO_TRAILER', null, `The last record must be a trailer (record type "${types.trailer}").`);

  const seen = new Map();
  let count = 0, balanceSum = 0, trailerAt = null;
  lines.forEach((l, i) => {
    const n = i + 1;
    if (l.length !== layout.recordLength) { add(n, 'error', 'RECORD_LENGTH', null, `Record is ${l.length} characters; this layout expects ${layout.recordLength}. Other checks on this record were skipped.`); return; }
    const t = l[0];
    if (t === types.header) {
      if (i !== 0) add(n, 'error', 'HEADER_POSITION', null, 'A header appears after the first record.');
      const f = layout.header.fileDate;
      const d = parseDate(get(l, f));
      if (d === null || Number.isNaN(d)) add(n, 'error', 'INVALID_DATE', f, 'File Date must be a valid MMDDYYYY date.');
      if (!get(l, layout.header.subscriberCode)) add(n, 'error', 'REQUIRED', layout.header.subscriberCode, 'Subscriber Code is blank.');
    } else if (t === types.trailer) {
      if (i !== lines.length - 1) add(n, 'error', 'TRAILER_POSITION', null, 'A trailer appears before the last record.');
      else trailerAt = { l, n };
    } else if (t === types.detail) {
      count++;
      balanceSum += checkDetail(l, n, layout, add, seen);
    } else add(n, 'error', 'RECORD_TYPE', null, `Record type "${t}" is not ${types.header}, ${types.detail} or ${types.trailer}.`);
  });

  if (trailerAt) {
    const { l, n } = trailerAt;
    const c = get(l, layout.trailer.recordCount), b = get(l, layout.trailer.balanceTotal);
    if (!/^\d+$/.test(c) || +c !== count) add(n, 'error', 'TRAILER_COUNT', layout.trailer.recordCount, `Trailer says ${c} detail records but the file has ${count}.`);
    if (!/^\d+$/.test(b) || +b !== balanceSum) add(n, 'error', 'TRAILER_BALANCE', layout.trailer.balanceTotal, `Trailer balance total is ${b} but the detail records add up to ${balanceSum}.`);
  }
  return done(count, issues);
}

function done(records, issues) {
  return { records, errors: issues.filter((x) => x.severity === 'error').length, warnings: issues.filter((x) => x.severity === 'warning').length, issues };
}

/** Checks one detail record and returns its balance (0 when not numeric). */
function checkDetail(l, n, layout, add, seen) {
  const F = layout.detail;
  const v = (k) => get(l, F[k]);
  const err = (code, k, m) => add(n, 'error', code, F[k], m);
  const warn = (code, k, m) => add(n, 'warning', code, F[k], m);

  for (const [k, f] of Object.entries(F)) if (f.type === 'N' && !/^\d+$/.test(v(k))) err('NOT_NUMERIC', k, `${f.label} must be digits, zero-filled; found "${v(k)}".`);
  const num = (k) => (/^\d+$/.test(v(k)) ? +v(k) : 0);

  for (const k of ['subscriberCode', 'accountNumber', 'businessName', 'address', 'city']) if (!v(k)) err('REQUIRED', k, `${F[k].label} is blank.`);
  if (v('accountNumber')) {
    if (seen.has(v('accountNumber'))) err('DUPLICATE_ACCOUNT', 'accountNumber', `Account ${v('accountNumber')} is also reported on line ${seen.get(v('accountNumber'))}.`);
    else seen.set(v('accountNumber'), n);
  }
  if (!STATES.has(v('state'))) err('INVALID_CODE', 'state', `State "${v('state')}" is not a US state or territory code.`);
  if (!/^\d{5}(\d{4})?$/.test(v('zip'))) err('INVALID_ZIP', 'zip', `Zip Code "${v('zip')}" must be 5 or 9 digits.`);

  const ein = v('taxId');
  if (/^0{9}$/.test(ein)) warn('TAX_ID_MISSING', 'taxId', 'Federal Tax ID is zero-filled. Without it, the bureau matches on name and address only.');
  else if (/^\d{9}$/.test(ein) && BAD_EIN_PREFIX.has(ein.slice(0, 2))) err('TAX_ID_PREFIX', 'taxId', `EIN prefix ${ein.slice(0, 2)} has never been issued by the IRS.`);

  const d = {};
  for (const k of ['dateOpened', 'dateLastSale', 'dateReported']) {
    d[k] = parseDate(v(k));
    if (Number.isNaN(d[k])) err('INVALID_DATE', k, `${F[k].label} "${v(k)}" is not a valid MMDDYYYY date.`);
  }
  if (d.dateReported === null) err('REQUIRED', 'dateReported', 'Date Reported is required.');
  if (d.dateOpened === null) warn('DATE_OPENED_MISSING', 'dateOpened', 'Date Opened is zero-filled.');
  const ok = (x) => typeof x === 'number' && !Number.isNaN(x);
  if (ok(d.dateReported)) for (const k of ['dateOpened', 'dateLastSale']) if (ok(d[k]) && d[k] > d.dateReported) err('DATE_AFTER_REPORTED', k, `${F[k].label} is later than Date Reported.`);
  if (ok(d.dateLastSale) && ok(d.dateOpened) && d.dateLastSale < d.dateOpened) err('SALE_BEFORE_OPEN', 'dateLastSale', 'Date of Last Sale is earlier than Date Opened.');

  const status = v('accountStatus');
  if (!(status in layout.statuses)) err('INVALID_CODE', 'accountStatus', `Account Status "${status}" must be one of ${Object.keys(layout.statuses).join(', ')}.`);
  const balance = num('totalBalance');
  const aging = AGING.reduce((s, k) => s + num(k), 0);
  if (aging !== balance) err('AGING_MISMATCH', 'totalBalance', `Aging buckets add up to ${aging} but Total Balance is ${balance}.`);
  if (num('creditLimit') > 0 && balance > num('creditLimit')) warn('OVER_LIMIT', 'totalBalance', 'Total Balance is above the Credit Limit.');
  if (!v('terms')) warn('TERMS_MISSING', 'terms', 'Terms are blank (for example NET30).');
  if (status === 'C' && balance > 0) warn('CLOSED_WITH_BALANCE', 'accountStatus', 'Account is closed but still shows a balance. Check whether it should be charged off or placed for collection.');
  if ((status === 'X' || status === 'P') && balance === 0) warn('DEROGATORY_ZERO_BALANCE', 'accountStatus', 'Account is charged off or in collection with a zero balance. Check whether it was paid.');
  if (status === 'O' && num('days91plus') > 0 && d.dateLastSale && ok(d.dateReported) && d.dateReported - d.dateLastSale > 10000) warn('STALE_OPEN', 'accountStatus', 'Account is open, 91+ days past due, and has had no sale for over a year.');
  return balance;
}

/** Build one record of the given kind ('header' | 'detail' | 'trailer') from values; pads to layout.recordLength. */
export function buildRecord(kind, values = {}, layout = LAYOUT) {
  let out = '';
  for (const [k, f] of Object.entries(layout[kind])) {
    const val = k === 'recordType' ? layout.types[kind] : String(values[k] ?? '');
    if (val.length > f.len) throw new Error(`${k} is longer than ${f.len}`);
    out += f.type === 'N' ? val.padStart(f.len, '0') : val.padEnd(f.len, ' ');
  }
  return out.padEnd(layout.recordLength, ' ');
}

/** Build a whole file with header and a correct trailer. */
export function buildFile(details, { subscriberCode = 'TEST001', fileDate = '11302026' } = {}, layout = LAYOUT) {
  const recs = details.map((d) => buildRecord('detail', d, layout));
  const total = details.reduce((s, d) => s + (+d.totalBalance || 0), 0);
  return [buildRecord('header', { subscriberCode, reporterName: 'SAMPLE TEST SUPPLIER', fileDate }, layout), ...recs,
    buildRecord('trailer', { recordCount: details.length, balanceTotal: total }, layout)].join('\n') + '\n';
}

/** A good synthetic detail record. Business names and tax IDs are fake. */
export const SAMPLE_DETAIL = {
  subscriberCode: 'TEST001', accountNumber: 'BIZ0001', businessName: 'SAMPLE TRADING CO TEST', address: '200 EXAMPLE AVE',
  city: 'ANYTOWN', state: 'OH', zip: '43004', phone: '5550100200', taxId: '990000001', dateOpened: '03012021',
  dateLastSale: '11102026', dateReported: '11302026', creditLimit: '25000', totalBalance: '8000', current: '6000',
  days1to30: '2000', terms: 'NET30', accountStatus: 'O',
};

/** A small synthetic file with deliberate mistakes, for demos. */
export function sampleFile() {
  const r = (o) => ({ ...SAMPLE_DETAIL, ...o });
  const details = [
    r({}),
    r({ accountNumber: 'BIZ0002', businessName: 'PLACEHOLDER SUPPLY LLC TEST', taxId: '070000002', totalBalance: '5000', current: '1000', days1to30: '1000' }),
    r({ accountNumber: 'BIZ0003', businessName: 'DEMO FABRICATION INC TEST', dateLastSale: '13052026', accountStatus: 'C', totalBalance: '1500', current: '0', days1to30: '0', days91plus: '1500' }),
  ];
  return buildFile(details);
}
