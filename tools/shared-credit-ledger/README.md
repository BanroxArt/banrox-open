# shared-credit-ledger

**What it is for:** getting shared credit lines right when they are reported to the credit bureaus. When an account has more than one person on it (joint borrowers, a co-signer, authorized users), each person must be reported with the right relationship code, and only some of them owe the debt.

**What it does:** keeps a small ledger of accounts and the people on them, posts charges and payments in cents, records when someone is removed or dies, and for each person returns the Metro 2 ECOA code, whether they are liable and for how much, and whether they go in the base segment, a J1 segment or a J2 segment. It also lists what each segment carries.

## Install

No dependencies. Node 20 or newer.

```sh
node tools/shared-credit-ledger/bin/cli.js --help
```

## Usage

### Command line

```sh
node tools/shared-credit-ledger/bin/cli.js ledger.json
node tools/shared-credit-ledger/bin/cli.js ledger.json --json
```

`ledger.json` (one account or an array):

```json
{
  "id": "CARD-4471", "type": "revolving", "balanceCents": 245019,
  "participants": [
    { "id": "p1", "name": "Marisol Quint", "role": "primary", "address": "12 Fernhill Rd, Dayton OH" },
    { "id": "p2", "name": "Theo Quint", "role": "joint", "address": "12 Fernhill Rd, Dayton OH" },
    { "id": "p3", "name": "Ada Quint", "role": "authorized_user", "address": "9 Lark Ct, Akron OH", "status": "active" }
  ]
}
```

### Library

```js
import { reportingPlan, post, setStatus, ECOA, SEGMENT_FIELDS } from '@banrox/shared-credit-ledger';

let acct = post(account, 12550);          // $125.50 charge; negative for a payment
acct = setStatus(acct, 'p3', 'terminated');
const plan = reportingPlan(acct);
// plan.people[i].{ ecoa, ecoaMeaning, liable, liabilityCents, segment, note }, plan.segments, plan.warnings
```

## Methods

**ECOA code per person**

| Situation | Code |
| --- | --- |
| Person marked deceased | X |
| Person marked terminated (removed) | T |
| Authorized user | 3 |
| Co-signer | 5 (co-maker) |
| Joint borrower | 2 |
| Primary with an active joint borrower | 2 |
| Primary with an active co-signer and no joint borrower | 7 (maker) |
| Primary alone | 1 |

**Liability:** a primary, joint borrower or co-signer who is active owes `max(balance, 0)`, the whole balance, because shared contractual liability is joint and several. Authorized users, removed and deceased people show 0. `totalExposureCents` adds these up and so counts the same balance once per liable person, on purpose.

**Segment:** the primary is the base segment. Every other person is J1 when their address equals the primary's after removing case, spaces and punctuation, and J2 otherwise.

**What each segment carries:** the base segment carries all account-level data (balance, credit limit or original amount, amount past due, account status, payment rating, payment history, date of first delinquency) plus the primary's identity and ECOA code. J1 and J2 carry only another person's identity, ECOA code and consumer information indicator; J2 also carries that person's address. The account data in the base segment applies to everyone linked to the account.

## Rules cited

- **Metro 2 format, CDIA Credit Reporting Resource Guide**: ECOA codes, base, J1 and J2 segments. The guide is licensed by the CDIA; the codes here follow the commonly published values. Verify against the current guide before production use, especially for accounts that have both joint borrowers and a co-signer (the tool warns on that case).
- **12 CFR 1002.10** (Reg B): a creditor that furnishes credit information must designate accounts to reflect the participation of both spouses when both use or are contractually liable on the account.
- **12 CFR 1002.7(d)** (Reg B): limits on requiring a spouse or other person to sign.
- **FCRA section 623 (15 U.S.C. 1681s-2)**: furnishers must report accurate information.

## Limits

- One primary per account. Payment history, status codes and dates are not modeled; only the balance is.
- Address matching is exact after normalizing, not fuzzy.
- What happens to a deceased person's share or estate is out of scope.
- It does not produce Metro 2 files; it explains what goes where.

## Demo

[`demo/index.html`](demo/index.html). Serve the repo root over HTTP and open `/tools/shared-credit-ledger/demo/`. The sample has three synthetic accounts.

## Tests

```sh
node --test tools/shared-credit-ledger/test/*.test.js
```

## Disclaimer

Educational tool, not legal advice. All names and accounts are synthetic. Banrox is not a consumer reporting agency.

License: Apache-2.0
