// v1.10.90 - PDF copies in Saved Invoices (by company, year and month) and the
// one-company backup files in year and month folders. Pure parts, plus the
// folder scan on scratch folders in the system temp folder. No server.
//
// Run: `node --test scripts/pdf-copies-test.mjs`
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { yearMonthFolders, datedFiles, backupsToDelete } from '../src/utils/backupKeep.js';
import { pdfCopyWhere, pdfCopyQuery, copyFolderText } from '../src/utils/pdfCopies.js';
import { companyFileName } from '../src/utils/companyBackup.js';

const BILL = {
  invoiceNumber: 'INV-0042', invoiceType: 'tax-invoice', invoiceDate: '2026-12-26', status: 'unpaid',
  data: { profile: { businessName: 'DiceCodes', gstin: '29ABCDE1234F1ZW' }, client: { name: 'Ravi Traders' } },
};

test('year and month folders from a date', () => {
  assert.deepEqual(yearMonthFolders('2026-12-26'), ['2026', '12 December']);
  assert.deepEqual(yearMonthFolders('2027-01-03T10:00:00Z'), ['2027', '01 January']);
  const now = new Date(2026, 4, 9);
  assert.deepEqual(yearMonthFolders('', now), ['2026', '05 May'], 'no date: this month');
  assert.deepEqual(yearMonthFolders('2026-13-01', now), ['2026', '05 May'], 'not a month: this month');
});

test('a bill\'s copy goes in <company>/<YYYY>/<MM Month> under the name it downloads with', () => {
  assert.deepEqual(pdfCopyWhere(BILL), { company: 'DiceCodes', year: '2026', month: '12 December' });
  const q = new URLSearchParams(pdfCopyQuery(BILL));
  assert.equal(q.get('name'), 'INV-0042.pdf');
  assert.equal(q.get('company'), 'DiceCodes');
  assert.equal(`${q.get('year')}/${q.get('month')}`, '2026/12 December');
  // A slash in the number never makes a folder; the type is not added twice.
  assert.equal(new URLSearchParams(pdfCopyQuery({ ...BILL, invoiceNumber: 'INV/26-27/7' })).get('name'), 'INV-26-27-7.pdf');
  // The date inside the bill's data, the GSTIN when there is no name.
  const bare = { invoiceNumber: 'CN-1', invoiceType: 'credit-note', data: { profile: { gstin: '27ZZZZZ9999Z1Z5' }, details: { invoiceDate: '2026-11-02' } } };
  assert.deepEqual(pdfCopyWhere(bare), { company: '27ZZZZZ9999Z1Z5', year: '2026', month: '11 November' });
  assert.equal(pdfCopyWhere({}).company, 'Company');
});

test('the folder shown after the first copy', () => {
  assert.equal(copyFolderText('Saved Invoices/DiceCodes/2026/12 December/INV-0042.pdf'), 'Saved Invoices\\DiceCodes\\2026\\12 December');
  assert.equal(copyFolderText('Saved Invoices/DiceCodes/2026/12 December/INV-0042.pdf', false), 'Saved Invoices/DiceCodes/2026/12 December');
});

test('company backup files are found loose and in year and month folders, and the keep rule sees them all', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fgsb-pdf-copies-test-'));
  try {
    const head = 'DiceCodes backup ';
    const put = (date, nested) => {
      const folder = nested ? path.join(dir, ...yearMonthFolders(date)) : dir;
      fs.mkdirSync(folder, { recursive: true });
      fs.writeFileSync(path.join(folder, companyFileName('DiceCodes', date)), '{}');
    };
    // Loose files written before the year folders, then nested ones.
    const loose = ['2025-10-31', '2025-11-30', '2026-12-01', '2026-12-02'];
    const days = [];
    for (let d = 3; d <= 26; d++) days.push(`2026-12-${String(d).padStart(2, '0')}`);
    loose.forEach((d) => put(d, false));
    days.forEach((d) => put(d, true));
    put('2026-12-02', true); // the same day loose and nested
    fs.writeFileSync(path.join(dir, 'Other backup 2026-12-05.json'), '{}');
    fs.mkdirSync(path.join(dir, '2026', 'notes'), { recursive: true });
    fs.writeFileSync(path.join(dir, '2026', 'notes', `${head}2026-12-07.json`), '{}');

    const files = await datedFiles(dir, head, fs.promises.readdir, path.join);
    assert.equal(files.size, loose.length + days.length);
    assert.equal(files.get('2026-12-02').length, 2, 'both copies of a day');
    assert.equal(path.dirname(files.get('2025-10-31')[0]), dir, 'a loose one');
    assert.ok(files.get('2026-12-26')[0].endsWith(path.join('2026', '12 December', 'DiceCodes backup 2026-12-26.json')));
    assert.equal([...files.keys()].sort().pop(), '2026-12-26', 'the last backup date');

    const gone = backupsToDelete([...files.keys()]);
    assert.ok(gone.includes('2026-12-02') && gone.includes('2026-12-12'), 'older days of this month go');
    assert.ok(!gone.includes('2025-10-31') && !gone.includes('2025-11-30'), 'a month\'s last one stays, loose too');
    assert.ok(!gone.includes('2026-12-13') && !gone.includes('2026-12-26'), 'the last 14 days stay');
    assert.deepEqual(await datedFiles(path.join(dir, 'missing'), head, fs.promises.readdir, path.join), new Map());
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
