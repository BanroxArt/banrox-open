# cashflow-features

**What it is for:** cash-flow underwriting, which means judging whether someone can repay from the money moving through their bank account. It is useful when a credit report is thin or missing.

**What it does:** reads bank transactions (date, amount, description, and optionally a running balance) and computes the numbers lenders look at: average daily balance, lowest balance, days ending negative, inflow and outflow, expense ratio, an income estimate with its cadence and regularity, NSF and overdraft counts and fees, balance volatility and a monthly breakdown. All money is handled in integer cents.

## Install

No dependencies. Node 20 or newer.

```sh
node tools/cashflow-features/bin/cli.js --help
```

## Usage

### Command line

```sh
node tools/cashflow-features/bin/cli.js transactions.csv --opening 250.00
node tools/cashflow-features/bin/cli.js transactions.json --json
```

CSV (header names are case-insensitive):

```csv
date,amount,description,balance
2026-01-01,1000.00,NORTHWIND PAYROLL DIR DEP,1100.00
2026-01-02,-1200.00,RENT HOLLOWAY APTS,-100.00
```

JSON: an array of `{ date, amount, description, balance? }`, or `{ "transactions": [...] }`. Amounts may be strings (`"1,234.56"`, `"-$12.30"`, `"(12.30)"`) or numbers. Strings are parsed exactly; numbers are rounded to the cent.

### Library

```js
import { parseTransactions, features, parseCents, fmt } from '@banrox/cashflow-features';

const f = features(parseTransactions(text), { openingBalanceCents: 25000 });
fmt(f.averageDailyBalanceCents); // "$299.00"
```

## Methods

- **End-of-day balance (EOD)** for every calendar day from the first to the last transaction date. Days with no activity carry the previous balance. If every row has a balance, EOD is the last balance shown that day and the opening balance is `first balance - first amount`; otherwise EOD is the opening balance plus the running sum of amounts.
- **Average daily balance** = sum of EOD / number of days, rounded to the cent.
- **Days negative** = days with EOD below zero. **Min / max** are taken over EOD.
- **Expense ratio** = total outflow / total inflow.
- **Income**: credits whose description matches payroll, salary, direct deposit, paycheck, wages or pay, excluding transfers, refunds, reversals, Zelle, Venmo and loan proceeds. **Monthly estimate** = income total x 30.4375 / days in the period.
- **Cadence** from the mean gap between distinct pay dates: up to 9 days weekly, up to 14.5 biweekly, up to 17 semimonthly, 26 to 35 monthly, otherwise irregular. **Regular** = 3 or more pay dates and a gap coefficient of variation (population SD / mean) of 0.2 or less.
- **NSF events**: descriptions with NSF, insufficient funds or returned item. **Overdraft events**: overdraft or OD fee/charge (not counted twice when NSF also matches). **Fees** = debits among those events.
- **Volatility**: population standard deviation of EOD, and CV = SD / |average daily balance|. **Monthly net SD**: population SD of the month-by-month net flow.

## Rules and references

- **12 CFR Part 1033** (personal financial data rights): the CFPB rule on consumers sharing their account data with third parties, which is how this kind of data usually reaches a lender. Verify its current status and compliance dates.
- **Regulation B (12 CFR Part 1002)** applies to credit decisions made with these features like any other.
- If you get the data from a third party that assembles it for credit decisions, whether that party is a consumer reporting agency under the **FCRA (15 U.S.C. 1681a)** is a legal question. Verify with counsel.

## Limits

- Income and fee detection use keyword patterns. Bank descriptions vary, so review the output and adjust the patterns in `src/index.js` for your data.
- No pending transactions, no multi-account merge, no currency other than USD.
- The features are inputs to an underwriting decision, not a decision or a score.

## Demo

[`demo/index.html`](demo/index.html). Serve the repo root over HTTP and open `/tools/cashflow-features/demo/`. The sample is 90 days of synthetic activity.

## Tests

```sh
node --test tools/cashflow-features/test/*.test.js
```

## Disclaimer

Educational tool, not legal advice. All sample data is synthetic. Banrox is not a consumer reporting agency.

License: Apache-2.0
