// Synthetic credit test data: Metro 2 base records and consumer report JSON.
// Every value is invented. SSNs use the 666 area number, which the SSA never issues.

/** Seeded PRNG (mulberry32). Same seed, same output. */
export function rng(seed = 1) {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  next.int = (min, max) => min + Math.floor(next() * (max - min + 1));
  next.pick = (arr) => arr[Math.floor(next() * arr.length)];
  return next;
}

const FIRST = ['Marisol', 'Dashiell', 'Ottilie', 'Ignatius', 'Wren', 'Thaddeus', 'Calliope', 'Bertram', 'Odalys', 'Lucan', 'Perpetua', 'Anselm', 'Zinnia', 'Florian', 'Imogen', 'Caspian', 'Ysolde', 'Barnaby', 'Leocadia', 'Evander'];
const MIDDLE = ['J', 'R', 'Q', 'L', 'T', 'M', '', 'A', 'V', ''];
const LAST = ['Quillfeather', 'Ashgrove', 'Vantongeren', 'Merriweather', 'Okonkwo-Hale', 'Tremblay', 'Castellanos', 'Brightwater', 'Pemberton', 'Halvorsen', 'Delacroix', 'Nakashima', 'Oyelaran', 'Fairbairn', 'Kowalczyk', 'Ravensworth'];
const STREETS = ['Larkspur Ln', 'Tidewater Ct', 'Juniper Hollow Rd', 'Old Mill Way', 'Copper Kettle Dr', 'Wicker Bay Ave', 'Saltmarsh St', 'Fennel Ridge Blvd'];
const CITIES = [['Marlow Springs', 'OH'], ['Pine Hollow', 'OR'], ['Eastbrook', 'TX'], ['Calder Bay', 'FL'], ['Westmere', 'AZ'], ['Gilchrist Falls', 'NC'], ['Ashford Glen', 'GA'], ['Lindenport', 'MN']];
// Invented lender names, grouped by the product they would plausibly offer.
export const LENDERS = {
  'Credit card': ['Quillmere Card Services', 'Mossgiel Retail Card', 'Fenwick Hollow Bank'],
  'Auto loan': ['Tarnwell Auto Finance', 'Ostrava Pines Credit Union'],
  'Unsecured loan': ['Vellichor Lending', 'Ostrava Pines Credit Union', 'Fenwick Hollow Bank'],
  'Conventional mortgage': ['Brackenmoor Mortgage', 'Fenwick Hollow Bank'],
};
const ALL_LENDERS = [...new Set(Object.values(LENDERS).flat())];
const EMPLOYERS = ['Kestrel Logistics', 'Dunmore Valley Schools', 'Saffron Ridge Clinic', 'Halcyon Tool Works', 'Brindle & Oak Cafe'];

// Metro 2 Base Segment status codes used here (verify against the current CRRG).
export const STATUS = {
  '11': 'Current', '13': 'Paid or closed, zero balance', '71': '30-59 days past due', '78': '60-89 days past due',
  '80': '90-119 days past due', '82': '120-149 days past due', '83': '150-179 days past due', '84': '180+ days past due',
  '93': 'Assigned to collections', '97': 'Charged off, unpaid balance', '64': 'Paid in full, was charged off',
  '05': 'Transferred', 'DA': 'Delete entire account', 'DF': 'Delete, fraud',
};
const DELINQ = ['11', '71', '78', '80', '82', '83', '84']; // index = buckets past due

const PRODUCTS = [
  { portfolioType: 'R', accountType: '18', label: 'Credit card', revolving: true },
  { portfolioType: 'I', accountType: '00', label: 'Auto loan' },
  { portfolioType: 'I', accountType: '01', label: 'Unsecured loan' },
  { portfolioType: 'M', accountType: '26', label: 'Conventional mortgage' },
];

const pad2 = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getUTCFullYear()}-${pad2(d.getUTCMonth() + 1)}-${pad2(d.getUTCDate())}`;
/** Last day of the month `n` months from `isoDate`. */
export function monthEnd(isoDate, n = 0) {
  const d = new Date(isoDate + 'T00:00:00Z');
  return iso(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + n + 1, 0)));
}
const dayIn = (r, isoDate, n) => { const e = monthEnd(isoDate, n); return e.slice(0, 8) + pad2(r.int(1, Number(e.slice(8)))); };

function makeConsumer(r) {
  const [city, state] = r.pick(CITIES);
  const by = r.int(1950, 2002);
  return {
    surname: r.pick(LAST), firstName: r.pick(FIRST), middleName: r.pick(MIDDLE), generationCode: '',
    ssn: `666${r.int(10, 99)}${String(r.int(1, 9999)).padStart(4, '0')}`,
    dob: `${by}-${pad2(r.int(1, 12))}-${pad2(r.int(1, 28))}`,
    phone: `${r.int(201, 989)}555${String(r.int(100, 199)).padStart(4, '0')}`, // 555-01xx range is reserved for fiction
    address1: `${r.int(12, 9890)} ${r.pick(STREETS)}`, address2: r() < 0.2 ? `Apt ${r.int(1, 40)}` : '',
    city, state, zip: String(r.int(10000, 99899)),
  };
}

function makeAccount(r, consumer, asOf, idx) {
  const p = r.pick(PRODUCTS);
  const ageMonths = r.int(8, p.portfolioType === 'M' ? 200 : 110);
  const dateOpened = dayIn(r, asOf, -ageMonths);
  const roll = r();
  const status = roll < 0.7 ? '11' : roll < 0.78 ? '71' : roll < 0.82 ? '78' : roll < 0.85 ? '80' : roll < 0.9 ? '97' : '13';
  let creditLimit = 0, highestCredit, termsDuration, scheduledPayment, currentBalance;
  if (p.revolving) {
    creditLimit = r.pick([500, 1200, 2500, 4000, 7500, 12000]);
    currentBalance = Math.round(creditLimit * r() * 0.9);
    highestCredit = Math.max(currentBalance, Math.round(creditLimit * (0.3 + r() * 0.7)));
    termsDuration = 'REV';
    scheduledPayment = currentBalance ? Math.max(25, Math.round(currentBalance * 0.03)) : 0;
  } else {
    highestCredit = p.portfolioType === 'M' ? r.int(90, 420) * 1000 : r.int(3, 38) * 1000;
    const term = p.portfolioType === 'M' ? 360 : r.pick([36, 48, 60, 72]);
    termsDuration = String(term).padStart(3, '0');
    scheduledPayment = Math.round((highestCredit / term) * 1.25);
    currentBalance = Math.max(0, Math.round(highestCredit * (1 - Math.min(ageMonths, term) / term)));
  }
  const acct = {
    identificationNumber: 'BXOPEN0001', cycleIdentifier: '', consumerAccountNumber: `SYN${String(idx + 1).padStart(6, '0')}${r.int(10, 99)}`,
    portfolioType: p.portfolioType, accountType: p.accountType, product: p.label, dateOpened, creditLimit, highestCredit, termsDuration,
    termsFrequency: 'M', scheduledPayment, actualPayment: scheduledPayment, accountStatus: '11', paymentRating: '',
    paymentHistory: ''.padEnd(Math.min(ageMonths, 24), '0').padEnd(24, 'B'), specialComment: '', complianceCondition: '',
    currentBalance, amountPastDue: 0, originalChargeOff: 0, dateAccountInfo: asOf, dofd: null, dateClosed: null,
    dateLastPayment: dayIn(r, asOf, 0), interestType: p.revolving ? 'V' : 'F', ...consumer, ecoa: '1',
    consumerInfoIndicator: '', countryCode: 'US', addressIndicator: 'C', residenceCode: r() < 0.5 ? 'O' : 'R',
  };
  if (status === '13' || (currentBalance === 0 && !p.revolving)) {
    const closed = dayIn(r, asOf, -1);
    Object.assign(acct, { accountStatus: '13', currentBalance: 0, scheduledPayment: 0, actualPayment: 0, paymentRating: '0', dateClosed: closed, dateLastPayment: closed });
  }
  const k = DELINQ.indexOf(status);
  if (k > 0 && acct.accountStatus !== '13') setDelinquent(acct, k, asOf, r);
  if (status === '97' && acct.portfolioType !== 'M' && acct.currentBalance > 0) chargeOff(acct, asOf, r, r.int(7, 14));
  return acct;
}

function setDelinquent(a, k, asOf, r) {
  a.accountStatus = DELINQ[k];
  a.amountPastDue = a.scheduledPayment * k;
  a.actualPayment = 0;
  a.dofd = dayIn(r, asOf, -k);
  a.dateLastPayment = dayIn(r, asOf, -k - 1);
  a.paymentHistory = (Array.from({ length: k }, (_, i) => String(k - i)).join('') + a.paymentHistory).slice(0, 24);
}

function chargeOff(a, asOf, r, monthsAgo) {
  a.accountStatus = '97';
  a.originalChargeOff = a.currentBalance;
  a.amountPastDue = a.currentBalance;
  a.scheduledPayment = 0; a.actualPayment = 0;
  a.dofd = dayIn(r, asOf, -monthsAgo);
  a.dateClosed = dayIn(r, asOf, -(monthsAgo - 6));
  a.dateLastPayment = dayIn(r, asOf, -monthsAgo - 1);
  a.paymentHistory = ('L'.repeat(monthsAgo - 6) + '654321' + a.paymentHistory).slice(0, 24);
}

/** Metro 2 Base Segment records as plain objects. Dates are ISO (YYYY-MM-DD) or null; amounts are whole dollars. */
export function generateAccounts({ seed = 1, count = 10, asOf = '2026-11-30', identificationNumber = 'BXOPEN0001' } = {}) {
  const r = rng(seed);
  asOf = monthEnd(asOf);
  return Array.from({ length: count }, (_, i) => ({ ...makeAccount(r, makeConsumer(r), asOf, i), identificationNumber }));
}

/** Roll accounts forward one reporting month with logical changes only (payments, one-bucket moves, cures, payoffs). */
export function nextMonth(records, { seed = 2 } = {}) {
  const r = rng(seed);
  return records.map((prev) => {
    const a = { ...prev };
    const asOf = monthEnd(prev.dateAccountInfo, 1);
    a.dateAccountInfo = asOf;
    const k = DELINQ.indexOf(a.accountStatus);
    let mark = '0';
    if (a.accountStatus === '13' || a.accountStatus === '64') mark = a.paymentHistory[0] || '0';
    else if (a.accountStatus === '97') { mark = 'L'; if (r() < 0.3 && a.currentBalance > 0) { a.actualPayment = Math.min(a.currentBalance, r.int(25, 150)); a.currentBalance -= a.actualPayment; a.amountPastDue = a.currentBalance; a.dateLastPayment = dayIn(r, asOf, 0); } else a.actualPayment = 0; }
    else if (k === 0) {
      if (r() < 0.06 && a.currentBalance > 0) { setDelinquent(a, 1, asOf, r); a.paymentHistory = prev.paymentHistory; mark = '1'; }
      else pay(a, asOf, r);
    } else if (k > 0) {
      if (r() < 0.45) { // cured
        a.accountStatus = '11'; a.amountPastDue = 0; a.dofd = null; pay(a, asOf, r);
      } else if (k === 6) { chargeOff(a, asOf, r, 7); Object.assign(a, { dofd: prev.dofd, dateLastPayment: prev.dateLastPayment, dateClosed: asOf }); a.paymentHistory = prev.paymentHistory; mark = 'L'; }
      else { a.accountStatus = DELINQ[k + 1]; a.amountPastDue = a.scheduledPayment * (k + 1); a.actualPayment = 0; mark = String(k + 1); }
    }
    a.paymentHistory = (mark + prev.paymentHistory).slice(0, 24);
    if (a.portfolioType !== 'R' && a.accountStatus === '11' && a.currentBalance === 0) Object.assign(a, { accountStatus: '13', paymentRating: '0', scheduledPayment: 0, dateClosed: asOf });
    return a;
  });
}

function pay(a, asOf, r) {
  a.dateLastPayment = dayIn(r, asOf, 0);
  if (a.portfolioType === 'R') {
    a.currentBalance = Math.max(0, Math.min(a.creditLimit, a.currentBalance + r.int(-300, 300)));
    a.highestCredit = Math.max(a.highestCredit, a.currentBalance);
    a.scheduledPayment = a.currentBalance ? Math.max(25, Math.round(a.currentBalance * 0.03)) : 0;
    a.actualPayment = a.scheduledPayment;
  } else {
    a.actualPayment = Math.min(a.currentBalance, a.scheduledPayment);
    a.currentBalance -= Math.round(a.actualPayment * 0.8); // the rest is interest
    if (a.currentBalance < a.scheduledPayment) a.currentBalance = 0;
  }
}

// Base Segment, 426-byte character format: [field, start (1-based), length, kind]. Verify against the current CRRG.
export const BASE_LAYOUT = [
  ['rdw', 1, 4, 'N'], ['processingIndicator', 5, 1, 'A'], ['timeStamp', 6, 14, 'A'], ['correctionIndicator', 20, 1, 'N'],
  ['identificationNumber', 21, 20, 'A'], ['cycleIdentifier', 41, 2, 'A'], ['consumerAccountNumber', 43, 30, 'A'],
  ['portfolioType', 73, 1, 'A'], ['accountType', 74, 2, 'A'], ['dateOpened', 76, 8, 'D'], ['creditLimit', 84, 9, 'N'],
  ['highestCredit', 93, 9, 'N'], ['termsDuration', 102, 3, 'A'], ['termsFrequency', 105, 1, 'A'], ['scheduledPayment', 106, 9, 'N'],
  ['actualPayment', 115, 9, 'N'], ['accountStatus', 124, 2, 'A'], ['paymentRating', 126, 1, 'A'], ['paymentHistory', 127, 24, 'A'],
  ['specialComment', 151, 2, 'A'], ['complianceCondition', 153, 2, 'A'], ['currentBalance', 155, 9, 'N'], ['amountPastDue', 164, 9, 'N'],
  ['originalChargeOff', 173, 9, 'N'], ['dateAccountInfo', 182, 8, 'D'], ['dofd', 190, 8, 'D'], ['dateClosed', 198, 8, 'D'],
  ['dateLastPayment', 206, 8, 'D'], ['interestType', 214, 1, 'A'], ['reserved', 215, 17, 'A'], ['surname', 232, 25, 'A'],
  ['firstName', 257, 20, 'A'], ['middleName', 277, 20, 'A'], ['generationCode', 297, 1, 'A'], ['ssn', 298, 9, 'N'],
  ['dob', 307, 8, 'D'], ['phone', 315, 10, 'N'], ['ecoa', 325, 1, 'A'], ['consumerInfoIndicator', 326, 2, 'A'],
  ['countryCode', 328, 2, 'A'], ['address1', 330, 32, 'A'], ['address2', 362, 32, 'A'], ['city', 394, 20, 'A'],
  ['state', 414, 2, 'A'], ['zip', 416, 9, 'A'], ['addressIndicator', 425, 1, 'A'], ['residenceCode', 426, 1, 'A'],
];

const mmddyyyy = (d) => (d ? d.slice(5, 7) + d.slice(8, 10) + d.slice(0, 4) : '00000000');

/** One 426-character Base Segment line. */
export function formatBase(rec) {
  const v = { rdw: 426, processingIndicator: '1', timeStamp: mmddyyyy(rec.dateAccountInfo) + '120000', ...rec };
  return BASE_LAYOUT.map(([f, , len, kind]) => {
    const x = v[f];
    if (kind === 'D') return mmddyyyy(x);
    if (kind === 'N') return String(Math.max(0, Math.round(Number(x) || 0))).padStart(len, '0').slice(-len);
    return String(x ?? '').toUpperCase().padEnd(len).slice(0, len);
  }).join('');
}

/** A whole Metro 2 file: header, base segments, trailer. Header and trailer carry only key fields; verify the rest against the CRRG. */
export function formatMetro2File(records, { reporterName = 'BANROX OPEN SYNTHETIC FURNISHER' } = {}) {
  const asOf = records[0]?.dateAccountInfo || monthEnd('2026-11-30');
  const fill = (parts) => parts.join('').padEnd(426).slice(0, 426);
  const header = fill(['0426', 'HEADER', '  ', ''.padEnd(35), mmddyyyy(asOf), mmddyyyy(asOf), ''.padEnd(16), reporterName.padEnd(40)]);
  const trailer = fill(['0426', 'TRAILER', String(records.length).padStart(9, '0')]);
  return [header, ...records.map(formatBase), trailer].join('\n') + '\n';
}

const money = (n) => '$' + Math.round(n).toLocaleString('en-US');
const us = (d) => (d ? `${d.slice(5, 7)}/${d.slice(8, 10)}/${d.slice(0, 4)}` : '');

/** A consumer credit report as JSON, built from one synthetic consumer. */
export function generateReport({ seed = 1, asOf = '2026-11-30', accounts = null } = {}) {
  const r = rng(seed);
  asOf = monthEnd(asOf);
  const c = makeConsumer(r);
  const n = accounts ?? r.int(4, 8);
  const tradelines = Array.from({ length: n }, (_, i) => {
    const a = makeAccount(r, c, asOf, i);
    return {
      creditor: r.pick(LENDERS[a.product]), accountNumber: 'XXXX' + a.consumerAccountNumber.slice(-4), accountType: a.product,
      status: STATUS[a.accountStatus], dateOpened: a.dateOpened, dateReported: asOf, dateClosed: a.dateClosed,
      balance: a.currentBalance, creditLimit: a.creditLimit || null, highCredit: a.highestCredit, monthlyPayment: a.scheduledPayment,
      pastDue: a.amountPastDue, lastPayment: a.dateLastPayment, responsibility: 'Individual', paymentHistory: a.paymentHistory,
      remarks: a.accountStatus === '97' ? 'Charged off as bad debt' : '',
    };
  });
  const inquiries = Array.from({ length: r.int(0, 4) }, () => ({ creditor: r.pick(ALL_LENDERS), date: dayIn(r, asOf, -r.int(0, 23)) }))
    .sort((x, y) => y.date.localeCompare(x.date));
  const publicRecords = r() < 0.15
    ? [{ type: 'Bankruptcy Chapter 7', court: `Bankruptcy Court, Sample District of ${c.state}`, dateFiled: dayIn(r, asOf, -r.int(30, 90)), status: 'Discharged', amount: r.int(8, 60) * 1000, reference: `SYN-${r.int(10000, 99999)}` }]
    : [];
  const [city2, state2] = r.pick(CITIES);
  return {
    reportDate: asOf,
    consumer: {
      name: [c.firstName, c.middleName, c.surname].filter(Boolean).join(' '), ssn: `${c.ssn.slice(0, 3)}-${c.ssn.slice(3, 5)}-${c.ssn.slice(5)}`,
      dob: c.dob, phone: `(${c.phone.slice(0, 3)}) ${c.phone.slice(3, 6)}-${c.phone.slice(6)}`,
      addresses: [{ line: [c.address1, c.address2].filter(Boolean).join(' '), city: c.city, state: c.state, zip: c.zip, current: true },
        { line: `${r.int(12, 9890)} ${r.pick(STREETS)}`, city: city2, state: state2, zip: String(r.int(10000, 99899)), current: false }],
      employers: [r.pick(EMPLOYERS)],
    },
    tradelines, inquiries, publicRecords,
  };
}

/** The report as plain text in a labeled-block layout, like text copied out of a report PDF. */
export function formatReportText(rep) {
  const c = rep.consumer;
  const L = ['SYNTHETIC CONSUMER CREDIT REPORT', `Report Date: ${us(rep.reportDate)}`, '', 'PERSONAL INFORMATION', `Name: ${c.name}`,
    `Social Security Number: ${c.ssn}`, `Date of Birth: ${us(c.dob)}`, `Phone: ${c.phone}`];
  for (const a of c.addresses) L.push(`${a.current ? 'Current Address' : 'Previous Address'}: ${a.line}, ${a.city}, ${a.state} ${a.zip}`);
  for (const e of c.employers) L.push(`Employer: ${e}`);
  L.push('', 'ACCOUNTS');
  for (const t of rep.tradelines) {
    L.push('', t.creditor, `Account Number: ${t.accountNumber}`, `Account Type: ${t.accountType}`, `Status: ${t.status}`,
      `Date Opened: ${us(t.dateOpened)}`, `Date Reported: ${us(t.dateReported)}`);
    if (t.dateClosed) L.push(`Date Closed: ${us(t.dateClosed)}`);
    L.push(`Balance: ${money(t.balance)}`);
    if (t.creditLimit) L.push(`Credit Limit: ${money(t.creditLimit)}`);
    L.push(`High Credit: ${money(t.highCredit)}`, `Monthly Payment: ${money(t.monthlyPayment)}`, `Past Due: ${money(t.pastDue)}`,
      `Last Payment: ${us(t.lastPayment)}`, `Responsibility: ${t.responsibility}`);
    if (t.remarks) L.push(`Remarks: ${t.remarks}`);
  }
  L.push('', 'PUBLIC RECORDS');
  if (!rep.publicRecords.length) L.push('None reported');
  for (const p of rep.publicRecords) L.push('', p.type, `Court: ${p.court}`, `Date Filed: ${us(p.dateFiled)}`, `Status: ${p.status}`, `Amount: ${money(p.amount)}`, `Reference: ${p.reference}`);
  L.push('', 'INQUIRIES');
  if (!rep.inquiries.length) L.push('None reported');
  for (const q of rep.inquiries) L.push(`${q.creditor}    ${us(q.date)}`);
  return L.join('\n') + '\n';
}
