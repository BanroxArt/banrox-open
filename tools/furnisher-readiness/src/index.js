// Readiness checklist for a company about to start furnishing data to consumer reporting agencies.
// Citations point to FCRA section 623 (15 U.S.C. 1681s-2) and Regulation V (12 CFR part 1022). Educational, not legal advice.

// weight: 1 helpful, 2 important, 3 core. critical: "no" or unanswered blocks readiness; "partial" caps it at nearly ready.
export const SECTIONS = [
  { id: 'data', title: 'Data and Metro 2 format', items: [
    { id: 'metro2-format', text: 'Your system produces Metro 2 files (Base Segment, plus J1/J2 for co-borrowers and K segments where needed)', weight: 3, critical: true, ref: 'CDIA Credit Reporting Resource Guide' },
    { id: 'field-mapping', text: 'A written map from your loan system to each Metro 2 field, including Account Status, Payment Rating and the Payment History Profile', weight: 2, ref: 'CRRG' },
    { id: 'dofd-logic', text: 'Date of first delinquency is calculated by rule, kept fixed while the delinquency continues, and never re-aged', weight: 3, critical: true, ref: 'FCRA 623(a)(5)' },
    { id: 'all-accounts-monthly', text: 'Every account is reported every cycle, including closed and paid accounts until their final status', weight: 2, ref: 'CRRG' },
    { id: 'pre-submit-checks', text: 'Each file is validated before submission, including a month-over-month comparison', weight: 2, ref: '12 CFR 1022 App. E' },
    { id: 'identity-data', text: 'Full name, current address, SSN and date of birth are captured and standardized for every consumer', weight: 2, ref: 'CRRG' },
    { id: 'ecoa-codes', text: 'ECOA codes reflect each person\'s responsibility (individual, joint, authorized user, cosigner)', weight: 1, ref: 'CRRG' },
    { id: 'secure-transmission', text: 'Files are encrypted in transit and at rest, and access is limited to named staff', weight: 2, critical: true, ref: 'GLBA Safeguards Rule, 16 CFR 314' },
  ] },
  { id: 'onboarding', title: 'Bureau onboarding', items: [
    { id: 'cra-agreements', text: 'Data furnisher agreements are signed with each bureau you will report to', weight: 3, critical: true, ref: 'Bureau membership terms' },
    { id: 'test-file', text: 'A test file was accepted by each bureau with no unresolved rejects', weight: 2, ref: 'Bureau onboarding' },
    { id: 'eoscar', text: 'You are registered in e-OSCAR to receive and answer bureau disputes', weight: 3, critical: true, ref: 'FCRA 623(b)' },
  ] },
  { id: 'policies', title: 'Policies and oversight (Regulation V)', items: [
    { id: 'written-policies', text: 'Written policies and procedures on the accuracy and integrity of what you furnish, fitted to your size and products', weight: 3, critical: true, ref: '12 CFR 1022.42(a)' },
    { id: 'appendix-e', text: 'Those policies took the Appendix E guidelines into account', weight: 2, ref: '12 CFR 1022.42(b), App. E' },
    { id: 'policy-review', text: 'Policies are reviewed and updated on a schedule and when products or systems change', weight: 2, ref: '12 CFR 1022.42(c)' },
    { id: 'training', text: 'Staff who touch reporting or disputes are trained, and training is recorded', weight: 1, ref: '12 CFR 1022 App. E' },
    { id: 'vendor-oversight', text: 'Any service provider that builds or sends your files is under documented oversight', weight: 2, ref: '12 CFR 1022 App. E' },
  ] },
  { id: 'duties', title: 'FCRA furnisher duties', items: [
    { id: 'no-known-errors', text: 'You do not furnish information you know, or have reasonable cause to believe, is inaccurate', weight: 3, ref: 'FCRA 623(a)(1)' },
    { id: 'correct-update', text: 'When you find an error you send corrections to every bureau that received the data', weight: 3, critical: true, ref: 'FCRA 623(a)(2)' },
    { id: 'disputed-flag', text: 'Accounts a consumer disputes with you are reported as disputed (Compliance Condition Code XB) until resolved', weight: 2, ref: 'FCRA 623(a)(3)' },
    { id: 'voluntary-close', text: 'Accounts closed at the consumer\'s request are reported that way (Compliance Condition Code XA)', weight: 1, ref: 'FCRA 623(a)(4)' },
    { id: 'negative-notice', text: 'Consumers get the negative information notice before or within 30 days after the first negative report (financial institutions)', weight: 2, ref: 'FCRA 623(a)(7)' },
    { id: 'identity-theft', text: 'Procedures to stop reporting information blocked or identified as resulting from identity theft', weight: 2, ref: 'FCRA 623(a)(6), 605B' },
  ] },
  { id: 'disputes', title: 'Dispute handling', items: [
    { id: 'indirect-30', text: 'Bureau disputes (ACDVs) are investigated and answered within the FCRA deadline, normally 30 days', weight: 3, critical: true, ref: 'FCRA 611(a)(1), 623(b)' },
    { id: 'direct-disputes', text: 'Direct disputes from consumers are investigated and answered under Reg V, with a published address for them', weight: 3, critical: true, ref: '12 CFR 1022.43' },
    { id: 'frivolous-notice', text: 'Frivolous or irrelevant disputes get a written notice within 5 business days of that decision', weight: 1, ref: '12 CFR 1022.43(f)' },
    { id: 'dispute-outcome', text: 'When a dispute shows data was wrong or incomplete, the fix goes to every bureau the account is reported to', weight: 2, ref: 'FCRA 623(b)(1)(D)' },
    { id: 'dispute-records', text: 'Dispute files, evidence reviewed and responses are kept and tracked', weight: 1, ref: '12 CFR 1022 App. E' },
  ] },
  { id: 'audit', title: 'Monitoring and audit', items: [
    { id: 'sample-audit', text: 'A regular sample of reported accounts is checked against the system of record', weight: 2, ref: '12 CFR 1022 App. E' },
    { id: 'complaints', text: 'Complaints about credit reporting, including CFPB portal complaints, are tracked for root causes', weight: 1, ref: 'CFPB supervision' },
    { id: 'reject-review', text: 'Bureau reject and warning reports are reviewed and fixed every cycle', weight: 1, ref: 'Bureau onboarding' },
  ] },
];

export const ANSWERS = ['yes', 'partial', 'no', 'na'];
const CREDIT = { yes: 1, partial: 0.5, no: 0 };
const ALL_ITEMS = SECTIONS.flatMap((s) => s.items.map((i) => ({ ...i, section: s.id })));

/** Blank answer sheet: every item set to null (unanswered). */
export const template = () => Object.fromEntries(ALL_ITEMS.map((i) => [i.id, null]));

/**
 * Score a set of answers. Unanswered items count as "no" so the score is never flattering.
 * @param {Record<string, 'yes'|'partial'|'no'|'na'|null>} answers
 */
export function score(answers = {}) {
  const unknown = Object.keys(answers).filter((k) => !ALL_ITEMS.some((i) => i.id === k));
  const invalid = Object.entries(answers).filter(([, v]) => v != null && !ANSWERS.includes(v)).map(([k]) => k);
  if (invalid.length) throw new Error(`Answers must be one of ${ANSWERS.join(', ')}: ${invalid.join(', ')}`);
  let got = 0, max = 0;
  const sections = SECTIONS.map((s) => {
    let g = 0, m = 0;
    for (const i of s.items) { const a = answers[i.id] ?? null; if (a === 'na') continue; m += i.weight; g += i.weight * (CREDIT[a] ?? 0); }
    got += g; max += m;
    return { id: s.id, title: s.title, score: m ? Math.round((g / m) * 100) : null };
  });
  const pct = max ? Math.round((got / max) * 100) : 0;
  const gaps = ALL_ITEMS.filter((i) => answers[i.id] !== 'yes' && answers[i.id] !== 'na')
    .map((i) => ({ id: i.id, section: i.section, text: i.text, ref: i.ref, weight: i.weight, critical: !!i.critical, answer: answers[i.id] ?? null }))
    .sort((a, b) => b.critical - a.critical || b.weight - a.weight);
  const blockers = gaps.filter((g) => g.critical && g.answer !== 'partial');
  const criticalPartial = gaps.some((g) => g.critical && g.answer === 'partial');
  const level = blockers.length ? 'not-ready' : pct >= 85 && !criticalPartial ? 'ready' : pct >= 65 ? 'nearly-ready' : 'not-ready';
  return {
    score: pct, level, label: { ready: 'Ready to report', 'nearly-ready': 'Nearly ready', 'not-ready': 'Not ready' }[level],
    answered: ALL_ITEMS.filter((i) => answers[i.id] != null).length, total: ALL_ITEMS.length,
    sections, blockers, gaps, unknown,
  };
}
