# fcra-clock

**What it is for:** knowing the exact date a Fair Credit Reporting Act deadline falls due, for example when a credit bureau must finish a dispute or send the results.

**What it does:** takes a start date (such as the day a dispute was received) and returns each due date with its statute citation. It counts calendar days, business days (skipping weekends and US federal holidays) or months, all in UTC so a time zone cannot shift the result by a day.

[Open the demo](demo/index.html)

## Install

No dependencies. Node 20 or later.

```sh
npm install ./tools/fcra-clock     # from the repo root, or use the files directly
```

## Usage

### Command line

```sh
node tools/fcra-clock/bin/cli.js dispute --received 2026-11-20 --extra-info 2026-12-01 --completed 2026-12-18
node tools/fcra-clock/bin/cli.js rule freezePlaceMail --from 2026-12-23
node tools/fcra-clock/bin/cli.js rules                 # list every rule
```

Options: `--today DATE` sets the date for "days left", `--no-holidays` counts weekends only, `--json` prints JSON.

### Library

```js
import { disputeClock, deadline, addBusinessDays, federalHolidays } from '@banrox/fcra-clock';

disputeClock({ received: '2026-11-20', extraInfo: '2026-12-01', completed: '2026-12-18' });
deadline('identityTheftBlock', '2026-12-23').due;  // '2026-12-30'
addBusinessDays('2026-07-02', 5);                  // '2026-07-10'
federalHolidays(2027);                             // [{ date: '2027-01-01', name: "New Year's Day" }, ...]
```

All dates are `YYYY-MM-DD` strings. Invalid dates such as `2026-02-30` throw.

## Rules covered

| Rule id | Deadline | Counted from | Citation |
|---|---|---|---|
| `reinvestigation` | 30 calendar days | bureau receives the dispute | 15 U.S.C. §1681i(a)(1)(A) |
| `reinvestigationExtended` | 45 calendar days | same, when the consumer sends more relevant information during the 30 days | §1681i(a)(1)(B) |
| `notifyFurnisher` | 5 business days | bureau receives the dispute | §1681i(a)(2)(A) |
| `resultsNotice` | 5 business days | reinvestigation completed | §1681i(a)(6)(A) |
| `frivolousNotice` | 5 business days | dispute found frivolous or irrelevant | §1681i(a)(3)(B) |
| `reinsertionNotice` | 5 business days | deleted item reinserted | §1681i(a)(5)(B)(ii) |
| `furnisherDirectDispute` | 30 calendar days | furnisher receives a direct dispute | 12 CFR 1022.43(e) (verify the extension rules for your case) |
| `identityTheftBlock` | 4 business days | bureau receives the identity theft report and supporting items | §1681c-2(a) |
| `freezePlaceElectronic` | 1 business day | phone or online freeze request | §1681c-1(i) |
| `freezePlaceMail` / `freezeLiftMail` | 3 business days | mail request | §1681c-1(i) |
| `initialFraudAlert` | 12 months | alert placed | §1681c-1(a)(1) |
| `extendedFraudAlert` | 7 years | alert placed | §1681c-1(b)(1) |
| `activeDutyAlert` | 12 months | alert placed | §1681c-1(c)(1) |

How the counting works:

- **Calendar days:** start date plus N days. The statute does not move a deadline that lands on a weekend, so neither does the tool.
- **Business days:** day 1 is the first business day after the start date. Weekends and the US federal holidays in 5 U.S.C. §6103 are skipped, as observed (Saturday holiday on the Friday before, Sunday holiday on the Monday after; New Year's Day on a Saturday is observed on 31 December of the year before). Juneteenth counts from 2021.
- **Months:** same day N months later, clamped to the month end (29 February plus 12 months is 28 February).
- **45-day extension:** applies only when the extra information arrives on or before day 30. The tool notes that it does not apply when the bureau deletes or corrects the item within 30 days (§1681i(a)(1)(C)); it cannot know that on its own.

## Limits

- Whether "business day" excludes federal holidays for every FCRA deadline is not spelled out the same way everywhere. Holidays are skipped by default; verify against your own compliance policy, or use `--no-holidays`.
- The 1-hour deadline to lift a freeze after a phone or online request is not modelled, because the tool works in whole days.
- Holiday rules are the current ones. Dates before 1971 (when Monday holidays began) will be wrong.
- The tool does not decide whether a dispute is valid, frivolous or complete. You supply the dates.
- State laws can set shorter deadlines. They are not covered.

## Disclaimer

Educational tool, not legal advice. Check deadlines against the statute and your counsel. Banrox is not a consumer reporting agency.
