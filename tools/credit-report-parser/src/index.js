// Turn the text of a consumer credit report into structured data.
// Works on text with "Label: value" lines grouped under section headings, which is how most report PDFs read
// once their text is copied out. It does not know every bureau's layout; unrecognized lines are returned, not dropped.

const SECTION_PATTERNS = [
  ['personal', /^(personal (information|info|profile|data)|identification|consumer (information|identification))$/],
  ['tradelines', /^((credit )?accounts?|tradelines?|account (history|information|details)|credit (history|accounts)|(open|closed|revolving|installment|mortgage|adverse|negative|satisfactory) accounts?|accounts in good standing|potentially negative items|collections?)$/],
  ['inquiries', /^(inquiries|credit inquiries|hard inquiries|regular inquiries|requests for your credit( history)?|inquiries that may impact your credit rating)$/],
  ['softInquiries', /^(soft inquiries|promotional inquiries|account review inquiries|inquiries that do not impact your credit rating)$/],
  ['publicRecords', /^(public records?|public record information)$/],
  ['ignore', /^(summary|credit summary|report summary|consumer statements?|personal statements?|contact information|dispute information|your rights|creditor contacts)$/],
];

// label regex -> field. First match wins.
const TRADE_FIELDS = [
  ['creditor', /^(creditor( name)?|company( name)?|lender|subscriber( name)?|furnisher)$/],
  ['accountNumber', /^(account( number| no\.?| #)?|acct\.?( number| no\.?| #)?)$/],
  ['accountType', /^(account type|type|loan type|type of account|kind of business)$/],
  ['status', /^((account |pay(ment)? )?status|current status|condition|account condition)$/],
  ['balance', /^((current |recent )?balance|balance owed|amount owed)$/],
  ['creditLimit', /^(credit limit|limit|credit line)$/],
  ['highCredit', /^(high (credit|balance)|highest balance|original (amount|loan amount|balance)|loan amount)$/],
  ['monthlyPayment', /^((scheduled |monthly )?payment( amount)?|monthly payment|terms amount)$/],
  ['pastDue', /^((amount )?past due( amount)?)$/],
  ['dateOpened', /^(date opened|opened( on)?|open date|opened date)$/],
  ['dateReported', /^(date reported|reported( on)?|last reported|date updated|balance date|status updated|as of)$/],
  ['dateClosed', /^(date closed|closed( on)?|closed date)$/],
  ['lastPayment', /^((date of )?last payment( date)?|last payment made)$/],
  ['dofd', /^(date of first delinquency|first delinquency|dofd)$/],
  ['responsibility', /^(responsibility|ecoa|owner(ship)?|account owner|individual or joint)$/],
  ['paymentHistory', /^(payment history|24[- ]month history)$/],
  ['remarks', /^(remarks?|comments?|creditor remarks?|narrative|special comment)$/],
];
const PR_FIELDS = [
  ['type', /^(type|record type|public record type)$/],
  ['court', /^(court|court name|filed in)$/],
  ['dateFiled', /^(date filed|filed( on)?|filing date)$/],
  ['dateResolved', /^(date (resolved|discharged|satisfied)|resolved|discharged)$/],
  ['status', /^(status|disposition)$/],
  ['amount', /^(amount|liability|liability amount|claim amount)$/],
  ['reference', /^(reference( number)?|docket( number)?|case( number)?|ref\.?( #)?)$/],
];
const MONEY = new Set(['balance', 'creditLimit', 'highCredit', 'monthlyPayment', 'pastDue', 'amount']);
const DATES = new Set(['dateOpened', 'dateReported', 'dateClosed', 'lastPayment', 'dofd', 'dateFiled', 'dateResolved']);
const NEGATIVE = /(late|past due|delinquen|charge[ds]?[- ]?off|collection|repossess|foreclos|bankrupt|derogatory|settled for less|written off|\b(30|60|90|120|150|180)\b)/i;
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n) => String(n).padStart(2, '0');

/** "$1,234.50" -> 1234.5; "None"/"-" -> null */
export function parseMoney(s) {
  const t = String(s ?? '').replace(/[$,\s]/g, '');
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  return Number(t);
}

/** Dates to ISO. Accepts MM/DD/YYYY, MM/YYYY, YYYY-MM-DD, "Jan 2024", "January 5, 2024". Month-only dates return YYYY-MM. */
export function parseDate(s) {
  const t = String(s ?? '').trim();
  let m;
  const ok = (y, mo, d) => mo >= 1 && mo <= 12 && (d == null || (d >= 1 && d <= new Date(Date.UTC(y, mo, 0)).getUTCDate()));
  const yr = (y) => (y.length === 2 ? (Number(y) > 50 ? 1900 : 2000) + Number(y) : Number(y));
  if ((m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(t)) && ok(+m[1], +m[2], +m[3])) return `${m[1]}-${pad(m[2])}-${pad(m[3])}`;
  if ((m = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/.exec(t)) && ok(yr(m[3]), +m[1], +m[2])) return `${yr(m[3])}-${pad(m[1])}-${pad(m[2])}`;
  if ((m = /^(\d{1,2})[/.-](\d{4})$/.exec(t)) && ok(+m[2], +m[1])) return `${m[2]}-${pad(m[1])}`;
  const mon = (w) => MONTHS[w.toLowerCase().slice(0, 3)];
  if ((m = /^([a-z]{3,9})\.?\s+(\d{1,2}),?\s+(\d{4})$/i.exec(t)) && mon(m[1]) && ok(+m[3], mon(m[1]), +m[2])) return `${m[3]}-${pad(mon(m[1]))}-${pad(m[2])}`;
  if ((m = /^([a-z]{3,9})\.?,?\s+(\d{4})$/i.exec(t)) && mon(m[1])) return `${m[2]}-${pad(mon(m[1]))}`;
  return null;
}

const maskSsn = (s) => { const d = String(s).replace(/\D/g, ''); return d.length >= 4 ? `XXX-XX-${d.slice(-4)}` : null; };
const normLabel = (l) => l.toLowerCase().replace(/\s+/g, ' ').replace(/[:.]+$/, '').trim();
const fieldFor = (table, label) => table.find(([, re]) => re.test(normLabel(label)))?.[0];

/** Split "Label: value" or "Label    value" (2+ spaces). Returns null when the line is not a pair. */
function splitPair(line) {
  const m = /^([A-Za-z][A-Za-z0-9 #./()'&-]{0,40}?)\s*:\s*(.*)$/.exec(line) ?? /^([A-Za-z][A-Za-z0-9 #./()'&-]{0,40}?)\s{2,}(\S.*)$/.exec(line);
  return m ? [m[1].trim(), m[2].trim()] : null;
}

function sectionOf(line) {
  const t = line.toLowerCase().replace(/[:\s]+$/, '').replace(/\s+/g, ' ').trim();
  if (t.length > 60) return null;
  return SECTION_PATTERNS.find(([, re]) => re.test(t))?.[0] ?? null;
}

// Group lines into blocks separated by blank lines, or by a new title line after a block that already has fields.
function blocks(lines) {
  const out = [];
  let cur = null;
  for (const l of lines) {
    if (!l.trim()) { cur = null; continue; }
    const pair = splitPair(l.trim());
    if (!pair && cur && cur.pairs.length) cur = null; // a bare line after fields starts a new record
    if (!cur) out.push((cur = { title: null, pairs: [], loose: [] }));
    if (pair) cur.pairs.push(pair);
    else if (!cur.title) cur.title = l.trim();
    else cur.loose.push(l.trim());
  }
  return out;
}

function record(block, table, titleField) {
  const rec = {}, extra = {};
  if (block.title) rec[titleField] = block.title;
  for (const [label, value] of block.pairs) {
    const f = fieldFor(table, label);
    if (!f) { extra[label] = value; continue; }
    if (rec[f] != null && f !== titleField) continue;
    rec[f] = MONEY.has(f) ? parseMoney(value) : DATES.has(f) ? parseDate(value) : value;
    if ((MONEY.has(f) || DATES.has(f)) && rec[f] === null && value && !/^(none|n\/a|-+|--)$/i.test(value)) extra[label] = value;
  }
  if (Object.keys(extra).length) rec.extra = extra;
  if (block.loose.length) rec.notes = block.loose;
  return rec;
}

function inquiryLine(line) {
  if (line.includes(':')) return null;
  const m = /^(.*?\S)[\s,]+(\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{4}|[A-Za-z]{3,9}\.? \d{1,2},? \d{4})$/.exec(line.trim());
  return m && parseDate(m[2]) ? { creditor: m[1].replace(/[\s,:-]+$/, ''), date: parseDate(m[2]) } : null;
}

/**
 * Parse report text.
 * @returns {{ reportDate, personal, tradelines, inquiries, softInquiries, publicRecords, summary, unparsed, warnings }}
 */
export function parseReport(text) {
  const lines = String(text ?? '').replace(/\r\n?/g, '\n').replace(/[\t\u00a0]/g, '  ').split('\n');
  const out = { reportDate: null, personal: { names: [], addresses: [], employers: [], phones: [] }, tradelines: [], inquiries: [], softInquiries: [], publicRecords: [], unparsed: [], warnings: [] };
  const bySection = { preamble: [], personal: [], tradelines: [], inquiries: [], softInquiries: [], publicRecords: [], ignore: [] };
  let sec = 'preamble';
  for (const l of lines) { const s = sectionOf(l.trim()); if (s) sec = s; else bySection[sec].push(l); }

  for (const l of bySection.preamble) {
    const p = splitPair(l.trim());
    if (p && /report (date|generated)|date of report|as of/i.test(p[0])) out.reportDate = parseDate(p[1]) ?? out.reportDate;
  }

  const P = out.personal;
  for (const l of bySection.personal) {
    if (!l.trim()) continue;
    const p = splitPair(l.trim());
    if (!p) { out.unparsed.push({ section: 'personal', line: l.trim() }); continue; }
    const [label, v] = p, k = normLabel(label);
    if (/^(name|consumer name|full name|also known as|aka|other names?|name variations?)$/.test(k)) P.names.push(v);
    else if (/(ssn|social security)/.test(k)) P.ssnLast4 = maskSsn(v); // never keep the full number
    else if (/(date of birth|dob|birth ?date|year of birth)/.test(k)) P.dob = parseDate(v) ?? (/^\d{4}$/.test(v) ? v : null);
    else if (/address/.test(k)) P.addresses.push({ text: v, current: !/(previous|former|prior|other)/.test(k) });
    else if (/(employer|employment)/.test(k)) P.employers.push(v);
    else if (/(phone|telephone)/.test(k)) P.phones.push(v);
    else out.unparsed.push({ section: 'personal', line: l.trim() });
  }

  for (const b of blocks(bySection.tradelines)) {
    const t = record(b, TRADE_FIELDS, 'creditor');
    if (t.accountNumber == null && t.status == null && t.balance == null) { out.unparsed.push({ section: 'tradelines', line: [b.title, ...b.pairs.map((x) => x.join(': ')), ...b.loose].filter(Boolean).join(' | ') }); continue; }
    t.negative = NEGATIVE.test([t.status, t.remarks, t.paymentHistory].filter(Boolean).join(' ')) || (t.pastDue ?? 0) > 0;
    t.open = !t.dateClosed && !/(closed|paid|transferred|charged?[- ]?off)/i.test(t.status ?? '');
    if (!t.creditor) out.warnings.push(`Account ${t.accountNumber ?? '(no number)'} has no creditor name`);
    out.tradelines.push(t);
  }

  for (const key of ['inquiries', 'softInquiries']) {
    const rest = [];
    for (const l of bySection[key]) { const q = inquiryLine(l); q ? out[key].push(q) : rest.push(l); } // one-line "Creditor   01/02/2026" form
    for (const b of blocks(rest)) { // block form with Creditor:/Date: labels
      if (b.title && !b.pairs.length && /^none( reported)?\.?$/i.test(b.title)) continue;
      const rec = { creditor: b.title };
      for (const [label, v] of b.pairs) {
        const k = normLabel(label);
        if (/date/.test(k)) rec.date = parseDate(v);
        else if (/(creditor|company|name|subscriber)/.test(k)) rec.creditor = v;
        else (rec.extra ??= {})[label] = v;
      }
      if (b.loose.length) rec.notes = b.loose;
      if (rec.date) out[key].push(rec);
      else out.unparsed.push({ section: key, line: [b.title, ...b.pairs.map((x) => x.join(': ')), ...b.loose].filter(Boolean).join(' | ') });
    }
  }

  for (const b of blocks(bySection.publicRecords)) {
    if (b.title && !b.pairs.length && /^none( reported)?\.?$/i.test(b.title)) continue;
    out.publicRecords.push(record(b, PR_FIELDS, 'type'));
  }

  const sum = (k) => out.tradelines.reduce((s, t) => s + (t[k] ?? 0), 0);
  const revolving = out.tradelines.filter((t) => t.open && t.creditLimit > 0 && /(revolv|credit card|card|line of credit)/i.test(`${t.accountType ?? ''} ${t.creditor ?? ''}`));
  const lim = revolving.reduce((s, t) => s + t.creditLimit, 0);
  out.summary = {
    tradelines: out.tradelines.length, open: out.tradelines.filter((t) => t.open).length, negative: out.tradelines.filter((t) => t.negative).length,
    totalBalance: sum('balance'), totalPastDue: sum('pastDue'),
    revolvingUtilization: lim ? Math.round((revolving.reduce((s, t) => s + (t.balance ?? 0), 0) / lim) * 1000) / 10 : null,
    inquiries: out.inquiries.length, publicRecords: out.publicRecords.length,
  };
  if (!out.tradelines.length && !P.names.length) out.warnings.push('No sections were recognized. Check that the text has headings such as "Personal Information", "Accounts" and "Inquiries".');
  return out;
}

// ---------- PDF text (best effort, no dependencies) ----------

const latin1 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return s; };

async function inflate(bytes) {
  const ds = new DecompressionStream('deflate');
  const buf = await new Response(new Blob([bytes]).stream().pipeThrough(ds)).arrayBuffer();
  return new Uint8Array(buf);
}

function pdfString(s) { // body of a (...) literal
  // Unknown escapes drop the backslash; backslash-newline is a line continuation (PDF 32000 7.3.4.2)
  return s.replace(/\\([0-7]{1,3}|\r?\n|[\s\S])/g, (_, e) => (/^[0-7]/.test(e) ? String.fromCharCode(parseInt(e, 8)) : e[0] === '\r' || e[0] === '\n' ? '' : { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f' }[e] ?? e));
}

function textFromContent(c) {
  let out = '';
  const re = /\((?:\\.|[^\\)])*\)|<[0-9A-Fa-f\s]*>|\[|\]|-?\d*\.?\d+|\/[^\s/<>[\]()]+|[A-Za-z'"*]+/g;
  let m, arr = null, last = [];
  while ((m = re.exec(c))) {
    const tok = m[0];
    if (tok === '[') { arr = []; continue; }
    if (tok === ']') { last = [arr]; arr = null; continue; }
    if (tok[0] === '(') { const s = pdfString(tok.slice(1, -1)); arr ? arr.push(s) : last.push(s); continue; }
    if (tok[0] === '<') { const h = tok.slice(1, -1).replace(/\s/g, ''); let s = ''; for (let i = 0; i < h.length; i += 2) s += String.fromCharCode(parseInt(h.slice(i, i + 2).padEnd(2, '0'), 16)); arr ? arr.push(s) : last.push(s); continue; }
    if (/^-?\d*\.?\d+$/.test(tok)) { if (arr && Number(tok) < -200) arr.push(' '); else if (!arr) last.push(Number(tok)); continue; }
    switch (tok) {
      case 'Tj': out += last.filter((x) => typeof x === 'string').join(''); break;
      case 'TJ': out += (last[0] || []).join(''); break;
      case "'": case '"': out += '\n' + last.filter((x) => typeof x === 'string').join(''); break;
      case 'Td': case 'TD': if (last.length >= 2 && last[last.length - 1] !== 0) out += '\n'; else if (last.length >= 2 && last[last.length - 2] > 0) out += ' '; break;
      case 'T*': case 'ET': out += '\n'; break;
      case 'Tm': out += '\n'; break;
    }
    last = [];
  }
  return out;
}

/**
 * Pull text out of a PDF with standard fonts. Uses DecompressionStream (Node 18+, modern browsers).
 * PDFs with embedded subset fonts (Identity-H), scanned images or encryption come back empty or garbled;
 * in that case copy the text out of a PDF viewer and paste it instead.
 * @param {Uint8Array} bytes
 */
export async function extractPdfText(bytes) {
  const src = latin1(bytes);
  if (!src.startsWith('%PDF')) throw new Error('Not a PDF file');
  if (/\/Encrypt\b/.test(src)) throw new Error('This PDF is encrypted, so its text cannot be read here');
  const parts = [];
  const re = /<<((?:(?!>>\s*stream)[\s\S])*?)>>\s*stream\r?\n/g;
  let m;
  while ((m = re.exec(src))) {
    const dict = m[1], start = m.index + m[0].length;
    const end = src.indexOf('endstream', start);
    if (end < 0) break;
    if (/\/Subtype\s*\/Image|\/Type\s*\/(XRef|ObjStm|Metadata)|\/Length1|\/FontFile/.test(dict)) continue;
    const len = /\/Length\s+(\d+)(?!\s+\d+\s+R)/.exec(dict);
    let stop = len && start + Number(len[1]) <= end ? start + Number(len[1]) : end;
    while (stop > start && (bytes[stop - 1] === 10 || bytes[stop - 1] === 13) && !len) stop--; // EOL before endstream is not data
    let data = bytes.subarray(start, stop);
    if (/\/FlateDecode/.test(dict)) { try { data = await inflate(data); } catch { continue; } }
    else if (/\/Filter/.test(dict)) continue; // other filters are not supported
    const c = latin1(data);
    if (/\b(BT|Tj|TJ)\b/.test(c)) parts.push(textFromContent(c));
  }
  return parts.join('\n').replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
