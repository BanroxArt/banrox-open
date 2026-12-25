import { test } from 'node:test';
import assert from 'node:assert/strict';
import { deflateSync } from 'node:zlib';
import { parseReport, parseDate, parseMoney, extractPdfText } from '../src/index.js';
// Synthetic reports from the sibling fixtures package (relative import keeps this tool dependency-free).
import { generateReport, formatReportText } from '../../credit-fixtures/src/index.js';

test('round-trips fixture reports', () => {
  for (const seed of [1, 2, 3, 12, 40]) {
    const rep = generateReport({ seed });
    const r = parseReport(formatReportText(rep));
    assert.equal(r.reportDate, rep.reportDate);
    assert.equal(r.personal.names[0], rep.consumer.name);
    assert.equal(r.personal.dob, rep.consumer.dob);
    assert.equal(r.tradelines.length, rep.tradelines.length);
    rep.tradelines.forEach((t, i) => {
      const p = r.tradelines[i];
      assert.equal(p.creditor, t.creditor);
      assert.equal(p.accountNumber, t.accountNumber);
      assert.equal(p.balance, t.balance);
      assert.equal(p.dateOpened, t.dateOpened);
      assert.equal(p.pastDue, t.pastDue);
    });
    assert.deepEqual(r.inquiries, rep.inquiries);
    assert.equal(r.publicRecords.length, rep.publicRecords.length);
    assert.deepEqual(r.unparsed, []);
  }
});

test('never returns a full SSN', () => {
  const r = parseReport('PERSONAL INFORMATION\nName: Wren Ashgrove\nSSN: 666-12-3456\n');
  assert.equal(r.personal.ssnLast4, 'XXX-XX-3456');
  assert.ok(!JSON.stringify(r).includes('666-12'));
});

const SAMPLE = `Report generated: Dec 3, 2026

Personal Profile
Name: ZINNIA Q FAIRBAIRN
Also Known As: ZINNIA FAIRBAIRN-OKAFOR
Year of Birth: 1984
Address: 77 Saltmarsh St, Calder Bay, FL 33000
Previous Address: 12 Old Mill Way, Pine Hollow, OR 97000
Favorite Color: teal

Potentially Negative Items
QUILLMERE CARD SERVICES
Acct #: ****4411
Type: Revolving credit card
Pay Status: Charged Off
Balance:   $2,310
Credit Limit: $2,500
Opened: 03/2019
Reported: 11/2026
First Delinquency: 04/12/2025
Comments: Account closed by credit grantor
TARNWELL AUTO FINANCE
Account Number: 99881
Status: 60 days past due
Balance: $8,402.17
Past Due: $612
Opened: January 5, 2023
Monthly Payment: 306

Accounts in Good Standing
VELLICHOR LENDING
Account Number: 55-120
Status: Pays as agreed
Balance: $0
Date Opened: 2020-07-01
Date Closed: 2024-07-01

Public Records
Bankruptcy Chapter 13
Court: Bankruptcy Court, Sample District of FL
Date Filed: 06/02/2021
Status: Dismissed
Liability: $14,000

Requests for Your Credit History
FENWICK HOLLOW BANK            10/14/2026
MOSSGIEL RETAIL CARD, 02/01/2026

Soft Inquiries
Company: Ostrava Pines Credit Union
Date: 09/09/2026
`;

test('reads a different layout with label synonyms', () => {
  const r = parseReport(SAMPLE);
  assert.equal(r.reportDate, '2026-12-03');
  assert.deepEqual(r.personal.names, ['ZINNIA Q FAIRBAIRN', 'ZINNIA FAIRBAIRN-OKAFOR']);
  assert.equal(r.personal.dob, '1984');
  assert.equal(r.personal.addresses[1].current, false);
  assert.equal(r.tradelines.length, 3);
  const [card, auto, loan] = r.tradelines;
  assert.equal(card.creditor, 'QUILLMERE CARD SERVICES');
  assert.equal(card.accountNumber, '****4411');
  assert.equal(card.dateOpened, '2019-03');
  assert.equal(card.dofd, '2025-04-12');
  assert.equal(card.negative, true);
  assert.equal(card.open, false);
  assert.equal(auto.balance, 8402.17);
  assert.equal(auto.dateOpened, '2023-01-05');
  assert.equal(auto.monthlyPayment, 306);
  assert.equal(auto.negative, true);
  assert.equal(loan.negative, false);
  assert.equal(loan.open, false);
  assert.equal(r.publicRecords[0].amount, 14000);
  assert.equal(r.publicRecords[0].dateFiled, '2021-06-02');
  assert.deepEqual(r.inquiries, [{ creditor: 'FENWICK HOLLOW BANK', date: '2026-10-14' }, { creditor: 'MOSSGIEL RETAIL CARD', date: '2026-02-01' }]);
  assert.deepEqual(r.softInquiries, [{ creditor: 'Ostrava Pines Credit Union', date: '2026-09-09' }]);
  assert.deepEqual(r.unparsed, [{ section: 'personal', line: 'Favorite Color: teal' }]);
  assert.equal(r.summary.negative, 2);
  assert.equal(r.summary.totalPastDue, 612);
});

test('date and money helpers', () => {
  assert.equal(parseDate('02/29/2024'), '2024-02-29');
  assert.equal(parseDate('02/30/2024'), null);
  assert.equal(parseDate('Sept 2025'), '2025-09');
  assert.equal(parseDate('1/5/26'), '2026-01-05');
  assert.equal(parseDate('soon'), null);
  assert.equal(parseMoney('$1,234.50'), 1234.5);
  assert.equal(parseMoney('None'), null);
});

test('empty or unrelated text gives a warning, not a crash', () => {
  for (const t of ['', null, 'hello world\nnothing here']) {
    const r = parseReport(t);
    assert.equal(r.tradelines.length, 0);
    assert.equal(r.warnings.length, 1);
  }
});

function pdf(content, compress) {
  const body = compress ? deflateSync(Buffer.from(content, 'latin1')) : Buffer.from(content, 'latin1');
  const dict = `<< /Length ${body.length}${compress ? ' /Filter /FlateDecode' : ''} >>`;
  return new Uint8Array(Buffer.concat([Buffer.from(`%PDF-1.4\n1 0 obj\n${dict}\nstream\n`, 'latin1'), body, Buffer.from('\nendstream\nendobj\n%%EOF\n', 'latin1')]));
}
const CONTENT = 'BT /F1 10 Tf 72 720 Td (ACCOUNTS) Tj 0 -14 Td (Fenwick Hollow Bank) Tj 0 -14 Td [(Balance: ) -50 (\\$1,200)] TJ T* (Status: Current) Tj ET';

test('extracts text from simple PDFs, compressed or not', async () => {
  for (const c of [false, true]) {
    const text = await extractPdfText(pdf(CONTENT, c));
    assert.equal(text, 'ACCOUNTS\nFenwick Hollow Bank\nBalance: $1,200\nStatus: Current');
    const r = parseReport(text);
    assert.equal(r.tradelines[0].balance, 1200);
  }
});

test('rejects non-PDF and encrypted input', async () => {
  await assert.rejects(extractPdfText(new TextEncoder().encode('hello')), /Not a PDF/);
  await assert.rejects(extractPdfText(new TextEncoder().encode('%PDF-1.4\n/Encrypt 5 0 R')), /encrypted/);
});
