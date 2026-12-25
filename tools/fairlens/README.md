# fairlens

**What it is for:** a first check on whether a lender's approve and deny decisions fall unevenly on different groups of applicants.

**What it does:** reads a CSV of decisions, computes the approval and denial rate per group, compares each group with a reference group using the adverse impact ratio (four-fifths rule), the denial-rate gap and a two-proportion z-test, and computes the standardized mean difference of a score column if you have one. It warns when a group is too small for the numbers to mean much.

fairlens is a screening aid. It is **not** a legal fair-lending determination.

## Install

No dependencies. Node 20 or newer.

```sh
node tools/fairlens/bin/cli.js --help
```

## Usage

### Command line

```sh
node tools/fairlens/bin/cli.js decisions.csv
node tools/fairlens/bin/cli.js decisions.csv --group group --outcome approved --score score \
  --reference "Group A" --threshold 0.8 --min-n 30 --json
```

CSV example:

```csv
id,group,approved,score
1,Group A,approved,702
2,Group B,denied,641
```

Outcome values: `approved`/`denied`, `yes`/`no`, `true`/`false` or `1`/`0` (case does not matter).

### Library

```js
import { parseCSV, analyze, smd, twoProportionZ, normalCdf } from '@banrox/fairlens';

const res = analyze(parseCSV(text), { group: 'group', outcome: 'approved', score: 'score' });
// res.reference, res.groups[i].{ n, approvalRate, air, belowThreshold, denialGapPts, z, p, smd, flags }, res.warnings
```

## Methods

- Approval rate `p = approved / n`; denial rate `1 - p`.
- Reference group: the group with the highest approval rate, unless `reference` is set.
- Adverse impact ratio: `AIR = p_group / p_reference`. Flagged when `AIR < 0.8` (configurable). Exactly 0.8 is not flagged.
- Denial-rate gap: `(denial_group - denial_reference) x 100`, in percentage points.
- Two-proportion z-test: pooled `p = (x1 + x2) / (n1 + n2)`, `SE = sqrt(p (1 - p) (1/n1 + 1/n2))`, `z = (p1 - p2) / SE`, two-sided `p-value = 2 (1 - Phi(|z|))`. Phi uses the Abramowitz and Stegun 7.1.26 approximation (error under 1.5e-7).
- Standardized mean difference (Cohen's d): `d = (mean_group - mean_reference) / s_pooled`, `s_pooled = sqrt(((n1 - 1) s1^2 + (n2 - 1) s2^2) / (n1 + n2 - 2))`, using sample variances. Rows with an empty or non-numeric score are left out of the SMD only.
- Warnings: a group with fewer than `minN` records (default 30), or fewer than 5 approvals or denials (the normal approximation behind the z-test is weak there).

## Rules cited

- **29 CFR 1607.4(D)** (Uniform Guidelines on Employee Selection Procedures): the four-fifths rule of thumb. It is an employment rule; lenders and examiners borrow it as a screening threshold.
- **EEOC questions and answers on the Uniform Guidelines**: notes that small samples can make the four-fifths result unreliable.
- **Equal Credit Opportunity Act (15 U.S.C. 1691) and Regulation B (12 CFR Part 1002)**: prohibit discrimination on a prohibited basis in any aspect of a credit transaction. How disparate impact applies to credit is a legal question; verify with counsel.

## Limits

- Screening aid only. A low ratio is a reason to look closer, not proof of discrimination, and a passing ratio is not proof of fairness.
- It does not control for creditworthiness or other legitimate factors (no regression or matched comparison).
- It does not estimate group membership (for example BISG). Group labels come from your data.
- One reference group at a time; no multiple-comparison correction for the p-values.

## Demo

[`demo/index.html`](demo/index.html). Serve the repo root over HTTP and open `/tools/fairlens/demo/`. The sample is 344 synthetic decisions from a seeded generator.

## Tests

```sh
node --test tools/fairlens/test/*.test.js
```

## Disclaimer

Educational tool, not legal advice. All sample data is synthetic. Banrox is not a consumer reporting agency.

License: Apache-2.0
