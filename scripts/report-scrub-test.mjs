// node --test scripts/report-scrub-test.mjs
// v1.10.90 (support) - "Report a problem": nothing personal may reach the
// public GitHub issue (src/utils/reportScrub.js).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { scrubText, scrubLines, makeScrubber, reportText, reportIssueUrl, computerOption, windowsName, MAX_REPORT_URL } from '../src/utils/reportScrub.js';

const PC = {
  paths: [
    ['C:\\Users\\Ramesh Kumar', '<user>'],
    ['C:\\Users\\Ramesh Kumar\\Documents\\Sharma Traders Books', '<books>'],
    ['C:\\Users\\Ramesh Kumar\\AppData\\Local\\Programs\\Free GST Billing', '<app>'],
  ],
  words: [['DESKTOP-7QX2LMN', '<pc>'], ['rameshk', '<user>']],
};
const scrub = makeScrubber(PC);

test('a line full of this PC leaves nothing of it', () => {
  const s = scrub('rameshk on DESKTOP-7QX2LMN: C:\\Users\\Ramesh Kumar\\Documents\\Sharma Traders Books\\data and C:/Users/Ramesh Kumar/Desktop');
  assert.ok(!/Ramesh|Sharma|DESKTOP-7QX2LMN|rameshk/i.test(s), s);
});

test('the books folder becomes <books>, even inside the home folder', () => {
  const s = scrub('ENOENT: open C:\\Users\\Ramesh Kumar\\Documents\\Sharma Traders Books\\data\\bills.json');
  assert.equal(s, 'ENOENT: open <books>\\data\\bills.json');
});

test('folders match whatever the case and slashes', () => {
  assert.equal(scrub('c:/users/ramesh kumar/documents/sharma traders books/data/x.json'), '<books>/data/x.json');
  assert.equal(scrub('C:\\\\Users\\\\Ramesh Kumar\\\\Desktop'), '<user>\\\\Desktop');
  assert.equal(scrub('file:///C:/Users/Ramesh Kumar/AppData/Local/Programs/Free GST Billing/server.js:10:5'), 'file:///<app>/server.js:10:5');
});

test('the home folder becomes <user>', () => {
  assert.equal(scrub('saved to C:\\Users\\Ramesh Kumar\\Downloads\\a.pdf'), 'saved to <user>\\Downloads\\a.pdf');
});

test('a trailing slash in the folder given still matches', () => {
  assert.equal(scrubText('D:\\Books\\data\\x.json', { paths: [['D:\\Books\\', '<books>']] }), '<books>\\data\\x.json');
});

test('other drive and network paths keep only the file name', () => {
  assert.equal(scrub("open 'D:\\Sharma Traders\\2026\\bills.json'"), "open '<folder>\\bills.json'");
  assert.equal(scrub('E:/Backups/Gupta & Sons/backup.zip failed'), '<folder>\\backup.zip failed');
  assert.equal(scrub('\\\\OFFICE-NAS\\accounts\\Verma\\books.json'), '<folder>\\books.json');
  // URL-encoded user names are caught by the drive-path rule.
  const enc = scrubText('at file:///C:/Users/Ram%20Kumar/x/server.js:1:2');
  assert.ok(!/Ram/.test(enc), enc);
});

test('a bare drive and web addresses are left alone', () => {
  assert.equal(scrub('free space on C:\\ is low'), 'free space on C:\\ is low');
  assert.equal(scrub('GET http://127.0.0.1:47372/api/bills -> 500'), 'GET http://127.0.0.1:47372/api/bills -> 500');
  assert.equal(scrub('see https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues'), 'see https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues');
  assert.equal(scrub('Request: GET /api/report-details'), 'Request: GET /api/report-details');
});

test('Unix home folders become <user> even without being given', () => {
  assert.equal(scrubText('/home/priya/Free-GST-Billing/_system/server.js'), '/home/[user]/Free-GST-Billing/_system/server.js');
  assert.equal(scrubText('/Users/anil/Library/x', { paths: [['/Users/anil', '<user>']] }), '<user>/Library/x');
});

test('the computer name and Windows user name go, as whole words only', () => {
  assert.equal(scrub('Free GST Billing on DESKTOP-7QX2LMN'), 'Free GST Billing on <pc>');
  assert.equal(scrub('desktop-7qx2lmn.local'), '<pc>.local');
  assert.equal(scrub('user rameshk started it'), 'user <user> started it');
  assert.equal(scrub('rameshkumar is not the name'), 'rameshkumar is not the name');
});

test('too-short names and folders are ignored (they would eat ordinary text)', () => {
  assert.equal(scrubText('a pc ok', { words: [['pc', '<pc>']] }), 'a pc ok');
  assert.equal(scrubText('C:\\x', { paths: [['C:\\', '<books>']] }), 'C:\\x');
});

test('GSTIN, PAN, IFSC, email, UPI id and phone numbers go', () => {
  const s = scrub('GSTIN 27AAPFU0939F1ZV PAN AAPFU0939F IFSC HDFC0001234 mail ram@shop.in upi ram@okhdfc phone +91 98765 43210 or 9876543210');
  for (const bad of ['27AAPFU0939F1ZV', 'AAPFU0939F', 'HDFC0001234', 'ram@shop.in', 'ram@okhdfc', '98765 43210', '9876543210']) assert.ok(!s.includes(bad), `${bad} left in: ${s}`);
  for (const tag of ['[gstin]', '[pan]', '[ifsc]', '[email]', '[upi-id]', '[phone]']) assert.ok(s.includes(tag), `${tag} missing: ${s}`);
});

test('bank account numbers go, written together or in groups', () => {
  assert.equal(scrub('account 50100234567891'), 'account [number]');
  assert.equal(scrub('account 1234 5678 9012 3456'), 'account [number]');
  assert.equal(scrub('aadhaar 1234-5678-9012'), 'aadhaar [number]');
});

test('versions, dates, times, ports and small amounts stay readable', () => {
  const line = '[2026-12-22T10:15:30.123Z] v1.10.90 port 47372 total 4500.50 Windows 11 (10.0.26100) 1366x768';
  assert.equal(scrub(line), line);
});

test('a stack frame column is not taken for an account number', () => {
  assert.equal(scrub('at index-Bx9.js:9:158939'), 'at index-Bx9.js:9:158939');
});

test('scrubLines works line by line and keeps the line breaks', () => {
  const s = scrubLines('one C:\\Users\\Ramesh Kumar\\a\r\ntwo 9876543210\nthree', PC);
  assert.equal(s, 'one <user>\\a\ntwo [phone]\nthree');
});

test('empty and odd input does not throw', () => {
  assert.equal(scrubText(''), '');
  assert.equal(scrubText(null), '');
  assert.equal(scrubText(undefined), '');
  assert.equal(scrubText(12345), '12345');
  assert.equal(makeScrubber({ paths: [[null, '<x>'], ['C:\\abc', '']], words: [[42, '<x>']] })('C:\\abc\\d'), '<folder>\\d');
});

test('regex characters in a folder name are taken literally', () => {
  assert.equal(scrubText('D:\\A+B (2026) [x]\\f.json', { paths: [['D:\\A+B (2026) [x]', '<books>']] }), '<books>\\f.json');
});

test('reportText puts everything in and scrubs every line', () => {
  const text = reportText({
    what: 'Saving an invoice for Sharma Traders, GSTIN 27AAPFU0939F1ZV, failed',
    server: {
      version: '1.10.90', installType: 'Windows Setup', os: 'Windows 11 (10.0.26100), x64',
      errors: ['[x] ENOENT D:\\Sharma Traders\\data\\bills.json'], startupProblem: ['Free GST Billing could not start: crash'], startupErrors: [],
    },
    client: { browser: 'Edge 131 on Windows', screen: '1366x768' },
    problems: [{ time: 't1', view: 'invoices', kind: 'api', api: { method: 'POST', path: '/api/bills', status: 500 }, message: 'call 9876543210' }],
  });
  assert.match(text, /^What happened:\n/);
  assert.match(text, /App version: 1\.10\.90/);
  assert.match(text, /Install type: Windows Setup/);
  assert.match(text, /Computer: Windows 11/);
  assert.match(text, /Browser: Edge 131/);
  assert.match(text, /Screen: 1366x768/);
  assert.match(text, /Problem log \(last 1\):\nt1 \| invoices \| api \| POST \/api\/bills -> 500 \| call \[phone\]/);
  assert.match(text, /errors\.log \(last 1 lines\):\n\[x\] ENOENT <folder>\\bills\.json/);
  assert.match(text, /startup-problem\.txt:\nFree GST Billing could not start/);
  assert.ok(!/startup-errors\.log/.test(text), 'an empty section is left out');
  assert.ok(text.includes('[gstin]'));
  // A client name typed in the box is the user's own words: shown so they can take it out.
  assert.ok(!/27AAPFU0939F1ZV|9876543210/.test(text));
  assert.ok(!/\n{3,}/.test(text));
});

test('reportText with nothing still gives a readable report', () => {
  const text = reportText();
  assert.match(text, /\(not filled in\)/);
  assert.match(text, /App version: unknown/);
});

test('reportIssueUrl fills the bug form and keeps under the limit', () => {
  const { url, pasteDetails } = reportIssueUrl({ title: 'It broke', version: '1.10.90', computer: 'Windows 11', what: 'x', details: 'What happened:\nx' });
  assert.equal(pasteDetails, false);
  const u = new URL(url);
  assert.equal(u.origin + u.pathname, 'https://github.com/IamRamgarhia/Free-GST-Billing-Software/issues/new');
  assert.equal(u.searchParams.get('template'), 'bug_report.yml');
  assert.equal(u.searchParams.get('title'), '[Problem] It broke');
  assert.equal(u.searchParams.get('version'), '1.10.90');
  assert.equal(u.searchParams.get('system'), 'Windows 11');
  assert.equal(u.searchParams.get('what'), '```\nWhat happened:\nx\n```');
});

test('a ``` typed in the box cannot end the code block', () => {
  const { url } = reportIssueUrl({ title: 't', details: 'a ``` b' });
  assert.equal(new URL(url).searchParams.get('what'), "```\na ''' b\n```");
});

test('no computer: the system field is left for the user', () => {
  const { url } = reportIssueUrl({ title: 't', details: 'd' });
  assert.equal(new URL(url).searchParams.has('system'), false);
});

test('details too long for a link go on the clipboard, the link says to paste them', () => {
  const details = 'x'.repeat(MAX_REPORT_URL);
  const { url, pasteDetails } = reportIssueUrl({ title: 't', version: '1', what: 'It broke when saving', details });
  assert.equal(pasteDetails, true);
  assert.ok(url.length <= MAX_REPORT_URL, `${url.length}`);
  assert.match(new URL(url).searchParams.get('what'), /^It broke when saving\n\n\(The details are on the clipboard: paste them here\.\)$/);
  // Even a huge "what happened" fits.
  assert.ok(reportIssueUrl({ title: 't', what: 'y'.repeat(9000), details }).url.length <= MAX_REPORT_URL);
});

test('the title is one line of at most 80 characters', () => {
  const { url } = reportIssueUrl({ title: `a\nb ${'c'.repeat(200)}`, details: 'd' });
  const t = new URL(url).searchParams.get('title');
  assert.ok(!t.includes('\n'));
  assert.equal(t.length, '[Problem] '.length + 80);
});

test('computerOption gives only options the bug form has', () => {
  assert.equal(computerOption({ platform: 'win32', osName: 'Windows 11 (10.0.26100)' }), 'Windows 11');
  assert.equal(computerOption({ platform: 'win32', osName: 'Windows 10 (10.0.19045)' }), 'Windows 10');
  assert.equal(computerOption({ platform: 'win32', osName: 'Windows (older)' }), 'Windows (older)');
  assert.equal(computerOption({ platform: 'darwin' }), 'Mac');
  assert.equal(computerOption({ platform: 'linux' }), 'Linux');
  assert.equal(computerOption({ platform: 'win32', phone: true }), 'Phone or tablet (browser)');
  assert.equal(computerOption({}), '');
});

test('windowsName tells 11 from 10 by the build number', () => {
  assert.equal(windowsName('10.0.26100'), 'Windows 11');
  assert.equal(windowsName('10.0.22000'), 'Windows 11');
  assert.equal(windowsName('10.0.19045'), 'Windows 10');
  assert.equal(windowsName('6.3.9600'), 'Windows (older)');
  assert.equal(windowsName(''), 'Windows');
});
