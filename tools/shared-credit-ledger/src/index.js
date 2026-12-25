// shared-credit-ledger: who is on a shared credit line and how each person is reported (Metro 2 style).
// Pure functions, browser-safe. Money in integer cents.

export const ROLES = ['primary', 'joint', 'cosigner', 'authorized_user'];

export const ECOA = {
  1: 'Individual',
  2: 'Joint contractual liability',
  3: 'Authorized user',
  5: 'Co-maker (co-signer)',
  7: 'Maker (borrower with a co-maker)',
  T: 'Association with account terminated',
  X: 'Consumer deceased',
};

// What each Metro 2 segment carries. Account-level data lives in the base segment only and
// applies to every consumer linked to the account.
export const SEGMENT_FIELDS = {
  base: ['Account data: type, balance, credit limit or original amount, amount past due, account status, payment rating, payment history profile, date of first delinquency', 'Primary consumer identity: name, SSN, date of birth, phone, address', 'Primary consumer ECOA code and consumer information indicator'],
  J1: ['Associated consumer identity: name, generation code, SSN, date of birth, phone', 'ECOA code and consumer information indicator', 'No address: same address as the base segment consumer'],
  J2: ['Associated consumer identity: name, generation code, SSN, date of birth, phone', 'ECOA code and consumer information indicator', 'Own address fields (lives at a different address)'],
};

const norm = (a) => String(a ?? '').toLowerCase().replace(/[^a-z0-9]/g, '');

/** Post a charge (positive) or payment/credit (negative) in cents. Returns a new account. */
export function post(account, amountCents) {
  if (!Number.isInteger(amountCents)) throw new TypeError('amountCents must be an integer');
  return { ...account, balanceCents: account.balanceCents + amountCents };
}

/** Mark a participant active, terminated (removed) or deceased. Returns a new account. */
export function setStatus(account, participantId, status) {
  if (!['active', 'terminated', 'deceased'].includes(status)) throw new Error(`unknown status "${status}"`);
  if (!account.participants.some((p) => p.id === participantId)) throw new Error(`no participant "${participantId}"`);
  return { ...account, participants: account.participants.map((p) => (p.id === participantId ? { ...p, status } : p)) };
}

/**
 * account: { id, type: 'revolving'|'installment'|'open'|'mortgage', balanceCents, creditLimitCents?,
 *            participants: [{ id, name, role, address, status? }] }
 * Returns one row per person: ECOA code, liability, segment, plus warnings.
 */
export function reportingPlan(account) {
  const ps = account.participants ?? [];
  const warnings = [];
  for (const p of ps) if (!ROLES.includes(p.role)) throw new Error(`${p.name}: unknown role "${p.role}"`);
  const primaries = ps.filter((p) => p.role === 'primary');
  if (primaries.length !== 1) throw new Error(`account ${account.id}: needs exactly one primary, found ${primaries.length}`);
  if (!Number.isInteger(account.balanceCents)) throw new Error(`account ${account.id}: balanceCents must be an integer`);
  const primary = primaries[0];
  const active = (p) => (p.status ?? 'active') === 'active';
  const hasJoint = ps.some((p) => p.role === 'joint' && active(p));
  const hasCosigner = ps.some((p) => p.role === 'cosigner' && active(p));

  if (hasJoint && hasCosigner) warnings.push('Joint borrowers and a co-signer on one account: check the ECOA codes against the CDIA Credit Reporting Resource Guide (verify).');
  if (account.type === 'installment' && ps.some((p) => p.role === 'authorized_user')) warnings.push('Authorized users are normally only on revolving or open-end accounts.');
  if (!active(primary)) warnings.push(`Primary ${primary.name} is ${primary.status}; consider moving another liable consumer to the base segment (verify with your furnisher guide).`);

  const debt = Math.max(account.balanceCents, 0);
  const people = ps.map((p) => {
    let code;
    if (p.status === 'deceased') code = 'X';
    else if (p.status === 'terminated') code = 'T';
    else if (p.role === 'authorized_user') code = '3';
    else if (p.role === 'cosigner') code = '5';
    else if (p.role === 'joint') code = '2';
    else code = hasJoint ? '2' : hasCosigner ? '7' : '1';
    const contractual = p.role !== 'authorized_user';
    const liable = contractual && active(p);
    const segment = p === primary ? 'base' : norm(p.address) && norm(p.address) === norm(primary.address) ? 'J1' : 'J2';
    let note = '';
    if (p.role === 'authorized_user') note = 'May use the account; not responsible for the debt.';
    else if (p.status === 'deceased') note = 'Estate handling is outside this tool (verify).';
    else if (p.status === 'terminated') note = 'Removed from the account; reporting for this consumer stops after the T code (verify).';
    else if (liable && ps.filter((q) => q.role !== 'authorized_user' && active(q)).length > 1) note = 'Jointly and severally liable for the full balance.';
    else note = 'Solely liable for the full balance.';
    return { id: p.id, name: p.name, role: p.role, status: p.status ?? 'active', ecoa: code, ecoaMeaning: ECOA[code], liable, liabilityCents: liable ? debt : 0, segment, note };
  });

  return {
    accountId: account.id,
    balanceCents: account.balanceCents,
    people,
    segments: {
      base: people.filter((x) => x.segment === 'base').map((x) => x.id),
      J1: people.filter((x) => x.segment === 'J1').map((x) => x.id),
      J2: people.filter((x) => x.segment === 'J2').map((x) => x.id),
    },
    totalExposureCents: people.reduce((s, x) => s + x.liabilityCents, 0),
    warnings,
  };
}
