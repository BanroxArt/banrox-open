# credit-fixtures

**What it is for:** testing credit software (Metro 2 builders and validators, month-over-month checks, report parsers, dispute tools) without touching real consumer data.

**What it does:** generates seeded, fully synthetic Metro 2 files and consumer credit reports. The same seed always gives the same output.

Demo: [`demo/index.html`](demo/index.html) (serve the repo root locally, then open `/tools/credit-fixtures/demo/`).

## Install

Plain Node 20 or later, no dependencies. Workspace package `@banrox/credit-fixtures`, command `credit-fixtures`.

## Usage

```sh
# Metro 2 file: header, 426-character Base Segments, trailer
node tools/credit-fixtures/bin/cli.js metro2 --seed 7 --count 500 --as-of 2026-11-30 > november.txt
# Same accounts one month later, with only logical changes
node tools/credit-fixtures/bin/cli.js metro2 --seed 7 --count 500 --as-of 2026-11-30 --month 2 > december.txt
# Records as JSON instead of fixed-width text
node tools/credit-fixtures/bin/cli.js metro2 --seed 7 --count 5 --json
# Consumer report as plain text, or JSON
node tools/credit-fixtures/bin/cli.js report --seed 3
node tools/credit-fixtures/bin/cli.js report --seed 3 --json
```

```js
import { generateAccounts, nextMonth, formatMetro2File, formatBase, BASE_LAYOUT,
         generateReport, formatReportText, rng, STATUS } from '@banrox/credit-fixtures';

const nov = generateAccounts({ seed: 7, count: 500, asOf: '2026-11-30' }); // plain objects, ISO dates
const dec = nextMonth(nov, { seed: 8 });
const file = formatMetro2File(dec);
const report = generateReport({ seed: 3, accounts: 6 });
const text = formatReportText(report); // the layout tools/credit-report-parser reads
```

## What you get

**Metro 2 records** (Base Segment fields in `BASE_LAYOUT`): credit cards (portfolio R, type 18), auto loans (I/00), unsecured loans (I/01) and conventional mortgages (M/26). Each account is consistent:

- status 11 (current): no past due, no DOFD, history of `0`s
- 71, 78, 80 (30 to 119 days late): past due equal to missed payments, a DOFD, history ending in the right bucket digits
- 97 (charged off): original charge-off amount, DOFD, date closed, history with `L`
- 13 (paid or closed): zero balance, date closed, payment rating 0

**`nextMonth`** moves every account forward one month and only makes logical changes: payments lower installment balances, current accounts occasionally go 30 days late, late accounts cure or age one bucket, 180+ days becomes a charge-off with the DOFD kept, paid-off loans close, the payment history shifts by one. `tools/furnishing-diff` reports no warnings on a pair made this way, which the tests confirm.

**Reports** (`generateReport`): consumer (name, SSN, date of birth, phone, current and previous address, employer), 4 to 8 tradelines, 0 to 4 inquiries and, about 15% of the time, a Chapter 7 bankruptcy record. `formatReportText` writes it as a labeled text report.

## Synthetic data rules

- Names, lenders, streets and cities are invented. Lender names are made up and are not meant to match any real company.
- Every SSN starts with **666**, an area number the SSA never issues.
- Phone numbers use **555-0100 to 555-0199**, reserved for fictional use.
- ZIP codes are random five-digit numbers and are not checked against the state.

## Limits

- Base Segment positions and status, portfolio and account type codes follow the public description of the CDIA Metro 2 Format as best known. **Verify against the current CRRG** before relying on exact positions.
- Header and trailer carry only key fields (record identifier, activity date, date created, reporter name; total base records in the trailer at positions 12-20). Program identifiers and the trailer's other counts are left blank; verify their layout against the current CRRG.
- Only the Base Segment is generated. No J1/J2, K or L1 segments, no packed format.
- Payment Rating is filled only for status 13. How the CRRG wants DOFD reported once an account is brought current (zero-filled here) should be checked against the current CRRG.
- Balances, terms and interest are rough, not amortization-accurate.

## Disclaimer

Test data only. Do not submit these files to a consumer reporting agency. Educational tool, not legal advice. Banrox is not a consumer reporting agency. Apache-2.0.
