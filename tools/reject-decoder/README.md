# reject-decoder

**What it is for:** understanding why a credit bureau rejected records in a Metro 2 file, without reading the full Credit Reporting Resource Guide each time.

**What it does:** reads a reject report (plain text or CSV, one reject per line), matches each bureau message to the Metro 2 field or rule it is about, and explains in plain words what went wrong, which Base Segment positions hold the field, and how to fix it. It also pulls out record and account numbers and counts rejects by topic.

Demo: [demo/index.html](demo/index.html) (serve the repo root with any static file server, for example `python -m http.server`, then open `/tools/reject-decoder/demo/`).

## Install

```sh
git clone https://github.com/banroxart/banrox-open.git && cd banrox-open
node tools/reject-decoder/bin/cli.js rejects.txt
```

Node 20 or later. No dependencies.

## Usage

### CLI

```sh
reject-decoder rejects.txt             # plain explanations
reject-decoder rejects.csv --json      # JSON result
cat rejects.txt | reject-decoder       # read from stdin
```

Exit codes: `0` no rejects in the report, `1` the report lists rejects, `2` the file could not be read.

### Library

```js
import { decode, decodeOne, TOPICS } from '@banrox/reject-decoder';

decodeOne('REC 000002 ACCT TEST000002 ERR DATE OF FIRST DELINQUENCY REQUIRED');
// { record: 2, account: 'TEST000002', topic: 'dofd', field: 'Date of First Delinquency',
//   positions: '190-197', explanation: '...', fix: '...', raw: '...' }

decode(reportText);
// { rejects, recognised, unknown, byTopic: { dofd: 3, ssn: 1 }, items: [...] }
```

## Input

- One reject per line. Blank lines and lines starting with `#` are skipped.
- A first line that looks like a CSV header (comma-separated words including "message", "reason", "description" or "error") is skipped.
- Record numbers are read from `line`, `record`, `rec` or `seq` followed by a number. Account numbers are read from `account` or `acct` followed by a token that contains a digit.

## Topics covered

Record length (RDW), header, trailer totals, Identification Number, Date of First Delinquency, Date of Account Information, Date Opened, Date Closed, Date of Last Payment, Original Charge-off Amount, Amount Past Due, Current Balance, Credit Limit and Highest Credit, Payment Rating, Payment History Profile, Account Status, Portfolio Type, Account Type, Terms Duration and Frequency, payment amounts, Special Comment, Compliance Condition Code (disputes), SSN, date of birth, ECOA Code, Consumer Information Indicator (bankruptcy), name, address, account number and duplicates, plus generic "invalid date" and "not numeric" messages.

Each explanation adds the kind of problem when the message says it: missing or blank, not an accepted value, conflicting with another field, or out of order.

## Limits

- Bureau numeric reject and error codes are bureau-specific and not public. Lines with only a code are marked "not recognized". Look them up in your bureau's code list.
- Matching is by keywords in the message. An unusual wording can match the wrong topic or none; the raw message is always shown next to the explanation.
- Positions are for the 426-character Base Segment. Appended segments (J1, J2, K1-K4, L1, N1) are not covered. **Verify positions and rules against the current CRRG.**

## Disclaimer

Educational tool, not legal advice. Banrox is not a consumer reporting agency. The sample report is synthetic.

Apache-2.0.
