# dofd-timeline

**What it is for:** finding out when a negative item has to come off a credit report, and checking that a collector has not reset the clock.

**What it does:** reads an account's monthly payment history, finds the date of first delinquency (DOFD), and lists the dates that matter: when the delinquency began, when the 7-year period starts, and when the item must stop being reported. It also dates other items such as bankruptcies, judgments and paid tax liens.

[Open the demo](demo/index.html)

## Install

No dependencies. Node 20 or later.

## Usage

### Command line

```sh
node tools/dofd-timeline/bin/cli.js history "2020-01:OK 2020-02:30 2020-03:60 2020-04:90 2020-05:CO" --due-day 15
node tools/dofd-timeline/bin/cli.js history --file history.json --as-of 2026-12-24 --json
node tools/dofd-timeline/bin/cli.js history "2023-01:OK 2023-02:CL" --dofd 2019-08-01     # check a known DOFD
node tools/dofd-timeline/bin/cli.js item judgment --date 2019-03-31 --sol-years 10
node tools/dofd-timeline/bin/cli.js types
```

History statuses: `OK`, `30`, `60`, `90`, `120`, `150`, `180`, `CO` (charged off), `CL` (placed for collection). A JSON file holds `[{ "month": "2020-02", "status": "30" }, ...]`.

### Library

```js
import { findDofd, timeline, purgeDate } from '@banrox/dofd-timeline';

findDofd('2020-01:OK 2020-02:30 2020-03:60 2020-04:CO', { dueDay: 15 }).dofd;   // '2020-01-15'
const t = timeline('2020-01:OK 2020-02:30 2020-03:60 2020-04:CO', { dueDay: 15, asOf: '2026-12-24' });
t.item.purge;          // '2027-07-13'
t.stillReportable;     // true
purgeDate('bankruptcy', '2016-02-29').purge;                                   // '2026-02-28'
```

## How the DOFD is found

1. The first `CO` or `CL` month is the "collection activity or charge to profit and loss" in §1681c(c)(1).
2. The tool walks back from there to the last `OK` month. The late run after that `OK` is the delinquency that led to the charge-off and was never cured. Earlier late runs that were brought current do not count.
3. A status of `30` in month M means the payment due in month M−1 was missed. More generally, a run that starts at `60` steps back two months, and so on. The due day you give (default 1) sets the day of the month, clamped to the month end.
4. If the run starts with `CO` or `CL` and no late marks, or the history starts already late, the tool warns that the date is an estimate.

You can pass a known DOFD (`--dofd`, `{ dofd }`) to skip the estimate, for example the date from the original creditor's records.

## Rules covered

| Item | Must stop being reported | Citation |
|---|---|---|
| Collection or charged-off account | 7 years after the end of the 180 days that start on the date the delinquency began | 15 U.S.C. §1681c(a)(4), §1681c(c)(1) |
| Late payment (account not charged off) | 7 years (dated from the month reported, an estimate) | §1681c(a)(5) |
| Bankruptcy, any chapter | 10 years from the order for relief or adjudication | §1681c(a)(1) |
| Civil suit, civil judgment, record of arrest | 7 years from entry, or the statute of limitations if longer | §1681c(a)(2) |
| Paid tax lien | 7 years from payment | §1681c(a)(3) |
| Criminal conviction | no limit | §1681c(a)(5) |

Furnishers must report the DOFD for these accounts to the bureaus (§1681s-2(a)(5)). Paying, settling or selling a debt does not change it.

Date math: 180 days is added first, then 7 years. Years are added by calendar, clamped to the month end, so 29 February plus 7 years is 28 February. All math is in UTC.

## Limits

- A monthly history does not show the exact missed due date. The DOFD from a history is an estimate; the creditor's records are the source of truth.
- The national bureaus remove completed Chapter 13 bankruptcies after 7 years and stopped reporting most tax liens and civil judgments in 2017 and 2018. Those are bureau policies, not FCRA rules; verify current practice.
- The time limits do not apply to reports used for credit or life insurance of $150,000 or more, or for a job paying $75,000 or more a year (§1681c(b)).
- Medical debt reporting rules (bureau policies and state laws) are not covered.
- State laws can set shorter periods. They are not covered.

## Disclaimer

Educational tool, not legal advice. Sample data is synthetic. Banrox is not a consumer reporting agency.
