<p align="center"><picture><source media="(prefers-color-scheme: dark)" srcset="assets/banrox-logo-header.svg"><img src="assets/banrox-logo-dark.svg" height="40" alt="Banrox"></picture></p>

<h1 align="center">Banrox Open</h1>

<p align="center">Free, open-source tools for the people who build and run credit reporting and lending: furnishers, compliance teams, fintech engineers and consumer advocates.</p>

Each tool is a small, dependency-free JavaScript package with a command-line tool, a library, tests and an in-browser demo. Nothing you paste into a demo leaves your browser.

### Credit reporting files

| Tool | What it does | Demo |
|---|---|---|
| [`metro2-lint`](tools/metro2-lint) | Checks a lender's monthly Metro 2 file for mistakes before it goes to the credit bureaus. | [Try it](tools/metro2-lint/demo/) |
| [`cpeg-lint`](tools/cpeg-lint) | Checks business credit files in Experian's commercial (CPEG) layout. | [Try it](tools/cpeg-lint/demo/) |
| [`reject-decoder`](tools/reject-decoder) | Explains in plain words why a bureau rejected records in a file. | [Try it](tools/reject-decoder/demo/) |
| [`furnishing-diff`](tools/furnishing-diff) | Compares this month's file with last month's and flags changes that shouldn't happen. | [Try it](tools/furnishing-diff/demo/) |
| [`furnisher-readiness`](tools/furnisher-readiness) | Checks whether a company is ready to start reporting to the bureaus. | [Try it](tools/furnisher-readiness/demo/) |
| [`credit-codes`](tools/credit-codes) | Plain-word lookup for Metro 2 codes: status, special comments, ECOA and more. | [Try it](tools/credit-codes/demo/) |

### Disputes and deadlines

| Tool | What it does | Demo |
|---|---|---|
| [`eoscar-sandbox`](tools/eoscar-sandbox) | Practice answering a credit dispute the way it works in e-OSCAR. | [Try it](tools/eoscar-sandbox/demo/) |
| [`fcra-clock`](tools/fcra-clock) | Tracks FCRA deadlines, like the 30-day window to finish a dispute. | [Try it](tools/fcra-clock/demo/) |
| [`dofd-timeline`](tools/dofd-timeline) | Works out the date of first delinquency and when a late mark must come off. | [Try it](tools/dofd-timeline/demo/) |

### Lending decisions and fair lending

| Tool | What it does | Demo |
|---|---|---|
| [`adverse-action-mapper`](tools/adverse-action-mapper) | Turns the reasons behind a declined application into the reasons the denial notice must give. | [Try it](tools/adverse-action-mapper/demo/) |
| [`fairlens`](tools/fairlens) | Checks lending decisions for unfair outcomes between groups. | [Try it](tools/fairlens/demo/) |
| [`enforcement-atlas`](tools/enforcement-atlas) | Index of government actions against companies for credit reporting and lending violations. | [Try it](tools/enforcement-atlas/demo/) |

### Data for builders

| Tool | What it does | Demo |
|---|---|---|
| [`credit-report-parser`](tools/credit-report-parser) | Reads a credit report and turns it into clean data. | [Try it](tools/credit-report-parser/demo/) |
| [`cashflow-features`](tools/cashflow-features) | Turns bank transactions into the numbers lenders use for cash-flow underwriting. | [Try it](tools/cashflow-features/demo/) |
| [`shared-credit-ledger`](tools/shared-credit-ledger) | Tracks shared credit lines with more than one borrower and how each person gets reported. | [Try it](tools/shared-credit-ledger/demo/) |
| [`credit-fixtures`](tools/credit-fixtures) | Realistic synthetic sample credit files and reports for testing. | [Try it](tools/credit-fixtures/demo/) |

## Quick start

Requires Node.js 20 or later. No dependencies to install.

```bash
git clone https://github.com/banroxart/banrox-open.git
cd banrox-open
npm test                                  # run every tool's tests
node tools/metro2-lint/bin/cli.js file.txt   # run one tool
```

To try the demos locally, serve the repo root (for example `npx serve .`) and open `/tools/<name>/demo/`. The same pages run on GitHub Pages.

## Using the data

All sample data in this repo is synthetic. It uses fake names and SSNs in the 666 range, which are never issued. Don't commit real consumer data to issues or pull requests.

## Disclaimer

These are educational and engineering tools, not legal advice. Banrox is not a consumer reporting agency, and these tools are not affiliated with or endorsed by the CDIA, e-OSCAR, Equifax, Experian, TransUnion or any regulator. Check results against the current Credit Reporting Resource Guide and your own counsel.

## License

[Apache-2.0](LICENSE) © 2026 Banrox Inc. Contributions are welcome: see [CONTRIBUTING.md](CONTRIBUTING.md).
