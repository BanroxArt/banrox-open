# adverse-action-mapper

**What it is for:** writing the reasons section of a credit denial notice. When a model declines an application, the notice must tell the applicant the specific principal reasons (Reg B), and if a credit score from a consumer report was used, it must disclose that score and its key factors (FCRA).

**What it does:** takes the reason codes or features your model returned, ranks them, maps each one to a sample reason from Form C-1 in Reg B, merges duplicates, keeps the top four, and lists any codes it could not map. It also checks that the credit score disclosure has every required field and prints a plain-text draft.

## Install

No dependencies. Node 20 or newer.

```sh
# from the repo root
npm install            # links the workspace packages
node tools/adverse-action-mapper/bin/cli.js --help
```

## Usage

### Command line

```sh
node tools/adverse-action-mapper/bin/cli.js decision.json
node tools/adverse-action-mapper/bin/cli.js decision.json --map my-map.json --max 4 --json
```

`decision.json`:

```json
{
  "reasons": [
    { "code": "dti_high", "contribution": 0.31 },
    { "code": "delinquency_recent", "contribution": 0.22 },
    { "code": "inquiries_recent", "contribution": 0.09 }
  ],
  "score": {
    "score": 604, "rangeLow": 300, "rangeHigh": 850, "date": "2026-12-01",
    "source": "Example Bureau", "keyFactors": ["Proportion of balances to credit limits is too high"]
  }
}
```

`score` is optional. `my-map.json` is an object of `"code": "reason text"` and replaces the built-in example map.

### Library

```js
import { mapReasons, scoreDisclosure, noticeText, DEFAULT_MAP, C1_REASONS } from '@banrox/adverse-action-mapper';

const mapped = mapReasons([{ code: 'dti_high', contribution: 0.31 }], { map: { ...DEFAULT_MAP, F17: C1_REASONS[10] } });
const disclosure = scoreDisclosure({ score: 604, rangeLow: 300, rangeHigh: 850, date: '2026-12-01', source: 'Example Bureau', keyFactors: [] });
console.log(noticeText(mapped, disclosure));
```

| Function | Returns |
| --- | --- |
| `mapReasons(reasons, { map, max })` | `{ principal, dropped, unmapped, warnings }` |
| `scoreDisclosure({ score, rangeLow, rangeHigh, date, source, keyFactors })` | `{ score, range, date, source, keyFactors, complete, warnings }` |
| `noticeText(mapped, disclosure?)` | plain text |

## Method

1. Look up every code in the map. Codes with no entry go to `unmapped` and produce a warning.
2. If every reason has a numeric `contribution`, sort from highest to lowest; otherwise keep input order.
3. Codes that map to the same Form C-1 reason are merged; their contributions are added.
4. Keep the top `max` (default 4). The rest are returned in `dropped`.
5. Score disclosure: keep the first four key factors as given. If a factor mentioning inquiries is ranked fifth or lower, append it as a fifth factor. Warn on any missing field or a score outside its range.

## Rules cited

- **12 CFR 1002.9(a)(2) and (b)(2)** (Reg B): the notice must give a statement of specific reasons, or tell the applicant how to get them. Saying the applicant failed internal standards or a scoring system is not enough.
- **Reg B official commentary, comment 9(b)(2)-1**: disclosing more than four reasons is not likely to be helpful. Verify the current text.
- **Appendix C to Part 1002, Form C-1**: the sample reasons list used as the default reason text.
- **FCRA section 615(a) (15 U.S.C. 1681m(a))**: adverse action based in whole or in part on a consumer report requires a notice that includes the credit score information described in section 609(f).
- **FCRA section 609(f) (15 U.S.C. 1681g(f))**: score, range, key factors (up to four, with inquiries added when it is a key factor), date and source. Verify the exact inquiry rule against the statute.
- **CFPB Circular 2022-03**: creditors using complex models must still give specific and accurate reasons; picking the closest sample reason is not enough if it does not reflect the real reason. Check your map with that in mind.

## Limits

- The built-in map is an example, not a recommendation for any real model. Build your own map from your model documentation.
- It does not write the full notice: creditor details, the ECOA anti-discrimination statement, the agency address and the FCRA consumer report rights are out of scope.
- It does not judge whether a reason is accurate for the applicant.

## Demo

[`demo/index.html`](demo/index.html). Serve the repo root over HTTP (ES modules do not load from `file://`), for example `python -m http.server` and open `/tools/adverse-action-mapper/demo/`.

## Tests

```sh
node --test tools/adverse-action-mapper/test/*.test.js
```

## Disclaimer

Educational tool, not legal advice. All sample data is synthetic. Banrox is not a consumer reporting agency. Have qualified compliance staff review any notice before use.

License: Apache-2.0
