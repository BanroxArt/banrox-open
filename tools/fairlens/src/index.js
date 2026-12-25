// fairlens: outcome-disparity screening for lending decisions. Pure functions, browser-safe.

/** Minimal RFC 4180 CSV parser: quoted fields, escaped quotes, CRLF. Returns array of row objects. */
export function parseCSV(text) {
  const rows = [];
  let row = [], field = '', q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"' && text[i + 1] === '"') { field += '"'; i++; }
      else if (c === '"') q = false;
      else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i + 1] === '\n') i++;
      row.push(field); rows.push(row); row = []; field = '';
    } else field += c;
  }
  if (field !== '' || row.length) { row.push(field); rows.push(row); }
  const [head, ...body] = rows.filter((r) => r.some((v) => v.trim() !== ''));
  if (!head) return [];
  const keys = head.map((h) => h.trim());
  return body.map((r) => Object.fromEntries(keys.map((k, i) => [k, (r[i] ?? '').trim()])));
}

const YES = new Set(['1', 'true', 'yes', 'y', 'approved', 'approve', 'a']);
const NO = new Set(['0', 'false', 'no', 'n', 'denied', 'deny', 'declined', 'd']);

// Standard normal CDF via Abramowitz & Stegun 7.1.26 erf approximation (|error| < 1.5e-7).
export function normalCdf(z) {
  const x = Math.abs(z) / Math.SQRT2;
  const t = 1 / (1 + 0.3275911 * x);
  const erf = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x);
  return z >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const sampleVar = (a) => { const m = mean(a); return a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1); };

/** Cohen's d with pooled sample standard deviation: (mean1 - mean2) / s_pooled. */
export function smd(a, b) {
  if (a.length < 2 || b.length < 2) return null;
  const sp = Math.sqrt(((a.length - 1) * sampleVar(a) + (b.length - 1) * sampleVar(b)) / (a.length + b.length - 2));
  return sp === 0 ? null : (mean(a) - mean(b)) / sp;
}

/** Two-proportion z-test with pooled proportion. Returns { z, p } (two-sided). */
export function twoProportionZ(x1, n1, x2, n2) {
  const p = (x1 + x2) / (n1 + n2);
  const se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2));
  if (se === 0) return { z: 0, p: 1 };
  const z = (x1 / n1 - x2 / n2) / se;
  return { z, p: 2 * (1 - normalCdf(Math.abs(z))) };
}

/**
 * rows: objects. opts: { group='group', outcome='approved', score?, reference?, threshold=0.8, minN=30 }.
 * Reference group defaults to the group with the highest approval rate.
 */
export function analyze(rows, opts = {}) {
  const { group = 'group', outcome = 'approved', score, threshold = 0.8, minN = 30 } = opts;
  const groups = new Map();
  rows.forEach((r, i) => {
    const g = String(r[group] ?? '').trim();
    if (!g) throw new Error(`row ${i + 2}: empty "${group}" value`);
    const v = String(r[outcome] ?? '').trim().toLowerCase();
    const ok = YES.has(v) ? 1 : NO.has(v) ? 0 : null;
    if (ok === null) throw new Error(`row ${i + 2}: "${outcome}" must be approved/denied or 1/0, got "${r[outcome]}"`);
    if (!groups.has(g)) groups.set(g, { group: g, n: 0, approved: 0, scores: [] });
    const s = groups.get(g);
    s.n++; s.approved += ok;
    if (score) {
      const x = Number(r[score]);
      if (r[score] !== '' && Number.isFinite(x)) s.scores.push(x);
    }
  });
  if (groups.size < 2) throw new Error('need at least two groups to compare');

  const stats = [...groups.values()].map((s) => ({ ...s, rate: s.approved / s.n, denialRate: 1 - s.approved / s.n }));
  const ref = opts.reference
    ? stats.find((s) => s.group === opts.reference)
    : stats.reduce((a, b) => (b.rate > a.rate ? b : a));
  if (!ref) throw new Error(`reference group "${opts.reference}" not found`);

  const warnings = [];
  const out = stats.map((s) => {
    const isRef = s === ref;
    const air = ref.rate === 0 ? null : s.rate / ref.rate;
    const test = isRef ? null : twoProportionZ(s.approved, s.n, ref.approved, ref.n);
    const d = score && !isRef ? smd(s.scores, ref.scores) : null;
    const flags = [];
    if (s.n < minN) flags.push(`small sample (n=${s.n} < ${minN})`);
    if (s.approved < 5 || s.n - s.approved < 5) flags.push('fewer than 5 approvals or denials; z-test unreliable');
    if (!isRef && air !== null && air < threshold) flags.push(`adverse impact ratio below ${threshold}`);
    for (const f of flags) warnings.push(`${s.group}: ${f}`);
    return {
      group: s.group, n: s.n, approved: s.approved, denied: s.n - s.approved,
      approvalRate: s.rate, denialRate: s.denialRate,
      air, belowThreshold: !isRef && air !== null && air < threshold,
      denialGapPts: (s.denialRate - ref.denialRate) * 100,
      z: test?.z ?? null, p: test?.p ?? null,
      meanScore: score && s.scores.length ? mean(s.scores) : null,
      smd: d, reference: isRef, flags,
    };
  });
  return { reference: ref.group, threshold, groups: out, warnings };
}
