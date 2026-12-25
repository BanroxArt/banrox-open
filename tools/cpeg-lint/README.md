# cpeg-lint

**What it is for:** catching mistakes in a business credit (trade) file before a supplier or lender sends it to Experian's commercial bureau, so business accounts are matched to the right company and reported correctly.

**What it does:** reads a fixed-length trade file (header, detail records, trailer), checks lengths, dates, amounts, aging buckets, tax IDs, codes and trailer totals, and lists each problem with the line number, field, character positions and a plain explanation. It exits with code 1 when it finds errors.

Demo: [demo/index.html](demo/index.html) (serve the repo root with any static file server, for example `python -m http.server`, then open `/tools/cpeg-lint/demo/`).

## Important: the layout

Experian gives its commercial data reporting specification to data furnishers directly; it is not public. The field positions in `LAYOUT` (in `src/index.js`) are this tool's **working layout, not Experian's official positions. Verify every position, record type and status code against the specification Experian gives you**, and pass your own layout to `lint()` where it differs.

Built-in layout, 300 characters per record:

| Record | Positions |
|---|---|
| Header `H` | 1 type, 2-8 subscriber code, 9-58 reporter name, 59-66 file date (MMDDYYYY) |
| Detail `D` | 1 type, 2-8 subscriber code, 9-28 account number, 29-78 business name, 79-118 address, 119-143 city, 144-145 state, 146-154 zip, 155-164 phone, 165-173 EIN, 174-181 date opened, 182-189 date of last sale, 190-197 date reported, 198-206 credit limit, 207-215 total balance, 216-224 current, 225-233 1-30 days, 234-242 31-60, 243-251 61-90, 252-260 91+, 261-270 terms, 271 status (O open, C closed, X charged off, P placed for collection), 272-300 filler |
| Trailer `T` | 1 type, 2-10 detail record count, 11-22 total balance of all detail records |

Amounts are whole dollars, zero-filled, unsigned.

## Install

```sh
git clone https://github.com/banroxart/banrox-open.git && cd banrox-open
node tools/cpeg-lint/bin/cli.js trades.dat
```

Node 20 or later. No dependencies.

## Usage

### CLI

```sh
cpeg-lint trades.dat            # human-readable list
cpeg-lint trades.dat --json     # JSON result
cat trades.dat | cpeg-lint      # read from stdin
```

Exit codes: `0` no errors, `1` errors found, `2` the file could not be read.

### Library

```js
import { lint, LAYOUT, buildRecord, buildFile } from '@banrox/cpeg-lint';

const result = lint(fileText);                                  // built-in layout
const custom = lint(fileText, { ...LAYOUT, recordLength: 320 }); // your own layout
// { records, errors, warnings, issues: [{ line, severity, code, field, positions, message }] }
```

`buildRecord(kind, values, layout?)` and `buildFile(details, options?, layout?)` build synthetic test files. `sampleFile()` returns a small synthetic file with deliberate mistakes.

## Checks

| Code | Severity | Rule |
|---|---|---|
| `EMPTY_FILE` | error | No records. |
| `NO_HEADER`, `NO_TRAILER`, `HEADER_POSITION`, `TRAILER_POSITION` | error | Header first, trailer last. |
| `RECORD_LENGTH` | error | Every record is `recordLength` characters. |
| `RECORD_TYPE` | error | Record type is a header, detail or trailer code. |
| `TRAILER_COUNT`, `TRAILER_BALANCE` | error | Trailer count and balance total match the detail records. |
| `NOT_NUMERIC` | error | Numeric fields contain digits only. |
| `INVALID_DATE` | error | Dates are real MMDDYYYY dates. |
| `REQUIRED` | error | Subscriber code, account number, business name, address, city and Date Reported are present. |
| `DATE_AFTER_REPORTED`, `SALE_BEFORE_OPEN` | error | Date order is possible. |
| `AGING_MISMATCH` | error | Aging buckets add up to Total Balance. |
| `TAX_ID_PREFIX` | error | EIN prefix is not one the IRS has never issued (00, 07-09, 17-19, 28, 29, 49, 69, 70, 78, 79, 89, 96, 97). |
| `TAX_ID_MISSING` | warning | EIN zero-filled. |
| `INVALID_CODE`, `INVALID_ZIP` | error | Account status, state and zip are valid. |
| `DUPLICATE_ACCOUNT` | error | An account number appears twice. |
| `DATE_OPENED_MISSING`, `OVER_LIMIT`, `TERMS_MISSING` | warning | Date opened blank, balance over limit, terms blank. |
| `CLOSED_WITH_BALANCE`, `DEROGATORY_ZERO_BALANCE`, `STALE_OPEN` | warning | Status does not fit the balance or activity. |

## Limits

- Field positions, record types and status codes are a working layout (see above). Verify them against Experian's specification.
- Amounts are unsigned whole dollars. Credit balances (negative amounts) and cents are not supported.
- One subscriber per file is assumed for the trailer totals.
- The EIN prefix list is from the IRS page linked in the demo. **Verify it against the current IRS list.**
- A clean result does not mean the bureau will accept the file.

## Disclaimer

Educational tool, not legal advice. Banrox is not a consumer reporting agency. All sample data is synthetic: business names end in TEST and tax IDs are made up.

Apache-2.0.
