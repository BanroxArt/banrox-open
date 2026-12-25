# credit-codes

**What it is for:** reading a Metro 2 credit reporting record, a bureau reject or a credit report and understanding what each code means without searching the Credit Reporting Resource Guide.

**What it does:** looks up Metro 2 codes by code or by words and returns the plain-word meaning, the field the code belongs to and the field's positions in the 426-character Base Segment. It works as a CLI, a library and an in-browser demo.

Demo: [demo/index.html](demo/index.html) (serve the repo root with any static file server, for example `python -m http.server`, then open `/tools/credit-codes/demo/`).

## Install

```sh
git clone https://github.com/banroxart/banrox-open.git && cd banrox-open
node tools/credit-codes/bin/cli.js 97
```

Node 20 or later. No dependencies.

## Usage

### CLI

```sh
credit-codes 97 XB                    # exact codes, every category
credit-codes "chapter 13 dismissed"   # word search
credit-codes M --category portfolioType
credit-codes --category ecoa          # list a whole category
credit-codes --list                   # list categories
credit-codes --file codes.txt         # one query per line; also reads piped stdin
credit-codes 97 --json
```

Exit codes: `0` every query matched, `1` at least one query matched nothing, `2` bad usage, unknown category or unreadable file.

### Library

```js
import { lookup, listCategory, CATEGORIES } from '@banrox/credit-codes';

lookup('97');
// [{ category: 'accountStatus', title: 'Account Status', positions: '124-125',
//    code: '97', meaning: 'Unpaid balance reported as a loss (charge-off).' }]

lookup('M', 'portfolioType');   // limit to one category
lookup('charge-off');           // every word must appear in the meaning or field name
listCategory('ecoa');           // all codes in a category
```

An exact code match wins over word search. Codes keep leading zeros (`00` and `0` are different).

## Codes covered

| Category key | Field | Positions | List |
|---|---|---|---|
| `accountStatus` | Account Status | 124-125 | full |
| `paymentRating` | Payment Rating | 126 | full |
| `paymentHistory` | Payment History Profile | 127-150 | full |
| `portfolioType` | Portfolio Type | 73 | full |
| `accountType` | Account Type | 74-75 | partial (common codes) |
| `specialComment` | Special Comment | 151-152 | partial (common codes) |
| `complianceCondition` | Compliance Condition Code | 153-154 | full |
| `ecoa` | ECOA Code | 325 | full |
| `consumerInfoIndicator` | Consumer Information Indicator | 326-327 | partial (bankruptcy codes A-Q) |
| `termsFrequency` | Terms Frequency | 105 | full |
| `interestType` | Interest Type Indicator | 214 | full |
| `addressIndicator` | Address Indicator | 425 | partial |
| `residenceCode` | Residence Code | 426 | full |
| `generationCode` | Generation Code | 297 | full |

## Limits

- Partial lists are marked above and with `complete: false` in `CATEGORIES`. Codes not listed may still be valid.
- Meanings are short plain-word summaries, not the CRRG's full usage rules.
- Codes are added and retired over time. **Verify against the current CRRG**, especially Account Type, Special Comment and Consumer Information Indicator codes.
- Appended segment codes (J1, J2, K1-K4, L1, N1) are not included.

## Disclaimer

Educational tool, not legal advice. Banrox is not a consumer reporting agency. Codes follow the public CDIA Metro 2 format as best we know it; the Credit Reporting Resource Guide published by CDIA is the authority.

Apache-2.0.
