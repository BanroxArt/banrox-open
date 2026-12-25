# credit-report-parser

**What it is for:** getting the contents of a consumer credit report into a form software can use, for dispute tools, underwriting reviews or credit coaching, without retyping it.

**What it does:** reads the **text** of a credit report and returns structured JSON: personal information, tradelines, hard and soft inquiries, public records and a summary. Anything it cannot read is listed, not dropped. It can also pull text out of simple PDFs with no dependencies.

Demo: [`demo/index.html`](demo/index.html) (serve the repo root locally, then open `/tools/credit-report-parser/demo/`). It accepts pasted text, a .txt file, or a .pdf file.

## Install

Plain Node 20 or later, no dependencies. Workspace package `@banrox/credit-report-parser`, command `credit-report-parser`.

## Usage

```sh
node tools/credit-report-parser/bin/cli.js report.txt
node tools/credit-report-parser/bin/cli.js report.pdf --json
cat report.txt | node tools/credit-report-parser/bin/cli.js - --json
```

```js
import { parseReport, extractPdfText, parseDate, parseMoney } from '@banrox/credit-report-parser';

const text = await extractPdfText(pdfBytes); // Uint8Array; optional
const r = parseReport(text);
r.personal;      // { names, ssnLast4, dob, addresses, employers, phones }
r.tradelines;    // [{ creditor, accountNumber, accountType, status, balance, creditLimit, highCredit, monthlyPayment,
                 //    pastDue, dateOpened, dateReported, dateClosed, lastPayment, dofd, responsibility, remarks,
                 //    negative, open, extra }]
r.inquiries;     // [{ creditor, date }]
r.softInquiries;
r.publicRecords; // [{ type, court, dateFiled, dateResolved, status, amount, reference }]
r.summary;       // counts, total balance, total past due, revolving utilization
r.unparsed;      // lines it could not place
r.warnings;
```

## What it reads

- **Sections** by heading, case-insensitive: Personal Information / Personal Profile / Identification; Accounts / Tradelines / Credit Accounts / Potentially Negative Items / Accounts in Good Standing / Collections; Inquiries / Requests for Your Credit History; Soft or Promotional Inquiries; Public Records. Summary, statement and rights sections are skipped.
- **Fields** as `Label: value` lines, or `Label` and value separated by two or more spaces, with common label variations (for example `Acct #`, `Pay Status`, `High Balance`, `Opened`, `First Delinquency`). Unknown labels go in `extra`.
- **Accounts** start at a creditor-name line, or after a blank line.
- **Inquiries** either one per line (`CREDITOR   10/14/2026`) or as `Creditor:` / `Date:` blocks.
- **Amounts** like `$1,234.50` become numbers. **Dates** in MM/DD/YYYY, MM/DD/YY, MM/YYYY, YYYY-MM-DD, `Jan 2024` and `January 5, 2024` become ISO (`YYYY-MM-DD`, or `YYYY-MM` when only a month is given).
- **SSN**: only the last four digits are kept (`XXX-XX-1234`). The full number never appears in the output.
- **Negative** is set when the status, remarks or payment history mention lateness, charge-off, collection, repossession, foreclosure or bankruptcy, or when an amount is past due.

## PDF support

`extractPdfText` is a best-effort reader using the platform's `DecompressionStream` (Node 18+, current browsers). It handles uncompressed and Flate-compressed content streams with standard font encodings, and `Tj`, `TJ`, `'`, `"` text operators.

It does **not** handle: embedded subset fonts with custom encodings (Identity-H / CID fonts, which many generated reports use), scanned images (no OCR), encrypted PDFs, or filters other than Flate. When it fails or returns nothing useful, open the PDF, select all, copy, and paste the text instead. The demo says this when it happens.

## Limits

- Layouts that put several accounts side by side in a table, or that split one field across lines, are not supported.
- Real bureau layouts change. Test against your own samples and check `unparsed` and `warnings`.
- Payment history grids are kept as text if labeled, not decoded month by month.
- The revolving utilization figure only counts open accounts whose type or creditor name suggests a card or credit line and that list a credit limit.

## Disclaimer

Educational tool, not legal advice. Banrox is not a consumer reporting agency. Credit reports contain sensitive personal data; the tool runs locally and sends nothing anywhere, but handle the files with care. Apache-2.0.
