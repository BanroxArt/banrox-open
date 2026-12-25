// enforcement-atlas: filter and summarise a dataset of government actions on credit reporting and lending.
// Pure functions: pass in the `actions` array from data/actions.json (load it with fs or fetch).

const OFFICIAL = /^https:\/\/([a-z0-9-]+\.)+gov\//;
const REQUIRED = ['id', 'agency', 'company', 'year', 'action_type', 'violation_type', 'laws', 'amount_usd', 'summary', 'source_url', 'verified_on'];

// "FTC + CFPB + States" -> ['FTC', 'CFPB', 'State AG']; "State AG (New York)" -> ['State AG']
export const agencies = (a) => a.agency.split('+').map((s) => s.trim()).map((s) => (/^state/i.test(s) ? 'State AG' : s));

export function filterActions(actions, { agency, violation, law, yearFrom, yearTo, q } = {}) {
  const needle = q?.trim().toLowerCase();
  return actions.filter((a) =>
    (!agency || agencies(a).includes(agency))
    && (!violation || a.violation_type === violation)
    && (!law || a.laws.includes(law))
    && (!yearFrom || a.year >= yearFrom)
    && (!yearTo || a.year <= yearTo)
    && (!needle || `${a.company} ${a.summary} ${a.agency} ${a.violation_type}`.toLowerCase().includes(needle)))
    .sort((x, y) => y.year - x.year || x.company.localeCompare(y.company));
}

export function facets(actions) {
  const uniq = (xs) => [...new Set(xs)].sort();
  return {
    agencies: uniq(actions.flatMap(agencies)),
    violations: uniq(actions.map((a) => a.violation_type)),
    laws: uniq(actions.flatMap((a) => a.laws)),
    years: uniq(actions.map((a) => a.year)),
  };
}

// Records that describe the same settlement share a `group`; count each group once, at its largest amount.
export function totalAmount(actions) {
  const best = new Map();
  for (const a of actions) {
    if (a.amount_usd == null) continue;
    const k = a.group ?? a.id;
    best.set(k, Math.max(best.get(k) ?? 0, a.amount_usd));
  }
  return [...best.values()].reduce((s, n) => s + n, 0);
}

export const formatUsd = (n) => (n == null ? 'Not stated'
  : n >= 1e9 ? `$${+(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `$${+(n / 1e6).toFixed(1)}M` : `$${n.toLocaleString('en-US')}`);

export function validate(actions) {
  const errors = [], ids = new Set();
  for (const a of actions) {
    for (const f of REQUIRED) if (!(f in a)) errors.push(`${a.id ?? '?'}: missing ${f}`);
    if (ids.has(a.id)) errors.push(`${a.id}: duplicate id`);
    ids.add(a.id);
    if (!OFFICIAL.test(a.source_url ?? '')) errors.push(`${a.id}: source_url is not an official .gov page`);
    if (!Number.isInteger(a.year) || a.year < 1970) errors.push(`${a.id}: bad year`);
    if (a.amount_usd !== null && !(a.amount_usd >= 0)) errors.push(`${a.id}: amount_usd must be a number or null`);
    if (!Array.isArray(a.laws)) errors.push(`${a.id}: laws must be an array`);
  }
  return errors;
}
