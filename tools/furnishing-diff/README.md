# furnishing-diff

**What it is for:** catching reporting mistakes before a Metro 2 file goes to the credit bureaus. Some fields must never change from one month to the next, and some changes can only happen in a certain order. When they break, consumers get wrong reports and the furnisher has an FCRA problem.

**What it does:** compares last month's Metro 2 file with this month's, account by account, and lists every change that should not happen, with a severity and a plain explanation.

Demo: [`demo/index.html`](demo/index.html) (open it through a local web server from the repo root, for example `npx serve .` or `python -m http.server`, then go to `/tools/furnishing-diff/demo/`).

## Install

Plain Node 20 or later, no dependencies. From the repo root:

```sh
node tools/furnishing-diff/bin/cli.js november.txt december.txt
```

or as a workspace package: `@banrox/furnishing-diff` (command `furnishing-diff`).

## Usage

```sh
furnishing-diff <last-month-file> <this-month-file> [--json] [--min-severity high|medium|low|info]
```

The exit code is 1 when there is any high-severity finding, so the command can block a submission in a pipeline. Exit code 2 means bad arguments or an unreadable file.

```js
import { diffMetro2, parseMetro2 } from '@banrox/furnishing-diff';

const result = diffMetro2(lastMonthText, thisMonthText); // text, or the output of parseMetro2
result.counts;   // { high, medium, low, info }
result.findings; // [{ severity, rule, account, name, field, before, after, message }]
result.parseErrors; // { previous: [...], current: [...] }
```

Need test files? `tools/credit-fixtures` makes a matching pair:

```sh
node tools/credit-fixtures/bin/cli.js metro2 --seed 7 --count 500 > nov.txt
node tools/credit-fixtures/bin/cli.js metro2 --seed 7 --count 500 --month 2 > dec.txt
```

## What it checks

Accounts are matched on Identification Number plus Consumer Account Number.

| Rule | Severity | What it means |
|---|---|---|
| `DOFD_CHANGED` | high | Date of first delinquency moved while both months have one (re-aging risk, FCRA 623(a)(5)) |
| `DOFD_REMOVED` | high | DOFD dropped while the status still needs one |
| `DOFD_MISSING` | high | A delinquent, collection, charge-off or paid-derogatory status has no DOFD |
| `DATE_OPENED_CHANGED` | high | Date opened is fixed for the life of the account |
| `STATUS_SKIPPED_BUCKETS` | high | Delinquency aged more than one bucket in one cycle (for example 11 to 80) |
| `STATUS_REOPENED` | high | A paid or closed status (13, 61-65) came back as current, late, collection or charge-off |
| `BALANCE_ROSE_ON_CLOSED` | high | Balance went up on an account that was closed or paid |
| `PAID_WITH_BALANCE` | high | Status 13 or 61-65 reported with a balance above zero |
| `DUPLICATE_ACCOUNT` | high | The same account appears twice in one file |
| `EARLY_CHARGE_OFF` | medium | Charged off before 120 days past due (normal after bankruptcy or death, otherwise check) |
| `CHARGE_OFF_REVERSED` | medium | A charged-off account is reported as current or late again |
| `BALANCE_ROSE_AFTER_CHARGE_OFF` | medium | Charged-off balance increased |
| `CHARGE_OFF_AMOUNT_CHANGED` | medium | Original charge-off amount changed |
| `HISTORY_REWRITTEN` | medium | Payment History Profile did not shift by exactly one month |
| `ACCOUNT_TYPE_CHANGED` | medium | Portfolio type or account type changed |
| `DATE_CLOSED_REMOVED` / `DATE_CLOSED_CHANGED` | medium | Close date was removed or moved |
| `ACTIVITY_DATE_BACKWARD` | medium | Date of account information is earlier than last month |
| `CURRENT_WITH_PAST_DUE` | medium | Status 11 with an amount past due |
| `REPORTED_AFTER_DELETE` | medium | Account sent as DA or DF last month and reported again |
| `SSN_CHANGED` | medium | SSN changed on an existing account (output shows the last four digits only) |
| `ACCOUNT_MISSING` | medium | Account was in last month's file and is gone, without a DA or DF |
| `ACCOUNT_RENUMBERED` | medium | A missing account matches a new one on SSN, date opened and account type; number changes should use the L1 segment |
| `DOB_CHANGED` | low | Date of birth changed |
| `NEW_ACCOUNT` | info | Account is new this month |

The parser also reports fields that are not numeric or not valid MMDDYYYY dates, and lines too short to be a Base Segment.

## Format notes and limits

- Reads the 426-byte Base Segment in **character format**, one record per line (CRLF or LF), or one long line with no breaks. Lines with stripped trailing blanks are padded back. Packed format is not supported.
- Header (`HEADER` at positions 5-10) and trailer (`TRAILER` at 5-11) are recognized. Only the header's Activity Date (48-55) and Reporter Name (80-119) are read; verify against the current CRRG.
- Segments appended after the base (J1, J2, K1-K4, L1, N1) are ignored, so co-borrower and account-number-change segments are not checked.
- Field positions follow the public description of the CDIA Metro 2 Format as best known. **Verify every position and code against the current CRRG**, which CDIA licenses to furnishers.
- Which statuses require a DOFD, and how DOFD should be reported when an account is brought current, are set in the CRRG and can change. The list here is a reasonable reading; verify against the current CRRG.
- A finding is a prompt to check, not proof of an error. Several have legitimate causes.
- Large files are fine in Node; the browser demo holds both files in memory.

## Disclaimer

Educational tool, not legal advice. Banrox is not a consumer reporting agency. Use synthetic or properly secured data; Metro 2 files contain sensitive personal information. Apache-2.0.
