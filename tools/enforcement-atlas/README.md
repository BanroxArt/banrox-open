# enforcement-atlas

**What it is for:** seeing how US regulators have enforced credit reporting and lending law, with links to the official records, so compliance teams and researchers can find relevant cases quickly.

**What it does:** ships a small curated JSON dataset of real government actions by the CFPB, the FTC and state attorneys general, plus functions and a CLI to filter it by agency, violation, law, year and text, and to total the announced relief.

[Open the demo](demo/index.html)

## Starter set

`data/actions.json` holds **16 records** from 2008 to 2025. It is a starter set, not a complete list. Each record was checked against the official press release at its `source_url` on 24 December 2026; amounts and dates come from those releases.

| Field | Meaning |
|---|---|
| `id` | Stable slug |
| `agency` | `CFPB`, `FTC`, `State AG (<state>)`, or a joint action such as `FTC + CFPB` |
| `company`, `year`, `action_type` | Who, when, and the kind of action (consent order, settlement, lawsuit, stipulated order) |
| `violation_type`, `laws` | Short label and the laws named in the release (FCRA, CFPA, ECOA, FTC Act...) |
| `amount_usd`, `amount_note` | Total announced monetary relief, or `null` when none or not stated, and what it includes |
| `group` | Shared by records that describe the same settlement (counted once in totals) |
| `summary` | One plain sentence in our own words |
| `source_url`, `verified_on` | Official release and the date it was checked |

Agencies: CFPB (11 records, including 2 joint actions), FTC (4, including the same 2 joint actions), state attorneys general (3 records from New York and California, plus the joint multistate record). Violations include dispute handling, furnishing, credit score marketing, tenant screening, data security, lending discrimination, auto lending, loan servicing and credit card marketing.

## Install

No dependencies. Node 20 or later.

## Usage

### Command line

```sh
node tools/enforcement-atlas/bin/cli.js --agency CFPB --violation furnishing
node tools/enforcement-atlas/bin/cli.js --law FCRA --from 2020 --json
node tools/enforcement-atlas/bin/cli.js --q equifax
node tools/enforcement-atlas/bin/cli.js facets
node tools/enforcement-atlas/bin/cli.js validate      # field, duplicate and .gov source checks
```

### Library

The library does not read files, so it runs in the browser too. Load the JSON yourself:

```js
import { readFileSync } from 'node:fs';
import { filterActions, totalAmount, facets, validate } from '@banrox/enforcement-atlas';

const { actions } = JSON.parse(readFileSync('tools/enforcement-atlas/data/actions.json', 'utf8'));
const rows = filterActions(actions, { agency: 'State AG', yearFrom: 2015 });
totalAmount(rows);   // shared settlements counted once
```

## Laws in the dataset

- Fair Credit Reporting Act, 15 U.S.C. §1681 and following (accuracy §1681e(b), disputes §1681i, furnishers §1681s-2)
- Consumer Financial Protection Act, 12 U.S.C. §5531 and §5536 (unfair, deceptive or abusive acts)
- Equal Credit Opportunity Act, 15 U.S.C. §1691, and Regulation B
- FTC Act §5, 15 U.S.C. §45, and the Gramm-Leach-Bliley Act Safeguards Rule
- State consumer protection laws, for state attorney general actions

## Limits

- Amounts are as announced. Some orders were later changed or terminated, and the 2025 Experian case was a lawsuit with no amount at filing. Check the agency's case page for current status.
- The New York and California records repeat the 2019 Equifax multistate settlement. Totals count that group once, at its largest announced amount.
- `laws` lists what the release names. The 2015 New York bureau agreement names no statute, and the CompuCredit `FTC Act` entry is inferred from the FTC's authority (verify).
- To add a record, use an official .gov source and run `validate`. The demo page also has a static table; add the row there too (a test checks that every record has one).

## Disclaimer

Educational tool, not legal advice. Records summarise public press releases in our own words; the official releases are the authority. Banrox is not a consumer reporting agency.
