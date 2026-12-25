# metro2-lint

**What it is for:** catching mistakes in a lender's monthly Metro 2 credit reporting file before the file goes to the credit bureaus, so records are not rejected and consumers are not reported wrongly.

**What it does:** reads a Metro 2 file in the 426-character format, checks the header, every Base Segment and the trailer, and lists each problem with the line number, the field, its character positions and a plain explanation. It exits with code 1 when it finds errors, so you can use it as a gate in a reporting job.

Demo: [demo/index.html](demo/index.html) (serve the repo root with any static file server, for example `python -m http.server`, then open `/tools/metro2-lint/demo/`).

## Install

```sh
git clone https://github.com/banroxart/banrox-open.git && cd banrox-open
node tools/metro2-lint/bin/cli.js file.m2     # one-off CLI run
```

Node 20 or later. No dependencies.

## Usage

### CLI

```sh
metro2-lint october.m2             # human-readable list
metro2-lint october.m2 --json      # JSON result
cat october.m2 | metro2-lint       # read from stdin
```

Exit codes: `0` no errors (warnings allowed), `1` errors found, `2` the file could not be read.

### Library

```js
import { lint, buildRecord, buildFile } from '@banrox/metro2-lint';

const result = lint(fileText);
// {
//   records: 4, errors: 3, warnings: 1,
//   issues: [{ line: 3, severity: 'error', code: 'DOFD_REQUIRED',
//              field: 'Date of First Delinquency', positions: '190-197', message: '...' }]
// }
```

Other exports:

- `FIELDS`: the Base Segment field map (`start`, `end`, `len`, `type`, `label` for each field).
- `field(line, key)`: read one field from a record.
- `parseDate('MMDDYYYY')`: `null` for zero-filled, `NaN` for an invalid date, otherwise a `YYYYMMDD` number.
- `buildRecord(values)` and `buildFile(records)`: build synthetic test files. Numeric fields are zero-filled, text fields space-filled.
- `sampleFile()`: a small synthetic file with deliberate mistakes.

## Checks

| Code | Severity | Rule |
|---|---|---|
| `EMPTY_FILE` | error | The file has no records. |
| `NO_HEADER`, `NO_TRAILER`, `HEADER_POSITION`, `TRAILER_POSITION` | error | Header first (`HEADER` in 5-10), trailer last (`TRAILER` in 5-11). |
| `HEADER_DATE` | error | Header Activity Date (48-55) and Date Created (56-63) are valid dates. |
| `TRAILER_COUNT` | error | Trailer Total Base Records (12-20) equals the number of base records. |
| `RECORD_LENGTH`, `RDW_INVALID`, `RDW_MISMATCH` | error | Record is at least 426 characters and the RDW (1-4) equals its length. |
| `NOT_NUMERIC` | error | Numeric fields contain digits only. |
| `INVALID_DATE` | error | Dates are real MMDDYYYY dates (zero-filled means not reported). |
| `REQUIRED` | error | Identification Number, account number, Date Opened, Date of Account Information, surname, first name, address line 1 and city are present. |
| `DATE_AFTER_DAI` | error | Date Opened, DOFD, Date Closed and Date of Last Payment are not after the Date of Account Information. |
| `DOFD_BEFORE_OPEN` | error | DOFD is not before Date Opened. |
| `DOFD_REQUIRED` | error | DOFD is reported for Account Status 71, 78, 80, 82, 83, 84, 88, 89, 93, 94, 95, 96, 97. |
| `DOFD_CHECK` | warning | Status 61-65 without DOFD: needed if the account was delinquent before it was paid. |
| `DOFD_ON_CURRENT` | warning | Status 11 with a DOFD. |
| `PAST_DUE_REQUIRED`, `PAST_DUE_NOT_ALLOWED` | error | Amount Past Due is above zero for 71-84 and zero for 11, 13, 61-65. |
| `BALANCE_NOT_ZERO` | error | Current Balance is zero for 13 and 61-65. |
| `PAYMENT_RATING_REQUIRED` | error | Payment Rating (126) is present for 05, 13, 65, 88, 89, 94, 95. |
| `PAYMENT_RATING_UNEXPECTED` | warning | Payment Rating reported with any other status. |
| `CHARGE_OFF_AMOUNT_REQUIRED` | error | Original Charge-off Amount is above zero for 64 and 97. |
| `TERMS_DURATION` | error | `REV` for Portfolio Type R, `LOC` for C, a 3-digit payment count for I and M. |
| `CREDIT_LIMIT` | warning | Revolving and line of credit accounts with a zero Credit Limit. |
| `INVALID_CODE` | error | Account Status, Portfolio Type, Payment History Profile characters, Terms Frequency, Compliance Condition, Interest Type, ECOA, Generation, Address Indicator, Residence Code, state. |
| `UNKNOWN_CODE` | warning | Account Type, Special Comment and Consumer Information Indicator codes not in this tool's list. |
| `INVALID_ZIP` | error | Zip is 5 or 9 digits. |
| `DUPLICATE_ACCOUNT` | error | The same Identification Number and account number appear twice. |
| `SSN_MISSING`, `SSN_NOT_ISSUED`, `DOB_MISSING` | warning | SSN zero-filled or in a never-issued range (000, 666, 9xx, group 00, serial 0000); date of birth zero-filled. |
| `PROCESSING_INDICATOR` | error | Processing Indicator (5) is `1`. |

Status codes with DA or DF (delete requests) are checked for format only, not for the status cross-field rules.

## Limits

- Character format only. The packed (366-byte) format is not supported.
- Appended segments (J1, J2, K1-K4, L1, N1) are not checked. A record with segments is accepted when its RDW matches its length.
- Header and trailer: only the fields listed above are checked. Their positions should be **verified against the current CRRG**.
- Code lists for Account Type, Special Comment and Consumer Information Indicator cover common codes only, so unknown codes are warnings. **Verify against the current CRRG**, which changes from year to year.
- Rules that depend on history (for example, whether an account was delinquent before it was paid) cannot be checked from one month's file, so they are warnings.
- Bureaus run their own edits. A clean result here does not mean a bureau will accept the file.

## Disclaimer

Educational tool, not legal advice. Banrox is not a consumer reporting agency. Field positions and codes follow the public CDIA Metro 2 format as best we know it; the Credit Reporting Resource Guide published by CDIA is the authority. All sample data in this package is synthetic. The sample SSNs start with 666, which is never issued.

Apache-2.0.
