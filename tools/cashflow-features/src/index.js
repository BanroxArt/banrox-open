// cashflow-features: bank transactions -> cash-flow underwriting features. All money in integer cents.
// Pure functions, browser-safe.

/** "1,234.5" | "-$12.34" | "(12.34)" | 12.34 -> cents. Strings are parsed digit by digit, no float math. */
export function parseCents(v) {
  if (typeof v === 'number') {
    // shortcut: JSON numbers are already floats, so rounding to the cent is the best we can do; send strings for exact input.
    if (!Number.isFinite(v)) throw new Error(`bad amount: ${v}`);
    return Math.round(v * 100);
  }
  let s = String(v).trim().replace(/[$,\s]/g, '');
  let neg = false;
  if (/^\(.*\)$/.test(s)) { neg = true; s = s.slice(1, -1); }
  const m = /^([+-])?(\d*)(?:\.(\d{0,2}))?$/.exec(s);
  if (!m || (m[2] === '' && !m[3])) throw new Error(`bad amount: "${v}"`);
  const cents = Number(m[2] || 0) * 100 + Number((m[3] || '').padEnd(2, '0'));
  return (neg !== (m[1] === '-')) ? -cents : cents;
}

export const fmt = (c) => (c < 0 ? '-' : '') + '$' + (Math.abs(c) / 100).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

function parseCSV(text) {
  const rows = []; let row = [], f = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"' && text[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c; }
    else if (c === '"') q = true;
    else if (c === ',') { row.push(f); f = ''; }
    else if (c === '\n' || c === '\r') { if (c === '\r' && text[i + 1] === '\n') i++; row.push(f); rows.push(row); row = []; f = ''; }
    else f += c;
  }
  if (f !== '' || row.length) { row.push(f); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((v) => v.trim()));
  if (!head) return [];
  const keys = head.map((h) => h.trim().toLowerCase());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

/** Parse CSV or JSON text into [{ date, amountCents, description, balanceCents|null }]. */
export function parseTransactions(text) {
  const t = text.trim();
  const raw = t.startsWith('[') || t.startsWith('{') ? JSON.parse(t) : parseCSV(t);
  const list = Array.isArray(raw) ? raw : raw.transactions;
  if (!Array.isArray(list)) throw new Error('expected an array of transactions');
  return list.map((r, i) => {
    const date = String(r.date ?? '').slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(Date.parse(date + 'T00:00:00Z'))) throw new Error(`row ${i + 1}: date must be YYYY-MM-DD, got "${r.date}"`);
    if (r.amount === undefined || r.amount === '') throw new Error(`row ${i + 1}: missing amount`);
    const bal = r.balance;
    return {
      date,
      amountCents: parseCents(r.amount),
      description: String(r.description ?? ''),
      balanceCents: bal === undefined || bal === '' || bal === null ? null : parseCents(bal),
    };
  });
}

export const INCOME_RE = /payroll|salary|direct dep|dir dep|paycheck|wages|\bpay\b/i;
export const NOT_INCOME_RE = /transfer|xfer|refund|reversal|zelle|venmo|loan proceeds/i;
export const NSF_RE = /\bnsf\b|insufficient funds|returned item/i;
export const OD_RE = /overdraft|\bod (fee|charge)\b/i;

const DAY = 86400000;
const dayNum = (d) => Date.parse(d + 'T00:00:00Z') / DAY;
const isoDay = (n) => new Date(n * DAY).toISOString().slice(0, 10);
const avg = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const popSd = (a) => { const m = avg(a); return Math.sqrt(avg(a.map((v) => (v - m) ** 2))); };

function cadence(meanDays) {
  if (meanDays <= 9) return 'weekly';
  if (meanDays <= 14.5) return 'biweekly';
  if (meanDays <= 17) return 'semimonthly';
  if (meanDays >= 26 && meanDays <= 35) return 'monthly';
  return 'irregular';
}

/**
 * txns: output of parseTransactions. opts.openingBalanceCents is used when rows carry no balance.
 * When every row has a running balance, end-of-day balance is the last balance seen that day.
 */
export function features(txns, { openingBalanceCents = 0 } = {}) {
  if (!txns.length) throw new Error('no transactions');
  const rows = txns.map((t, i) => ({ ...t, i, d: dayNum(t.date) })).sort((a, b) => a.d - b.d || a.i - b.i);
  const useBal = rows.every((r) => r.balanceCents !== null);
  const opening = useBal ? rows[0].balanceCents - rows[0].amountCents : openingBalanceCents;

  const first = rows[0].d, last = rows[rows.length - 1].d, days = last - first + 1;
  const eod = [];
  let bal = opening, k = 0;
  for (let d = first; d <= last; d++) {
    while (k < rows.length && rows[k].d === d) {
      bal = useBal ? rows[k].balanceCents : bal + rows[k].amountCents;
      k++;
    }
    eod.push(bal);
  }

  let inflow = 0, outflow = 0, nsf = 0, od = 0, feeCents = 0;
  const income = [];
  const months = new Map();
  for (const r of rows) {
    const m = r.date.slice(0, 7);
    if (!months.has(m)) months.set(m, { month: m, inflowCents: 0, outflowCents: 0, netCents: 0 });
    const mo = months.get(m);
    if (r.amountCents > 0) { inflow += r.amountCents; mo.inflowCents += r.amountCents; }
    else { outflow -= r.amountCents; mo.outflowCents -= r.amountCents; }
    mo.netCents += r.amountCents;
    if (r.amountCents > 0 && INCOME_RE.test(r.description) && !NOT_INCOME_RE.test(r.description)) income.push(r);
    const isNsf = NSF_RE.test(r.description), isOd = !isNsf && OD_RE.test(r.description);
    if (isNsf) nsf++;
    if (isOd) od++;
    if ((isNsf || isOd) && r.amountCents < 0) feeCents -= r.amountCents;
  }

  const incomeCents = income.reduce((s, r) => s + r.amountCents, 0);
  const payDays = [...new Set(income.map((r) => r.d))];
  const gaps = payDays.slice(1).map((d, i) => d - payDays[i]);
  const meanGap = gaps.length ? avg(gaps) : null;
  const gapCv = gaps.length > 1 && meanGap ? popSd(gaps) / meanGap : gaps.length === 1 ? 0 : null;
  const adb = Math.round(avg(eod));
  const sd = Math.round(popSd(eod));
  const monthly = [...months.values()];

  return {
    period: { start: isoDay(first), end: isoDay(last), days, transactions: rows.length, balanceSource: useBal ? 'running balance column' : 'opening balance + amounts' },
    openingBalanceCents: opening,
    closingBalanceCents: eod[eod.length - 1],
    averageDailyBalanceCents: adb,
    minBalanceCents: Math.min(...eod),
    maxBalanceCents: Math.max(...eod),
    daysNegative: eod.filter((b) => b < 0).length,
    inflowCents: inflow,
    outflowCents: outflow,
    netCents: inflow - outflow,
    expenseRatio: inflow ? outflow / inflow : null,
    income: {
      totalCents: incomeCents,
      deposits: income.length,
      monthlyEstimateCents: Math.round((incomeCents * 30.4375) / days),
      meanIntervalDays: meanGap,
      intervalCv: gapCv,
      cadence: meanGap == null ? 'unknown' : cadence(meanGap),
      regular: payDays.length >= 3 && gapCv !== null && gapCv <= 0.2,
    },
    nsfCount: nsf,
    overdraftCount: od,
    feeCents,
    balanceStdDevCents: sd,
    balanceCv: adb ? sd / Math.abs(adb) : null,
    monthly,
    monthlyNetStdDevCents: monthly.length > 1 ? Math.round(popSd(monthly.map((m) => m.netCents))) : null,
    dailyBalancesCents: eod,
  };
}
