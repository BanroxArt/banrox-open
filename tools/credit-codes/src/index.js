// credit-codes: plain-word lookup for Metro 2 codes.
// Pure data plus two functions, no Node imports, so the browser demo can load this file directly.
// Codes follow the public CDIA Metro 2 format as best we know it. Categories marked partial list common codes only.

export const CATEGORIES = {
  accountStatus: {
    title: 'Account Status', positions: '124-125', complete: true,
    codes: {
      '05': 'Account transferred to another office or company.',
      '11': 'Current. The account is paid as agreed or 0-29 days past due.',
      '13': 'Paid or closed account with a zero balance.',
      '61': 'Paid in full; was a voluntary surrender.',
      '62': 'Paid in full; was a collection account.',
      '63': 'Paid in full; was a repossession.',
      '64': 'Paid in full; was a charge-off.',
      '65': 'Paid in full; a foreclosure was started.',
      '71': '30-59 days past due.',
      '78': '60-89 days past due.',
      '80': '90-119 days past due.',
      '82': '120-149 days past due.',
      '83': '150-179 days past due.',
      '84': '180 or more days past due.',
      '88': 'Claim filed with the government for the insured portion of the balance.',
      '89': 'Deed received in lieu of foreclosure on a defaulted mortgage.',
      '93': 'Assigned to internal or external collections.',
      '94': 'Foreclosure completed.',
      '95': 'Voluntary surrender.',
      '96': 'Merchandise was repossessed.',
      '97': 'Unpaid balance reported as a loss (charge-off).',
      DA: 'Delete the entire account (not for confirmed fraud).',
      DF: 'Delete the entire account because of confirmed fraud.',
    },
  },
  paymentRating: {
    title: 'Payment Rating', positions: '126', complete: true,
    note: 'Reported only with Account Status 05, 13, 65, 88, 89, 94 and 95, to show how the account stood when it changed status.',
    codes: {
      0: 'Current, 0-29 days past due.', 1: '30-59 days past due.', 2: '60-89 days past due.', 3: '90-119 days past due.',
      4: '120-149 days past due.', 5: '150-179 days past due.', 6: '180 or more days past due.', G: 'Collection.', L: 'Charge-off.',
    },
  },
  paymentHistory: {
    title: 'Payment History Profile', positions: '127-150', complete: true,
    note: '24 characters, one per month, most recent month first.',
    codes: {
      0: '0-29 days past due (current).', 1: '30-59 days past due.', 2: '60-89 days past due.', 3: '90-119 days past due.',
      4: '120-149 days past due.', 5: '150-179 days past due.', 6: '180 or more days past due.',
      B: 'No payment history before this month.', D: 'No payment history for this month.', E: 'Zero balance and current.',
      G: 'Collection.', H: 'Foreclosure completed.', J: 'Voluntary surrender.', K: 'Repossession.', L: 'Charge-off.',
    },
  },
  portfolioType: {
    title: 'Portfolio Type', positions: '73', complete: true,
    codes: { C: 'Line of credit.', I: 'Installment (fixed number of payments).', M: 'Mortgage.', O: 'Open account (balance due in full each period).', R: 'Revolving (credit card style).' },
  },
  accountType: {
    title: 'Account Type', positions: '74-75', complete: false,
    codes: {
      '00': 'Auto loan.', '01': 'Unsecured loan.', '02': 'Secured loan.', '03': 'Partially secured loan.', '04': 'Home improvement loan.',
      '05': 'FHA home improvement loan.', '06': 'Installment sales contract.', '07': 'Charge account.', '08': 'Real estate, specific type unknown.',
      '0A': 'Time share loan.', '0C': 'Debt counseling service.', '0F': 'Construction loan.', '0G': 'Flexible spending credit card.',
      10: 'Business loan, personally guaranteed.', 11: 'Recreational merchandise loan.', 12: 'Education loan.', 13: 'Lease.',
      15: 'Line of credit.', 17: 'Manufactured housing loan.', 18: 'Credit card.', 19: 'FHA real estate mortgage.', 20: 'Note loan.',
      25: 'VA real estate mortgage.', 26: 'Conventional real estate mortgage.', 29: 'Rental agreement.', '2A': 'Secured credit card.',
      '2C': 'FMHA real estate mortgage.', 37: 'Combined credit plan.', '3A': 'Auto lease.', 43: 'Debit card.', 47: 'Secured line of credit.',
      48: 'Collection agency or attorney.', '4D': 'Telecommunications or cellular.', '5A': 'Real estate, junior liens.', '5B': 'Second mortgage.',
      65: 'Government unsecured direct loan.', 66: 'Government secured direct loan.', 67: 'Government unsecured guaranteed loan.',
      68: 'Government secured guaranteed loan.', 69: 'Government grant.', '6A': 'Commercial installment loan.', '6B': 'Commercial mortgage loan.',
      '6D': 'Home equity loan.', 70: 'Government overpayment.', 71: 'Government fine.', 72: 'Government fee for services.',
      73: 'Government employee advance.', 74: 'Government miscellaneous debt.', 75: 'Government benefit.', 77: 'Returned check.',
      '7A': 'Commercial line of credit.', '7B': 'Agricultural loan.', 89: 'Home equity line of credit.', '8A': 'Business credit card.',
      '8B': 'Deposit account with overdraft protection.', 90: 'Medical debt.', 91: 'Debt consolidation.', 92: 'Utility company.',
      93: 'Child support.', 95: 'Attorney fees.', '9A': 'Secured home improvement loan.', '9B': 'Business line of credit, personally guaranteed.',
    },
  },
  specialComment: {
    title: 'Special Comment', positions: '151-152', complete: false,
    codes: {
      AB: 'Debt being paid through insurance.', AC: 'Paying under a partial payment agreement.', AH: 'Purchased by another company.',
      AI: 'Recalled to active military duty.', AM: 'Payments assured by wage garnishment.', AN: 'Account acquired by the FDIC or NCUA.',
      AO: 'Voluntarily surrendered, then redeemed or reinstated.', AS: 'Account closed due to refinance.', AT: 'Account closed due to transfer.',
      AU: 'Account paid in full for less than the full balance.', AV: 'First payment never received.', AW: 'Affected by a natural or declared disaster.',
      AX: 'Account paid from collateral.', AZ: 'Redeemed repossession.', B: 'Payments managed by a financial counseling program.',
      BA: 'Transferred to recovery.', BB: 'Lease: full termination, status pending.', BC: 'Lease: full termination, obligation satisfied.',
      BD: 'Lease: full termination, balance owing.', BE: 'Lease: early termination, status pending.', BF: 'Lease: early termination, obligation satisfied.',
      BG: 'Lease: early termination, balance owing.', BH: 'Lease: early termination, insurance loss.', BI: 'Lease: involuntary repossession.',
      BJ: 'Lease: involuntary repossession, obligation satisfied.', BK: 'Lease: involuntary repossession, balance owing.',
      BL: 'Credit card lost or stolen.', BN: 'Paid by co-maker or guarantor.', BO: 'Foreclosure proceedings started.',
      BP: 'Paid by the company that originally sold the merchandise.', BT: 'Principal deferred, interest payments only.',
      C: 'Loan assumed by another party.', CH: 'Guaranteed or insured.', CI: 'Account closed due to inactivity.',
      CJ: 'Credit line no longer available; in repayment phase.', CK: 'Credit line reduced due to collateral depreciation.',
      CL: 'Credit line suspended due to collateral depreciation.', CM: 'Collateral released by creditor; balance owing.',
      CN: 'Loan modified under a federal government plan.', CO: 'Loan modified.', CP: 'Account in forbearance.',
      I: 'Election of remedy.', M: "Account closed at the credit grantor's request.", O: 'Account transferred to another company or servicer.',
      S: 'Special handling; contact the creditor.', V: 'Adjustment pending.',
    },
  },
  complianceCondition: {
    title: 'Compliance Condition Code', positions: '153-154', complete: true,
    codes: {
      XA: "Account closed at the consumer's request.",
      XB: 'Account information disputed by the consumer under the FCRA.',
      XC: 'FCRA dispute investigation completed; the consumer disagrees.',
      XD: "Account closed at the consumer's request and in dispute under the FCRA.",
      XE: "Account closed at the consumer's request; FCRA dispute completed and the consumer disagrees.",
      XF: 'Account in dispute under the Fair Credit Billing Act.',
      XG: 'FCBA dispute resolved; the consumer disagrees.',
      XH: 'Account previously in dispute; the furnisher has completed its investigation.',
      XJ: "Account closed at the consumer's request and in dispute under the FCBA.",
      XR: 'Removes the most recently reported Compliance Condition Code.',
    },
  },
  ecoa: {
    title: 'ECOA Code', positions: '325', complete: true,
    note: 'How the consumer is tied to the account.',
    codes: {
      1: 'Individual: this person alone is responsible.', 2: 'Joint contractual liability: responsible together with another person.',
      3: 'Authorized user: may use the account but is not responsible for paying.', 5: 'Co-maker: responsible if the maker does not pay.',
      7: 'Maker: primarily responsible, with a co-maker.', T: 'Association with the account has ended.', W: 'Business or commercial account.',
      X: 'Consumer is deceased.', Z: 'Delete this consumer from the account.',
    },
  },
  consumerInfoIndicator: {
    title: 'Consumer Information Indicator', positions: '326-327', complete: false,
    note: 'Mostly bankruptcy status.',
    codes: {
      A: 'Petition for Chapter 7 bankruptcy.', B: 'Petition for Chapter 11 bankruptcy.', C: 'Petition for Chapter 12 bankruptcy.', D: 'Petition for Chapter 13 bankruptcy.',
      E: 'Discharged through Chapter 7 bankruptcy.', F: 'Discharged through Chapter 11 bankruptcy.', G: 'Discharged through Chapter 12 bankruptcy.', H: 'Discharged or completed through Chapter 13 bankruptcy.',
      I: 'Chapter 7 bankruptcy dismissed.', J: 'Chapter 11 bankruptcy dismissed.', K: 'Chapter 12 bankruptcy dismissed.', L: 'Chapter 13 bankruptcy dismissed.',
      M: 'Chapter 7 bankruptcy withdrawn.', N: 'Chapter 11 bankruptcy withdrawn.', O: 'Chapter 12 bankruptcy withdrawn.', P: 'Chapter 13 bankruptcy withdrawn.',
      Q: 'Removes a previously reported bankruptcy indicator.',
    },
  },
  termsFrequency: {
    title: 'Terms Frequency', positions: '105', complete: true,
    codes: { D: 'Deferred.', P: 'Single payment.', W: 'Weekly.', B: 'Biweekly.', E: 'Semimonthly.', M: 'Monthly.', L: 'Bimonthly (every two months).', Q: 'Quarterly.', T: 'Tri-annually (every four months).', S: 'Semiannually.', Y: 'Annually.' },
  },
  interestType: {
    title: 'Interest Type Indicator', positions: '214', complete: true,
    codes: { F: 'Fixed rate.', V: 'Variable or adjustable rate.' },
  },
  addressIndicator: {
    title: 'Address Indicator', positions: '425', complete: false,
    codes: { C: 'Confirmed or verified address.', Y: 'Known to be the address of the primary consumer.', N: 'Not confirmed.', M: 'Military address.', S: 'Secondary address.', B: 'Business address.', U: 'Non-deliverable address or returned mail.', D: "Data furnisher's default address.", P: 'Bill payer service address.' },
  },
  residenceCode: {
    title: 'Residence Code', positions: '426', complete: true,
    codes: { O: 'Owns.', R: 'Rents.' },
  },
  generationCode: {
    title: 'Generation Code', positions: '297', complete: true,
    codes: { J: 'Junior.', S: 'Senior.', 2: 'II.', 3: 'III.', 4: 'IV.', 5: 'V.', 6: 'VI.', 7: 'VII.', 8: 'VIII.', 9: 'IX.' },
  },
};

const hit = (category, code) => {
  const c = CATEGORIES[category];
  return { category, title: c.title, positions: c.positions, code, meaning: c.codes[code] };
};

/** List every code in one category. */
export function listCategory(category) {
  const c = CATEGORIES[category];
  if (!c) throw new Error(`Unknown category "${category}". Known: ${Object.keys(CATEGORIES).join(', ')}`);
  return Object.keys(c.codes).map((code) => hit(category, code));
}

/**
 * Look up a code or words. An exact code match (case-insensitive) wins; otherwise every word must appear
 * in the meaning or category title. Pass a category to search only that one.
 */
export function lookup(query, category) {
  const q = String(query).trim();
  if (!q) return [];
  const cats = category ? [category] : Object.keys(CATEGORIES);
  for (const c of cats) if (!CATEGORIES[c]) throw new Error(`Unknown category "${c}". Known: ${Object.keys(CATEGORIES).join(', ')}`);
  const exact = cats.flatMap((c) => Object.keys(CATEGORIES[c].codes).filter((k) => k.toUpperCase() === q.toUpperCase()).map((k) => hit(c, k)));
  if (exact.length) return exact;
  const words = q.toLowerCase().split(/\s+/);
  return cats.flatMap((c) => Object.keys(CATEGORIES[c].codes).map((k) => hit(c, k)))
    .filter((h) => words.every((w) => `${h.meaning} ${h.title}`.toLowerCase().includes(w)));
}
