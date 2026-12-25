// adverse-action-mapper: model reason codes -> Reg B principal reasons + FCRA §615 score disclosure.
// Pure functions, no Node-only imports, so the browser demo can import this file directly.

// Sample reasons from Form C-1, Appendix C to 12 CFR Part 1002 (Reg B).
export const C1_REASONS = [
  'Credit application incomplete',
  'Insufficient number of credit references provided',
  'Unacceptable type of credit references provided',
  'Unable to verify credit references',
  'Temporary or irregular employment',
  'Unable to verify employment',
  'Length of employment',
  'Income insufficient for amount of credit requested',
  'Excessive obligations in relation to income',
  'Unable to verify income',
  'Length of residence',
  'Temporary residence',
  'Unable to verify residence',
  'No credit file',
  'Limited credit experience',
  'Poor credit performance with us',
  'Delinquent past or present credit obligations with others',
  'Collection action or judgment',
  'Garnishment or attachment',
  'Foreclosure or repossession',
  'Bankruptcy',
  'Number of recent inquiries on credit bureau report',
  'Value or type of collateral not sufficient',
];

const INQUIRIES = C1_REASONS[21];

// Example mapping from common model features / reason codes to C-1 reasons.
// Replace or extend it with your own model's codes: pass { map } to mapReasons.
export const DEFAULT_MAP = {
  app_incomplete: C1_REASONS[0],
  few_tradelines: C1_REASONS[14],
  thin_file: C1_REASONS[14],
  no_file: C1_REASONS[13],
  employment_tenure: C1_REASONS[6],
  employment_unverified: C1_REASONS[5],
  irregular_employment: C1_REASONS[4],
  income_low: C1_REASONS[7],
  income_unverified: C1_REASONS[9],
  dti_high: C1_REASONS[8],
  utilization_high: C1_REASONS[8],
  residence_tenure: C1_REASONS[10],
  delinquency_recent: C1_REASONS[16],
  delinquency_count: C1_REASONS[16],
  internal_delinquency: C1_REASONS[15],
  collections: C1_REASONS[17],
  judgment: C1_REASONS[17],
  garnishment: C1_REASONS[18],
  repossession: C1_REASONS[19],
  foreclosure: C1_REASONS[19],
  bankruptcy: C1_REASONS[20],
  inquiries_recent: INQUIRIES,
  collateral_value: C1_REASONS[22],
};

/**
 * Turn model reasons into the principal reasons for a denial notice.
 * reasons: [{ code, contribution? }] or ['code', ...]. Higher contribution = more important.
 * Without contributions, input order is the ranking.
 * Several codes that map to the same C-1 reason are merged (their contributions add up).
 */
export function mapReasons(reasons, { map = DEFAULT_MAP, max = 4 } = {}) {
  if (!Array.isArray(reasons)) throw new TypeError('reasons must be an array');
  const items = reasons.map((r, i) => {
    const o = typeof r === 'string' ? { code: r } : r;
    if (!o || !o.code) throw new TypeError(`reason ${i} has no code`);
    return { code: String(o.code), contribution: o.contribution == null ? null : Number(o.contribution), order: i };
  });
  const hasWeights = items.every((r) => Number.isFinite(r.contribution));
  if (hasWeights) items.sort((a, b) => b.contribution - a.contribution || a.order - b.order);

  const byReason = new Map();
  const unmapped = [];
  for (const r of items) {
    const reason = map[r.code];
    if (!reason) { unmapped.push(r.code); continue; }
    const hit = byReason.get(reason);
    if (hit) { hit.codes.push(r.code); if (hasWeights) hit.contribution += r.contribution; }
    else byReason.set(reason, { reason, codes: [r.code], contribution: hasWeights ? r.contribution : null });
  }
  let ranked = [...byReason.values()];
  if (hasWeights) ranked.sort((a, b) => b.contribution - a.contribution);

  const warnings = [];
  if (unmapped.length) warnings.push(`No mapping for: ${unmapped.join(', ')}. Add them to the map or review by hand.`);
  if (ranked.length > max) warnings.push(`${ranked.length} distinct reasons found; kept the top ${max}. The Reg B commentary says more than four reasons is not likely to be helpful.`);
  if (!ranked.length) warnings.push('No principal reasons could be mapped. A notice must state specific reasons (12 CFR 1002.9(b)(2)).');
  return { principal: ranked.slice(0, max), dropped: ranked.slice(max), unmapped, warnings };
}

/**
 * FCRA §615(a) / §609(f) credit score disclosure for a notice that used a consumer report score.
 * keyFactors are ranked; up to 4 are kept, and the number of inquiries is added as a 5th
 * when it is a key factor but did not make the top 4.
 */
export function scoreDisclosure({ score, rangeLow, rangeHigh, date, source, keyFactors = [] }) {
  const missing = [];
  if (!Number.isFinite(score)) missing.push('score');
  if (!Number.isFinite(rangeLow) || !Number.isFinite(rangeHigh)) missing.push('range of possible scores');
  if (!date) missing.push('date the score was created');
  if (!source) missing.push('who provided the score');
  const warnings = missing.map((m) => `Missing: ${m}.`);
  if (Number.isFinite(score) && Number.isFinite(rangeLow) && Number.isFinite(rangeHigh) && (score < rangeLow || score > rangeHigh)) {
    warnings.push('Score is outside the stated range.');
  }
  let factors = keyFactors.slice(0, 4);
  const inq = keyFactors.findIndex((f) => /inquir/i.test(f));
  if (inq >= 4) factors = [...factors, keyFactors[inq]];
  if (!keyFactors.length) warnings.push('No key factors given; up to four are required.');
  return { score, range: [rangeLow, rangeHigh], date, source, keyFactors: factors, complete: warnings.length === 0, warnings };
}

/** Plain-text block for a notice draft. */
export function noticeText(mapped, disclosure) {
  const lines = ['Principal reason(s) for our decision:'];
  mapped.principal.forEach((p, i) => lines.push(`  ${i + 1}. ${p.reason}`));
  if (disclosure) {
    lines.push('', `Your credit score: ${disclosure.score} (scores range from ${disclosure.range[0]} to ${disclosure.range[1]})`);
    lines.push(`Date: ${disclosure.date}   Source: ${disclosure.source}`);
    lines.push('Key factors that adversely affected your credit score:');
    disclosure.keyFactors.forEach((f, i) => lines.push(`  ${i + 1}. ${f}`));
  }
  return lines.join('\n');
}
