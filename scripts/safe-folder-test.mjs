// v1.10.90 - the data folders: which folders Windows (or the system) can empty
// (src/utils/safeFolder.js), the folder window commands and what they print
// (src/utils/pickFolder.js), and the one-company folder name. Pure functions,
// no server. Run: node --test scripts/safe-folder-test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { unsafeReason, UNSAFE_TEXT } from '../src/utils/safeFolder.js';
import { folderPickerCommands, pickedFolder, PICK_TITLE } from '../src/utils/pickFolder.js';
import { companySafeName, companyFileName } from '../src/utils/companyBackup.js';

const WIN = {
  platform: 'win32',
  tmpdir: 'C:\\Users\\Asha\\AppData\\Local\\Temp',
  env: { TEMP: 'C:\\Users\\Asha\\AppData\\Local\\Temp', TMP: 'C:\\Users\\Asha\\AppData\\Local\\Temp', LOCALAPPDATA: 'C:\\Users\\Asha\\AppData\\Local', SystemRoot: 'C:\\Windows' },
};
const LINUX = { platform: 'linux', tmpdir: '/tmp', env: {} };
const MAC = { platform: 'darwin', tmpdir: '/var/folders/x1/abc/T', env: { TMPDIR: '/var/folders/x1/abc/T/' } };

test('Windows: normal folders are fine', () => {
  for (const f of ['C:\\Users\\Asha\\Documents\\Free GST Billing', 'D:\\Backups', 'E:\\', 'C:\\Users\\Asha\\Desktop\\Free-GST-Billing\\_system', '\\\\nas\\share\\books', 'C:\\Users\\Asha\\AppData\\Local\\Programs\\Free GST Billing']) {
    assert.equal(unsafeReason(f, WIN), '', f);
  }
});

test('Windows: Temp folders, any case or slash', () => {
  assert.equal(unsafeReason('C:\\Users\\Asha\\AppData\\Local\\Temp\\Free-GST-Billing\\_system', WIN), 'temp');
  assert.equal(unsafeReason('c:/users/asha/appdata/local/temp/x', WIN), 'temp');
  assert.equal(unsafeReason('C:\\Windows\\Temp\\books', WIN), 'temp');
  // TEMP written the 8.3 way still has AppData\Local\Temp in a long path.
  assert.equal(unsafeReason('C:\\Users\\Asha\\AppData\\Local\\Temp', { ...WIN, tmpdir: 'C:\\Users\\ASHA~1\\AppData\\Local\\Temp' }), 'temp');
  // A folder whose name only starts like Temp is not inside it.
  assert.equal(unsafeReason('C:\\Users\\Asha\\AppData\\Local\\Temperature', WIN), '');
});

test('Windows: a ZIP opened without extracting', () => {
  assert.equal(unsafeReason('C:\\Users\\Asha\\AppData\\Local\\Temp\\Temp1_Free-GST-Billing.zip\\Free-GST-Billing\\_system', WIN), 'zip');
  assert.equal(unsafeReason('C:\\Users\\Asha\\AppData\\Local\\Temp\\Rar$EXa12345.6789\\Free-GST-Billing', WIN), 'zip');
  assert.equal(unsafeReason('C:\\Users\\Asha\\AppData\\Local\\Temp\\7zO1A2B3C4D\\Free-GST-Billing', WIN), 'zip');
  assert.equal(unsafeReason('C:\\Users\\Asha\\AppData\\Local\\Temp\\wz1a2b\\Free-GST-Billing', WIN), 'zip');
  assert.equal(unsafeReason('D:\\Downloads\\Free-GST-Billing.zip\\Free-GST-Billing', WIN), 'zip');
});

test('Windows: Recycle Bin and browser cache', () => {
  assert.equal(unsafeReason('C:\\$Recycle.Bin\\S-1-5-21\\books', WIN), 'recycle');
  assert.equal(unsafeReason('C:\\Users\\Asha\\AppData\\Local\\Microsoft\\Windows\\INetCache\\IE\\x', WIN), 'cache');
  assert.equal(unsafeReason('C:\\Users\\Asha\\AppData\\Local\\Microsoft\\Windows\\Temporary Internet Files\\x', WIN), 'cache');
});

test('Linux and macOS temporary folders', () => {
  assert.equal(unsafeReason('/tmp/books', LINUX), 'temp');
  assert.equal(unsafeReason('/var/tmp/books', LINUX), 'temp');
  assert.equal(unsafeReason('/dev/shm/books', LINUX), 'temp');
  assert.equal(unsafeReason('/home/asha/free-gst-billing', LINUX), '');
  assert.equal(unsafeReason('/home/asha/.local/share/Trash/files/books', LINUX), 'recycle');
  assert.equal(unsafeReason('/tmpfiles/books', LINUX), '');
  assert.equal(unsafeReason('/private/var/folders/x1/abc/T/books', MAC), 'temp');
  assert.equal(unsafeReason('/var/folders/x1/abc/T/AppTranslocation/x', MAC), 'temp');
  assert.equal(unsafeReason('/Users/asha/Documents/Free GST Billing', MAC), '');
});

test('empty is not a reason; every reason has a sentence', () => {
  assert.equal(unsafeReason('', WIN), '');
  assert.equal(unsafeReason('   ', LINUX), '');
  for (const r of ['zip', 'recycle', 'cache', 'temp']) assert.ok(UNSAFE_TEXT[r], r);
});

test('folder window commands', () => {
  const [win] = folderPickerCommands('win32');
  assert.equal(win.cmd, 'powershell.exe');
  assert.ok(win.args.includes('-STA'));
  const script = win.args.at(-1);
  assert.match(script, /FolderBrowserDialog/);
  assert.match(script, /TopMost = \$true/);
  assert.match(script, /ShowDialog\(\$owner\)/);
  assert.ok(/^[\x20-\x7e]*$/.test(script), 'the Windows script is ASCII-only');
  assert.ok(!script.includes('FGSB_PICK_START"'), 'the start folder comes from the environment');
  const [mac] = folderPickerCommands('darwin');
  assert.equal(mac.cmd, 'osascript');
  assert.ok(mac.args[1].includes(PICK_TITLE));
  const linux = folderPickerCommands('linux', '/home/asha');
  assert.deepEqual(linux.map((c) => c.cmd), ['zenity', 'kdialog']);
  assert.ok(linux[1].args.includes('/home/asha'));
});

test('what the folder window printed', () => {
  assert.equal(pickedFolder(''), '');
  assert.equal(pickedFolder('\r\n'), '');
  assert.equal(pickedFolder('D:\\Backups\r\n'), 'D:\\Backups');
  assert.equal(pickedFolder('\uFEFFD:\\Backups'), 'D:\\Backups');
  assert.equal(pickedFolder('E:\\'), 'E:\\');
  assert.equal(pickedFolder('/Users/asha/Backups/\n'), '/Users/asha/Backups');
  assert.equal(pickedFolder('/'), '/');
  assert.equal(pickedFolder('C:\\Users\\Āsha\\दस्तावेज़'), 'C:\\Users\\Āsha\\दस्तावेज़');
});

test('the company folder and file names', () => {
  assert.equal(companySafeName('DiceCodes'), 'DiceCodes');
  assert.equal(companySafeName('Dice: Codes / Pvt'), 'Dice Codes Pvt');
  assert.equal(companySafeName('DiceCodes Pvt. Ltd.'), 'DiceCodes Pvt. Ltd');
  assert.equal(companySafeName('..'), 'Company');
  assert.equal(companySafeName(''), 'Company');
  assert.equal(companyFileName('DiceCodes', '2026-12-26'), 'DiceCodes backup 2026-12-26.json');
});
