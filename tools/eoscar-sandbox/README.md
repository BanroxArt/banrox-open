# eoscar-sandbox

**What it is for:** training dispute staff at lenders and collectors (furnishers) to answer credit bureau disputes correctly, without touching real consumer data.

**What it does:** shows a simulated automated consumer dispute verification (ACDV), the kind of electronic dispute a bureau sends to the company that reported an account. You compare the dispute with your account records, choose a response, and change fields if needed. The tool scores the answer and explains it.

**Not affiliated with e-OSCAR.** This project is not affiliated with, endorsed by or connected to e-OSCAR or the companies that run it. The dispute codes are sandbox codes made for practice, not the real e-OSCAR codes, and no real system is contacted.

[Open the demo](demo/index.html)

## Install

No dependencies. Node 20 or later.

## Usage

### Command line

```sh
node tools/eoscar-sandbox/bin/cli.js list
node tools/eoscar-sandbox/bin/cli.js show paid-balance
node tools/eoscar-sandbox/bin/cli.js answer paid-balance --response update --set balance=0 --set status=Paid
node tools/eoscar-sandbox/bin/cli.js answer mixed-file --response delete --json
```

Fields for `--set`: `status`, `balance`, `dofd`, `history.YYYY-MM`.

### Library

```js
import { SCENARIOS, grade } from '@banrox/eoscar-sandbox';

grade('late-mark-error', { response: 'update', changes: { 'history.2025-09': 'OK' } });
// { correct: true, score: 100, feedback: ['Correct.', '...'], expected: { response: 'update', changes: {...} } }
```

You can pass your own scenario object to `grade()` in the same shape as `src/scenarios.js`.

## What is simulated

Response outcomes (the four public sources commonly describe):

| Key | Meaning |
|---|---|
| `verify` | Verified as reported: your records support every disputed field |
| `update` | Updated: change only the fields your records show are wrong |
| `delete` | Deleted: the account should not be on this consumer's file, or cannot be verified |
| `delete_fraud` | Deleted due to fraud: identity theft, so it should not come back |

Sandbox dispute codes: S01 not mine, S02 identity theft, S03 payment history, S04 balance, S05 account status, S06 dates such as the DOFD.

Six synthetic cases: a mixed file (near-match identity), identity theft with an FTC report, a late mark from a posting error, a balance left after payoff, a charge-off the records support, and a collection reported with a re-aged DOFD.

Scoring: 50 points for the right response type, 50 spread over the expected field changes, minus 10 for each change you did not need to make. A wrong response type scores 0, with an explanation of what that choice would have done.

## Rules behind the feedback

- A furnisher that gets a dispute from a bureau must investigate, review all the information the bureau sends, report the results, and modify, delete or block information that is inaccurate, incomplete or cannot be verified: 15 U.S.C. §1681s-2(b)(1).
- It must finish within the bureau's reinvestigation period, normally 30 days: §1681s-2(b)(2) and §1681i(a)(1).
- Furnishers must report the date of first delinquency for charged-off and collection accounts: §1681s-2(a)(5).
- Identity theft blocks and furnisher duties after an identity theft report: §1681c-2 and §1681s-2(a)(6) (verify the details for your case).

## Limits

- Real ACDVs carry many more fields (Metro 2 segments, compliance condition codes, response codes) than this sandbox. Their formats are set by e-OSCAR and the Metro 2 format guide and are not reproduced here.
- The "respond by" dates in the cases are illustrative; each bureau sets its own furnisher response window inside the statutory period.
- Each case has one expected answer. Real disputes can need judgment, a call to the consumer, or more records.

## Disclaimer

Educational tool, not legal advice. All case data is synthetic. Banrox is not a consumer reporting agency.
