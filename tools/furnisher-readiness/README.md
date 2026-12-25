# furnisher-readiness

**What it is for:** helping a lender or servicer see what is still missing before it starts reporting accounts to the credit bureaus, and in what order to fix it.

**What it does:** walks through a 30-item checklist covering Metro 2 data, bureau onboarding, Regulation V policies, FCRA section 623 duties, dispute handling and monitoring. It turns the answers into a 0 to 100 score, a readiness level, a list of blockers and the remaining gaps, most important first.

Demo: [`demo/index.html`](demo/index.html) (serve the repo root locally, then open `/tools/furnisher-readiness/demo/`).

## Install

Plain Node 20 or later, no dependencies. Workspace package `@banrox/furnisher-readiness`, command `furnisher-readiness`.

## Usage

```sh
node tools/furnisher-readiness/bin/cli.js --template > answers.json   # fill each item: yes, partial, no or na
node tools/furnisher-readiness/bin/cli.js answers.json
node tools/furnisher-readiness/bin/cli.js answers.json --json
```

The exit code is 0 only when the result is "Ready to report", 1 otherwise, and 2 for a bad or unreadable file.

```js
import { score, SECTIONS, template } from '@banrox/furnisher-readiness';

const r = score({ 'metro2-format': 'yes', 'dofd-logic': 'partial', eoscar: 'no' });
r.score;    // 0-100
r.level;    // 'ready' | 'nearly-ready' | 'not-ready'
r.blockers; // critical items answered no or left blank
r.gaps;     // everything not yet "yes", critical first, then by weight
```

## How the score works

- Each item has a weight: 3 core, 2 important, 1 helpful.
- "Yes" earns the full weight, "partial" half, "no" nothing. **Unanswered counts as no**, so the score is never flattering.
- "N/A" removes the item from the total.
- Score = earned weight / available weight, rounded.
- Level: **Ready** at 85 or more with no critical gaps; **Nearly ready** at 65 or more; **Not ready** below 65, or whenever a critical item is "no" or blank. A critical item at "partial" caps the level at Nearly ready.

## What's covered

| Section | Items |
|---|---|
| Data and Metro 2 format | file production, field mapping, DOFD logic (FCRA 623(a)(5)), monthly reporting of all accounts, pre-submission checks, identity data, ECOA codes, secure transmission (16 CFR 314) |
| Bureau onboarding | furnisher agreements, accepted test files, e-OSCAR registration |
| Policies and oversight | written accuracy and integrity policies (12 CFR 1022.42(a)), Appendix E guidelines (1022.42(b)), periodic review (1022.42(c)), training, vendor oversight |
| FCRA furnisher duties | 623(a)(1) no known errors, (a)(2) corrections, (a)(3) disputed flag (XB), (a)(4) closed at consumer request (XA), (a)(7) negative information notice, (a)(6) identity theft |
| Dispute handling | bureau disputes within the 611 deadline (623(b)), direct disputes (12 CFR 1022.43), frivolous notices within 5 business days (1022.43(f)), sending corrections to every bureau (623(b)(1)(D)), records |
| Monitoring and audit | sample audits, complaint tracking, bureau reject reports |

The item list and weights live in `src/index.js` (`SECTIONS`) and are easy to adjust.

## Limits

- The checklist is a planning aid. It does not check your files or policies; it records what you tell it.
- Weights and critical flags are judgment calls, not regulatory categories.
- Compliance Condition Codes XA and XB follow the public Metro 2 description; verify against the current CRRG.
- State laws (for example on medical debt or specific consumer notices), bureau-specific contract terms and CFPB or prudential examiner expectations are not covered.

## Disclaimer

Educational tool, not legal advice. Confirm your program with counsel and with each bureau. Banrox is not a consumer reporting agency. Apache-2.0.
