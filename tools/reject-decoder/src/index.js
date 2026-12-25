// reject-decoder: explains in plain words why a credit bureau rejected records in a Metro 2 file.
// Pure functions only, no Node imports, so the browser demo can load this file directly.
//
// Bureau reject and error codes are bureau-specific and not public, so this decoder reads the
// message text of each reject line and matches it to the Metro 2 field or rule it is about.

// Order matters: specific topics first (e.g. "first delinquency" before plain "date").
// positions are Base Segment positions in the 426-character format.
export const TOPICS = [
  { id: 'rdw', match: /record descriptor|\brdw\b|record length|block length|length of record/i, field: 'Record Descriptor Word', positions: '1-4',
    plain: 'The record is not the length the file says it is.', fix: 'Make every record exactly the length in its first 4 characters (0426 for a Base Segment with no appended segments), and check that no line was cut short or padded.' },
  { id: 'header', match: /header/i, field: 'Header Record', positions: '1-426 (first record)',
    plain: 'The header record at the top of the file is missing or has a bad value.', fix: 'Start the file with one Header Record ("HEADER" in positions 5-10) with your bureau program identifiers, activity date and date created filled in.' },
  { id: 'trailer', match: /trailer|record count|total (base )?records|control total/i, field: 'Trailer Record', positions: '1-426 (last record)',
    plain: 'The trailer at the end of the file is missing, or its totals do not match the records in the file.', fix: 'End the file with one Trailer Record and recount the totals after any records are added or removed.' },
  { id: 'idNumber', match: /identification number|subscriber|program identifier|furnisher id|reporter id|id number/i, field: 'Identification Number', positions: '21-40',
    plain: 'The bureau does not recognize the furnisher ID on the record.', fix: 'Use the exact identification number the bureau assigned to you, left-justified, and the same one in every record for that portfolio.' },
  { id: 'dofd', match: /first delinquency|\bdofd\b|fcra compliance date|date of 1st delinq/i, field: 'Date of First Delinquency', positions: '190-197',
    plain: 'The date the account first went delinquent is missing or wrong. It controls how long negative information can stay on a report.', fix: 'For delinquent or derogatory statuses (71-97, and 61-65 if delinquent before payment) report the date of the first missed payment that led to this status, in MMDDYYYY. Zero-fill it for current accounts.' },
  { id: 'dai', match: /date of account information|account information date|\bdai\b|as of date/i, field: 'Date of Account Information', positions: '182-189',
    plain: 'The "as of" date for the record is missing, invalid or out of range for this reporting cycle.', fix: 'Report the date the account data in this record was true, in MMDDYYYY, within the reporting period.' },
  { id: 'dateOpened', match: /date opened|open date|opened date/i, field: 'Date Opened', positions: '76-83',
    plain: 'The date the account was opened is missing, invalid or later than other dates.', fix: 'Report a real MMDDYYYY date that is not after the Date of Account Information.' },
  { id: 'dateClosed', match: /date closed|closed date/i, field: 'Date Closed', positions: '198-205',
    plain: 'The date closed is invalid or does not fit the account status.', fix: 'Report a real MMDDYYYY date when the account is closed, zero-filled otherwise.' },
  { id: 'dateLastPayment', match: /last payment|date of last pay/i, field: 'Date of Last Payment', positions: '206-213',
    plain: 'The date of last payment is invalid or later than the Date of Account Information.', fix: 'Report the date of the most recent payment in MMDDYYYY.' },
  { id: 'chargeOff', match: /charge.?off amount|original charge/i, field: 'Original Charge-off Amount', positions: '173-181',
    plain: 'A charged-off account is missing the amount that was charged off.', fix: 'For Account Status 64 and 97, report the original amount charged off in whole dollars.' },
  { id: 'pastDue', match: /past due|amount due|delinquent amount/i, field: 'Amount Past Due', positions: '164-172',
    plain: 'The past-due amount does not match the account status.', fix: 'Report an amount above zero for statuses 71-84 and zero for current or paid statuses (11, 13, 61-65).' },
  { id: 'balance', match: /current balance|\bbalance\b/i, field: 'Current Balance', positions: '155-163',
    plain: 'The balance is missing, not numeric, or does not fit the status (paid accounts must show zero).', fix: 'Report the balance in whole dollars, zero-filled; zero for statuses 13 and 61-65.' },
  { id: 'creditLimit', match: /credit limit|high(est)? credit|original loan amount/i, field: 'Credit Limit / Highest Credit', positions: '84-101',
    plain: 'The credit limit or highest credit amount is missing or not numeric.', fix: 'Report the credit limit for revolving and line of credit accounts, and the original amount for installment loans.' },
  { id: 'paymentRating', match: /payment rating/i, field: 'Payment Rating', positions: '126',
    plain: 'The payment rating is missing for a status that needs one, or present when it should be blank.', fix: 'Report 0-6, G or L for Account Status 05, 13, 65, 88, 89, 94, 95; leave it blank for other statuses.' },
  { id: 'paymentHistory', match: /payment history|\bphp\b/i, field: 'Payment History Profile', positions: '127-150',
    plain: 'The 24-month payment history has an invalid character or does not agree with the status.', fix: 'Use only 0-6, B, D, E, G, H, J, K, L, with the most recent month first.' },
  { id: 'accountStatus', match: /account status|status code|\bstatus\b/i, field: 'Account Status', positions: '124-125',
    plain: 'The account status code is invalid or conflicts with other fields.', fix: 'Use a valid status code (11, 13, 61-65, 71-97, 05, DA, DF) that agrees with the balance, past due amount and dates.' },
  { id: 'portfolioType', match: /portfolio type/i, field: 'Portfolio Type', positions: '73',
    plain: 'The portfolio type is not one of the allowed letters.', fix: 'Use C (line of credit), I (installment), M (mortgage), O (open) or R (revolving).' },
  { id: 'accountType', match: /account type/i, field: 'Account Type', positions: '74-75',
    plain: 'The account type code is invalid or does not fit the portfolio type.', fix: 'Use an Account Type code from the CRRG that matches the product and portfolio type.' },
  { id: 'terms', match: /terms? (duration|frequency)|\bterms\b/i, field: 'Terms Duration / Frequency', positions: '102-105',
    plain: 'The loan terms are missing or in the wrong form.', fix: 'Use REV for revolving, LOC for lines of credit, or the number of payments (e.g. 060) for installment and mortgage, plus a valid frequency letter.' },
  { id: 'scheduledPayment', match: /scheduled (monthly )?payment|monthly payment|actual payment/i, field: 'Scheduled / Actual Payment Amount', positions: '106-123',
    plain: 'A payment amount is missing or not numeric.', fix: 'Report whole dollars, zero-filled.' },
  { id: 'specialComment', match: /special comment/i, field: 'Special Comment', positions: '151-152',
    plain: 'The special comment code is invalid or conflicts with the status.', fix: 'Use a current Special Comment code from the CRRG, or leave it blank.' },
  { id: 'compliance', match: /compliance condition|\bccc\b|dispute/i, field: 'Compliance Condition Code', positions: '153-154',
    plain: 'The dispute (compliance condition) code is invalid.', fix: 'Use XA-XJ while the condition applies and XR to remove the last one reported.' },
  { id: 'ssn', match: /\bssn\b|social security/i, field: 'Social Security Number', positions: '298-306',
    plain: 'The Social Security Number is missing, not 9 digits, or in a range that is never issued.', fix: 'Report the 9-digit SSN when known, zero-filled when not. Check for transposed or test numbers.' },
  { id: 'dob', match: /birth|\bdob\b/i, field: 'Date of Birth', positions: '307-314',
    plain: 'The date of birth is invalid.', fix: 'Report a real MMDDYYYY date, zero-filled when unknown.' },
  { id: 'ecoa', match: /\becoa\b|association code/i, field: 'ECOA Code', positions: '325',
    plain: 'The code saying how the consumer is tied to the account is invalid.', fix: 'Use 1, 2, 3, 5, 7, T, W, X or Z.' },
  { id: 'cii', match: /consumer information indicator|\bcii\b|bankruptcy/i, field: 'Consumer Information Indicator', positions: '326-327',
    plain: 'The bankruptcy or other consumer indicator is invalid or conflicts with the status.', fix: 'Use a valid CII code from the CRRG; use Q to remove a previously reported bankruptcy indicator.' },
  { id: 'name', match: /surname|last name|first name|middle name|\bname\b/i, field: 'Name', positions: '232-296',
    plain: 'A name field is blank or has characters the bureau does not accept.', fix: 'Report surname and first name in their own fields, in capitals, without titles or punctuation the CRRG does not allow.' },
  { id: 'address', match: /address|\bcity\b|\bstate\b|\bzip\b|postal/i, field: 'Address', positions: '330-424',
    plain: 'The address is missing or has an invalid city, state or zip.', fix: 'Report street, city, a 2-letter state code and a 5 or 9 digit zip.' },
  { id: 'accountNumber', match: /account number|consumer account|duplicate/i, field: 'Consumer Account Number', positions: '43-72',
    plain: 'The account number is blank or reported more than once.', fix: 'Report each account once per file with the same account number every month.' },
  { id: 'date', match: /\bdate\b/i, field: 'A date field', positions: '',
    plain: 'A date is not a real date or is in the wrong format.', fix: 'Dates are MMDDYYYY, zero-filled when not reported.' },
  { id: 'numeric', match: /numeric|non-?numeric|not a number/i, field: 'A numeric field', positions: '',
    plain: 'A numeric field contains letters, spaces, commas or decimals.', fix: 'Numeric fields are digits only, right-justified and zero-filled.' },
];

const KIND = [
  [/required|missing|blank|not (present|reported)|must be reported/i, 'It was missing or blank.'],
  [/invalid|not valid|unknown|unrecognized|unrecognised|not allowed|illegal/i, 'The value was not one the bureau accepts.'],
  [/inconsistent|conflict|mismatch|does not (match|agree)|not equal/i, 'It does not agree with another field in the same record.'],
  [/future|after|greater than|later than|prior to|before/i, 'A date or amount is out of order compared with another field.'],
];

/** Pull a record/line number and account number out of a reject line, if present. */
function locate(text) {
  const rec = text.match(/\b(?:line|record|rec|seq(?:uence)?)\s*(?:no\.?|number|#)?\s*:?\s*(\d+)/i);
  const acct = text.match(/\b(?:account|acct)\s*(?:number|no\.?|#)?\s*:?\s*([A-Z0-9-]*\d[A-Z0-9-]*)/i);
  return { record: rec ? +rec[1] : null, account: acct ? acct[1] : null };
}

/** Decode one reject message. */
export function decodeOne(text) {
  const msg = text.trim();
  const t = TOPICS.find((x) => x.match.test(msg.replace(/\b(?:account|acct)\s*(?:number|no\.?|#)?\s*:?\s*[A-Z0-9-]*\d[A-Z0-9-]*/gi, ' ')));
  const kind = KIND.find(([re]) => re.test(msg));
  return {
    ...locate(msg),
    topic: t ? t.id : 'unknown',
    field: t ? t.field : '',
    positions: t ? t.positions : '',
    explanation: t ? `${t.plain}${kind ? ' ' + kind[1] : ''}` : 'This message did not match a known Metro 2 field. Look it up in the reject code list your bureau sent with the report.',
    fix: t ? t.fix : '',
    raw: msg,
  };
}

/**
 * Decode a reject report: one reject per line (plain text or CSV). Blank lines and lines starting with # are skipped.
 * Returns { rejects, recognised, unknown, byTopic: {topicId: count}, items: [{ line, record, account, topic, field, positions, explanation, fix, raw }] }.
 */
export function decode(text) {
  const items = [];
  text.replace(/^\uFEFF/, '').split(/\r?\n/).forEach((l, i) => {
    if (!l.trim() || l.trim().startsWith('#')) return;
    if (i === 0 && /^[\w ]+(,[\w ]+)+$/.test(l) && /message|reason|description|error/i.test(l)) return; // CSV header row
    items.push({ line: i + 1, ...decodeOne(l) });
  });
  const byTopic = {};
  for (const x of items) byTopic[x.topic] = (byTopic[x.topic] || 0) + 1;
  return { rejects: items.length, recognised: items.filter((x) => x.topic !== 'unknown').length, unknown: byTopic.unknown || 0, byTopic, items };
}

/** A synthetic reject report in a typical free-text style. */
export const SAMPLE_REPORT = `# Synthetic reject report, test data only
REC 000002 ACCT TEST000002 ERR DATE OF FIRST DELINQUENCY REQUIRED FOR ACCOUNT STATUS 71
REC 000004 ACCT TEST000003 ERR ORIGINAL CHARGE-OFF AMOUNT MISSING
REC 000005 ACCT TEST000004 ERR CURRENT BALANCE MUST BE ZERO FOR STATUS 13
REC 000007 ACCT TEST000006 ERR INVALID ECOA CODE
REC 000009 ACCT TEST000008 ERR RECORD LENGTH NOT EQUAL TO RDW
REC 000011 ACCT TEST000010 ERR SSN INVALID
TRAILER TOTAL BASE RECORDS DOES NOT MATCH FILE
REC 000013 ACCT TEST000012 ERR CODE 0417`;
