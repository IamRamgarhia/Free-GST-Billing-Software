import express from 'express';
import { installPriceUpdates } from './src/utils/productUpdates.js';
import { planSeparation, waitsForSeparation } from './src/utils/separateBooks.js';
import { planOwnSeries } from './src/utils/autoSeries.js';
// v1.10.0 — `cors` package no longer imported. The CORS-lockdown
// middleware below is intentionally custom + strict (localhost only)
// where `cors()` echoed `*` for every origin.
import fs from 'fs';
import crypto from 'crypto';
import path from 'path';
import { fileURLToPath } from 'url';
// v1.10.31 — Data-F3.1: share computeInvoiceTotals with the client so
// server-generated recurring invoices honour UTGST, cess, RCM, TDS/TCS,
// discount modes (percent / unit / with-tax), tax-inclusive back-calc,
// invoice-level discount, and round-off. Previously the recurring auto-fire
// re-implemented totals inline and silently reintroduced every bug the
// v1.10.1 extraction fixed. Same source of truth now.
// v1.10.83 - same redaction as the browser's Problem log, for errors.log lines.
import { redact, tidyErrorLog } from './src/utils/errorReport.js';
import { validateCashEntry, cleanCashEntry } from './src/utils/cashBook.js';
import { validateTransfer, cleanTransfer } from './src/utils/transfers.js';
import { validateStaff, cleanStaff, validateAttendance, cleanAttendance } from './src/utils/staffSalary.js';
import { validateJob, cleanJob, validateMaterial, cleanMaterial } from './src/utils/jobWork.js';
import { validatePurchasePayments, validateSupplierOpening } from './src/utils/purchasePayments.js';
import { templateTotals, templateItems, GST_SPLIT_EXACT, clientYearToDate, nextCounterValue, startFor, numberSeriesFor, counterKeyFor, formatDocNumber, businessKeyOf, copyOfBusiness, getFinancialYearLabel, INVOICE_TYPES, withNewActSections, paymentStatusFor, amountDue, belongsToProfile, wasFormerly, appliedStock, stockDelta, stockEffect, getRecordSeller } from './src/utils.js';
import { resolveAppHome, HOME_ENV } from './src/utils/appHome.js';
import { makeDir, makeDirAsync } from './src/utils/makeDir.js';
import { lockProblem, bookedOn, isLockDate } from './src/utils/periodLock.js';
import { LOCK_NAME, acquireLock, writeLock, releaseLock, portIdentity } from './src/utils/serverLock.js';
import { SETUP_NAME, allowedDownloadUrl, checkSetupBytes, setupAssetFrom } from './src/utils/setupDownload.js';
import { updateHintFor, updateDownloadUrlFor, updateStepFromLine, backupStepFromLine, isOwnBackupZip } from './src/utils/installKind.js';
import { STANDARD_TERMS } from './src/utils/termsDefaults.js';
import { PDF_CLIP_MAX, sanitizePdfName, isPdfBytes, cleanShareTmp, clipboardCommand } from './src/utils/pdfClipboard.js';
import { tidyLeftovers } from './src/utils/leftovers.js';
import { checkUpdateFile, updateFileKind, EXE_HEAD_BYTES, UPDATE_FILE_MAX } from './src/utils/updateFile.js';
import { makeScrubber, windowsName } from './src/utils/reportScrub.js';
import { confirmText, confirmCommands, saidYes } from './src/utils/confirmDialog.js';
// v1.10.85 - phone / tablet access on the same Wi-Fi (off by default).
import https from 'https';
import http from 'http';
import {
  DEFAULT_PHONE_PORT, DEVICE_COOKIE, createPhoneGate, createPairing, createTryLimiter, hashToken, newToken, readCookie,
  deviceCookie, cleanDeviceName, deviceLabel, lanAddresses, isPrivateIp, isLoopbackIp, shortFingerprint, hostAllowed,
  guidePortFor,
} from './src/utils/phoneAccess.js';
import { makeSelfSignedCert, certStillGood } from './src/utils/selfSignedCert.js';
import { backupsToDelete, yearMonthFolders, datedFiles } from './src/utils/backupKeep.js';
import { PICTURE_DIRS, PICTURE_NAME, PICTURE_TYPE, pullPictures, pictureShelf, movePicturesOut } from './src/utils/pictureStore.js';
import { pairPageHtml, pairPageCsp, guidePageHtml, guidePageCsp } from './src/utils/pairPage.js';
// v1.10.90 - the data folders: temporary folders, Browse, a backup folder per company.
import { unsafeReason, UNSAFE_TEXT } from './src/utils/safeFolder.js';
import { folderPickerCommands, pickedFolder } from './src/utils/pickFolder.js';
import { pickCompany, companyFileName, companySafeName } from './src/utils/companyBackup.js';
// v1.10.90 (#288) - Staff logins: what each staff member's ticks allow.
import { can, canAny, changeNeeds, mayChange, billEdited, receiptEdited, staffPaidFields, mayWritePref, productEdited, makeStockAllowance, stockFigureAllowed, clientBalanceEdited, keepBalances, sameDetails, cleanTicks, cleanStaffName, NO_ACCESS } from './src/utils/staffAccess.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
// v1.10.84 - data/, Saved Invoices/ and Trash/ live in APP_HOME: the folder
// the Windows Setup wrote into home.txt, else this folder (the ZIP layout).
let APP_HOME;
try {
  APP_HOME = resolveAppHome(__dirname);
} catch (err) {
  console.error(`\n  ${err.message}\n`);
  process.exit(1);
}
const DATA_DIR = path.join(APP_HOME, 'data');
// v1.10.84 - a copy installed by the Windows Setup (installer/free-gst-billing.iss
// writes this file) updates with the new Setup, never with update-windows.ps1.
// In the Setup's test mode the file also names the test folder.
const INSTALLED_FILE = path.join(__dirname, 'installed.txt');
const INSTALLED = fs.existsSync(INSTALLED_FILE);
const INSTALL_TEST_ROOT = INSTALLED
  ? ((/^testroot=(.+)$/m.exec(fs.readFileSync(INSTALLED_FILE, 'utf8').replace(/^\uFEFF/, '')) || [])[1] || '').trim()
  : '';

// v1.10.83 - started by Control Panel -> Restart: wait (up to 15 s) for the
// old copy to exit so this one gets its port (and, v1.10.84, its lock).
const afterPid = Number(process.argv[process.argv.indexOf('--after-pid') + 1]) || 0;
if (process.argv.includes('--after-pid') && afterPid) {
  for (let i = 0; i < 60; i++) {
    try { process.kill(afterPid, 0); } catch { break; }
    await new Promise(r => setTimeout(r, 250));
  }
}

// v1.10.84 - one server per books folder (see src/utils/serverLock.js). Taken
// before anything else runs, so a second server never writes a single file.
const LOCK_FILE = path.join(DATA_DIR, LOCK_NAME);
// Random per run: /api/version answers with it, so a lock is "running" only
// when THIS server answers on its port, not anything else that happens to.
const LOCK_ID = crypto.randomUUID();
const LOCK_HOST = os.hostname();
try { makeDir(DATA_DIR); } catch { /* reported below */ }
{
  const lock = await acquireLock(LOCK_FILE, { pid: process.pid, host: LOCK_HOST, id: LOCK_ID, identify: portIdentity });
  if (!lock.ok) {
    if (lock.reason === 'other-host') {
      console.log(`\n  These books are open in Free GST Billing on another computer (${lock.held.host}).`);
      console.log(`  Close the app there first. If it is not running there, delete ${LOCK_FILE} and open the app again.\n`);
      process.exit(1);
    }
    console.log(`\n  Free GST Billing is already running for these books${lock.held?.port ? ` at http://localhost:${lock.held.port}` : ''} (process ${lock.held?.pid}).`);
    console.log('  Not starting a second copy: two copies would overwrite each other\'s changes.\n');
    process.exit(0);
  }
  process.on('exit', () => releaseLock(LOCK_FILE, LOCK_ID));
}

// Port choice — we deliberately default to a high, unusual number rather than
// the conventional 3001. The 3000-range is heavily used by every other Node /
// Vite / React / Express app, dev servers, Grafana, etc., which means every
// other install would land on 3002 / 3003 / etc. and the user would be left
// guessing which URL is "theirs". 47371 is in IANA's unassigned range
// (between registered 1024-49151 and dynamic 49152-65535) and isn't claimed
// by any common software we could find. The persisted `data/port.txt` always
// wins over this default — so a single user who genuinely needs 47371 for
// something else can edit that file and we'll respect it forever.
const DEFAULT_PORT = 47371;
const PORT_FILE = path.join(DATA_DIR, 'port.txt');

// Read the persisted port (if any) — written once on first successful start
// and every time we get bumped off our preferred port by EADDRINUSE.
const persistedPort = (() => {
  try {
    if (!fs.existsSync(PORT_FILE)) return null;
    const n = parseInt(fs.readFileSync(PORT_FILE, 'utf-8').trim(), 10);
    return (isFinite(n) && n >= 1024 && n <= 65535) ? n : null;
  } catch { return null; }
})();
const STARTING_PORT = persistedPort || DEFAULT_PORT;
const MAX_PORT_SCAN = 50; // 47371 → 47420 is enough headroom for any conceivable collision

const app = express();
const PHONE_HEADLESS = process.env.FGSB_PHONE_ACCESS === '1';

// v1.10.85 - the first check of every request. On the 127.0.0.1 listener it
// changes nothing; on the phone listener (HTTPS, only while "Use on phone or
// tablet" is on) a request passes only from the local network, naming this
// PC, from the app's own page, with a paired device's cookie
// (src/utils/phoneAccess.js). Its state lives in PHONE ACCESS below.
app.use(createPhoneGate({
  isOn: () => !!phone.server,
  deviceFor: (token) => deviceForToken(token),
  names: () => phoneHostNames(),
  headless: PHONE_HEADLESS,
}));

// v1.10.0 — CORS lockdown. Previously `app.use(cors())` echoed
// Access-Control-Allow-Origin: *, which meant any site the user visited
// could `fetch('http://localhost:47371/api/bills')` and read/wipe all
// data. This is a local desktop-style app: legitimate callers either
// have no Origin header (same-page fetch from our own served HTML,
// browsers' XHR to localhost from about:blank tools, curl) or an
// Origin pointing at http://localhost:<port>. Everything else is
// rejected. The Vite dev server proxies /api → us so its origin is
// also localhost.
// v1.10.84 (security review) - DNS rebinding guard. A web page can re-point
// its own domain to 127.0.0.1; the browser then sends its requests here as
// "same origin" with no Origin header, so the check below lets them through.
// They still carry Host: evil.example, so only the app's own names are
// answered. (Phone access, when it comes, checks its own listener's Host.)
const LOCAL_HOST_RE = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;
app.use((req, res, next) => {
  // The phone listener checked its own Host and Origin in the gate above.
  if (req.socket.encrypted || LOCAL_HOST_RE.test(String(req.headers.host || ''))) return next();
  return res.status(403).json({ error: 'This app only answers http://localhost' });
});

app.use((req, res, next) => {
  if (req.socket.encrypted) return next(); // same-origin only, checked in the gate
  const origin = req.headers.origin;
  const allow =
    !origin ||
    /^https?:\/\/localhost(:\d+)?$/i.test(origin) ||
    /^https?:\/\/127\.0\.0\.1(:\d+)?$/i.test(origin) ||
    /^https?:\/\/\[::1\](:\d+)?$/i.test(origin);
  if (!allow) {
    return res.status(403).json({ error: 'Cross-origin request refused' });
  }
  if (origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  }
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});

// v1.10.0 — Body size lowered from 50mb → 5mb. Legit invoice payloads
// are single-digit kilobytes; a full import archive with 5000 bills fits
// comfortably in 2-3mb. 50mb + wildcard CORS previously meant any site
// could OOM the Node process with a nested-JSON payload.
// v1.10.77 - except /api/local-prefs, which parses its own body (below).
const LOCAL_PREFS_ROUTE = '/api/local-prefs';
// A full backup is bigger: every invoice keeps a copy of the business
// profile, logo and signature images included, so a few hundred invoices
// with a logo passed 5mb and Restore failed with "Request body too large".
const IMPORT_ROUTE = '/api/import';
const jsonBody = express.json({ limit: '5mb' });
const importBody = express.json({ limit: '500mb' });
app.use((req, res, next) => {
  if (req.path === LOCAL_PREFS_ROUTE) return next();
  return (req.path === IMPORT_ROUTE ? importBody : jsonBody)(req, res, next);
});

// v1.10.90 (#288) - a phone paired or signed in with a staff member's PIN may
// change only what their ticks allow (src/utils/staffAccess.js, the same list
// the app uses). The PC's own requests are not looked at here: on the PC the
// app keeps staff to their work (the docs say it cannot stop someone at the PC
// who opens the books folder). req.staff is set for the routes that also look
// at what is sent (bills, products, business details).
const staffRefuse = (res, error = NO_ACCESS) => res.status(403).json({ error, code: 'staff-no-access' });
app.use((req, res, next) => {
  const staff = staffOf(req);
  if (!staff) return next();
  req.staff = staff;
  const needs = changeNeeds(req.method, req.path);
  if (!needs || needs.check) return next();
  return mayChange(staff, req.method, req.path) ? next() : staffRefuse(res);
});

// Ensure data directory and sub-directories exist
const DIRS = ['bills', 'clients', 'templates', 'products', 'expenses', 'recurring', 'receipts', 'profiles', 'purchases', 'productions', 'purchase-orders', 'cash-book', 'debit-notes', 'bank-statements', 'stock-adjustments', 'suppliers', 'transfers', 'staff', 'attendance', 'job-work', 'client-material'];
// v1.10.83 - a data folder the app may not write to (inside Program Files, a
// read-only drive, antivirus "controlled folder access") or a full disk used
// to crash here with a raw stack trace the launcher never showed. Say it in
// words, then stop: nothing can be saved, so starting would only lose work.
try {
  for (const dir of DIRS) {
    const dirPath = path.join(DATA_DIR, dir);
    if (!fs.existsSync(dirPath)) makeDir(dirPath);
  }
} catch (err) {
  const why = err.code === 'ENOSPC' ? 'The disk is full. Free some space and open the app again.'
    : (err.code === 'EACCES' || err.code === 'EPERM') ? 'The app is not allowed to write to its data folder. Move the app folder to Documents (not Program Files), or allow it in your antivirus.'
      : `The data folder could not be created (${err.code || err.message}).`;
  console.error(`\n  Free GST Billing cannot start: ${why}\n  Data folder: ${DATA_DIR}\n  Help: https://dicecodes.com/free-gst-software-documentation/troubleshooting.html#${err.code === 'ENOSPC' ? 'disk-full' : 'no-permission'}\n`);
  try { fs.appendFileSync(path.join(DATA_DIR, 'errors.log'), `[${new Date().toISOString()}] [startup] ${why} ${err.code || ''}\n`, 'utf-8'); } catch { /* the folder is the problem */ }
  process.exit(1);
}

// Helper: safe filename from ID (replace slashes, etc.)
function safeFileName(id) {
  return String(id).replace(/[/\\:*?"<>|]/g, '_');
}

// v1.10.0 — Path-traversal-safe user-string → single path segment.
// Strips path separators, drive letters, and every `..` occurrence
// (including URL-encoded variants after decode). Used for the
// save-pdf / trash-pdf endpoints that construct paths from query
// params. Never returns an empty string; falls back to a sentinel so
// callers can trust the return value for `path.join`.
function safePathSegment(input, fallback = 'Untitled') {
  if (input === undefined || input === null) return fallback;
  let s;
  try { s = decodeURIComponent(String(input)); } catch { s = String(input); }
  // eslint-disable-next-line no-control-regex -- stripping control characters is the point
  s = s.replace(/[<>:"/\\|?*\x00-\x1f]/g, '-');    // reserved/control chars
  s = s.replace(/\.{2,}/g, '-');                    // squash .. and ...
  s = s.replace(/^[.\s]+|[.\s]+$/g, '');            // trim leading/trailing . and space (Windows reserves)
  s = s.slice(0, 120);                              // cap length
  return s || fallback;
}

// v1.10.0 — Enforce that `resolved` lives strictly inside `root`.
// Returns true if inside, false otherwise. Callers should reject on
// false and log server-side.
function isPathInside(resolved, root) {
  // Windows paths are case-insensitive: C:\...\DATA is the data folder too.
  const fold = (s) => (process.platform === 'win32' ? s.toLowerCase() : s);
  const r = fold(path.resolve(root));
  const p = fold(path.resolve(resolved));
  return p === r || p.startsWith(r + path.sep);
}

// v1.10.0 — Generic error response helper. Never returns raw Node
// error messages to the client (they leak absolute filesystem paths,
// EACCES/EPERM strings that hint at server structure). Server-side
// logs the full detail; client sees a stable code + generic phrase.
function errRes(res, status, code, err) {
  // v1.10.83 - a full disk or a refused write is something the user can fix,
  // so it gets its own wording (the Problem log links it to the fix).
  if (code === 'server-error' && err) {
    if (err.code === 'ENOSPC') code = 'disk-full';
    else if (err.code === 'EACCES' || err.code === 'EPERM') code = 'no-permission';
  }
  // v1.10.90 - only real faults go in errors.log: a 404 (a missing file) or a
  // bad request is an answer, not a problem, and filled 85% of the log with
  // 10-line stacks. One line each: the message and the app's own stack lines.
  if (err && (status >= 500 || status === 413)) {
    try {
      rotateErrorsIfLarge();
      const ts = new Date().toISOString();
      const msg = err && err.stack ? err.stack : String(err);
      fs.appendFileSync(ERRORS_LOG, `${tidyErrorLog(`[${ts}] [api:${code}] ${msg}`, { max: 1 })[0] || `[${ts}] [api:${code}]`}\n`, 'utf-8');
    } catch { /* ignore log failures */ }
  }
  const MESSAGES = {
    'bad-request': 'Invalid request',
    'not-found': 'Not found',
    'conflict': 'Conflict with existing resource',
    'server-error': 'Internal server error',
    'forbidden': 'Refused',
    'invalid-path': 'Invalid path',
    'payload-too-large': 'Request body too large',
    'disk-full': 'The disk is full: free some space and try again',
    'no-permission': 'The app is not allowed to write to its data folder',
  };
  // v1.10.90 - what broke, in one short line (no file paths, nothing private),
  // so the error the screen shows and the user copies into a report says it.
  // A file error says only its code (its message holds the path, which can
  // hold a client's name); a JSON error only that (it quotes the file's text).
  const detail = code !== 'server-error' || !err ? undefined
    : err.code && typeof err.code === 'string' ? `${err.name || 'Error'}: ${err.code}`
      : err.name === 'SyntaxError' ? 'SyntaxError: a saved file is not valid JSON'
        : redact(`${err.name || 'Error'}: ${String(err.message || err).split('\n')[0]}`)
          .replace(/(["'`]).*?\1/g, '[..]')
          .replace(/[A-Za-z]:\\.*|\/\S*\/.*/g, '[path]').slice(0, 200);
  return res.status(status).json({ error: MESSAGES[code] || code, code, ...(detail ? { detail } : {}) });
}

// v1.10.0 — Atomic file write. Writes to `<file>.tmp` then renames
// over the target so a mid-write crash / power loss cannot leave a
// truncated file on disk. Critical for META_PATH which stores the
// invoice counter — a truncated meta.json read back as `{}` reissues
// invoice numbers from zero.
function writeFileAtomic(filePath, contents) {
  const tmp = filePath + '.tmp';
  fs.writeFileSync(tmp, contents, 'utf-8');
  fs.renameSync(tmp, filePath);
}

// Errors log path — declared here so errRes() can find it. The actual
// file is created lazily; ERRORS_LOG constant below still points here.
const ERRORS_LOG = path.join(DATA_DIR, 'errors.log');

// In-memory cache for directory reads — invalidated on write/delete.
// v1.10.6 — audit L12: added a 5s TTL. Users are documented as being
// able to hand-edit JSON files in data/*; prior code never noticed
// external edits until a POST/DELETE happened to invalidate. Now: any
// cached entry older than 5 seconds is treated as stale and re-read.
// v1.10.91 (#332) - "stuck at starting screen": every list older than 5 s was
// read again file by file, with the server answering nobody meanwhile (5,000
// invoices: about 6 s on a fast PC, each time the bell or a screen asked).
// Now a big list (over 300 files) stays while its folder is unchanged (the
// folder's own time: the app saves by writing a new file and renaming it), for
// 60 s at most so a file edited by hand still shows up; a small one is read
// again after 5 s as before. The app's own saves clear it at once.
const dirCache = {};
const dirGen = {}; // bumped by every clear: a read begun before it is not kept
const DIR_CACHE_TTL_MS = 5000;
const DIR_CACHE_MAX_MS = 60000;
const BIG_LIST = 300;
function invalidateCache(dir) { delete dirCache[dir]; dirGen[dir] = (dirGen[dir] || 0) + 1; }
const dirStamp = (dirPath) => { try { return fs.statSync(dirPath).mtimeMs; } catch { return -1; } };

// One saved record from its text, or null (named once in errors.log).
function recordFrom(dir, f, text) {
  try {
    // A file saved by Notepad / PowerShell 5.1 starts with a byte-order
    // mark, which JSON.parse refuses: it is not damage, so read past it.
    const v = JSON.parse(text.replace(/^\uFEFF/, ''));
    // v1.10.83 - "null", a number or a list is as damaged as a broken file:
    // the screens expect an object and crashed on anything else.
    if (v && typeof v === 'object' && !Array.isArray(v)) return v;
  } catch { /* reported below */ }
  reportDamagedFile(dir, f);
  return null;
}

// Helper: read all JSON files from a directory (cached, see above)
function readAllFromDir(dir) {
  const entry = dirCache[dir];
  const dirPath = path.join(DATA_DIR, dir);
  if (entry) {
    const age = Date.now() - entry.at;
    if (age < DIR_CACHE_TTL_MS || (entry.value.length > BIG_LIST && age < DIR_CACHE_MAX_MS && dirStamp(dirPath) === entry.stamp)) return entry.value;
  }
  if (!fs.existsSync(dirPath)) return [];
  const stamp = dirStamp(dirPath); // before reading: a change meanwhile reads again
  const results = fs.readdirSync(dirPath)
    .filter(f => f.endsWith('.json'))
    .map(f => {
      let text;
      try { text = fs.readFileSync(path.join(dirPath, f), 'utf-8'); } catch { text = ''; }
      return recordFrom(dir, f, text);
    })
    .filter(Boolean);
  dirCache[dir] = { at: Date.now(), stamp, value: results };
  return results;
}

// v1.10.91 (#332) - right after start, the big lists are read in the
// background, many files at a time, without stopping the server answering,
// so the first screen finds them ready. A list asked for meanwhile waits for
// its read instead of starting a second one that would stop the server.
const warming = {}; // folder -> its read in progress (one at a time per folder)
const warmDir = (dir) => (warming[dir] ||= readDirAhead(dir).catch((err) => console.warn(`[start] could not read ${dir} ahead:`, err.message))
  .finally(() => { delete warming[dir]; }));
async function readDirAhead(dir) {
  const dirPath = path.join(DATA_DIR, dir);
  const gen = dirGen[dir] || 0;
  const stamp = dirStamp(dirPath);
  const at = Date.now();
  let names;
  try { names = (await fs.promises.readdir(dirPath)).filter(f => f.endsWith('.json')); } catch { return; }
  const out = new Array(names.length).fill(null);
  let next = 0;
  await Promise.all(Array.from({ length: 16 }, async () => {
    while (next < names.length) {
      const k = next++;
      let text;
      try { text = await fs.promises.readFile(path.join(dirPath, names[k]), 'utf-8'); } catch { continue; } // gone meanwhile
      out[k] = recordFrom(dir, names[k], text);
    }
  }));
  if ((dirGen[dir] || 0) === gen && !dirCache[dir]) dirCache[dir] = { at, stamp, value: out.filter(Boolean) };
}
async function warmLists() {
  for (const dir of ['bills', 'products', 'clients', 'receipts', 'purchases', 'expenses']) await warmDir(dir);
}

// v1.10.83 - one damaged file (power cut mid-save, a disk error, a hand
// edit) is skipped so everything else still loads - it always was - but now
// it is named once in errors.log, which the in-app Problem log shows with the
// fix "restore it from a backup". Once per file per run, not every 5s read.
const reportedDamaged = new Set();
function reportDamagedFile(dir, file) {
  const key = `${dir}/${file}`;
  if (reportedDamaged.has(key)) return;
  reportedDamaged.add(key);
  const msg = `Skipped damaged file data/${key} (not valid JSON) - restore it from a backup`;
  console.warn(`  ${msg}`);
  logFatal(msg, 'data');
}

// Helper: read a single JSON file
function readJSON(filePath, fallback = null) {
  try {
    // A byte-order mark (Notepad, PowerShell 5.1) is read past, as readAllFromDir does.
    if (fs.existsSync(filePath)) return JSON.parse(fs.readFileSync(filePath, 'utf-8').replace(/^\uFEFF/, ''));
  } catch { /* ignore */ }
  return fallback;
}

// Helper: write JSON file (with cache invalidation). v1.10.0 — writes
// atomically via temp+rename so a crash mid-write can't leave a
// truncated meta.json that resets the invoice counter.
// ERR-122 - a saved record keeps its pictures (logo, signature, stamp) in
// data/pictures, once each, and holds only their address.
const pictures = pictureShelf(DATA_DIR);
// Books saved before v1.10.90 (or a backup restored from then): their pictures
// are moved out once, file by file. The lists that carry pictures wait for it;
// everything else answers at once.
let picturesMoved = Promise.resolve();
// v1.10.91 (#332) - the look through every saved record ran at EVERY start
// (and the invoice list waited for it), though new records never hold a
// picture (writeJSON takes them out). Once a folder has been looked through,
// this file says so; a restore looks again.
const PICTURES_DONE = '.pictures-moved';
const picturesDone = (root) => fs.existsSync(path.join(root, PICTURES_DONE));
const markPicturesDone = (root) => { try { fs.writeFileSync(path.join(root, PICTURES_DONE), new Date().toISOString()); } catch { /* looked through again next start */ } };
function movePicturesNow({ always = true } = {}) {
  if (!always && picturesDone(DATA_DIR)) return picturesMoved;
  picturesMoved = picturesMoved.then(() => movePicturesOut(DATA_DIR, (m) => console.warn(`[pictures] ${m}`)))
    .then((n) => {
      markPicturesDone(DATA_DIR);
      if (!n) return; // nothing rewritten: the lists read meanwhile are still right
      console.log(`[pictures] ${n} saved records now keep their pictures once, in data/pictures`);
      for (const dir of DIRS) invalidateCache(dir);
    })
    .catch((err) => { console.warn('[pictures] could not move the pictures:', err.message); for (const dir of DIRS) invalidateCache(dir); });
  return picturesMoved;
}
movePicturesNow({ always: false });
app.use(async (req, res, next) => {
  if (/^\/api\/(bills|recurring|trash|export)/i.test(req.path)) await picturesMoved;
  next();
});
// v1.10.90 (#326) - while the books are being separated per business (once,
// at start, and after a business is added, books imported or a backup
// restored: separateBooksNow below), the lists it changes wait for it.
let booksSeparated = Promise.resolve();
// v1.10.91 (#332) - a list being read ahead at start: wait for that read.
app.use(async (req, res, next) => {
  const m = req.method === 'GET' && /^\/api\/([a-z-]+)/i.exec(req.path);
  if (m && warming[m[1]]) await warming[m[1]];
  next();
});
app.use(async (req, res, next) => {
  if (waitsForSeparation(req.method, req.path)) await booksSeparated; // review: no change slips in mid-run
  if (req.method === 'POST' && /^\/api\/(profiles|import|backups\/[^/]+\/restore)$/i.test(req.path)) {
    res.on('finish', () => { if (res.statusCode < 300) separateBooksNow(req.path); });
  }
  next();
});
function writeJSON(filePath, data) {
  const parentDir = path.basename(path.dirname(filePath));
  const inBooks = path.resolve(filePath, '..', '..') === path.resolve(DATA_DIR);
  const record = inBooks && PICTURE_DIRS.has(parentDir) ? pullPictures(data, pictures.save) : data;
  writeFileAtomic(filePath, JSON.stringify(record, null, 2));
  // Invalidate cache for the parent directory
  if (DIRS.includes(parentDir)) invalidateCache(parentDir);
}

// Helper: delete file (with cache invalidation)
function deleteFile(filePath) {
  if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
  const parentDir = path.basename(path.dirname(filePath));
  if (DIRS.includes(parentDir)) invalidateCache(parentDir);
}

// Recover interrupted product batches and install the save guard before any
// business routes. A failed rollback must prevent subsequent writes everywhere.
// v1.10.86 (review of PR #215) - whatever goes wrong here, the app still starts;
// only "Import product updates" is then unavailable.
try {
  // v1.10.90 - only the open business's products (ownsRecord, below).
  installPriceUpdates(app, { DATA_DIR, writeJSON, invalidateCache, owns: (p) => ownsRecord(p) });
} catch (err) {
  console.warn(`[product updates] not available: ${err.message}`);
  app.post('/api/products/price-update', (req, res) => res.status(503).json({ error: `Import product updates is not available: ${err.message}` }));
}

// ========================
// CLOSE THE BOOKS + EDIT HISTORY (v1.10.85)
// ========================
// Settings -> Data -> Close the books: nothing dated on or before that day may
// be added, changed in a way that moves the accounts or the GST returns, or
// deleted (src/utils/periodLock.js decides what counts; payments, prints and
// notes stay allowed). Checked here, before every save and delete of a dated
// record, so no screen can get round it. Every save and delete that goes
// through is written to data/edit-history/<YYYY-MM>.jsonl: when, what, which
// number, its date and total before and after.
const PERIOD_LOCK_KEY = 'periodLock';
const HISTORY_DIR = path.join(DATA_DIR, 'edit-history');
// v1.10.90 (#297) - job work and client material: in the edit history (they move no accounts, so the lock lets them be).
const DATED_ROUTE = /^\/api\/(bills|expenses|receipts|purchases|debit-notes|cash-book|stock-adjustments|transfers|job-work|client-material)(?:\/([^/]+))?$/i;
const TRASH_RESTORE_ROUTE = /^\/api\/trash\/([^/]+)\/restore$/i;
// The path as Express matches it: any case, %-decoded, no doubled or trailing slash.
// Matched as Express matches its routes: on the path as sent, with only the
// id decoded (security review: decoding first made INV%2F2026-27%2F0001
// three parts, so these checks missed an invoice the route still reached).
const routePath = (req) => String(req.path || '').replace(/\/+/g, '/').replace(/(.)\/$/, '$1');
const idPart = (s) => { try { return decodeURIComponent(s); } catch { return ''; } };
// v1.10.90 (#326) - each business closes its own books: { upTo, by: { [key]:
// { upTo, at } } }. A lock from before (upTo alone) holds for every business
// until one sets its own (closing or opening), when the others keep it as theirs.
const recordBusinessKey = (r) => {
  const s = getRecordSeller(r);
  const key = businessKeyOf({ gstin: s.gstin, businessName: s.name });
  const companies = key ? allCompanies() : [];
  if (!key || companies.some((c) => businessKeyOf(c) === key)) return key;
  // v1.10.91 (#328) - made under a name or GSTIN its business had before.
  const owner = companies.find((c) => wasFormerly(r, c));
  return owner ? businessKeyOf(owner) : key;
};
// (security review) A record naming no saved business fails closed: the
// latest lock of any business, never none.
const lockedUpTo = (key = businessKeyOf(readJSON(PROFILE_PATH, null))) => {
  const v = readJSON(path.join(DATA_DIR, 'meta.json'), {})[PERIOD_LOCK_KEY];
  const by = v?.by && typeof v.by === 'object' ? v.by : {};
  const known = !key || !Object.keys(by).length || allCompanies().some((c) => businessKeyOf(c) === key);
  const own = !known ? [v?.upTo, ...Object.values(by).map((x) => x?.upTo)].filter(isLockDate).sort().pop()
    : key && Object.hasOwn(by, key) ? by[key]?.upTo : v?.upTo;
  return isLockDate(own) ? own : '';
};
// A business whose GSTIN or name is corrected keeps its closed books (only
// ever raises the new key's lock).
const carryLock = (fromKey, toKey) => {
  if (!fromKey || !toKey || fromKey === toKey) return;
  const meta = readJSON(META_PATH, {});
  const lock = meta[PERIOD_LOCK_KEY];
  const had = lock?.by && Object.hasOwn(lock.by, fromKey) ? lock.by[fromKey] : null;
  if (!isLockDate(had?.upTo) || (lock.by[toKey]?.upTo || '') >= had.upTo) return;
  writeJSON(META_PATH, { ...meta, [PERIOD_LOCK_KEY]: { ...lock, by: { ...lock.by, [toKey]: had } } });
};
// The later lock of the business(es) a save touches (a record moved from one
// business to another is checked against both); no business named: the open one.
// A new record lands in the open business whatever it names (security review).
const lockFor = (before, after) => {
  const keys = [...new Set([before, after].filter(Boolean).map(recordBusinessKey))];
  if (!before || !keys.length) keys.push('');
  return keys.map((k) => (k ? lockedUpTo(k) : lockedUpTo())).sort().pop() || '';
};
const recordTotal = (kind, r) => {
  if (!r) return null;
  if (kind === 'bills') return Number(r.totalAmount ?? r.data?.totals?.total) || 0;
  if (kind === 'purchases' || kind === 'debit-notes') return Number(r.total ?? r.totalAmount) || null;
  return Number(r.amount) || 0;
};
const recordNumber = (kind, r) => (r ? String(r.invoiceNumber || r.dnNumber || r.receiptNo || r.description || r.name || r.productName || r.challanNo || r.material || r.id || '').slice(0, 80) : '');
// The last 8 MB of a month's history at most (one entry is a few hundred bytes).
const HISTORY_TAIL = 8 * 1024 * 1024;
const readHistoryTail = (file) => {
  const size = fs.statSync(file).size;
  if (size <= HISTORY_TAIL) return fs.readFileSync(file, 'utf8');
  const fd = fs.openSync(file, 'r');
  try {
    const buf = Buffer.alloc(HISTORY_TAIL);
    fs.readSync(fd, buf, 0, HISTORY_TAIL, size - HISTORY_TAIL);
    return buf.toString('utf8').replace(/^[^\n]*\n/, ''); // drop the cut first line
  } finally { fs.closeSync(fd); }
};
const writeHistory = (entry) => {
  try {
    makeDir(HISTORY_DIR);
    fs.appendFileSync(path.join(HISTORY_DIR, `${entry.at.slice(0, 7)}.jsonl`), JSON.stringify(entry) + '\n');
  } catch (err) { console.warn('[history] could not write:', err.message); }
};
// v1.10.90 (#326, audit) - a save over, or a delete of, another business's
// record is refused (the lists show only the open business's: mineOnly).
const OWNED_ROUTE = /^\/api\/(bills|expenses|receipts|purchases|purchase-orders|debit-notes|recurring|productions|templates|cash-book|transfers|bank-statements|job-work|client-material|staff|attendance)(?:\/([^/]+))?$/i;
app.use((req, res, next) => {
  if ((req.method !== 'POST' && req.method !== 'DELETE') || !separateBooks()) return next();
  const open = openBusiness();
  // (security review) The Trash: only the open business's invoices.
  const t = /^\/api\/trash\/([^/]+)(?:\/restore)?$/i.exec(routePath(req));
  if (t) {
    const trashed = readJSON(path.join(BILL_TRASH_DIR, safeFileName(idPart(t[1])) + '.json'), null);
    return trashed && !belongsToProfile(trashed, open) ? notYours(res) : next();
  }
  const m = OWNED_ROUTE.exec(routePath(req));
  if (!m || (req.method === 'POST' && m[2])) return next();
  // A save naming another business is refused, new ones too (security review).
  if (req.method === 'POST' && req.body && typeof req.body === 'object' && (!belongsToProfile(req.body, open)
    || (hasOwner(req.body) && !belongsToProfile({ ownerGstin: req.body.ownerGstin, ownerName: req.body.ownerName }, open))
    || (m[1].toLowerCase() === 'recurring' && !templateIsMine(req.body, open)))) return notYours(res);
  // A new invoice whose number is taken gets the usual 409 (the app then
  // takes the next number), whichever business has it.
  if (req.method === 'POST' && m[1].toLowerCase() === 'bills' && !req.query.overwrite) return next();
  const id = req.method === 'DELETE' ? idPart(m[2]) : String(req.body?.id || '');
  const onFile = id ? readJSON(path.join(DATA_DIR, m[1].toLowerCase(), safeFileName(id) + '.json'), null) : null;
  if (onFile && !belongsToProfile(onFile, open)) return notYours(res);
  if (onFile && m[1].toLowerCase() === 'recurring' && !templateIsMine(onFile, open)) return notYours(res);
  return next();
});

app.use((req, res, next) => {
  if (req.method !== 'POST' && req.method !== 'DELETE') return next();
  const p = routePath(req);
  const restore = req.method === 'POST' && TRASH_RESTORE_ROUTE.exec(p);
  const m = restore ? ['', 'bills', restore[1]] : DATED_ROUTE.exec(p);
  if (!m) return next();
  const kind = m[1].toLowerCase();
  if (req.method === 'POST' && m[2] && !restore) return next(); // no such save route
  const id = req.method === 'DELETE' || restore ? idPart(m[2]) : String(req.body?.id || '');
  const dir = path.join(DATA_DIR, kind);
  const onFile = id ? readJSON(path.join(dir, safeFileName(id) + '.json'), null) : null;
  const before = restore ? null : onFile;
  const after = req.method === 'DELETE' ? null
    : restore ? readJSON(path.join(BILL_TRASH_DIR, safeFileName(id) + '.json'), null)
      : req.body;
  const upTo = lockFor(before, after);
  const problem = lockProblem(kind, before, after, upTo);
  // 423 Locked, never 409: a 409 means 'this number is taken' to the screens,
  // which then try the next number (a back-dated invoice burned 1000 numbers).
  if (problem) return res.status(423).json({ error: problem, code: 'period-locked', lockedUpTo: upTo });
  res.on('finish', () => {
    if (res.statusCode >= 400) return;
    writeHistory({
      at: new Date().toISOString(),
      kind,
      action: req.method === 'DELETE' ? 'deleted' : restore ? 'restored' : before ? 'changed' : 'added',
      id: String(id).slice(0, 120),
      number: recordNumber(kind, after || before),
      date: bookedOn(kind, after || before),
      business: recordBusinessKey(after || before) || businessKeyOf(readJSON(PROFILE_PATH, null)), // v1.10.90 (#326)
      ...(before ? { totalBefore: recordTotal(kind, before), dateBefore: bookedOn(kind, before) } : {}),
      ...(after ? { total: recordTotal(kind, after) } : {}),
      from: req.socket.encrypted ? 'phone' : 'pc',
    });
  });
  return next();
});

// The lock date ({ upTo: 'YYYY-MM-DD' } or { upTo: '' } to open the books).
app.get('/api/period-lock', (req, res) => res.json({ upTo: lockedUpTo() }));
app.post('/api/period-lock', (req, res) => {
  const upTo = String(req.body?.upTo ?? '');
  if (upTo && !isLockDate(upTo)) return errRes(res, 400, 'bad-request');
  // With the app's PIN on, closing or opening the books needs it.
  const appLock = currentLock();
  if (appLock && !checkPin(res, appLock, req.body?.pin)) return undefined;
  const meta = readJSON(path.join(DATA_DIR, 'meta.json'), {});
  const at = new Date().toISOString();
  const open = businessKeyOf(readJSON(PROFILE_PATH, null));
  const was = meta[PERIOD_LOCK_KEY] || {};
  if (!open || allCompanies().length < 2) {
    // (security review) Its own entry from when there were two counts first.
    const by = was.by && open ? { by: { ...was.by, [open]: { upTo, at } } } : {};
    if (upTo) meta[PERIOD_LOCK_KEY] = { ...was, upTo, at, ...by };
    else meta[PERIOD_LOCK_KEY] = { ...was, upTo: '', ...by };
  } else {
    // The others keep a lock from before as their own; then only `by` counts.
    const by = { ...(was.by || {}) };
    if (isLockDate(was.upTo)) for (const c of allCompanies()) { const k = businessKeyOf(c); if (k && !Object.hasOwn(by, k)) by[k] = { upTo: was.upTo, at: was.at || at }; }
    by[open] = { upTo, at };
    meta[PERIOD_LOCK_KEY] = { upTo: '', by };
  }
  if (!meta[PERIOD_LOCK_KEY].upTo && !Object.keys(meta[PERIOD_LOCK_KEY].by || {}).length) delete meta[PERIOD_LOCK_KEY];
  writeJSON(path.join(DATA_DIR, 'meta.json'), meta);
  writeHistory({ at: new Date().toISOString(), kind: 'books', action: upTo ? 'closed' : 'opened', id: '', number: '', date: upTo, business: open, from: req.socket.encrypted ? 'phone' : 'pc' });
  res.json({ ok: true, upTo });
});

// The latest edits, newest first (?limit=, at most 1000; this month and the
// months before until enough are found).
app.get('/api/edit-history', (req, res) => {
  const limit = Math.min(1000, Math.max(1, parseInt(req.query.limit, 10) || 200));
  // v1.10.90 (#326) - the open business's edits (and those from before, which name none).
  const open = separateBooks() ? businessKeyOf(openBusiness()) : '';
  const mine = (entry) => !open || !entry.business || entry.business === open;
  let files = [];
  try { files = fs.readdirSync(HISTORY_DIR).filter((f) => /^\d{4}-\d{2}\.jsonl$/.test(f)).sort().reverse(); } catch { /* none yet */ }
  const out = [];
  for (const f of files) {
    let lines = [];
    try { lines = readHistoryTail(path.join(HISTORY_DIR, f)).split('\n').filter(Boolean); } catch { continue; }
    for (let i = lines.length - 1; i >= 0 && out.length < limit; i--) {
      try { const entry = JSON.parse(lines[i]); if (mine(entry)) out.push(entry); } catch { /* a torn line */ }
    }
    if (out.length >= limit) break;
  }
  res.json(out);
});

// ========================
// BILLS
// ========================
// ERR-122 - sent one invoice at a time: a list in one string stops at about
// 500 MB, however few invoices make it up.
app.get('/api/bills', (req, res) => {
  const bills = mineOnly(readAllFromDir('bills'));
  bills.sort((a, b) => new Date(b.invoiceDate) - new Date(a.invoiceDate));
  res.type('application/json');
  res.write('[');
  bills.forEach((b, i) => res.write((i ? ',' : '') + JSON.stringify(b)));
  res.end(']');
});

app.get('/api/pictures/:name', (req, res) => {
  const name = String(req.params.name || '');
  if (!PICTURE_NAME.test(name)) return res.status(404).end();
  // Named by its contents, so it never changes. An SVG opened on its own must
  // not run anything on the app's address.
  // Kept for a year only when found: a missing one is asked for again.
  res.sendFile(path.join(pictures.dir, name), { headers: {
    'Content-Type': PICTURE_TYPE[name.split('.')[1]],
    'Cache-Control': 'private, max-age=31536000, immutable',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; sandbox",
    'X-Content-Type-Options': 'nosniff',
  } }, (err) => { if (err && !res.headersSent) res.status(404).set('Cache-Control', 'no-store').end(); });
});

// v1.10.90 (ERR-122) - older pictures too big for an invoice (a phone photo of
// a stamp): the browser makes a smaller copy of each (src/utils/slimPictures.js)
// and sends it back under the same name. The fix script sent to a user did the
// same; Node has no picture tools, the browser has.
app.get('/api/pictures-to-slim', async (req, res) => {
  await picturesMoved;
  res.set('Cache-Control', 'no-store').json({ names: pictures.big() });
});
app.post('/api/pictures/:name/slim', (req, res) => {
  const name = String(req.params.name || '');
  const m = /^data:image\/(png|jpeg);base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body?.dataUrl || ''));
  // v1.10.90 (#288, review) - only a picture on the list to make smaller.
  if (!PICTURE_NAME.test(name) || !m || (m[1] === 'jpeg' ? 'jpg' : m[1]) !== name.split('.')[1] || !pictures.big().includes(name)) {
    return errRes(res, 400, 'bad-picture', new Error('Not a smaller copy of this picture'));
  }
  try {
    res.json({ ok: true, slimmed: pictures.slim(name, Buffer.from(m[2], 'base64')) });
  } catch (err) { errRes(res, 400, 'bad-picture', err); }
});

// v1.10.91 (#366) - is this invoice number taken (saved, or in the Trash)?
// The number the editor offers skips taken ones: an invoice renumbered by hand
// (41 changed to 43) left 43 to be offered again, and the save then failed.
app.head('/api/bills/:id', (req, res) => {
  const fname = safeFileName(req.params.id) + '.json';
  const taken = ['bills', 'trash'].some((dir) => fs.existsSync(path.join(DATA_DIR, dir, fname)));
  res.status(taken ? 200 : 404).end();
});

app.post('/api/bills', (req, res) => {
  const bill = req.body;
  if (!bill || !bill.id) return res.status(400).json({ error: 'Bill must have an id' });
  const filePath = path.join(DATA_DIR, 'bills', safeFileName(bill.id) + '.json');

  // Dupe-check: the invoice-number field is free-text on the client, so a
  // typo (INV/2026/0007 typed again for a fresh bill) would silently
  // overwrite the previous saved bill. That's data loss. Require the
  // client to pass ?overwrite=1 to allow it — used for edits + auto-fire
  // re-processing. Otherwise refuse with 409 so the UI can prompt the user.
  const overwrite = req.query.overwrite === '1' || req.query.overwrite === 'true';
  if (!overwrite && fs.existsSync(filePath)) {
    return res.status(409).json({
      error: 'A bill with this invoice number already exists',
      invoiceNumber: bill.id,
    });
  }
  // v1.10.87 (#230) - createdAt (when the bill was first saved, printed by
  // Customize -> Date & time) never changes once saved, whoever saves the bill
  // again. A new bill without one gets now; a bill saved before v1.10.87 keeps
  // having none (its time is not known).
  const existed = fs.existsSync(filePath);
  const before = existed ? readJSON(filePath, null) : null;
  // v1.10.90 (#288) - a staff phone without Edit or cancel saved invoices may
  // record payments and print, but not change what a saved invoice says
  // (billEdited is an allow-list). Pictures compared as they are stored. A
  // saved copy that cannot be read is refused too (fail closed). The paid
  // amount and status kept are worked out here, not taken from the request.
  const limited = req.staff && existed && !can(req.staff, 'editBills');
  if (limited && (!before || billEdited(before, pullPictures(bill, () => {}), (p) => creditMovedTo(p, before, bill)))) {
    return staffRefuse(res, "Your login can't edit or cancel saved invoices.");
  }
  // v1.10.90 (security review) - a login that moves stock only by selling may
  // send the stock an invoice moves only as the app works it out from its lines
  // (stockEffect), none, what it already moved, or what its delete put back: the
  // product saves that follow are allowed by this figure (allowStock below).
  if (req.staff && !mayMoveStockFreely(req.staff) && !stockFigureOk(bill, before, req.staff)) {
    return staffRefuse(res, "Your login can't change how much stock an invoice moves.");
  }
  const sent = typeof bill.createdAt === 'string' && !isNaN(Date.parse(bill.createdAt)) ? bill.createdAt : undefined;
  const createdAt = before?.createdAt || (existed ? sent : sent || new Date().toISOString());
  const { madeBy: _sentBy, ...rest } = bill;
  const madeBy = madeByFor(req, before, bill);
  const paid = limited ? staffPaidFields(before, bill, paymentStatusFor) : {};
  writeJSON(filePath, { ...rest, ...paid, createdAt, ...(madeBy ? { madeBy } : {}) });
  allowStock(req.staff, stockDelta(appliedStock(before), appliedStock(readJSON(filePath, null))));
  res.json({ success: true });
});

// v1.10.31 — Data-F9.1: block deletion of a bill that's a client-credit
// SOURCE for another live bill. Deleting it would leave the target bill
// showing "paid" via credit-applied without a real source, breaking the
// dual-entry integrity guaranteed by v1.10.24. Client can force-delete
// by passing `?force=1` (they accept the ledger inconsistency).
function findCreditDependents(billId) {
  try {
    const billsDir = path.join(DATA_DIR, 'bills');
    const dependents = [];
    for (const f of fs.readdirSync(billsDir).filter(n => n.endsWith('.json'))) {
      let other;
      try { other = readJSON(path.join(billsDir, f), null); } catch { continue; }
      if (!other || other.id === billId) continue;
      const payments = other.payments || other.data?.payments || [];
      for (const p of payments) {
        if (p?.mode !== 'credit-applied') continue;
        const sources = p?.creditSourceBillIds || [];
        if (sources.includes(billId)) {
          dependents.push({ id: other.id, invoiceNumber: other.invoiceNumber, amount: p.amount });
          break;
        }
      }
    }
    return dependents;
  } catch {
    return [];
  }
}

app.delete('/api/bills/:id', (req, res) => {
  // v1.9.5 — soft delete: move to data/trash/ instead of unlinking so
  // users can restore within 30 days. Query ?permanent=1 skips trash and
  // deletes forever (used by the Trash bin UI's "Delete forever" action).
  const fname = safeFileName(req.params.id) + '.json';
  const filePath = path.join(DATA_DIR, 'bills', fname);
  if (!fs.existsSync(filePath)) return res.json({ success: true });

  // v1.10.31 — Data-F9.1: client-credit dependency check. Blocks silent
  // deletion of a credit source that would leave a paid-via-credit target
  // bill dangling. Force override via ?force=1.
  const force = req.query.force === '1' || req.query.force === 'true';
  if (!force) {
    const dependents = findCreditDependents(req.params.id);
    if (dependents.length > 0) {
      return res.status(409).json({
        error: 'client-credit-dependency',
        message: 'This bill was used as a client-credit source on another invoice. Deleting it would leave that invoice paid via credit that no longer has a real source.',
        dependents,
      });
    }
  }
  allowStock(req.staff, stockDelta(appliedStock(readJSON(filePath, null)), {}));
  if (req.query.permanent === '1') {
    try { fs.unlinkSync(filePath); } catch { /* ignore */ }
    invalidateCache('bills');
    return res.json({ success: true, permanent: true });
  }
  try {
    const trashDir = path.join(DATA_DIR, 'trash');
    if (!fs.existsSync(trashDir)) makeDir(trashDir);
    fs.renameSync(filePath, path.join(trashDir, fname));
    // ERR-084: a move keeps the file's old date, and the Trash is emptied by
    // date (30 days, purgeOldTrash) - an invoice last changed 40 days ago was
    // gone at the next start. Its time in the Trash starts now.
    try { const now = new Date(); fs.utimesSync(path.join(trashDir, fname), now, now); } catch { /* the date only */ }
    // The list must not serve the moved bill from cache for 5 more seconds.
    invalidateCache('bills');
    res.json({ success: true, trashed: true });
  } catch (err) {
    errRes(res, 500, 'server-error', err);
  }
});

// ========================
// PROFILE
// ========================
const PROFILE_PATH = path.join(DATA_DIR, 'profile.json');
const DEFAULT_PROFILE = {
  businessName: '', address: '', state: '', gstin: '', pan: '',
  email: '', phone: '', bankName: '', accountNumber: '', ifsc: '',
  logo: '', signature: '', upiId: '', googleClientId: '', googleDriveFolder: 'GST Billing Invoices',
};

// v1.10.91 (#332) - the page asks "are you there?" with HEAD every 5 s. Express
// answers a HEAD with the GET handler, which read and encoded the whole profile
// (pictures included) only to throw it away.
app.head('/api/profile', (req, res) => res.status(200).end());
app.get('/api/profile', (req, res) => {
  res.json(readJSON(PROFILE_PATH, DEFAULT_PROFILE));
});

app.post('/api/profile', (req, res) => {
  // v1.10.90 (#288) - without the Settings tick a staff phone may only open
  // another saved business (its details come back unchanged).
  if (req.staff && !can(req.staff, 'settings') && !sameDetails(req.body, readJSON(PROFILE_PATH, null))
    && !readAllFromDir('profiles').some((p) => sameDetails(p, req.body))) return staffRefuse(res, "Your login can't change the business details.");
  // v1.10.91 (#328) - former names: only this business's own (see keepOwnFormers).
  // Details of another saved business are a switch to it, never a correction
  // of this one (security review: that gave it the other's invoices).
  const list = readAllFromDir('profiles');
  const was = readJSON(PROFILE_PATH, null);
  const target = copyOfBusiness(list, req.body);
  const wasEntry = copyOfBusiness(list, was) || (was?.id ? list.find((p) => p.id === was.id) : null);
  // A rename says so: Settings sends the old name or GSTIN as a former one. A
  // new business typed in after "Add another business" never does, so it can't
  // take a name the open one had before (security review).
  const declares = !!was && (arr(req.body?.formerNames).some((x) => low(x) && low(x) === low(was.businessName))
    || arr(req.body?.formerGstins).some((x) => low(x) && low(x) === low(was.gstin)));
  const sameOne = (businessKeyOf(was) === businessKeyOf(req.body) || (isCorrection(was, req.body) && declares)) && (!target || target.id === wasEntry?.id);
  // Decided from what is on file, not from what the request declares: the same
  // name or GSTIN as the open business, and not another saved business (a GSTIN
  // added keeps the name and declares nothing - review: that dropped the former
  // names of a renamed business and hid its old invoices again).
  const keeps = !!was && ((!!low(was.businessName) && low(was.businessName) === low(req.body?.businessName))
    || (!!low(was.gstin) && low(was.gstin) === low(req.body?.gstin)));
  const ownsWas = sameOne || (keeps && (!target || target.id === wasEntry?.id));
  if (!target) {
    const owner = formerOwner(req.body, (c) => ownsWas && (businessKeyOf(c) === businessKeyOf(was) || (wasEntry && c.id === wasEntry.id)));
    if (owner) return refuseFormer(res, owner, req.body);
  }
  const body = keepOwnFormers(req.body, [...(ownsWas ? [was, wasEntry] : []), target]);
  // Renamed: its closed books stay closed (with no entry in Your businesses
  // nothing else carries the lock - security review). carryLock only ever raises a lock.
  if (ownsWas) carryLock(businessKeyOf(was), businessKeyOf(body));
  writeJSON(PROFILE_PATH, body);
  // v1.10.89 (#151) - its copy in Your businesses too, so a switch away and
  // back, and a saved invoice opened again, have the bank accounts, logo and
  // address saved here. A hidden business's copy changes only with its key.
  const copy = copyOfBusiness(readAllFromDir('profiles'), body);
  if (copy?.id && !hiddenLocked(req, copy.id)) {
    const { hideLock: _lock, hidden: _hidden, isActive: _active, ...prof } = body;
    writeJSON(profilePath(copy.id), { ...prof, id: copy.id, ...(copy.hideLock ? { hideLock: copy.hideLock } : {}) });
  }
  res.json({ success: true });
});

// ========================
// EACH BUSINESS ITS OWN BOOKS (v1.10.90, #326)
// ========================
// Maintainer: "two business should have all things double no clash with other
// business in any way". Clients, products (with their stock), suppliers and
// stock adjustments carry their business (ownerGstin / ownerName, as purchases
// do). The owner is the one already on file, else the business open now: never
// what the request says, so a phone can't put records into another business.
// With one business the lists are answered whole, as before.
const openBusiness = () => readJSON(PROFILE_PATH, null);
const separateBooks = () => allCompanies().length > 1;
// v1.10.91 (#328) - a business keeps the names and GSTINs it was saved under
// before (formerNames / formerGstins, utils withFormerDetails), so the
// invoices made under them stay its own. A save keeps only ones this same
// business really had (its copies on file: `sources`), never one another saved
// business uses now; and a business may not be saved under a name or GSTIN
// another business had before (formerOwner: refused, never moved silently -
// security review). So one business's records can never show in another.
// Compared as records are matched (utils normaliseName): spaces collapsed.
const low = (v) => String(v ?? '').trim().replace(/\s+/g, ' ').toLowerCase();
const arr = (v) => (Array.isArray(v) ? v : []);
const isCorrection = (a, b) => !!a && !!b && (businessKeyOf(a) === businessKeyOf(b) || (!!low(a.businessName) && low(a.businessName) === low(b.businessName)) || low(a.gstin) === low(b.gstin));
const keepOwnFormers = (body, sources) => {
  if (!body || typeof body !== 'object' || !('formerNames' in body || 'formerGstins' in body)) return body;
  const own = sources.filter(Boolean);
  const ownKeys = new Set([body, ...own].map(businessKeyOf).filter(Boolean));
  const others = allCompanies().filter((c) => !ownKeys.has(businessKeyOf(c)));
  const pick = (list, field, listField) => {
    const had = new Set(own.flatMap((s) => [s[field], ...(Array.isArray(s[listField]) ? s[listField] : [])]).map(low).filter(Boolean));
    const used = new Set(others.map((c) => low(c[field])).filter(Boolean));
    const kept = (Array.isArray(list) ? list : []).map((x) => String(x ?? '').trim().slice(0, 200))
      .filter((x) => x && had.has(low(x)) && !used.has(low(x)) && low(x) !== low(body[field]));
    return [...new Map(kept.map((x) => [low(x), x])).values()].slice(-20);
  };
  const { formerNames, formerGstins, ...rest } = body;
  const names = pick(formerNames, 'businessName', 'formerNames');
  const gstins = pick(formerGstins, 'gstin', 'formerGstins');
  return { ...rest, ...(names.length ? { formerNames: names } : {}), ...(gstins.length ? { formerGstins: gstins } : {}) };
};
// The other business that had this name or GSTIN before, if any (`self`: the
// saved copies of the business being saved).
const formerOwner = (body, self) => {
  const name = low(body?.businessName), gstin = low(body?.gstin), key = businessKeyOf(body);
  return allCompanies().find((c) => !self(c) && businessKeyOf(c) !== key
    && ((name && arr(c.formerNames).some((x) => low(x) === name)) || (gstin && arr(c.formerGstins).some((x) => low(x) === gstin))));
};
const refuseFormer = (res, owner, body) => res.status(409).json({
  code: 'former-details',
  error: `"${String(body.businessName || body.gstin || '').trim()}" is what ${owner.hideLock ? 'another business' : `"${owner.businessName || owner.gstin}"`} was called before, and its old invoices still use it. Pick another name or GSTIN.`,
});
// A backup's businesses: their former details cleaned the same way.
const tidyFormerDetails = () => {
  const open = readJSON(PROFILE_PATH, null);
  const files = [...readAllFromDir('profiles').filter((x) => x?.id).map((p) => [profilePath(p.id), p]), [PROFILE_PATH, open]];
  for (const [file, p] of files.filter(([, x]) => x && typeof x === 'object' && ('formerNames' in x || 'formerGstins' in x))) {
    const others = allCompanies().filter((c) => !(p.id && c.id === p.id) && businessKeyOf(c) !== businessKeyOf(p));
    const used = (field) => new Set(others.map((c) => low(c[field])).filter(Boolean));
    const clean = (list, field) => [...new Map(arr(list).filter((x) => typeof x === 'string' && low(x) && !used(field).has(low(x)) && low(x) !== low(p[field])).map((x) => [low(x), x.trim().slice(0, 200)])).values()].slice(-20);
    const { formerNames, formerGstins, ...rest } = p;
    const names = clean(formerNames, 'businessName'), gstins = clean(formerGstins, 'gstin');
    writeJSON(file, { ...rest, ...(names.length ? { formerNames: names } : {}), ...(gstins.length ? { formerGstins: gstins } : {}) });
  }
  invalidateCache('profiles');
};
const ownerFields = (p) => ({ ownerGstin: String(p?.gstin || '').trim().toUpperCase(), ownerName: String(p?.businessName || '').trim() });
const hasOwner = (r) => !!(r && (r.ownerGstin || r.ownerName));
// Is this saved record one the open business may see and change?
// Whose record it is comes from its owner fields only, never from a data.profile
// a request could send (security review).
const ownerOf = (r) => ({ ownerGstin: r?.ownerGstin || '', ownerName: r?.ownerName || '' });
const ownsRecord = (r) => !r || !separateBooks() || belongsToProfile(ownerOf(r), openBusiness());
const onlyMine = (list) => {
  if (!separateBooks()) return list;
  const open = openBusiness();
  return list.filter((r) => belongsToProfile(ownerOf(r), open));
};
// v1.10.90 (#326, audit) - every other list (invoices, receipts, expenses,
// purchases...) is the open business's too, by the business each record names
// (an invoice's seller); one naming none shows under every business, as before.
// So a phone, or a hidden business not opened, never gets another's records.
// /api/export stays whole: backups need every business.
const mineOnly = (list) => {
  if (!separateBooks()) return list;
  const open = openBusiness();
  return list.filter((r) => belongsToProfile(r, open));
};
const stampOwner = (record, before) => {
  const { ownerGstin: _g, ownerName: _n, ...rest } = record;
  if (hasOwner(before)) return { ...rest, ownerGstin: before.ownerGstin || '', ownerName: before.ownerName || '' };
  // One no business owns yet (books not separated: the check refused) stays
  // so; the first business to save it must not take it from the others.
  // With one business nothing is stamped: a later correction of both its name
  // and GSTIN would leave stamped records with no business (review).
  if (before || !separateBooks()) return rest;
  const open = openBusiness();
  return businessKeyOf(open) ? { ...rest, ...ownerFields(open) } : rest;
};
const notYours = (res) => res.status(404).json({ error: 'Not found in this business. Reload the page and try again.', code: 'not-found' });

// v1.10.90 - a staff phone without Products and stock or Purchases moves stock
// only by selling: the app saves the invoice, then each product with its new
// stock. The server lets that login change a product's stock by what its own
// invoices just moved (saved, changed, deleted or brought back from the Trash),
// and refuses any other figure typed in (it could set any stock before).
// (src/utils/staffAccess.js makeStockAllowance; a restart in between refuses
// the product save: the invoice is saved, the stock is corrected from the PC).
const stockAllowance = makeStockAllowance();
const mayMoveStockFreely = (staff) => !staff || canAny(staff, ['stock', 'purchases']);
const allowStock = (staff, changes) => { if (!mayMoveStockFreely(staff)) stockAllowance.allow(staff.id, changes); };
const takeStock = (staff, id, change) => stockAllowance.take(staff.id, id, change);
const stockFigureOk = (bill, before, staff) => stockFigureAllowed(bill, before, { stockEffect, appliedStock, stockDelta, mayDelete: can(staff, 'delete') });

// ========================
// CLIENTS
// ========================
app.get('/api/clients', (req, res) => {
  const clients = onlyMine(readAllFromDir('clients'));
  clients.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  res.json(clients);
});

// v1.10.86 (#214) - a client's opening balance: none, or an amount of 0 or
// more with an "as on" date (YYYY-MM-DD) and its kind (receivable / advance).
// Returns the problem, or ''.
const openingBalanceProblem = (c) => {
  if (c.openingBalance === undefined || c.openingBalance === '' || c.openingBalance === null) return '';
  const n = Number(c.openingBalance);
  if (!Number.isFinite(n) || n < 0 || n > 1e12) return 'Opening balance must be an amount of 0 or more.';
  if (n > 0 && !/^\d{4}-\d{2}-\d{2}$/.test(String(c.openingBalanceDate || ''))) return 'Opening balance needs its "as on" date.';
  if (c.openingBalanceType && !['receivable', 'advance'].includes(c.openingBalanceType)) return 'Opening balance must be owed to you or their advance.';
  return '';
};

app.post('/api/clients', (req, res) => {
  const problem = openingBalanceProblem(req.body || {});
  if (problem) return res.status(400).json({ error: problem });
  const client = req.body;
  if (!client.id) client.id = 'cli_' + Date.now() + crypto.randomBytes(3).toString('hex');
  const filePath = path.join(DATA_DIR, 'clients', safeFileName(client.id) + '.json');
  // v1.10.90 (#288, review) - a client's opening balance and credit limit are
  // the Clients' balances tick; billing may add and edit the rest. Without it
  // a change there is refused (fail closed: a saved client that can't be read
  // counts as one), and the saved balance fields are written, never the sent.
  const limited = req.staff && !can(req.staff, 'balances');
  const onFile = readJSON(filePath, null);
  if (!ownsRecord(onFile)) return notYours(res); // v1.10.90 - another business's client
  const clientBefore = limited ? onFile : null;
  if (limited && ((!clientBefore && fs.existsSync(filePath)) || clientBalanceEdited(clientBefore, client))) {
    return staffRefuse(res, "Your login can't set a client's opening balance or credit limit.");
  }
  writeJSON(filePath, stampOwner(limited ? keepBalances(clientBefore, client) : client, onFile));
  res.json({ success: true, id: client.id });
});

app.delete('/api/clients/:id', (req, res) => {
  const filePath = path.join(DATA_DIR, 'clients', safeFileName(req.params.id) + '.json');
  if (!ownsRecord(readJSON(filePath, null))) return notYours(res);
  deleteFile(filePath);
  res.json({ success: true });
});

// ========================
// TERMS TEMPLATES
// ========================
app.get('/api/templates', (req, res) => {
  let templates = mineOnly(readAllFromDir('templates'));
  if (templates.length === 0) {
    // Seed default template
    const defaultTpl = {
      id: 'default',
      name: 'Standard Terms',
      content: STANDARD_TERMS, // v1.10.86 - src/utils/termsDefaults.js (a business type rewords it)
    };
    // v1.10.86 (#217) - a write that fails (folder missing or locked by
    // OneDrive / antivirus) answered 500 on every Settings visit: the default
    // terms are still returned, and the next visit tries the write again.
    try {
      makeDir(path.join(DATA_DIR, 'templates'));
      writeJSON(path.join(DATA_DIR, 'templates', 'default.json'), defaultTpl);
    } catch (err) {
      console.warn(`[templates] could not save the default terms: ${err.code || err.message}`);
    }
    templates = [defaultTpl];
  }
  // A name that is not text (a hand-edited or imported file) no longer throws.
  templates.sort((a, b) => String(a.name ?? '').localeCompare(String(b.name ?? '')));
  res.json(templates);
});

app.post('/api/templates', (req, res) => {
  const tpl = req.body;
  if (!tpl.id) tpl.id = 'tpl_' + Date.now() + crypto.randomBytes(3).toString('hex');
  const filePath = path.join(DATA_DIR, 'templates', safeFileName(tpl.id) + '.json');
  // v1.10.90 (#326) - a new template is the open business's (its items are its products).
  writeJSON(filePath, stampOwner(tpl, readJSON(filePath, null)));
  res.json({ success: true, id: tpl.id });
});

app.delete('/api/templates/:id', (req, res) => {
  const filePath = path.join(DATA_DIR, 'templates', safeFileName(req.params.id) + '.json');
  deleteFile(filePath);
  res.json({ success: true });
});

// ========================
// PRODUCTS / INVENTORY
// ========================
app.get('/api/products', (req, res) => {
  const products = onlyMine(readAllFromDir('products'));
  products.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
  res.json(products);
});

app.post('/api/products', (req, res) => {
  const product = req.body;
  if (!product.id) product.id = 'prod_' + Date.now() + crypto.randomBytes(3).toString('hex');
  // v1.10.83 (#121) - a service has no stock, whoever saves it (a purchase
  // bill adds quantities to every product on it).
  if (product.kind === 'service') delete product.stock;
  const filePath = path.join(DATA_DIR, 'products', safeFileName(product.id) + '.json');
  // v1.10.90 (#288) - selling moves stock; adding or changing a product is
  // Products and stock (or Purchases, whose bills update their products).
  const onFile = readJSON(filePath, null);
  if (!ownsRecord(onFile)) return notYours(res); // v1.10.90 - another business's product
  const stockChange = Math.round(((Number(product.stock) || 0) - (Number(onFile?.stock) || 0)) * 1000) / 1000;
  if (req.staff && !mayMoveStockFreely(req.staff) && onFile && stockChange && !productEdited(stampOwner(onFile, onFile), stampOwner(product, onFile))
    && !takeStock(req.staff, String(onFile.id), stockChange)) {
    return staffRefuse(res, 'Your login changes stock only by selling. Ask for the Products and stock tick to correct a stock figure.');
  }
  if (req.staff && !canAny(req.staff, ['stock', 'purchases']) && productEdited(onFile && stampOwner(onFile, onFile), stampOwner(product, onFile))) {
    return staffRefuse(res, "Your login can't add or change products, only sell them.");
  }
  writeJSON(filePath, stampOwner(product, onFile));
  res.json({ success: true, id: product.id });
});

app.delete('/api/products/:id', (req, res) => {
  const filePath = path.join(DATA_DIR, 'products', safeFileName(req.params.id) + '.json');
  if (!ownsRecord(readJSON(filePath, null))) return notYours(res);
  deleteFile(filePath);
  res.json({ success: true });
});

// ========================
// PRODUCTION (manufacturing, v1.10.83 #115)
// ========================
// A production entry and the stock it moves are saved by ONE request: the
// app works out entry.stockApplied ({ productId: change }, the same kind of
// record an invoice keeps), and this applies it with the same arithmetic as
// applyStockChanges in store.js. Doing it here, synchronously, means no other
// request can run in between, and if any file write fails every file already
// written is put back - a production is never half saved.
const PRODUCTIONS_DIR = path.join(DATA_DIR, 'productions');
const productFileFor = (id) => path.join(DATA_DIR, 'products', safeFileName(id) + '.json');

// Validates and works out the new products. Throws { status, code } when bad.
// skipMissing: on delete, a product removed from the catalog since is skipped
// (there is no stock left to put back on it).
function stockMoves(changes, skipMissing) {
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) throw { status: 400, code: 'bad-request' };
  const out = [];
  for (const [id, change] of Object.entries(changes)) {
    const file = productFileFor(id);
    if (!isPathInside(file, path.join(DATA_DIR, 'products'))) throw { status: 400, code: 'invalid-path' };
    if (typeof change !== 'number' || !Number.isFinite(change)) throw { status: 400, code: 'bad-request' };
    const product = readJSON(file, null);
    if (!product) { if (skipMissing) continue; throw { status: 400, code: 'Product not found. Reload the page and try again.' }; }
    if (!ownsRecord(product)) throw { status: 400, code: 'Product not found in this business. Reload the page and try again.' }; // v1.10.90
    if (product.kind === 'service') continue; // #121 - no stock to move
    out.push({ file, before: product, after: { ...product, stock: Math.round(((Number(product.stock) || 0) + change) * 1000) / 1000 } });
  }
  return out;
}

// Writes the products, then runs `finish` (save or delete the entry). On any
// failure the products already written are restored.
function commitStock(moves, finish) {
  const done = [];
  try {
    for (const m of moves) { writeJSON(m.file, m.after); done.push(m); }
    finish();
  } catch (err) {
    for (const m of done) { try { writeJSON(m.file, m.before); } catch { /* logged below */ } }
    throw err;
  }
}

app.get('/api/productions', (req, res) => {
  const rows = mineOnly(readAllFromDir('productions'));
  rows.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  res.json(rows);
});

app.post('/api/productions', (req, res) => {
  const entry = req.body;
  if (!entry || typeof entry !== 'object' || typeof entry.id !== 'string' || !entry.id) return errRes(res, 400, 'bad-request');
  const file = path.join(PRODUCTIONS_DIR, safeFileName(entry.id) + '.json');
  if (!isPathInside(file, PRODUCTIONS_DIR)) return errRes(res, 400, 'invalid-path');
  // Never saved twice: a second save would move the stock a second time.
  // Editing is delete + enter again.
  if (fs.existsSync(file)) return errRes(res, 409, 'conflict');
  try {
    commitStock(stockMoves(entry.stockApplied, false), () => writeJSON(file, entry));
    invalidateCache('products');
    res.json({ success: true, id: entry.id });
  } catch (err) {
    if (err?.status) return errRes(res, err.status, err.code);
    errRes(res, 500, 'server-error', err);
  }
});

app.delete('/api/productions/:id', (req, res) => {
  const file = path.join(PRODUCTIONS_DIR, safeFileName(req.params.id) + '.json');
  if (!isPathInside(file, PRODUCTIONS_DIR)) return errRes(res, 400, 'invalid-path');
  const entry = readJSON(file, null);
  if (!entry) return errRes(res, 404, 'not-found');
  // Exactly the reverse of what this entry recorded it did.
  const back = {};
  for (const [id, change] of Object.entries(entry.stockApplied || {})) back[id] = -(Number(change) || 0);
  try {
    commitStock(stockMoves(back, true), () => deleteFile(file));
    invalidateCache('products');
    res.json({ success: true });
  } catch (err) {
    if (err?.status) return errRes(res, err.status, err.code);
    errRes(res, 500, 'server-error', err);
  }
});

// ========================
// EXPENSES
// ========================
app.get('/api/expenses', (req, res) => {
  const expenses = mineOnly(readAllFromDir('expenses'));
  expenses.sort((a, b) => new Date(b.date) - new Date(a.date));
  res.json(expenses);
});

app.post('/api/expenses', (req, res) => {
  const expense = req.body;
  if (!expense.id) expense.id = 'exp_' + Date.now() + crypto.randomBytes(3).toString('hex');
  const filePath = path.join(DATA_DIR, 'expenses', safeFileName(expense.id) + '.json');
  writeJSON(filePath, expense);
  res.json({ success: true, id: expense.id });
});

app.delete('/api/expenses/:id', (req, res) => {
  const filePath = path.join(DATA_DIR, 'expenses', safeFileName(req.params.id) + '.json');
  deleteFile(filePath);
  res.json({ success: true });
});

// ========================
// RECURRING INVOICES
// ========================
app.get('/api/recurring', (req, res) => {
  const all = readAllFromDir('recurring');
  // v1.10.90 (security review) - the same rule as billing and saving.
  const items = separateBooks() ? all.filter((t) => t && templateIsMine(t, openBusiness())) : all;
  items.sort((a, b) => (a.clientName || '').localeCompare(b.clientName || ''));
  res.json(items);
});

app.post('/api/recurring', (req, res) => {
  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const id = body.id || 'rec_' + Date.now() + crypto.randomBytes(3).toString('hex');
  const filePath = path.join(DATA_DIR, 'recurring', safeFileName(id) + '.json');
  // v1.10.90 (security review) - with separate books the business a template
  // bills is set here: the one on file, else the open one; never a profile id
  // or name sent with it.
  const onFile = readJSON(filePath, null);
  const { profileId: _pid, profileBusinessName: _pname, ownerGstin: _g, ownerName: _n, ...rest } = body;
  const item = !separateBooks() ? { ...body, id }
    : { ...rest, id, ...(hasOwner(onFile) ? { ownerGstin: onFile.ownerGstin || '', ownerName: onFile.ownerName || '' } : ownerFields(openBusiness())) };
  writeJSON(filePath, item);
  res.json({ success: true, id });
});

app.delete('/api/recurring/:id', (req, res) => {
  const filePath = path.join(DATA_DIR, 'recurring', safeFileName(req.params.id) + '.json');
  deleteFile(filePath);
  res.json({ success: true });
});

// ========================
// RECEIPTS / PAYMENT VOUCHERS
// ========================
app.get('/api/receipts', (req, res) => {
  const receipts = mineOnly(readAllFromDir('receipts'));
  receipts.sort((a, b) => new Date(b.date) - new Date(a.date));
  res.json(receipts);
});

app.post('/api/receipts', (req, res) => {
  const receipt = req.body;
  if (!receipt.id) receipt.id = 'rcp_' + Date.now() + crypto.randomBytes(3).toString('hex');
  const filePath = path.join(DATA_DIR, 'receipts', safeFileName(receipt.id) + '.json');
  const before = readJSON(filePath, null);
  // v1.10.90 (#288, review) - a new receipt is selling; changing a saved one
  // (or one that cannot be read) is editing.
  if (req.staff && !can(req.staff, 'editBills') && ((!before && fs.existsSync(filePath)) || receiptEdited(before, receipt))) {
    return staffRefuse(res, "Your login can't change saved receipts.");
  }
  const { madeBy: _sentBy, ...rest } = receipt;
  const madeBy = madeByFor(req, before, receipt);
  writeJSON(filePath, { ...rest, ...(madeBy ? { madeBy } : {}) });
  res.json({ success: true, id: receipt.id });
});

app.delete('/api/receipts/:id', (req, res) => {
  const filePath = path.join(DATA_DIR, 'receipts', safeFileName(req.params.id) + '.json');
  deleteFile(filePath);
  res.json({ success: true });
});

// ========================
// PURCHASES (Purchase Bills for ITC)
// ========================
app.get('/api/purchases', (req, res) => {
  const purchases = mineOnly(readAllFromDir('purchases'));
  purchases.sort((a, b) => new Date(b.date) - new Date(a.date));
  res.json(purchases);
});

app.post('/api/purchases', (req, res) => {
  const purchase = req.body;
  // v1.10.83 (#123) - payments to the supplier: each more than 0 with a date,
  // and together not more than the bill (less TDS) by more than a rupee.
  if (!purchase || typeof purchase !== 'object' || Array.isArray(purchase)) return errRes(res, 400, 'bad-request');
  const problem = validatePurchasePayments(purchase);
  if (problem) return res.status(400).json({ error: problem, code: 'bad-request' });
  if (!purchase.id) purchase.id = 'pur_' + Date.now() + crypto.randomBytes(3).toString('hex');
  const filePath = path.join(DATA_DIR, 'purchases', safeFileName(purchase.id) + '.json');
  const { madeBy: _sentBy, ...rest } = purchase;
  const madeBy = madeByFor(req, readJSON(filePath, null), purchase);
  writeJSON(filePath, { ...rest, ...(madeBy ? { madeBy } : {}) });
  res.json({ success: true, id: purchase.id });
});

app.delete('/api/purchases/:id', (req, res) => {
  const filePath = path.join(DATA_DIR, 'purchases', safeFileName(req.params.id) + '.json');
  deleteFile(filePath);
  res.json({ success: true });
});

// v1.10.83 (#112) - purchase orders, a folder of their own: GST returns and
// reports read data/purchases, and an order is not a bill. Never deleted:
// a PO is cancelled instead, so its number stays accounted for.
app.get('/api/purchase-orders', (req, res) => {
  const orders = mineOnly(readAllFromDir('purchase-orders'));
  orders.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.poNumber || '').localeCompare(String(a.poNumber || '')));
  res.json(orders);
});

app.post('/api/purchase-orders', (req, res) => {
  const order = req.body;
  if (!order || typeof order !== 'object' || Array.isArray(order)) return errRes(res, 400, 'bad-request');
  if (order.id !== undefined && (typeof order.id !== 'string' || !order.id.trim())) return errRes(res, 400, 'bad-request');
  if (!order.id) order.id = 'po_' + Date.now() + crypto.randomBytes(3).toString('hex');
  const dir = path.join(DATA_DIR, 'purchase-orders');
  const filePath = path.join(dir, safeFileName(order.id) + '.json');
  if (!isPathInside(filePath, dir)) return errRes(res, 400, 'invalid-path');
  writeJSON(filePath, order);
  res.json({ success: true, id: order.id });
});

// v1.10.85 (#168) - debit notes (purchase returns), a folder of their own like
// purchase orders: GSTR-2B matching and every purchase total read
// data/purchases, so a return can never be counted as a purchase. Cancelled
// ones keep their number; Delete removes the file (the page puts the stock
// back first, as for a purchase bill).
app.get('/api/debit-notes', (req, res) => {
  const notes = mineOnly(readAllFromDir('debit-notes'));
  notes.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.dnNumber || '').localeCompare(String(a.dnNumber || '')));
  res.json(notes);
});

app.post('/api/debit-notes', (req, res) => {
  const note = req.body;
  if (!note || typeof note !== 'object' || Array.isArray(note)) return errRes(res, 400, 'bad-request');
  if (note.id !== undefined && (typeof note.id !== 'string' || !note.id.trim())) return errRes(res, 400, 'bad-request');
  if (!Array.isArray(note.items) || !note.items.length) return res.status(400).json({ error: 'A debit note needs at least one returned item', code: 'bad-request' });
  if (!note.id) note.id = 'dn_' + Date.now() + crypto.randomBytes(3).toString('hex');
  const dir = path.join(DATA_DIR, 'debit-notes');
  const filePath = path.join(dir, safeFileName(note.id) + '.json');
  if (!isPathInside(filePath, dir)) return errRes(res, 400, 'invalid-path');
  writeJSON(filePath, note);
  res.json({ success: true, id: note.id });
});

app.delete('/api/debit-notes/:id', (req, res) => {
  const dir = path.join(DATA_DIR, 'debit-notes');
  const filePath = path.join(dir, safeFileName(req.params.id) + '.json');
  if (!isPathInside(filePath, dir)) return errRes(res, 400, 'invalid-path');
  deleteFile(filePath);
  res.json({ success: true });
});

// v1.10.87 (#194) - saved suppliers (Purchases -> Suppliers), one file each,
// kept per business (ownerGstin / ownerName, as purchases are). A bill keeps
// its own copy of the supplier's details, so deleting one changes no bill.
app.get('/api/suppliers', (req, res) => {
  const list = onlyMine(readAllFromDir('suppliers'));
  list.sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''), undefined, { sensitivity: 'base' }));
  res.json(list);
});

app.post('/api/suppliers', (req, res) => {
  const sup = req.body;
  if (!sup || typeof sup !== 'object' || Array.isArray(sup)) return errRes(res, 400, 'bad-request');
  if (sup.id !== undefined && (typeof sup.id !== 'string' || !sup.id.trim())) return errRes(res, 400, 'bad-request');
  if (typeof sup.name !== 'string' || !sup.name.trim()) return res.status(400).json({ error: 'A supplier needs a name', code: 'bad-request' });
  // v1.10.88 (#238) - opening balance and the payments against it.
  const openingProblem = validateSupplierOpening(sup);
  if (openingProblem) return res.status(400).json({ error: openingProblem, code: 'bad-request' });
  if (!sup.id) sup.id = 'sup_' + Date.now() + crypto.randomBytes(3).toString('hex');
  const dir = path.join(DATA_DIR, 'suppliers');
  const filePath = path.join(dir, safeFileName(sup.id) + '.json');
  if (!isPathInside(filePath, dir)) return errRes(res, 400, 'invalid-path');
  const onFile = readJSON(filePath, null);
  if (!ownsRecord(onFile)) return notYours(res); // v1.10.90
  writeJSON(filePath, stampOwner(sup, onFile));
  res.json({ success: true, id: sup.id });
});

app.delete('/api/suppliers/:id', (req, res) => {
  const dir = path.join(DATA_DIR, 'suppliers');
  const filePath = path.join(dir, safeFileName(req.params.id) + '.json');
  if (!isPathInside(filePath, dir)) return errRes(res, 400, 'invalid-path');
  if (!ownsRecord(readJSON(filePath, null))) return notYours(res);
  deleteFile(filePath);
  res.json({ success: true });
});

// v1.10.85 - stock adjustments: stock damaged, lost, found, used in the shop
// or an opening correction, one file each (data/stock-adjustments). The page
// moves the product's stock (and back on delete), as for a debit note; the
// entry keeps what it moved (stockApplied) for the stock report's earlier dates.
const ADJ_DIR = path.join(DATA_DIR, 'stock-adjustments');
app.get('/api/stock-adjustments', (req, res) => {
  const list = onlyMine(readAllFromDir('stock-adjustments'));
  list.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  res.json(list);
});
// Only the known fields are kept, and the stock it moves is worked out here
// from its product and quantity (never taken from the request). An id already
// on file is refused: an adjustment is never changed, only deleted.
const realDay = (d) => /^\d{4}-\d{2}-\d{2}$/.test(String(d || '')) && !Number.isNaN(Date.parse(`${d}T00:00:00Z`))
  && new Date(`${d}T00:00:00Z`).toISOString().slice(0, 10) === d;
app.post('/api/stock-adjustments', (req, res) => {
  const a = req.body;
  if (!a || typeof a !== 'object' || Array.isArray(a)) return errRes(res, 400, 'bad-request');
  if (a.id !== undefined && (typeof a.id !== 'string' || !a.id.trim())) return errRes(res, 400, 'bad-request');
  if (typeof a.productId !== 'string' || !a.productId || !Number.isFinite(a.quantity) || !a.quantity || !realDay(a.date)) {
    return res.status(400).json({ error: 'A stock adjustment needs a product, a quantity and a date', code: 'bad-request' });
  }
  const id = a.id || 'adj_' + Date.now() + crypto.randomBytes(3).toString('hex');
  const filePath = path.join(ADJ_DIR, safeFileName(id) + '.json');
  if (!isPathInside(filePath, ADJ_DIR)) return errRes(res, 400, 'invalid-path');
  if (fs.existsSync(filePath)) return res.status(409).json({ error: 'This stock adjustment is already saved', code: 'exists' });
  const text = (v, n) => String(v ?? '').slice(0, n);
  const record = {
    id, date: a.date, productId: a.productId, productName: text(a.productName, 200), unit: text(a.unit, 20),
    quantity: a.quantity, reason: text(a.reason, 20), note: text(a.note, 500),
    stockApplied: { [a.productId]: a.quantity },
    createdAt: new Date().toISOString(),
  };
  // v1.10.90 - it belongs to its product's business, and only the open one's products move.
  const product = readJSON(path.join(DATA_DIR, 'products', safeFileName(a.productId) + '.json'), null);
  if (product && !ownsRecord(product)) return notYours(res);
  Object.assign(record, stampOwner({}, hasOwner(product) ? product : null));
  writeJSON(filePath, record);
  res.json({ success: true, id, record });
});
// Answers with the record it removed, so the page puts back exactly the stock
// it moved; one not on file is 404 and nothing is put back.
app.delete('/api/stock-adjustments/:id', (req, res) => {
  const filePath = path.join(ADJ_DIR, safeFileName(req.params.id) + '.json');
  if (!isPathInside(filePath, ADJ_DIR)) return errRes(res, 400, 'invalid-path');
  const record = readJSON(filePath, null);
  if (!record) return errRes(res, 404, 'not-found');
  if (!ownsRecord(record)) return notYours(res);
  deleteFile(filePath);
  res.json({ success: true, record });
});

// v1.10.83 - the cash book's own entries (cash recorded on invoices, receipts
// and expenses is read from those, never copied here). Checked with the same
// rules as the form, and only known fields are stored.
app.get('/api/cash-book', (req, res) => {
  const entries = mineOnly(readAllFromDir('cash-book'));
  entries.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  res.json(entries);
});

app.post('/api/cash-book', (req, res) => {
  const problem = validateCashEntry(req.body);
  if (problem) return res.status(400).json({ error: problem, code: 'bad-request' });
  const entry = cleanCashEntry(req.body);
  if (!entry.id) entry.id = 'cash_' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  else entry.updatedAt = new Date().toISOString();
  const dir = path.join(DATA_DIR, 'cash-book');
  const filePath = path.join(dir, safeFileName(entry.id) + '.json');
  if (!isPathInside(filePath, dir)) return errRes(res, 400, 'invalid-path');
  try {
    writeJSON(filePath, entry);
    res.json({ success: true, id: entry.id, entry });
  } catch (err) {
    errRes(res, 500, 'server-error', err);
  }
});

app.delete('/api/cash-book/:id', (req, res) => {
  const dir = path.join(DATA_DIR, 'cash-book');
  const filePath = path.join(dir, safeFileName(req.params.id) + '.json');
  if (!isPathInside(filePath, dir)) return errRes(res, 400, 'invalid-path');
  try {
    deleteFile(filePath);
    res.json({ success: true });
  } catch (err) {
    errRes(res, 500, 'server-error', err);
  }
});

// v1.10.88 (#245) - Cash & bank: money moved between your accounts, the
// owner's money in and out, and opening balances (src/utils/transfers.js).
// Checked with the same rules as the form; only known fields are stored.
app.get('/api/transfers', (req, res) => {
  const entries = mineOnly(readAllFromDir('transfers'));
  entries.sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')) || String(b.createdAt || '').localeCompare(String(a.createdAt || '')));
  res.json(entries);
});

app.post('/api/transfers', (req, res) => {
  const problem = validateTransfer(req.body);
  if (problem) return res.status(400).json({ error: problem, code: 'bad-request' });
  const entry = cleanTransfer(req.body);
  if (!entry.id) entry.id = 'trf_' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  else entry.updatedAt = new Date().toISOString();
  const dir = path.join(DATA_DIR, 'transfers');
  const filePath = path.join(dir, safeFileName(entry.id) + '.json');
  if (!isPathInside(filePath, dir)) return errRes(res, 400, 'invalid-path');
  try {
    writeJSON(filePath, entry);
    res.json({ success: true, id: entry.id, entry });
  } catch (err) {
    errRes(res, 500, 'server-error', err);
  }
});

app.delete('/api/transfers/:id', (req, res) => {
  const dir = path.join(DATA_DIR, 'transfers');
  const filePath = path.join(dir, safeFileName(req.params.id) + '.json');
  if (!isPathInside(filePath, dir)) return errRes(res, 400, 'invalid-path');
  try {
    deleteFile(filePath);
    res.json({ success: true });
  } catch (err) {
    errRes(res, 500, 'server-error', err);
  }
});

// v1.10.90 (#298, #297) - Staff & salary and Job work (src/utils/staffSalary.js,
// jobWork.js): one file per record, checked with the screens' own rules; only
// known fields are stored. `key` is the record list's name in a backup.
// Money paid to staff or for a job is an expense (/api/expenses), not here.
const WORK_FOLDERS = {
  staff: { key: 'staff', prefix: 'stf_', check: validateStaff, clean: cleanStaff },
  attendance: { key: 'attendance', check: validateAttendance, clean: cleanAttendance }, // id: <staffId>_<YYYY-MM>
  'job-work': { key: 'jobWork', prefix: 'job_', check: validateJob, clean: cleanJob },
  'client-material': { key: 'clientMaterial', prefix: 'mat_', check: validateMaterial, clean: cleanMaterial },
};
for (const [dir, { prefix, check, clean }] of Object.entries(WORK_FOLDERS)) {
  const folder = path.join(DATA_DIR, dir);
  app.get(`/api/${dir}`, (req, res) => {
    const list = mineOnly(readAllFromDir(dir));
    list.sort((a, b) => String(b.date || b.month || '').localeCompare(String(a.date || a.month || '')) || String(a.name || '').localeCompare(String(b.name || '')));
    res.json(list);
  });
  app.post(`/api/${dir}`, (req, res) => {
    const problem = check(req.body);
    if (problem) return res.status(400).json({ error: problem, code: 'bad-request' });
    const record = clean(req.body);
    if (!record.id) record.id = prefix + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
    const filePath = path.join(folder, safeFileName(record.id) + '.json');
    if (!isPathInside(filePath, folder)) return errRes(res, 400, 'invalid-path');
    try {
      writeJSON(filePath, record);
      res.json({ success: true, id: record.id, record });
    } catch (err) {
      errRes(res, 500, 'server-error', err);
    }
  });
  app.delete(`/api/${dir}/:id`, (req, res) => {
    const filePath = path.join(folder, safeFileName(req.params.id) + '.json');
    if (!isPathInside(filePath, folder)) return errRes(res, 400, 'invalid-path');
    try {
      deleteFile(filePath);
      res.json({ success: true });
    } catch (err) {
      errRes(res, 500, 'server-error', err);
    }
  });
}

// v1.10.85 (#175) - Bank matching: each imported bank statement, with what
// each of its lines was matched to, ignored or added as. One file per
// statement, kept per business (ownerGstin / ownerName, as expenses are).
// The payments it records go on the invoices and bills themselves.
const BANK_LINE_STATES = ['open', 'matched', 'ignored', 'expense'];
const badBankStatement = (st) => {
  if (!st || typeof st !== 'object' || Array.isArray(st)) return 'Invalid statement';
  if (st.id !== undefined && (typeof st.id !== 'string' || !st.id.trim())) return 'Invalid statement';
  if (!Array.isArray(st.lines) || st.lines.length > 2000) return 'A statement needs its lines (2,000 at most; the app saves a longer one in parts)';
  const bad = st.lines.find((l) => !l || typeof l !== 'object' || !/^\d{4}-\d{2}-\d{2}$/.test(String(l.date || ''))
    || !(Number(l.credit) >= 0) || !(Number(l.debit) >= 0) || !BANK_LINE_STATES.includes(l.status));
  return bad ? 'A line of the statement is not valid' : '';
};

app.get('/api/bank-statements', (req, res) => {
  const statements = mineOnly(readAllFromDir('bank-statements'));
  statements.sort((a, b) => String(b.importedAt || '').localeCompare(String(a.importedAt || '')));
  res.json(statements);
});

app.post('/api/bank-statements', (req, res) => {
  const statement = req.body;
  const problem = badBankStatement(statement);
  if (problem) return res.status(400).json({ error: problem, code: 'bad-request' });
  if (!statement.id) statement.id = 'bst_' + Date.now().toString(36) + crypto.randomBytes(3).toString('hex');
  const dir = path.join(DATA_DIR, 'bank-statements');
  const filePath = path.join(dir, safeFileName(statement.id) + '.json');
  if (!isPathInside(filePath, dir)) return errRes(res, 400, 'invalid-path');
  try {
    writeJSON(filePath, statement);
    res.json({ success: true, id: statement.id });
  } catch (err) {
    errRes(res, 500, 'server-error', err);
  }
});

app.delete('/api/bank-statements/:id', (req, res) => {
  const dir = path.join(DATA_DIR, 'bank-statements');
  const filePath = path.join(dir, safeFileName(req.params.id) + '.json');
  if (!isPathInside(filePath, dir)) return errRes(res, 400, 'invalid-path');
  try {
    deleteFile(filePath);
    res.json({ success: true });
  } catch (err) {
    errRes(res, 500, 'server-error', err);
  }
});

// ========================
// BUSINESS PROFILES (multi-business)
// ========================
// v1.10.85 (#125) - a company can be hidden behind its own PIN. The list
// gives a hidden company as a bare entry (its id, `hidden`, and `isActive`
// when it is the business open on screen), never its name, details or the
// PIN's hash; "Open a hidden company" (POST /api/profiles/unlock) answers its
// details and a key for this server's run, which saving or deleting it then
// needs. It hides the company from view on a shared PC; the files are not
// encrypted (the app lock, Settings -> Privacy & Security, guards the app).
const profilePath = (id) => path.join(DATA_DIR, 'profiles', safeFileName(id) + '.json');
const publicProfile = (p) => {
  if (!p || !p.hideLock) return p;
  const { hideLock: _lock, ...rest } = p;
  return { ...rest, hidden: true };
};
// The business open on screen, by GSTIN first (two branches may share a name).
const sameBusiness = (a, b) => !!businessKeyOf(a) && businessKeyOf(a) === businessKeyOf(b);
const hiddenStub = (p, active) => ({ id: p.id, hidden: true, ...(sameBusiness(p, active) ? { isActive: true } : {}) });
// Wrong hide PINs count on their own (never the lock screen's counter), on
// the PC and on the network apart.
const hidePinTries = createTryLimiter();
const networkHidePinTries = createTryLimiter();
const hideTriesFor = (req) => (req.socket.encrypted ? networkHidePinTries : hidePinTries);
// Opened this run: profile id -> keys (in memory; a restart hides again).
const hiddenKeys = new Map();
const newHiddenKey = (id) => {
  const key = crypto.randomBytes(24).toString('hex');
  hiddenKeys.set(id, new Set([...(hiddenKeys.get(id) || []), key]));
  return key;
};
const hasHiddenKey = (req, id) => {
  const key = String(req.get('x-hidden-key') || '');
  return !!key && !!hiddenKeys.get(id)?.has(key);
};
// A hidden company changes or goes only with its key.
const hiddenLocked = (req, id) => {
  const onFile = readJSON(profilePath(id), null);
  return !!onFile?.hideLock && !hasHiddenKey(req, id);
};

app.get('/api/profiles', (req, res) => {
  const active = readJSON(PROFILE_PATH, {});
  const profiles = readAllFromDir('profiles').map((p) => (p.hideLock ? hiddenStub(p, active) : p));
  profiles.sort((a, b) => (a.businessName || '').localeCompare(b.businessName || ''));
  res.json(profiles);
});

app.post('/api/profiles', (req, res) => {
  // The hide PIN is set only through /api/profiles/:id/hide-pin; a save from
  // the screen (which never has it) keeps the one on file.
  const { hideLock: _lock, hidden: _hidden, isActive: _active, ...prof } = req.body || {};
  // v1.10.90 (#288) - opening another business keeps the open one in Your
  // businesses, unchanged; anything else here needs the Settings tick.
  // (review) A saved business may only get its own details back, or the open
  // business's when it is the same business; a new copy only for the open
  // business, when it has none yet.
  if (req.staff && !can(req.staff, 'settings')) {
    const active = readJSON(PROFILE_PATH, null);
    const file = prof.id ? readJSON(profilePath(prof.id), null) : null;
    const isActive = sameDetails(prof, active);
    const ok = file
      ? sameDetails(prof, file) || (isActive && sameBusiness(file, active))
      : isActive && !readAllFromDir('profiles').some((p) => sameBusiness(p, active));
    if (!ok) return staffRefuse(res, "Your login can't change the business details.");
  }
  if (!prof.id) prof.id = 'biz_' + Date.now() + crypto.randomBytes(3).toString('hex');
  if (hiddenLocked(req, prof.id)) return res.status(403).json({ error: 'This company is hidden: open it with its PIN first', code: 'hidden-locked' });
  const filePath = profilePath(prof.id);
  const onFile = readJSON(filePath, null);
  const kept = onFile?.hideLock;
  // v1.10.91 (#328) - former names: only this business's own (see keepOwnFormers).
  const open = readJSON(PROFILE_PATH, null);
  if (!onFile || businessKeyOf(onFile) !== businessKeyOf(prof)) {
    const owner = formerOwner(prof, (c) => c.id === prof.id || (!!onFile && businessKeyOf(c) === businessKeyOf(onFile)));
    if (owner) return refuseFormer(res, owner, prof);
  }
  const toSave = keepOwnFormers(prof, [onFile, businessKeyOf(open) === businessKeyOf(prof) ? open : null]);
  writeJSON(filePath, kept ? { ...toSave, hideLock: kept } : toSave);
  if (onFile) carryLock(businessKeyOf(onFile), businessKeyOf(prof)); // v1.10.90 (#326)
  res.json({ success: true, id: prof.id });
});

// Hide ({ pin }) or show again ({ pin: null }) a company; changing or
// removing a hide PIN needs the current one. Hiding answers the key, so the
// window that hid it keeps working in it.
app.post('/api/profiles/:id/hide-pin', (req, res) => {
  const filePath = profilePath(req.params.id);
  const prof = readJSON(filePath, null);
  if (!prof) return errRes(res, 404, 'not-found');
  const { pin, currentPin } = req.body || {};
  if (pin !== null && !PIN_RE.test(String(pin ?? ''))) return errRes(res, 400, 'bad-request');
  if (prof.hideLock) {
    const tries = hideTriesFor(req);
    const wait = tries.wait();
    if (wait > 0) return res.status(429).json({ ok: false, error: 'Too many wrong tries', code: 'wait', wait });
    if (!pinMatches(prof.hideLock, currentPin)) return res.status(401).json({ ok: false, error: 'wrong-pin', code: 'wrong-pin', triesLeft: tries.fail() });
    tries.reset();
  }
  const next = { ...prof };
  if (pin === null) {
    delete next.hideLock;
    hiddenKeys.delete(prof.id);
  } else {
    const salt = crypto.randomBytes(16).toString('hex');
    next.hideLock = { salt, hash: pinHash(pin, salt), length: String(pin).length };
  }
  writeJSON(filePath, next);
  return res.json({ ok: true, hidden: pin !== null, ...(pin !== null ? { key: newHiddenKey(prof.id), profile: publicProfile(next) } : {}) });
});

// "Open a hidden company": the PIN alone, so the list never names the hidden
// companies; answers those it opens, with their keys. Five wrong tries in a
// row make the next one wait.
app.post('/api/profiles/unlock', (req, res) => {
  const pin = req.body?.pin;
  const tries = hideTriesFor(req);
  const wait = tries.wait();
  if (wait > 0) return res.status(429).json({ ok: false, error: 'Too many wrong tries', code: 'wait', wait });
  const opened = readAllFromDir('profiles').filter((p) => p.hideLock && pinMatches(p.hideLock, pin));
  if (!opened.length) return res.status(401).json({ ok: false, error: 'wrong-pin', code: 'wrong-pin', triesLeft: tries.fail() });
  tries.reset();
  return res.json({ ok: true, ids: opened.map((p) => p.id), profiles: opened.map((p) => ({ ...publicProfile(p), key: newHiddenKey(p.id) })) });
});

app.delete('/api/profiles/:id', (req, res) => {
  if (hiddenLocked(req, req.params.id)) return res.status(403).json({ error: 'This company is hidden: open it with its PIN first', code: 'hidden-locked' });
  const filePath = path.join(DATA_DIR, 'profiles', safeFileName(req.params.id) + '.json');
  deleteFile(filePath);
  res.json({ success: true });
});

// ========================
// META (counters, etc.)
// ========================
const META_PATH = path.join(DATA_DIR, 'meta.json');

// v1.10.77 (#84) - the PIN lock lives in meta.json too, but only the
// /api/lock routes below may read or change it.
// v1.10.90 (#288) - so do the staff logins (their PINs' hashes): never in a
// backup file, never changed by restoring one, never read through /api/meta.
const LOCK_KEY = 'appLock';
const STAFF_KEY = 'staffLogins';
const LOCK_KEYS = [LOCK_KEY.toLowerCase(), STAFF_KEY.toLowerCase()];
const withoutLock = (meta) => { const { [LOCK_KEY]: _lock, [STAFF_KEY]: _staff, ...rest } = meta || {}; return rest; };
const withLock = (meta, lock, staff) => ({
  ...withoutLock(meta), ...(lock ? { [LOCK_KEY]: lock } : {}), ...(Array.isArray(staff) && staff.length ? { [STAFF_KEY]: staff } : {}),
});

// v1.10.90 (#326, security review) - the numbering settings are kept under each
// business's GSTIN (or name). A business hidden behind a PIN, and not opened
// with it, is shown there under a code instead, so its GSTIN is not read
// through them; a save turns the code back, and its entries are always kept.
const BUSINESS_KEYED = new Set(['invoiceNumberSeries', 'autoPrefixNotice', 'numberSeriesOwner']);
const HIDDEN_CODE_SECRET = crypto.randomBytes(16);
function hiddenCodes(req) {
  const codes = new Map(); // real key -> code
  for (const p of readAllFromDir('profiles')) {
    const key = businessKeyOf(p);
    if (key && p.hideLock && p.id && !hasHiddenKey(req, p.id)) {
      codes.set(key, `hidden-${crypto.createHmac('sha256', HIDDEN_CODE_SECRET).update(key).digest('hex').slice(0, 12)}`);
    }
  }
  return codes;
}
const maskKeys = (value, codes) => {
  if (typeof value === 'string') return codes.get(value) || value;
  if (!value || typeof value !== 'object' || Array.isArray(value)) return value;
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [codes.get(k) || k, v]));
};
function unmaskKeys(sent, saved, codes, isMap) {
  const real = new Map([...codes].map(([key, code]) => [code, key]));
  if (!isMap) {
    // numberSeriesOwner: a hidden business keeps it; a code turns back into its key.
    if (typeof saved === 'string' && codes.has(saved)) return saved;
    return typeof sent === 'string' && sent.startsWith('hidden-') ? (real.get(sent) || saved) : sent;
  }
  // A list kept per business: anything else counts as empty, and the hidden
  // businesses' entries are still kept (review).
  if (!sent || typeof sent !== 'object' || Array.isArray(sent)) sent = {};
  const out = {};
  for (const [k, v] of Object.entries(sent)) {
    if (k.startsWith('hidden-')) { if (real.has(k)) out[real.get(k)] = v; } else if (!codes.has(k)) out[k] = v;
  }
  // A hidden business's own entries stay as saved, whatever was sent.
  for (const key of codes.keys()) {
    if (saved && typeof saved === 'object' && key in saved) out[key] = saved[key];
    else delete out[key];
  }
  return out;
}

app.get('/api/meta/:key', (req, res) => {
  if (LOCK_KEYS.includes(req.params.key.toLowerCase())) return errRes(res, 403, 'forbidden');
  const meta = readJSON(META_PATH, {});
  const value = meta[req.params.key] ?? null;
  res.json({ value: BUSINESS_KEYED.has(req.params.key) ? maskKeys(value, hiddenCodes(req)) : value });
});

app.post('/api/meta/:key', (req, res) => {
  // v1.10.85 (review) - the backup folder is set only through /api/backup-folder,
  // which checks it and is PC-only: through here a paired phone could point the
  // daily copy of every book at a share of its own.
  // v1.10.90 - nor each company's backup folder (/api/control-panel/company-backup-folder).
  if (LOCK_KEYS.includes(req.params.key.toLowerCase()) || req.params.key.toLowerCase() === BACKUP_FOLDER_KEY.toLowerCase()
    || req.params.key.toLowerCase() === COMPANY_FOLDERS_KEY.toLowerCase()
    || req.params.key.toLowerCase() === PERIOD_LOCK_KEY.toLowerCase()) return errRes(res, 403, 'forbidden'); // v1.10.85: /api/period-lock only
  if (!req.body || !('value' in req.body)) return errRes(res, 400, 'bad-request');
  const meta = readJSON(META_PATH, {});
  meta[req.params.key] = BUSINESS_KEYED.has(req.params.key)
    ? unmaskKeys(req.body.value, meta[req.params.key], hiddenCodes(req), req.params.key !== 'numberSeriesOwner')
    : req.body.value;
  writeJSON(META_PATH, meta);
  res.json({ success: true });
});

// v1.10.84 (#145) - a hand-typed invoice number ahead of the counter moves
// the counter up to it (never down), in one synchronous read + write.
app.post('/api/meta/:key/raise', (req, res) => {
  // Only number counters: any other meta value (settings) must not become a number.
  if (!/^counter_/.test(req.params.key)) return errRes(res, 400, 'bad-request');
  const value = Math.floor(Number(req.body?.value));
  if (!Number.isFinite(value) || value < 1 || value > 999999999) return errRes(res, 400, 'bad-request');
  const meta = readJSON(META_PATH, {});
  const current = Math.max(0, Math.floor(Number(meta[req.params.key]) || 0));
  if (value > current) { meta[req.params.key] = value; writeJSON(META_PATH, meta); }
  res.json({ value: Math.max(value, current) });
});

// Atomic increment for invoice-number counters. Node's I/O is single-threaded
// and readJSON / writeJSON are both synchronous (fs.readFileSync /
// writeFileSync), so wrapping read+write in one handler with no awaits is
// race-free across concurrent HTTP requests. Closes the
// "two saves both reading 5, both writing 6" duplicate-invoice-number bug.
app.post('/api/meta/:key/increment', (req, res) => {
  if (!/^counter_/.test(req.params.key)) return errRes(res, 403, 'forbidden');
  const meta = readJSON(META_PATH, {});
  // v1.10.78 (#93) - a tax invoice sends its start ("Start numbering from");
  // see nextCounterValue. Nothing else jumps.
  const next = nextCounterValue(meta[req.params.key], req.body?.start);
  meta[req.params.key] = next;
  writeJSON(META_PATH, meta);
  res.json({ value: next });
});

// ========================
// BROWSER SETTINGS COPY (v1.10.77, #84)
// ========================
// Settings the browser keeps (Print & PDF, Region, Features...) are mirrored
// here so a browser that loses its storage gets them back (src/utils/
// prefsMirror.js). Own file, not meta.json: Print settings can carry a
// letterhead and signature image, and meta.json is rewritten on every new
// invoice number. 25mb for those images; the server answers this PC only.
const LOCAL_PREFS_PATH = path.join(DATA_DIR, 'local-prefs.json');
app.get(LOCAL_PREFS_ROUTE, (req, res) => {
  res.json({ value: readJSON(LOCAL_PREFS_PATH, {}) });
});
// { set: { key: string }, remove: [key] } - merged, never replaced wholesale.
app.post(LOCAL_PREFS_ROUTE, express.json({ limit: '25mb' }), (req, res) => {
  const { set = {}, remove = [] } = req.body || {};
  if (!set || typeof set !== 'object' || Array.isArray(set) || !Array.isArray(remove)) return errRes(res, 400, 'bad-request');
  const prefs = readJSON(LOCAL_PREFS_PATH, {});
  // v1.10.90 (#288, review) - a staff phone: only the keys its login may write.
  const mine = (k) => !req.staff || mayWritePref(req.staff, k);
  for (const [k, v] of Object.entries(set)) if (typeof v === 'string' && mine(k)) prefs[k] = v;
  for (const k of remove) if (mine(k)) delete prefs[String(k)];
  writeJSON(LOCAL_PREFS_PATH, prefs);
  return res.json({ success: true });
});

// ========================
// PIN LOCK (v1.10.77, #84)
// ========================
// Optional 6 or 8 digit PIN asked when the app opens. It is a screen lock for
// a shared PC, not encryption: the data files stay as they are, and the
// server still answers this PC only (127.0.0.1). Only a salted scrypt hash is
// stored. Forgotten PIN: put a file named RESET-PIN (or RESET-PIN.txt) in the
// app folder; the next check removes the PIN and the file.
const PIN_RE = /^(\d{6}|\d{8})$/;
// v1.10.84 - also the books folder (FGSB_HOME): an installed copy keeps its program
// files where the user may not write (/opt, Program Files).
const RESET_PIN_FILES = [...new Set([path.join(__dirname, '..'), __dirname, APP_HOME])]
  .flatMap((dir) => ['RESET-PIN', 'RESET-PIN.txt'].map((n) => path.join(dir, n)));
const pinHash = (pin, salt) => crypto.scryptSync(String(pin), salt, 32).toString('hex');
const pinMatches = (lock, pin) => {
  if (!lock?.salt || !lock?.hash || !PIN_RE.test(String(pin ?? ''))) return false;
  const a = Buffer.from(pinHash(pin, lock.salt), 'hex');
  const b = Buffer.from(lock.hash, 'hex');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};
// Five wrong PINs in a row -> wait 30 seconds before the next try. One counter
// for this PC's lock screen and for pairing a phone (v1.10.85).
const pinTries = createTryLimiter();
// v1.10.85 (review) - PINs typed on the network (pairing, a phone's lock
// screen) count on their own, so a phone cannot keep this PC's lock screen
// waiting.
const networkPinTries = createTryLimiter();
const currentLock = () => {
  const meta = readJSON(META_PATH, {});
  const reset = RESET_PIN_FILES.filter((f) => fs.existsSync(f));
  if (reset.length) {
    if (meta[LOCK_KEY]) { delete meta[LOCK_KEY]; writeJSON(META_PATH, meta); }
    for (const f of reset) { try { fs.unlinkSync(f); } catch { /* removed already */ } }
    console.log('[lock] RESET-PIN file found: PIN lock removed');
    // v1.10.85 - no PIN, no phone access (as when the PIN is turned off).
    if (phoneState.enabled) { savePhoneState({ ...phoneState, enabled: false }); stopPhoneListener(); }
    return null;
  }
  return meta[LOCK_KEY] || null;
};
// Checks a PIN; answers the response itself (and returns false) when it is
// wrong or the user must wait.
// v1.10.90 (#288) - match() says whose it is; one wrong PIN is one wrong try,
// however many staff PINs it was compared with.
const checkPinWith = (res, match) => {
  const tries = res.req?.socket.encrypted ? networkPinTries : pinTries;
  const wait = tries.wait();
  if (wait > 0) { res.status(429).json({ ok: false, error: 'Too many wrong tries', code: 'wait', wait }); return null; }
  const who = match();
  // Only the owner's PIN clears the wrong tries: a staff member typing their
  // own PIN between guesses must not reset the count and so brute-force the
  // owner's PIN (security review, v1.10.90).
  if (who) { if (who === true || who.owner) tries.reset(); return who; }
  const triesLeft = tries.fail();
  res.status(401).json({ ok: false, error: 'wrong-pin', code: 'wrong-pin', triesLeft });
  return null;
};
const checkPin = (res, lock, pin) => !!checkPinWith(res, () => pinMatches(lock, pin));

// ---- staff logins (v1.10.90, #288) ----
// meta.json staffLogins: [{ id, name, salt, hash, length, can: [ticks] }]. Each
// PIN is stored as the owner's is (a salted scrypt hash), never in plain text,
// and never sent to the browser (staffPublic). They work only while the owner
// has a PIN: without one there is no lock screen to type them on.
const staffList = () => {
  const v = readJSON(META_PATH, {})[STAFF_KEY];
  return Array.isArray(v) ? v.filter((x) => x && typeof x.id === 'string' && x.salt && x.hash) : [];
};
const staffPublic = (x) => (x ? { id: x.id, name: x.name, length: x.length, can: cleanTicks(x.can) } : null);
// { owner: true } for the owner's PIN, the staff entry for a staff PIN, else null.
const whosePin = (lock, pin) => (pinMatches(lock, pin) ? { owner: true } : staffList().find((x) => pinMatches(x, pin)) || null);
const checkAnyPin = (res, lock, pin) => checkPinWith(res, () => whosePin(lock, pin));
// The staff member a request comes from: a paired device opened with a staff
// PIN (the PC's own requests: null, see the staff check near the top). One
// whose login was removed may do nothing until the owner's PIN is typed.
function staffOf(req) {
  const id = req.device?.staffId;
  if (!id) return null;
  return staffPublic(staffList().find((x) => x.id === id)) || { id, name: '', length: 0, can: [] };
}
// v1.10.90 (#288, review) - a "credit-transferred-out" entry a staff login adds
// to a saved invoice: its overpayment moved to a new invoice, saved just before
// (utils/clientCredit.js), which must already take at least that much from it.
function creditMovedTo(entry, before, after) {
  const amt = Number(entry?.amount);
  if (!Number.isFinite(amt) || amt >= 0 || typeof entry.creditTargetBillId !== 'string' || entry.creditTargetBillId === before.id) return false;
  const sum = (list) => list.reduce((s, p) => s + (Number(p?.amount) || 0), 0);
  const saved = Array.isArray(before.payments) ? before.payments : [];
  const all = Array.isArray(after.payments) ? after.payments : [];
  const isOut = (p) => p?.mode === 'credit-transferred-out' && Number(p.amount) < 0;
  // All new transfers together: no more than the saved overpayment.
  const overpaid = Math.max(0, sum(saved) - amountDue(before));
  if (-sum(all.slice(saved.length).filter(isOut)) > overpaid + 0.01) return false;
  // All transfers to this target, old and new: no more than it took from here.
  const target = readJSON(path.join(DATA_DIR, 'bills', safeFileName(entry.creditTargetBillId) + '.json'), null);
  const taken = sum((target?.payments || []).filter((p) => p?.mode === 'credit-applied' && (p.creditSourceBillIds || []).includes(before.id)));
  const moved = -sum(all.filter((p) => isOut(p) && p.creditTargetBillId === entry.creditTargetBillId));
  return moved <= taken + 0.01;
}
// Who made a saved invoice, receipt or purchase: kept from its first save. A
// staff phone's name comes from the server; the PC's app sends its own.
function madeByFor(req, before, sent) {
  if (before) return before.madeBy || '';
  return req.staff ? req.staff.name : cleanStaffName(sent?.madeBy);
}
const setDeviceStaff = (deviceId, staffId) => {
  if (!deviceId) return;
  const devices = phoneState.devices.map((d) => {
    if (d.id !== deviceId) return d;
    const { staffId: _was, ...rest } = d;
    return staffId ? { ...rest, staffId } : rest;
  });
  savePhoneState({ ...phoneState, devices });
};

app.get('/api/lock', (req, res) => {
  const lock = currentLock();
  // v1.10.86 - "Forgot PIN?" names the exact folder for the RESET-PIN file, on
  // this PC only (a paired phone is told to do it on the PC; its requests come
  // over the encrypted phone connection).
  const onPc = lock && !req.socket.encrypted;
  // v1.10.90 (#288) - every PIN length in use, and on a paired phone whose
  // PIN it was opened with (`me`: null = the owner).
  const staff = lock ? staffList() : [];
  res.json({
    enabled: !!lock, length: lock?.length || 0,
    lengths: [...new Set([lock?.length, ...staff.map((x) => x.length)].filter(Boolean))], staffOn: staff.length > 0,
    ...(req.device ? { me: staffOf(req) } : {}),
    ...(onPc ? { resetFolder: RESET_PIN_FOLDER, os: process.platform } : {}),
  });
});
// The folder named on the lock screen: the books folder, except on a ZIP copy,
// where that is the hidden _system folder - there the visible folder above it
// (also one of RESET_PIN_FILES' folders).
const RESET_PIN_FOLDER = APP_HOME === __dirname && path.basename(__dirname) === '_system' ? path.dirname(__dirname) : APP_HOME;

// v1.10.86 - "Forgot PIN?" -> Open the folder: the folder where RESET-PIN goes
// (APP_HOME is one of RESET_PIN_FILES' folders and always writable). It only
// opens the folder; making the file is still done by the person at this PC.
// PC-only like every /api/control-panel/ route (phoneAccess.js isPcOnly).
app.post('/api/control-panel/open-reset-folder', (req, res) => {
  try {
    if (isWindows) spawn('explorer.exe', [RESET_PIN_FOLDER], { detached: true }).unref();
    else if (process.platform === 'darwin') spawn('open', [RESET_PIN_FOLDER], { detached: true }).unref();
    else spawn('xdg-open', [RESET_PIN_FOLDER], { detached: true }).unref();
    res.json({ ok: true });
  } catch (e) { res.json({ ok: false, error: e.message }); }
});

// v1.10.90 (#288) - answers whose PIN it is (staff: null = the owner). On a
// paired phone the device is that person from now on, checked by the server.
app.post('/api/lock/verify', (req, res) => {
  const lock = currentLock();
  if (!lock) return res.json({ ok: true, staff: null });
  const who = checkAnyPin(res, lock, req.body?.pin);
  if (!who) return undefined;
  const staff = who.owner ? null : staffPublic(who);
  if (req.device && (req.device.staffId || null) !== (staff?.id || null)) setDeviceStaff(req.device.id, staff?.id);
  return res.json({ ok: true, staff });
});

// The staff list for Settings (no hashes). The owner's only: a staff phone is refused.
app.get('/api/lock/staff', (req, res) => {
  if (req.staff) return staffRefuse(res);
  return res.json({ pinSet: !!currentLock(), staff: staffList().map(staffPublic) });
});

// Add ({ staff: { name, pin, can } }) or change ({ staff: { id, name, pin?, can } })
// a staff login. The owner's PIN must come with it (ownerPin), on the lock
// screen's wrong-try counter. A staff PIN must differ from the owner's and from
// every other staff PIN: the PIN says who is opening the app.
app.post('/api/lock/staff', (req, res) => {
  const lock = currentLock();
  if (!lock) return res.status(409).json({ error: 'Set your own PIN first', code: 'pin-needed' });
  const sent = req.body?.staff;
  if (!sent || typeof sent !== 'object') return errRes(res, 400, 'bad-request');
  const name = cleanStaffName(sent.name);
  const pin = sent.pin === undefined || sent.pin === null || sent.pin === '' ? null : String(sent.pin);
  const list = staffList();
  const old = sent.id ? list.find((x) => x.id === sent.id) : null;
  if (sent.id && !old) return errRes(res, 404, 'not-found');
  if (!name) return res.status(400).json({ error: 'Type a name', code: 'name-needed' });
  if ((!old && !pin) || (pin !== null && !PIN_RE.test(pin))) return res.status(400).json({ error: 'The PIN must be 6 or 8 digits', code: 'bad-pin' });
  if (!checkPin(res, lock, req.body?.ownerPin)) return undefined;
  if (list.some((x) => x.id !== old?.id && x.name.toLowerCase() === name.toLowerCase())) return res.status(409).json({ error: 'Another staff login has this name', code: 'name-taken' });
  if (pin !== null && (pinMatches(lock, pin) || list.some((x) => x.id !== old?.id && pinMatches(x, pin)))) {
    return res.status(409).json({ error: 'This PIN is already used. Pick another one.', code: 'pin-taken' });
  }
  const salt = pin !== null ? crypto.randomBytes(16).toString('hex') : old.salt;
  const entry = {
    id: old?.id || `stl_${Date.now().toString(36)}${crypto.randomBytes(3).toString('hex')}`,
    name, can: cleanTicks(sent.can),
    salt, hash: pin !== null ? pinHash(pin, salt) : old.hash, length: pin !== null ? pin.length : old.length,
  };
  const meta = readJSON(META_PATH, {});
  meta[STAFF_KEY] = old ? list.map((x) => (x.id === old.id ? entry : x)) : [...list, entry];
  writeJSON(META_PATH, meta);
  return res.json({ ok: true, staff: staffPublic(entry) });
});

// Remove a staff login ({ ownerPin }); the phones it opened are unpaired.
app.post('/api/lock/staff/:id/remove', (req, res) => {
  const lock = currentLock();
  const list = staffList();
  if (!list.some((x) => x.id === req.params.id)) return errRes(res, 404, 'not-found');
  if (lock && !checkPin(res, lock, req.body?.ownerPin)) return undefined;
  const meta = readJSON(META_PATH, {});
  const rest = list.filter((x) => x.id !== req.params.id);
  if (rest.length) meta[STAFF_KEY] = rest; else delete meta[STAFF_KEY];
  writeJSON(META_PATH, meta);
  const devices = phoneState.devices.filter((d) => d.staffId !== req.params.id);
  if (devices.length !== phoneState.devices.length) savePhoneState({ ...phoneState, devices });
  return res.json({ ok: true });
});

// Turn on, change ({ pin }) or turn off ({ pin: null }). When a PIN is
// already set, the current one must come with it.
app.post('/api/lock/set', (req, res) => {
  const { pin, currentPin } = req.body || {};
  if (pin !== null && !PIN_RE.test(String(pin ?? ''))) return errRes(res, 400, 'bad-request');
  const lock = currentLock();
  if (lock && !checkPin(res, lock, currentPin)) return undefined;
  // v1.10.90 (#288, review) - the owner's PIN must not open a staff login too.
  if (pin !== null && staffList().some((x) => pinMatches(x, pin))) {
    return res.status(409).json({ error: 'This PIN is already used. Pick another one.', code: 'pin-taken' });
  }
  const meta = readJSON(META_PATH, {});
  if (pin === null) delete meta[LOCK_KEY];
  else {
    const salt = crypto.randomBytes(16).toString('hex');
    meta[LOCK_KEY] = { salt, hash: pinHash(pin, salt), length: String(pin).length };
  }
  writeJSON(META_PATH, meta);
  // v1.10.85 - no PIN, no pairing: phone access goes off with the PIN (paired
  // devices are kept for when both are turned on again).
  if (pin === null && phoneState.enabled) { savePhoneState({ ...phoneState, enabled: false }); stopPhoneListener(); }
  return res.json({ ok: true, enabled: pin !== null });
});

// ========================
// PHONE / TABLET ACCESS (v1.10.85)
// ========================
// "Use on phone or tablet" (Settings -> Privacy & Security). Off: nothing
// listens on the network, exactly as before. On: a second listener, HTTPS
// with this PC's own certificate, on port 47443 of every network address
// (src/utils/phoneAccess.js has the checks every request there must pass).
// Pairing: the PC shows a QR code holding a one-time code (10 minutes), the
// phone types the app's PIN and gets a long random token as an HttpOnly
// cookie. Only the token's hash is kept, in data/phone-access/ with the
// certificate and its private key; that folder is never put in a backup.
//
// A server with no screen (the NAS Docker image) sets FGSB_PHONE_ACCESS=1:
// always on (it is the only way in), the PIN from FGSB_PIN if none is set, and
// the pairing code for the first device is printed in its log.
const PHONE_DIR = path.join(DATA_DIR, 'phone-access');
const PHONE_FILE = path.join(PHONE_DIR, 'settings.json');
const PHONE_KEY = path.join(PHONE_DIR, 'key.pem');
const PHONE_CERT = path.join(PHONE_DIR, 'cert.pem');
// (PHONE_HEADLESS, FGSB_PHONE_ACCESS=1, is read at the top: the gate needs it.)
const PHONE_PORT = (() => { const n = Number(process.env.FGSB_PHONE_PORT); return Number.isInteger(n) && n >= 1024 && n <= 65535 ? n : DEFAULT_PHONE_PORT; })();
// The tests listen on 127.0.0.1 only (no firewall question); never set otherwise.
const PHONE_LISTEN = process.env.FGSB_PHONE_LISTEN === '127.0.0.1' ? '127.0.0.1' : '0.0.0.0';
const PHONE_EXTRA_HOSTS = String(process.env.FGSB_PHONE_HOSTS || '').split(',').map((h) => h.trim().toLowerCase()).filter(Boolean);
const phoneHostNames = () => [os.hostname(), `${os.hostname()}.local`, ...PHONE_EXTRA_HOSTS];
// v1.10.86 - guide / guidePort / guideSockets: the guide page (see startGuideListener).
const phone = { server: null, sockets: new Set(), error: '', fingerprint: '', guide: null, guidePort: 0, guideSockets: new Set() };
const pairing = createPairing();

const readPhoneState = () => {
  const s = readJSON(PHONE_FILE, null) || {};
  return { enabled: s.enabled === true, devices: Array.isArray(s.devices) ? s.devices.filter((d) => d && d.id && /^[0-9a-f]{64}$/.test(d.hash)) : [] };
};
let phoneState = readPhoneState();
function savePhoneState(next) {
  makeDir(PHONE_DIR);
  writeFileAtomic(PHONE_FILE, JSON.stringify(next, null, 2));
  phoneState = next;
}
function deviceForToken(token) {
  if (!token) return null;
  const hash = hashToken(token);
  const device = phoneState.devices.find((d) => d.hash === hash);
  if (!device) return null;
  // Last seen, written at most once a minute per device.
  if (Date.now() - (device.lastSeen || 0) > 60000) {
    try { savePhoneState({ ...phoneState, devices: phoneState.devices.map((d) => (d.id === device.id ? { ...d, lastSeen: Date.now() } : d)) }); } catch { /* best effort */ }
  }
  return device;
}

// Made once, renewed only when damaged or near its end: a new certificate is a
// new fingerprint and one more browser warning on every phone.
function phoneCertificate() {
  try {
    const key = fs.readFileSync(PHONE_KEY, 'utf8');
    const cert = fs.readFileSync(PHONE_CERT, 'utf8');
    if (certStillGood(cert, key)) return { key, cert, fingerprint256: new crypto.X509Certificate(cert).fingerprint256 };
  } catch { /* none yet */ }
  const isIp = (h) => /^\d+\.\d+\.\d+\.\d+$/.test(h);
  const made = makeSelfSignedCert({ names: phoneHostNames().filter((h) => !isIp(h)), ips: [...lanAddresses(), ...PHONE_EXTRA_HOSTS.filter(isIp)], commonName: `Free GST Billing on ${os.hostname()}` });
  makeDir(PHONE_DIR);
  fs.writeFileSync(PHONE_KEY, made.key, { mode: 0o600 });
  fs.writeFileSync(PHONE_CERT, made.cert);
  console.log("[phone] Made this PC's own HTTPS certificate");
  return made;
}

function startPhoneListener() {
  if (phone.server) return;
  if (!currentLock()) { phone.error = 'Set a PIN first: a phone must type it to pair.'; console.warn(`[phone] ${phone.error}`); return; }
  let tls;
  try { tls = phoneCertificate(); } catch (err) { phone.error = `Could not make the HTTPS certificate (${err.code || err.message}).`; logFatal(err, 'phone'); return; }
  phone.fingerprint = tls.fingerprint256;
  const server = https.createServer({ key: tls.key, cert: tls.cert, minVersion: 'TLSv1.2' }, app);
  // v1.10.85 (review) - a device on the Wi-Fi cannot hold sockets open.
  server.headersTimeout = 20000;
  server.requestTimeout = 120000;
  server.maxConnections = 64;
  // Refused before the TLS handshake: anything not on the local network.
  server.on('connection', localNetworkOnly(phone.sockets));
  server.on('error', (err) => {
    phone.error = err.code === 'EADDRINUSE' || err.code === 'EACCES'
      ? `Port ${PHONE_PORT} is used by another program, so phones cannot connect. Close that program, then turn this off and on again.`
      : `Could not open the network connection (${err.code || err.message}).`;
    console.warn(`[phone] ${phone.error}`);
    if (phone.server === server) { phone.server = null; stopGuideListener(); }
  });
  server.listen(PHONE_PORT, PHONE_LISTEN, () => {
    phone.error = '';
    console.log(`  Phone / tablet access is on: ${phoneUrls()[0] || `https://<this-pc-address>:${PHONE_PORT}`}`);
    announceFirstPairing();
    if (phone.server === server) startGuideListener();
  });
  phone.server = server;
}

// A connection from outside the local network is cut before anything is read.
// v1.10.86 - perIp: at most that many open connections from one address.
function localNetworkOnly(sockets, perIp = Infinity) {
  return (socket) => {
    if (!isPrivateIp(socket.remoteAddress) && !isLoopbackIp(socket.remoteAddress)) { socket.destroy(); return; }
    let same = 0;
    for (const s of sockets) if (s.remoteAddress === socket.remoteAddress) same += 1;
    if (same >= perIp) { socket.destroy(); return; }
    sockets.add(socket);
    socket.on('close', () => sockets.delete(socket));
  };
}

// v1.10.86 - the guide page: what the QR code opens first, before the
// browser's "Your connection is not private" warning (src/utils/pairPage.js
// guidePageHtml). Plain HTTP on the phone port + 1, open only while the phone
// listener is. It answers GET / with that one page and nothing else: this
// listener never reaches the app (no API, no app files, no cookies, no data),
// with the phone listener's local-network and Host checks. The pairing code
// rides after # in the QR link, so it is never sent over plain HTTP.
// Not on a server with no screen (Docker): it publishes the HTTPS port only,
// and its log links straight there. Windows Firewall allows Node.js as a
// program (all its ports), so this second port asks nothing new.
function guidePage(req, res) {
  // A request with a body, or that is not GET / HEAD, gets its answer and
  // the connection is closed (nothing here reads a body).
  const readOnly = req.method === 'GET' || req.method === 'HEAD';
  if (!readOnly || Number(req.headers['content-length']) > 0 || req.headers['transfer-encoding'] !== undefined) {
    res.setHeader('Connection', 'close');
    res.on('finish', () => req.socket.destroySoon());
  }
  const send = (status, text, extra = {}) => {
    res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...extra });
    res.end(text);
  };
  const ip = req.socket.remoteAddress;
  if (!phone.server || (!isPrivateIp(ip) && !isLoopbackIp(ip))) return send(403, 'Phone access is turned off on the PC.');
  if (!hostAllowed(req.headers.host, phoneHostNames())) return send(403, 'Open the address shown on the PC.');
  if (!readOnly) return send(405, 'Not allowed.', { Allow: 'GET, HEAD' });
  if (String(req.url).split('?')[0] !== '/') return send(404, 'Not found.');
  // hostAllowed let only an IP address or this PC's name through.
  const address = String(req.headers.host).trim().replace(/:\d+$/, '');
  const nonce = crypto.randomBytes(16).toString('base64');
  res.writeHead(200, {
    'Content-Type': 'text/html; charset=utf-8', 'Content-Security-Policy': guidePageCsp(nonce), 'Cache-Control': 'no-store',
    'X-Frame-Options': 'DENY', 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'no-referrer',
  });
  return res.end(guidePageHtml({ fingerprint: shortFingerprint(phone.fingerprint), address, pairUrl: `https://${address}:${PHONE_PORT}/pair`, nonce }));
}
function startGuideListener() {
  if (PHONE_HEADLESS || phone.guide) return;
  // Never a port the app itself may take (its own, or its start-up range).
  const port = guidePortFor(PHONE_PORT, activeServer?.address()?.port);
  if (!port) { console.warn(`[phone] No phone guide page: port ${PHONE_PORT + 1} is in the app's own port range. The QR code goes straight to the HTTPS address.`); return; }
  const server = http.createServer({ connectionsCheckingInterval: 2000, keepAliveTimeout: 2000 }, guidePage);
  server.headersTimeout = 10000;
  server.requestTimeout = 15000;
  server.maxConnections = 32;
  server.on('connection', localNetworkOnly(phone.guideSockets, 8));
  // Not fatal: the QR code then goes straight to the HTTPS address.
  server.on('error', (err) => {
    console.warn(`[phone] The phone guide page could not open on port ${port} (${err.code || err.message}); the QR code goes straight to the HTTPS address.`);
    if (phone.guide === server) phone.guide = null;
  });
  server.listen(port, PHONE_LISTEN, () => console.log(`  Phone guide page: ${guideUrls()[0] || `http://<this-pc-address>:${port}`}`));
  phone.guide = server;
  phone.guidePort = port;
}
function stopGuideListener() {
  const server = phone.guide;
  if (!server) return;
  phone.guide = null;
  server.close();
  for (const socket of phone.guideSockets) socket.destroy();
  phone.guideSockets.clear();
}

// Off means off at once: open connections are cut, not left to finish.
function stopPhoneListener() {
  stopGuideListener();
  const server = phone.server;
  if (!server) return;
  phone.server = null;
  pairing.clear();
  server.close();
  for (const socket of phone.sockets) socket.destroy();
  phone.sockets.clear();
  console.log('  Phone / tablet access is off.');
}

// Headless: while no device is paired, the log shows a pairing code, and a
// fresh one once the last has run out (docker logs free-gst-billing).
function announceFirstPairing() {
  if (!PHONE_HEADLESS || !phone.server || phoneState.devices.length || pairing.active()) return;
  const { code } = pairing.issue();
  // v1.10.86 (#207) - Docker Desktop on the same PC: 127.0.0.1 works (an IP is always allowed).
  const where = PHONE_EXTRA_HOSTS[0] || '127.0.0.1';
  // v1.10.86 - the code after #, as in the QR code: never sent to a server.
  console.log(`\n  Pair your first phone, tablet or PC: open https://${where}:${PHONE_PORT}/pair#code=${code}`);
  console.log(`  (or open https://${where}:${PHONE_PORT}/pair and type the code ${code}). It works for 10 minutes; a new one is printed here after that.\n`);
}
if (PHONE_HEADLESS) setInterval(announceFirstPairing, 30 * 1000).unref();

// The addresses a phone types. In a container its own addresses mean nothing
// outside: there, the address a paired device came in by, or FGSB_PHONE_HOSTS.
const phoneUrls = (req) => {
  if (!PHONE_HEADLESS) return lanAddresses().map((ip) => `https://${ip}:${PHONE_PORT}`);
  if (req?.socket.encrypted) return [`https://${req.headers.host}`]; // checked by the gate
  return PHONE_EXTRA_HOSTS.map((h) => `https://${h}:${PHONE_PORT}`);
};
// v1.10.86 - the guide page's address for each of them (none in Docker, or
// when its port could not open).
const guideUrlFor = (httpsUrl) => (phone.guide?.listening ? httpsUrl.replace(/^https:/, 'http:').replace(/:\d+$/, `:${phone.guidePort}`) : '');
const guideUrls = () => (PHONE_HEADLESS ? [] : phoneUrls().map(guideUrlFor).filter(Boolean));
const phoneStatus = (req) => ({
  enabled: PHONE_HEADLESS || phoneState.enabled,
  headless: PHONE_HEADLESS,
  listening: !!phone.server?.listening,
  error: phone.error,
  port: PHONE_PORT,
  urls: phoneUrls(req),
  fingerprint: phone.fingerprint,
  shortFingerprint: shortFingerprint(phone.fingerprint),
  pinSet: !!currentLock(),
  // v1.10.90 (#288) - login: the staff member it was last opened as ('' = the owner).
  devices: phoneState.devices.map(({ id, name, pairedAt, lastSeen, staffId }) => ({
    id, name, pairedAt, lastSeen, thisDevice: req.device?.id === id,
    login: staffId ? (staffList().find((x) => x.id === staffId)?.name || 'a removed staff login') : '',
  })),
});

app.get('/api/phone-access', (req, res) => res.json(phoneStatus(req)));

// { enabled: true | false }. On needs a PIN; off closes the listener at once.
app.post('/api/phone-access', (req, res) => {
  if (PHONE_HEADLESS) return res.status(409).json({ error: 'Set by FGSB_PHONE_ACCESS on this server', code: 'headless' });
  const enabled = req.body?.enabled === true;
  if (enabled && !currentLock()) return res.status(409).json({ error: 'Set a PIN first', code: 'pin-needed' });
  savePhoneState({ ...phoneState, enabled });
  if (enabled) startPhoneListener(); else stopPhoneListener();
  // Listening finishes a moment later; the screen asks again for the result.
  return res.json(phoneStatus(req));
});

app.post('/api/phone-access/pairing-code', (req, res) => {
  if (!phone.server) return res.status(409).json({ error: 'Phone access is off', code: 'off' });
  const { code, expiresAt } = pairing.issue();
  // v1.10.86 - each address twice: the guide page (what the QR code opens:
  // it explains the browser's warning first) and the HTTPS pairing page
  // (shown as the fallback). The code is after #, never in a request.
  const urls = phoneUrls(req);
  const guide = PHONE_HEADLESS ? [] : urls.map(guideUrlFor);
  return res.json({
    code, expiresAt, shortFingerprint: shortFingerprint(phone.fingerprint),
    urls: urls.map((u) => `${u}/pair#code=${code}`),
    guideUrls: guide.map((u) => (u ? `${u}/#code=${code}` : '')),
  });
});

app.delete('/api/phone-access/devices/:id', (req, res) => {
  const devices = phoneState.devices.filter((d) => d.id !== req.params.id);
  if (devices.length === phoneState.devices.length) return errRes(res, 404, 'not-found');
  savePhoneState({ ...phoneState, devices });
  return res.json({ ok: true });
});

// ---- the phone's side (network listener only) ----
app.get('/pair', (req, res) => {
  if (!req.socket.encrypted) return res.redirect('/');
  const nonce = crypto.randomBytes(16).toString('base64');
  res.setHeader('Content-Security-Policy', pairPageCsp(nonce));
  res.setHeader('Cache-Control', 'no-store');
  return res.type('html').send(pairPageHtml({ fingerprint: shortFingerprint(phone.fingerprint), nonce }));
});

app.get('/api/pair/info', (req, res) => {
  if (!req.socket.encrypted) return errRes(res, 404, 'not-found');
  return res.json({ paired: !!deviceForToken(readCookie(req.headers.cookie, DEVICE_COOKIE)), name: deviceLabel(req.headers['user-agent']), shortFingerprint: shortFingerprint(phone.fingerprint) });
});

// { code, pin, name }: the one-time code first (no code, no PIN check), then
// the PIN, on the lock screen's wrong-try counter.
app.post('/api/pair', (req, res) => {
  if (!req.socket.encrypted) return errRes(res, 404, 'not-found');
  const lock = currentLock();
  if (!lock) return res.status(409).json({ error: 'There is no PIN on the PC, so pairing is turned off.', code: 'pin-needed' });
  const codeState = pairing.check(req.body?.code);
  if (codeState !== 'ok') {
    return res.status(403).json({ code: 'pairing-code', error: codeState === 'expired'
      ? 'This pairing code has run out (10 minutes). On the PC, show a new QR code and scan it again.'
      : 'This pairing link is not valid any more. On the PC, show a new QR code and scan it again.' });
  }
  // v1.10.90 (#288) - a staff member's PIN pairs the device as that person.
  const who = checkAnyPin(res, lock, req.body?.pin);
  if (!who) { if (res.statusCode === 401) pairing.wrongPin(); return undefined; }
  pairing.consume();
  const token = newToken();
  const device = { id: crypto.randomUUID(), name: cleanDeviceName(req.body?.name, req.headers['user-agent']), hash: hashToken(token), pairedAt: Date.now(), lastSeen: Date.now(), ...(who.owner ? {} : { staffId: who.id }) };
  savePhoneState({ ...phoneState, devices: [...phoneState.devices, device] });
  console.log(`[phone] Paired: ${device.name}`);
  res.setHeader('Set-Cookie', deviceCookie(token));
  return res.json({ ok: true });
});

// ========================
// EXPORT / IMPORT
// ========================
// v1.10.90 - also what the daily one-company backups are made from.
const exportAll = () => ({
  bills: readAllFromDir('bills'),
  profile: readJSON(PROFILE_PATH, DEFAULT_PROFILE),
  clients: readAllFromDir('clients'),
  termsTemplates: readAllFromDir('templates'),
  products: readAllFromDir('products'),
  expenses: readAllFromDir('expenses'),
  recurring: readAllFromDir('recurring'),
  receipts: readAllFromDir('receipts'),
  profiles: readAllFromDir('profiles'),
  purchases: readAllFromDir('purchases'),
  productions: readAllFromDir('productions'), // v1.10.83 (#115)
  purchaseOrders: readAllFromDir('purchase-orders'),
  debitNotes: readAllFromDir('debit-notes'), // v1.10.85 (#168)
  suppliers: readAllFromDir('suppliers'), // v1.10.87 (#194)
  stockAdjustments: readAllFromDir('stock-adjustments'), // v1.10.85
  cashBook: readAllFromDir('cash-book'),
  bankStatements: readAllFromDir('bank-statements'), // v1.10.85 (#175)
  transfers: readAllFromDir('transfers'), // v1.10.88 (#245)
  // v1.10.90 (#298, #297) - staff, attendance, job work, client material
  ...Object.fromEntries(Object.entries(WORK_FOLDERS).map(([dir, f]) => [f.key, readAllFromDir(dir)])),
  pictures: pictures.all(), // v1.10.90 (ERR-122) - the records hold only their addresses
  // v1.10.77 - never the PIN hash: a backup file can travel (email, Drive).
  meta: withoutLock(readJSON(META_PATH, {})),
  exportedAt: new Date().toISOString(),
});
app.get('/api/export', (req, res) => res.json(exportAll()));

app.post('/api/import', (req, res) => {
  // v1.10.0 — Match POST /api/bills' overwrite semantics for bills.
  // v1.10.31 — Data-F5.1 fix: overwrite gating now applies to EVERY
  // collection, not just bills. Previously clients / templates / products
  // / expenses / recurring / receipts / profiles / purchases / meta were
  // ALWAYS overwritten regardless of the `?overwrite` flag. A user
  // restoring an old backup expecting a bill-only merge lost every new
  // client / product / template they'd added since the backup — plus the
  // meta counter reset caused invoice-number 409 loops on next save.
  // Also v1.10.31 — Data-F12.2: after any import, scan the imported bills
  // and reconcile the meta counter with each prefix's max existing suffix
  // so the next reservation doesn't collide.
  const data = req.body;
  const overwrite = req.query.overwrite === '1' || req.query.overwrite === 'true';
  // v1.10.90 (ERR-122) - the pictures first, so no record points at a missing one.
  try { pictures.take(data?.pictures); } catch (err) { return errRes(res, 500, 'server-error', err); }
  const counts = {
    billCount: 0, billSkipped: 0,
    clientCount: 0, clientSkipped: 0,
    templateCount: 0, templateSkipped: 0,
    productCount: 0, productSkipped: 0,
    expenseCount: 0, expenseSkipped: 0,
    recurringCount: 0, recurringSkipped: 0,
    receiptCount: 0, receiptSkipped: 0,
    profileCount: 0, profileSkipped: 0,
    purchaseCount: 0, purchaseSkipped: 0,
    productionCount: 0, productionSkipped: 0,
    purchaseOrderCount: 0, purchaseOrderSkipped: 0,
    debitNoteCount: 0, debitNoteSkipped: 0,
    supplierCount: 0, supplierSkipped: 0,
    stockAdjustmentCount: 0, stockAdjustmentSkipped: 0,
    cashBookCount: 0, cashBookSkipped: 0,
    bankStatementCount: 0, bankStatementSkipped: 0,
    transferCount: 0, transferSkipped: 0,
  };

  // Helper: upsert one entity to a directory, honouring the overwrite flag.
  const upsertOne = (dirName, entity, countKey, skipKey) => {
    if (!entity?.id) return;
    const p = path.join(DATA_DIR, dirName, safeFileName(entity.id) + '.json');
    if (!overwrite && fs.existsSync(p)) { counts[skipKey]++; return; }
    const keptLock = dirName === 'profiles' ? readJSON(p, null)?.hideLock : null;
    writeJSON(p, keptLock ? { ...entity, hideLock: keptLock } : entity);
    counts[countKey]++;
  };
  writeHistory({ at: new Date().toISOString(), kind: 'books', action: overwrite ? 'imported-replace' : 'imported', id: '', number: '', date: '', from: req.socket.encrypted ? 'phone' : 'pc' });

  // Profile is a singleton (single file); overwrite-gated same way.
  if (data.profile) {
    if (overwrite || !fs.existsSync(PROFILE_PATH)) {
      writeJSON(PROFILE_PATH, data.profile);
    }
  }
  (data.bills || []).forEach(b => upsertOne('bills', b, 'billCount', 'billSkipped'));
  (data.clients || []).forEach(c => upsertOne('clients', c, 'clientCount', 'clientSkipped'));
  (data.termsTemplates || []).forEach(t => upsertOne('templates', t, 'templateCount', 'templateSkipped'));
  (data.products || []).forEach(p => upsertOne('products', p, 'productCount', 'productSkipped'));
  (data.expenses || []).forEach(e => upsertOne('expenses', e, 'expenseCount', 'expenseSkipped'));
  (data.recurring || []).forEach(r => upsertOne('recurring', r, 'recurringCount', 'recurringSkipped'));
  (data.receipts || []).forEach(r => upsertOne('receipts', r, 'receiptCount', 'receiptSkipped'));
  (data.profiles || []).forEach(p => upsertOne('profiles', p, 'profileCount', 'profileSkipped'));
  tidyFormerDetails(); // v1.10.91 (#328, security review)
  (data.purchases || []).forEach(p => upsertOne('purchases', p, 'purchaseCount', 'purchaseSkipped'));
  // v1.10.83 (#115) - saved as they are: the products in the same backup
  // already hold the stock these entries moved, so nothing is applied again.
  (data.productions || []).forEach(p => upsertOne('productions', p, 'productionCount', 'productionSkipped'));
  (data.purchaseOrders || []).forEach(p => upsertOne('purchase-orders', p, 'purchaseOrderCount', 'purchaseOrderSkipped'));
  // v1.10.85 (#168) - saved as they are: the products in the same backup
  // already hold the stock these returns moved.
  (data.debitNotes || []).forEach(p => upsertOne('debit-notes', p, 'debitNoteCount', 'debitNoteSkipped'));
  // v1.10.87 (#194) - saved suppliers.
  (data.suppliers || []).forEach(p => upsertOne('suppliers', p, 'supplierCount', 'supplierSkipped'));
  // v1.10.85 - stock adjustments, saved as they are (the products hold their stock).
  (data.stockAdjustments || []).forEach(a => upsertOne('stock-adjustments', a, 'stockAdjustmentCount', 'stockAdjustmentSkipped'));
  // v1.10.83 - a cash entry that fails the form's checks is skipped, not saved.
  (data.cashBook || []).forEach(c => { if (validateCashEntry(c)) counts.cashBookSkipped++; else upsertOne('cash-book', cleanCashEntry(c), 'cashBookCount', 'cashBookSkipped'); });
  // v1.10.85 (#175) - bank statements and their matches; one that fails the checks is skipped.
  (data.bankStatements || []).forEach(b => { if (badBankStatement(b) || !b.id) counts.bankStatementSkipped++; else upsertOne('bank-statements', b, 'bankStatementCount', 'bankStatementSkipped'); });
  // v1.10.88 (#245) - transfers and opening balances; one that fails the checks is skipped.
  (data.transfers || []).forEach(t => { if (validateTransfer(t) || !t.id) counts.transferSkipped++; else upsertOne('transfers', cleanTransfer(t), 'transferCount', 'transferSkipped'); });
  // v1.10.90 (#298, #297) - staff, attendance, job work, client material; one that fails the checks is skipped.
  for (const [dir, { key, check, clean }] of Object.entries(WORK_FOLDERS)) {
    counts[`${key}Count`] = 0; counts[`${key}Skipped`] = 0;
    (Array.isArray(data[key]) ? data[key] : []).forEach(r => { if (check(r) || !r.id) counts[`${key}Skipped`]++; else upsertOne(dir, clean(r), `${key}Count`, `${key}Skipped`); });
  }

  // meta.json — same gating. Previously always overwrote → counters could
  // regress below existing bill numbers → collision loop on next save.
  if (data.meta) {
    if (overwrite || !fs.existsSync(META_PATH)) {
      // The PIN on this PC stays as it is: a backup never sets, removes or
      // brings back an old PIN.
      // v1.10.85 - nor this PC's backup folder (as a restore keeps it).
      const here = readJSON(META_PATH, {});
      // v1.10.90 - nor its backup folder for each company.
      const { [BACKUP_FOLDER_KEY]: _folder, [COMPANY_FOLDERS_KEY]: _companyFolders, ...fromBackup } = withLock(data.meta, here[LOCK_KEY], here[STAFF_KEY]);
      const keptFolder = here[BACKUP_FOLDER_KEY] ? { ...fromBackup, [BACKUP_FOLDER_KEY]: here[BACKUP_FOLDER_KEY] } : fromBackup;
      const kept = here[COMPANY_FOLDERS_KEY] ? { ...keptFolder, [COMPANY_FOLDERS_KEY]: here[COMPANY_FOLDERS_KEY] } : keptFolder;
      // v1.10.85 - and the books stay closed (or open) as they are on this PC.
      const { [PERIOD_LOCK_KEY]: _theirLock, ...noPeriod } = kept;
      writeJSON(META_PATH, here[PERIOD_LOCK_KEY] ? { ...noPeriod, [PERIOD_LOCK_KEY]: here[PERIOD_LOCK_KEY] } : noPeriod);
    } else {
      // v1.10.79 (#95) - a merge keeps what is here and adds the backup's own
      // number series and the higher of each counter, so no number is reused.
      const meta = readJSON(META_PATH, {});
      const series = { ...(data.meta.invoiceNumberSeries || {}), ...(meta.invoiceNumberSeries || {}) };
      if (Object.keys(series).length) meta.invoiceNumberSeries = series;
      // v1.10.83 (#112) - and the backup's cost centres this PC does not have,
      // so the documents it brings in keep their cost centre.
      if (Array.isArray(data.meta.costCentres)) {
        const have = new Set((meta.costCentres || []).map((c) => c?.id));
        const added = data.meta.costCentres.filter((c) => c?.id && !have.has(c.id));
        if (added.length) meta.costCentres = [...(meta.costCentres || []), ...added];
      }
      // v1.10.90 - and Your fields this PC does not have (by id), so the
      // values the records bring in still show. A field here is kept as it is.
      if (Array.isArray(data.meta.customFieldDefs)) {
        const have = new Set((Array.isArray(meta.customFieldDefs) ? meta.customFieldDefs : []).map((f) => f?.id));
        const added = data.meta.customFieldDefs.filter((f) => f && typeof f === 'object' && typeof f.id === 'string' && !have.has(f.id));
        if (added.length) meta.customFieldDefs = [...(Array.isArray(meta.customFieldDefs) ? meta.customFieldDefs : []), ...added].slice(0, 60);
      }
      for (const [k, v] of Object.entries(data.meta)) {
        if (k.startsWith('counter_') && Number(v) > (Number(meta[k]) || 0)) meta[k] = Number(v);
        // v1.10.89 (#279) - what each business's new invoices start with.
        if (/^(invoiceDisplayOptions|defaultTermsId|lastTermsPreset|stockAlertSettings)@@/.test(k) && meta[k] == null) meta[k] = v;
      }
      writeJSON(META_PATH, meta);
    }
  }

  // v1.10.31 — Data-F12.2: reconcile meta counter with imported bill nums.
  // For every bill just imported (or already on disk), extract the numeric
  // suffix from its invoice number. Bump each `counter_<PREFIX>` in meta
  // to at least max(existing) so the next reservation doesn't collide.
  try {
    const meta = readJSON(META_PATH, {});
    const billFiles = fs.readdirSync(path.join(DATA_DIR, 'bills')).filter(f => f.endsWith('.json'));
    const maxByPrefix = {};
    const maxByKey = {};
    for (const f of billFiles) {
      let bill;
      try { bill = readJSON(path.join(DATA_DIR, 'bills', f), null); } catch { continue; }
      const num = String(bill?.invoiceNumber || bill?.id || '');
      // Extract prefix + last numeric suffix (e.g. INV/2026-27/0007 → prefix INV, suffix 7)
      const m = num.match(/^([A-Z]+)[\W_].*?(\d+)\s*$/i);
      if (!m) continue;
      const prefix = m[1].toUpperCase();
      const suffix = parseInt(m[2], 10);
      if (!Number.isFinite(suffix)) continue;
      if (!maxByPrefix[prefix] || suffix > maxByPrefix[prefix]) maxByPrefix[prefix] = suffix;
      // v1.10.79 (#95) - the counter this bill's series really uses: its own
      // business series (counter_INV@<GSTIN>) or the shared one, by type.
      // The leading-token bump above stays for per-type prefixes from Print
      // Settings, whose counter is named after the prefix itself.
      const typePrefix = INVOICE_TYPES[bill.invoiceType || bill.data?.invoiceType || 'tax-invoice']?.prefix;
      if (typePrefix) {
        const biz = businessKeyOf(bill.data?.profile || { gstin: bill.ownerGstin, businessName: bill.ownerName });
        const series = numberSeriesFor(meta.invoiceNumberSettings, meta.invoiceNumberSeries, biz);
        const head = formatDocNumber({ settings: { ...series, format: 'sequential', showFinYear: false }, typePrefix, next: 0 })
          .replace(/0+$/, '');
        if (num.toUpperCase().startsWith(head.toUpperCase())) {
          const key = counterKeyFor(typePrefix, series, biz);
          if (!maxByKey[key] || suffix > maxByKey[key]) maxByKey[key] = suffix;
        }
      }
    }
    let metaChanged = false;
    const wanted = { ...Object.fromEntries(Object.entries(maxByPrefix).map(([pfx, n]) => [`counter_${pfx}`, n])), ...maxByKey };
    for (const [key, maxNum] of Object.entries(wanted)) {
      const existing = Number(meta[key]) || 0;
      if (maxNum > existing) {
        meta[key] = maxNum;
        metaChanged = true;
      }
    }
    if (metaChanged) writeJSON(META_PATH, meta);
  } catch (err) {
    console.error('Post-import counter reconciliation failed:', err);
  }

  res.json({ ...counts, hasProfile: !!data.profile });
});

// ========================
// Save PDF to local folder
// ========================
const INVOICES_DIR = path.join(APP_HOME, 'Saved Invoices');
if (!fs.existsSync(INVOICES_DIR)) makeDir(INVOICES_DIR);

// v1.10.90 - copies kept when Settings -> Print & PDF -> Invoice PDFs says so:
// Saved Invoices\<Company>\<YYYY>\<MM Month>\<name>. { company, year, month }
// come from the page; each is made one safe folder name. null: no company.
function companyPdfFolder({ company, year, month } = {}) {
  if (!company || typeof company !== 'string') return null;
  const [thisYear, thisMonth] = yearMonthFolders('');
  const y = /^\d{4}$/.test(String(year || '')) ? String(year) : thisYear;
  const dir = path.join(INVOICES_DIR, safePathSegment(companySafeName(company), 'Company'), y, safePathSegment(month, thisMonth));
  return isPathInside(dir, INVOICES_DIR) ? dir : null;
}

app.post('/api/save-pdf', express.raw({ type: 'application/pdf', limit: '20mb' }), (req, res) => {
  try {
    // v1.10.0 — Path traversal fix. Previous filter stripped
    // `<>:"/\|?*` but NOT `..`, so `?client=..&month=..&name=x.bat`
    // resolved to `INVOICES_DIR/../../x.bat` and wrote attacker bytes
    // above the app root. safePathSegment collapses `..` and control
    // chars; the resolved-path guard below rejects anything that still
    // escapes INVOICES_DIR.
    const rawName = req.query.name || `invoice-${Date.now()}.pdf`;
    let safeName = safePathSegment(rawName, `invoice-${Date.now()}.pdf`);
    if (!safeName.toLowerCase().endsWith('.pdf')) safeName += '.pdf';

    // v1.10.90 - by company, year and month; without a company, the old
    // <client>\<Month Year> folders (older pages and the tests).
    const folderPath = req.query.company
      ? companyPdfFolder(req.query)
      : path.join(INVOICES_DIR, safePathSegment(req.query.client, 'General'),
        safePathSegment(req.query.month, new Date().toLocaleString('en-IN', { month: 'long', year: 'numeric' })));
    if (!folderPath) return errRes(res, 400, 'invalid-path');
    const filePath = path.join(folderPath, safeName);
    if (!isPathInside(filePath, INVOICES_DIR)) return errRes(res, 400, 'invalid-path');

    // v1.10.90 (#288, review) - a staff phone without Edit or cancel saved
    // invoices adds PDFs but never replaces one; its save goes on quietly.
    if (req.staff && !can(req.staff, 'editBills') && fs.existsSync(filePath)) {
      return res.json({ saved: false, kept: true, relPath: path.relative(APP_HOME, filePath).split(path.sep).join('/') });
    }
    if (!fs.existsSync(folderPath)) makeDir(folderPath);
    fs.writeFileSync(filePath, req.body);
    // v1.10.79 (#94) - a PDF saved now replaces any original kept for Undo of
    // a CANCELLED stamp, so an old copy can never come back over a new one.
    const keptOriginal = path.join(DATA_DIR, 'cancelled-pdf-originals', path.relative(INVOICES_DIR, filePath));
    if (isPathInside(keptOriginal, path.join(DATA_DIR, 'cancelled-pdf-originals')) && fs.existsSync(keptOriginal)) {
      try { fs.unlinkSync(keptOriginal); } catch { /* leave it */ }
    }
    // Don't leak absolute FS path — client only needs to know it saved
    // and where (relative). Absolute path revealed OS username +
    // install dir to any origin.
    res.json({ saved: true, relPath: path.relative(APP_HOME, filePath).split(path.sep).join('/') });
  } catch (err) {
    errRes(res, 500, 'server-error', err);
  }
});

// ========================
// Number series follow a renamed business (v1.10.79, #95)
// ========================
// An own series is filed under the business's GSTIN, or its name when it has
// none. When Settings saves the business under a new GSTIN or name, its series
// and counters move with it, so it keeps numbering where it was.
// v1.10.90 (#326) - a business saved under a corrected GSTIN or name keeps its
// own clients, products, suppliers and stock adjustments: their owner fields
// move from the old details to the new. { from: {gstin, businessName}, to: {...} }.
const OWNED_FOLDERS = ['clients', 'products', 'suppliers', 'stock-adjustments'];
app.post('/api/business-owner/rename', (req, res) => {
  if (req.staff && !can(req.staff, 'settings')) return staffRefuse(res, "Your login can't change the business details.");
  const { from, to } = req.body || {};
  const ok = (p) => p && typeof p === 'object' && !Array.isArray(p) && businessKeyOf(p);
  if (!ok(from) || !ok(to) || businessKeyOf(from) === businessKeyOf(to)) return errRes(res, 400, 'bad-request');
  // Only the business on screen may be renamed this way.
  if (businessKeyOf(to) !== businessKeyOf(openBusiness())) return errRes(res, 409, 'conflict');
  // A correction keeps the name or the GSTIN (security review): never another
  // business, saved or hidden, whose records would be pulled into this one.
  const same = (a, b) => { const x = String(a || '').trim().toLowerCase(); return !!x && x === String(b || '').trim().toLowerCase(); };
  const noGstin = !String(from.gstin || '').trim() && !String(to.gstin || '').trim();
  if (!same(from.businessName, to.businessName) && !same(from.gstin, to.gstin) && !noGstin) return errRes(res, 409, 'conflict');
  const fromKey = businessKeyOf(from);
  const others = allCompanies().filter((c) => businessKeyOf(c) !== businessKeyOf(to));
  if (others.some((c) => businessKeyOf(c) === fromKey || same(c.gstin, from.gstin) || same(c.businessName, from.businessName))) return errRes(res, 409, 'conflict');
  let moved = 0;
  for (const folder of OWNED_FOLDERS) {
    for (const rec of readAllFromDir(folder)) {
      if (!hasOwner(rec) || businessKeyOf({ gstin: rec.ownerGstin, businessName: rec.ownerName }) !== fromKey || !rec.id) continue;
      const file = path.join(DATA_DIR, folder, safeFileName(rec.id) + '.json');
      if (!isPathInside(file, path.join(DATA_DIR, folder))) continue;
      writeJSON(file, { ...rec, ...ownerFields(to) });
      moved += 1;
    }
    invalidateCache(folder);
  }
  carryLock(fromKey, businessKeyOf(to));
  res.json({ success: true, moved });
});

app.post('/api/number-series/rename', (req, res) => {
  const { from, to } = req.body || {};
  if (!from || !to || typeof from !== 'string' || typeof to !== 'string' || from === to) return errRes(res, 400, 'bad-request');
  const meta = readJSON(META_PATH, {});
  const series = meta.invoiceNumberSeries || {};
  // v1.10.90 (#326) - so does "keeps the shared numbering" (review: a business
  // added later would otherwise take it and this one get a new series).
  if (meta.numberSeriesOwner === from) { meta.numberSeriesOwner = to; writeJSON(META_PATH, meta); }
  if (!series[from] || series[to]) return res.json({ moved: false });
  series[to] = series[from];
  delete series[from];
  meta.invoiceNumberSeries = series;
  for (const key of Object.keys(meta)) {
    if (key.startsWith('counter_') && key.endsWith(`@${from}`)) {
      const target = key.slice(0, -from.length) + to;
      meta[target] = Math.max(Number(meta[target]) || 0, Number(meta[key]) || 0);
      delete meta[key];
    }
  }
  writeJSON(META_PATH, meta);
  return res.json({ moved: true });
});

// ========================
// CANCELLED on saved PDFs (v1.10.79, #94)
// ========================
// Cancelling an invoice stamps "CANCELLED" across every page of its PDF in
// Saved Invoices; Undo puts the original back, byte for byte. The original is
// kept under data/ (so backups carry it), never in the folder people browse.
const PDF_ORIGINALS_DIR = path.join(DATA_DIR, 'cancelled-pdf-originals');

// The copies of one invoice's PDF in Saved Invoices: <company>/<YYYY>/<MM Month>/<name>
// (v1.10.90, `where` = { company, year, month }), <client>/<month>/<name>, or
// loose in the folder.
function findSavedPdfs(fileName, clientName, where) {
  const safeClient = safePathSegment(clientName, 'General');
  const safeName = safePathSegment(fileName, 'Untitled.pdf');
  const out = [];
  const companyDir = companyPdfFolder(where);
  const byCompany = companyDir && path.join(companyDir, safeName);
  if (byCompany && isPathInside(byCompany, INVOICES_DIR) && fs.existsSync(byCompany)) out.push(byCompany);
  const clientDir = path.join(INVOICES_DIR, safeClient);
  if (isPathInside(clientDir, INVOICES_DIR) && fs.existsSync(clientDir)) {
    for (const month of fs.readdirSync(clientDir)) {
      const file = path.join(clientDir, month, safeName);
      if (isPathInside(file, INVOICES_DIR) && fs.existsSync(file)) out.push(file);
    }
  }
  const flat = path.join(INVOICES_DIR, safeName);
  if (isPathInside(flat, INVOICES_DIR) && fs.existsSync(flat)) out.push(flat);
  return out;
}

async function stampCancelled(bytes) {
  // Loaded here, not at start-up: if pdf-lib were ever missing (a failed
  // update), only this stamp would fail, never the whole app.
  const { PDFDocument, StandardFonts, rgb, degrees } = await import('pdf-lib');
  const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
  const font = await doc.embedFont(StandardFonts.HelveticaBold);
  const text = 'CANCELLED';
  const angle = 30;
  const rad = (angle * Math.PI) / 180;
  for (const page of doc.getPages()) {
    const { width, height } = page.getSize();
    const size = Math.min(width, height) / 6.5;
    const w = font.widthOfTextAtSize(text, size);
    // Start point that puts the middle of the rotated word at the page centre.
    const x = width / 2 - (w / 2) * Math.cos(rad) + (size / 3) * Math.sin(rad);
    const y = height / 2 - (w / 2) * Math.sin(rad) - (size / 3) * Math.cos(rad);
    page.drawText(text, { x, y, size, font, color: rgb(0.86, 0.15, 0.15), opacity: 0.28, rotate: degrees(angle) });
  }
  return doc.save();
}

// { fileName, clientName, cancelled } -> { updated: n }
app.post('/api/saved-pdf/cancel-mark', express.json(), async (req, res) => {
  try {
    const { fileName, clientName, cancelled } = req.body || {};
    if (!fileName || typeof cancelled !== 'boolean') return errRes(res, 400, 'bad-request');
    let updated = 0;
    let failed = 0;
    for (const file of findSavedPdfs(fileName, clientName, req.body)) {
      const original = path.join(PDF_ORIGINALS_DIR, path.relative(INVOICES_DIR, file));
      if (!isPathInside(original, PDF_ORIGINALS_DIR)) continue;
      // One copy that cannot be written (open in a PDF reader) never stops the rest.
      try {
        if (cancelled) {
          // Always stamp from the original, so cancelling twice never stamps twice.
          if (!fs.existsSync(original)) { ensureDir(path.dirname(original)); fs.copyFileSync(file, original); }
          fs.writeFileSync(file, await stampCancelled(fs.readFileSync(original)));
          updated++;
        } else if (fs.existsSync(original)) {
          fs.copyFileSync(original, file);
          fs.unlinkSync(original);
          updated++;
        }
      } catch (err) {
        failed++;
        console.warn('[pdf] CANCELLED stamp/undo failed:', err.message);
      }
    }
    return res.json({ updated, failed });
  } catch (err) {
    return errRes(res, 500, 'server-error', err);
  }
});

// ========================
// Move saved PDF to Trash
// ========================
const TRASH_DIR = path.join(APP_HOME, 'Trash');

if (!fs.existsSync(TRASH_DIR)) makeDir(TRASH_DIR);

app.post('/api/trash-pdf', express.json(), (req, res) => {
  try {
    const { fileName, clientName } = req.body;
    if (!fileName) return errRes(res, 400, 'bad-request');

    // v1.10.0 — Path traversal fix (see save-pdf comment). Prior code
    // didn't strip `..` so `fileName: '../../../etc/passwd'` moved
    // arbitrary local files into the Trash.
    const safeClient = safePathSegment(clientName, 'General');
    const safeName = safePathSegment(fileName, 'Untitled.pdf');

    const clientDir = path.join(INVOICES_DIR, safeClient);
    // Extra guard — reject if the constructed client dir somehow escaped.
    if (!isPathInside(clientDir, INVOICES_DIR)) return errRes(res, 400, 'invalid-path');
    let found = false;

    // v1.10.90 - a copy filed by company, year and month goes to the same folders in Trash.
    const companyDir = companyPdfFolder(req.body);
    const byCompany = companyDir && path.join(companyDir, safeName);
    const byCompanyTrash = byCompany && path.join(TRASH_DIR, path.relative(INVOICES_DIR, byCompany));
    if (byCompany && isPathInside(byCompany, INVOICES_DIR) && isPathInside(byCompanyTrash, TRASH_DIR) && fs.existsSync(byCompany)) {
      makeDir(path.dirname(byCompanyTrash));
      try {
        fs.renameSync(byCompany, byCompanyTrash);
      } catch {
        fs.copyFileSync(byCompany, byCompanyTrash);
        fs.unlinkSync(byCompany);
      }
      found = true;
    }

    if (!found && fs.existsSync(clientDir)) {
      const months = fs.readdirSync(clientDir).filter(f => {
        try { return fs.statSync(path.join(clientDir, f)).isDirectory(); } catch { return false; }
      });
      for (const month of months) {
        const filePath = path.join(clientDir, month, safeName);
        if (!isPathInside(filePath, INVOICES_DIR)) continue;
        if (fs.existsSync(filePath)) {
          const trashPath = path.join(TRASH_DIR, safeClient, month);
          const trashFile = path.join(trashPath, safeName);
          if (!isPathInside(trashFile, TRASH_DIR)) return errRes(res, 400, 'invalid-path');
          if (!fs.existsSync(trashPath)) makeDir(trashPath);
          try {
            fs.renameSync(filePath, trashFile);
          } catch {
            fs.copyFileSync(filePath, trashFile);
            fs.unlinkSync(filePath);
          }
          found = true;
          break;
        }
      }
    }

    if (!found) {
      const flatPath = path.join(INVOICES_DIR, safeName);
      if (isPathInside(flatPath, INVOICES_DIR) && fs.existsSync(flatPath)) {
        const trashPath = path.join(TRASH_DIR, safeClient);
        const trashFile = path.join(trashPath, safeName);
        if (isPathInside(trashFile, TRASH_DIR)) {
          if (!fs.existsSync(trashPath)) makeDir(trashPath);
          try {
            fs.renameSync(flatPath, trashFile);
          } catch {
            fs.copyFileSync(flatPath, trashFile);
            fs.unlinkSync(flatPath);
          }
          found = true;
        }
      }
    }

    res.json({ trashed: found });
  } catch (err) {
    errRes(res, 500, 'server-error', err);
  }
});

// ========================
// Version check
// ========================
const pkg = JSON.parse(fs.readFileSync(path.join(__dirname, 'package.json'), 'utf-8'));

// The Linux packages, the Docker image and the Mac app carry install-kind.txt
// ("deb", "appimage", "docker", "macapp"). They are updated by installing the
// new package, so the ZIP updater never runs there and the app says what to
// do instead (src/utils/installKind.js).
const INSTALL_KIND = (() => {
  try { return fs.readFileSync(path.join(__dirname, 'install-kind.txt'), 'utf-8').trim(); } catch { return ''; }
})();
const updateHint = (latest) => updateHintFor(INSTALL_KIND, latest);
const UPDATE_DOWNLOAD_URL = updateDownloadUrlFor(INSTALL_KIND);

// v1.10.84 - also who is answering: the process and lock id (a second server
// checks "is the lock's server really the one on that port?") and the books
// folder (the Windows launcher opens a running server only if it serves ITS
// books, not an old copy's on the same port).
app.get('/api/version', (req, res) => {
  // Not the folder to a phone (it names the Windows user).
  res.json({ current: pkg.version, pid: process.pid, lockId: LOCK_ID, books: req.socket.encrypted ? undefined : APP_HOME });
});

// v1.10.83 - the browser's Problem log copies each entry here, so errors.log
// holds both sides of a failure. Redacted again (never trust the sender), one
// line per entry, capped fields, and at most 30 a minute so a looping screen
// cannot fill the disk (rotateErrorsIfLarge caps the file as well).
const clientErrorTimes = [];
app.post('/api/client-errors', (req, res) => {
  const now = Date.now();
  while (clientErrorTimes.length && now - clientErrorTimes[0] > 60_000) clientErrorTimes.shift();
  if (clientErrorTimes.length >= 30) return res.status(429).json({ error: 'Too many reports', code: 'rate-limited' });
  const b = req.body;
  if (!b || typeof b !== 'object' || Array.isArray(b)) return errRes(res, 400, 'bad-request');
  const field = (v, n) => ((typeof v === 'string' || typeof v === 'number') ? redact(String(v)).replace(/\s*[\r\n]+\s*/g, ' | ').slice(0, n) : '');
  const message = field(b.message, 500);
  if (!message) return errRes(res, 400, 'bad-request');
  clientErrorTimes.push(now);
  const api = b.api && typeof b.api === 'object'
    ? `${field(b.api.method, 10)} ${field(String(b.api.path || '').split('?')[0], 120)} -> ${Number(b.api.status) || 0} ` : '';
  const stack = field(b.stack, 1500);
  const line = `[${new Date().toISOString()}] [client:${field(b.kind, 20) || 'error'}] v${field(b.version, 20)} screen=${field(b.view, 30)} ${api}${message}${stack ? ` | ${stack}` : ''} | ${field(b.browser, 80)}`;
  try {
    rotateErrorsIfLarge();
    fs.appendFileSync(ERRORS_LOG, line + '\n', 'utf-8');
  } catch { /* disk full or read-only: the browser keeps its copy */ }
  res.json({ ok: true });
});

// v1.10.83 - read-only tail of errors.log for the Problem log page, each line
// redacted and cut to 500 characters. Reads only the last 64 KB.
// v1.10.90 - tidied (tidyErrorLog): one line per problem, last 30 days.
app.get('/api/errors-log', (req, res) => {
  res.json({ lines: tidyErrorLog(tailLines(ERRORS_LOG, 2000).join('\n')).map((l) => redact(l).slice(0, 500)) });
});

// Naive semver compare — returns +1 if a > b, -1 if a < b, 0 if equal.
// "1.4.10" > "1.4.2" correctly (numeric parts), unlike a string compare.
function compareSemver(a, b) {
  const pa = String(a || '0').split('.').map(n => parseInt(n, 10) || 0);
  const pb = String(b || '0').split('.').map(n => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) > (pb[i] || 0)) return 1;
    if ((pa[i] || 0) < (pb[i] || 0)) return -1;
  }
  return 0;
}

// v1.10.81 - "What's new" on the Support & About page: the CHANGELOG.md that
// ships in every ZIP next to this file, so it works offline. The page parses
// it (src/utils/changelog.js) and shows it as text, never as HTML.
app.get('/api/changelog', (req, res) => {
  fs.readFile(path.join(__dirname, 'CHANGELOG.md'), 'utf8', (err, text) => {
    if (err) return res.json({ text: '' });
    res.json({ text: text.slice(0, 400000) });
  });
});

app.get('/api/check-update', async (req, res) => {
  // v1.10.83 - Offline mode (Settings → Privacy & internet): no automatic
  // check. ?now=1 is the Check for Updates button, which the user clicked.
  if (readJSON(LOCAL_PREFS_PATH, {}).gst_offlineMode === '1' && req.query.now !== '1') {
    res.json({ current: pkg.version, updateAvailable: false, offlineMode: true });
    return;
  }
  try {
    // The GitHub Releases API: the latest release's tag and notes, with a time
    // limit so a flaky network can't lock the UI.
    // v1.10.91 - the limit now covers reading the reply too (it was cleared
    // before the body was read, so a reply that stalled could hang here), so
    // 10 s, not 4: the notes on a slow mobile connection must still arrive.
    const relRes = await fetch('https://api.github.com/repos/IamRamgarhia/Free-GST-Billing-Software/releases/latest', {
      signal: AbortSignal.timeout(10000),
      headers: { 'Accept': 'application/vnd.github+json', 'User-Agent': 'FreeGSTBill-update-check' },
    }).catch(() => null);

    let releaseNotes = null;
    let releaseUrl = null;
    let releasePublishedAt = null;
    let releaseTag = null;
    if (relRes && relRes.ok) {
      const rel = await relRes.json();
      releaseNotes = rel.body || null;
      releaseUrl = rel.html_url || null;
      releasePublishedAt = rel.published_at || null;
      releaseTag = rel.tag_name || null;
    }

    // #105: the updater installs the latest RELEASE, so its tag is the version
    // on offer. v1.10.88 (ERR-104): no fallback to package.json on main any
    // more. When the Releases API can't be read (GitHub allows 60 calls an
    // hour per connection) main's version, ahead of the release on release
    // day, was offered with no notes: an update that could not be installed.
    const latest = /^v?\d+\.\d+\.\d+$/.test(releaseTag || '') ? releaseTag.replace(/^v/, '') : null;
    if (!latest) throw new Error('GitHub Releases could not be read');
    const updateAvailable = compareSemver(latest, pkg.version) > 0;

    res.json({
      current: pkg.version,
      latest,
      updateAvailable,
      releaseNotes,
      releaseUrl,
      releasePublishedAt,
      releaseTag,
      updateHint: updateHint(latest),
      downloadUrl: UPDATE_DOWNLOAD_URL,
    });
  } catch {
    res.json({ current: pkg.version, latest: null, updateAvailable: false, error: 'Could not check for updates' });
  }
});

// ============================================================
// v1.10.44 — In-app Control Panel API
// Powers /control-panel in the app. Each endpoint shells out to
// a platform-appropriate script under `_system-scripts/` — the copy inside
// `_system/` in a release install, or `release-templates/_system-scripts/`
// when running from the source repo.
// ============================================================
import { spawn } from 'child_process';
import os from 'os';

const isWindows = process.platform === 'win32';
const isMac = process.platform === 'darwin';

// Where the launcher scripts live. In a release-ZIP install the app
// is under `_system/` so `..` gets us to the launcher's script dir;
// in dev the same relative path lands us at `release-templates/_system-scripts/`
// which also holds them. If neither exists we degrade gracefully —
// the Control Panel just shows the buttons as disabled.
// v1.10.72 (#73) — the release ZIP has always FLATTENED the scripts into
// _system/, right next to this file (build-release-zip.mjs copies
// _system-scripts/* into _system/). None of the old candidates existed in a
// ZIP install, so every user since v1.10.44 got "Launcher scripts not
// detected", and Update / Backup / Restore / Move / Stop failed with
// "Script not found". A folder now only counts if it really holds the update
// script, so an unrelated folder with the right name can't be picked either.
const SCRIPT_SUFFIX = isWindows ? '-windows.ps1' : '-unix.sh';
const CONTROL_SCRIPT_CANDIDATES = [
  __dirname,                                                     // release ZIP: _system/
  path.join(__dirname, 'release-templates', '_system-scripts'), // source repo
  path.join(__dirname, '_system-scripts'),                       // older layouts
  path.join(__dirname, '..', '_system-scripts'),
];
// v1.10.84 - found by the backup script, which every layout ships: a copy
// installed by the Windows Setup has no update / move / uninstall scripts (it
// updates with the new Setup, and Windows' Apps list removes it).
const controlScriptDir = CONTROL_SCRIPT_CANDIDATES.find(
  p => fs.existsSync(path.join(p, `backup${SCRIPT_SUFFIX}`)),
) || null;

function pickScript(name) {
  if (!controlScriptDir) return null;
  const p = path.join(controlScriptDir, name + SCRIPT_SUFFIX);
  return fs.existsSync(p) ? p : null;
}

// Which Control Panel actions have a script on this platform. Linux / macOS
// ship update + backup only, so Restore / Move / Stop are shown as not
// available there instead of failing when clicked.
const CONTROL_ACTIONS = ['update', 'backup', 'restore', 'move', 'stop'];
// v1.10.83 - Stop works everywhere: on macOS / Linux there is no stop script,
// so the server stops itself (see launch-script below). The Mac and Linux
// guides tell people to use it.
const controlActions = () => Object.fromEntries(CONTROL_ACTIONS.map(a => [a, (a === 'stop' && !isWindows) || (a === 'update' && INSTALLED) ? true : !!pickScript(a)]));

// v1.10.86 - what a running update is doing, for the page's progress window
// (GET /api/control-panel/update-progress, asked every second while it runs).
// The bar never goes backwards: the Windows and Unix scripts differ in order.
let updateProgress = {};
const setUpdateStep = (step, pct) => { updateProgress = { step, pct: Math.max(pct, updateProgress.pct || 0) }; };

// v1.10.86 - onLine sees each line the script prints (the update's steps).
// stdin is closed ('ignore'): the scripts end with Read-Host "Press Enter to
// close", which waited for ever on the open pipe, so the request never
// answered and the page said "Updating..." for good.
function runControlScript(scriptPath, onLine, env = {}) {
  return new Promise((resolve) => {
    if (!scriptPath) { resolve({ ok: false, error: 'Not available here: the script for this action is not in the app folder. Download the latest ZIP to get it.' }); return; }
    // v1.10.66 (#59) — update-unix.sh is plain POSIX sh, so it runs under `sh`
    // and therefore also where bash does not exist (Alpine / BusyBox NAS
    // images). The other Unix scripts use bash features and keep running under
    // bash, found on PATH as before — /usr/local/bin/bash on TrueNAS CORE,
    // /run/current-system/sw/bin/bash on NixOS.
    const unixShell = path.basename(scriptPath) === 'update-unix.sh' ? 'sh' : 'bash';
    const [cmd, args] = isWindows
      ? ['powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath]]
      : [unixShell, [scriptPath]];
    let out = '', err = '', rest = '';
    try {
      const child = spawn(cmd, args, { detached: false, windowsHide: false, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, ...env } });
      child.stdout?.setEncoding('utf8');
      child.stdout?.on('data', d => {
        out += d;
        if (!onLine) return;
        const lines = (rest + d).split(/\r?\n/);
        rest = lines.pop(); // not a whole line yet
        lines.forEach(onLine);
      });
      child.stderr?.on('data', d => { err += d.toString(); });
      child.on('error', e => resolve({ ok: false, error: e.message }));
      // 'close', not 'exit': after the last line has been read.
      child.on('close', code => resolve({ ok: code === 0, exitCode: code, stdout: out.slice(-4000), stderr: err.slice(-2000) }));
    } catch (e) {
      resolve({ ok: false, error: e.message });
    }
  });
}

app.get('/api/control-panel/status', (req, res) => {
  const dataSize = (() => {
    try {
      let total = 0;
      const walk = (dir) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const p = path.join(dir, entry.name);
          if (entry.isDirectory()) walk(p);
          else { try { total += fs.statSync(p).size; } catch { /* ignore */ } }
        }
      };
      if (fs.existsSync(DATA_DIR)) walk(DATA_DIR);
      return total;
    } catch { return 0; }
  })();
  // Port is bound in startServer() below; read it back from the socket
  // address at request time rather than relying on a module-level const
  // that doesn't exist. Falls back to the persisted preference for the
  // edge case where the request arrives before activeServer is set.
  let activePort = STARTING_PORT;
  try {
    const addr = activeServer && activeServer.address();
    if (addr && typeof addr === 'object' && addr.port) activePort = addr.port;
  } catch { /* keep fallback */ }
  res.json({
    platform: process.platform,
    // v1.10.86 - shown as "Windows (64-bit)": win32 is Node's name for every Windows.
    arch: process.arch,
    node: process.version,
    version: pkg.version,
    controlScriptsAvailable: !!controlScriptDir,
    actions: controlActions(),
    dataFolder: DATA_DIR,
    dataSizeBytes: dataSize,
    port: activePort,
    launcherType: controlScriptDir ? (isWindows ? 'hta' : (isMac ? 'command' : 'sh')) : 'none',
    canRemove: path.basename(__dirname) === '_system' && !!pickScript('uninstall'),
    appFolder: path.dirname(__dirname),
    installKind: INSTALL_KIND || 'zip',
    // v1.10.84 - installed by the Windows Setup: removed from Windows' Apps list.
    installed: INSTALLED,
    booksFolder: APP_HOME,
    lastBackupZip: lastBackupZip(),
  });
});

// v1.10.90 (ERR-120) - the backup ZIP. The page only said "Backing up...",
// forgot about it when the bell was closed, could start a second one, and
// always named Documents even when Windows had blocked that folder and the ZIP
// was somewhere else. The server now keeps what is running and where the last
// one went; every window asks it. One at a time: a second click joins the first.
// { file, sizeBytes, at } in a file of its own, not meta.json: a paired phone or
// an import can write meta.json, and this path is opened in Explorer.
const LAST_ZIP_FILE = path.join(DATA_DIR, 'backups', 'last-zip.json');
let zipBackup = { running: false };   // GET backup-progress answers this
let zipBackupRun = null;
const lastBackupZip = () => {
  const last = readJSON(LAST_ZIP_FILE, null);
  return isOwnBackupZip(last?.file, isWindows) && fs.existsSync(last.file) ? last : null;
};
async function makeBackupZip() {
  zipBackup = { running: true };
  const onLine = (line) => { const s = backupStepFromLine(line); if (s) zipBackup = { ...zipBackup, ...s }; };
  const r = await runControlScript(pickScript('backup'), onLine, { FGSB_FROM_APP: '1' });
  const { file } = zipBackup;
  const at = new Date().toISOString();
  let result;
  if (r.ok && file && fs.existsSync(file)) {
    const last = { file, sizeBytes: fs.statSync(file).size, at };
    try { makeDir(path.dirname(LAST_ZIP_FILE)); writeJSON(LAST_ZIP_FILE, last); } catch { /* the ZIP itself is made */ }
    result = { ok: true, ...last, besideBooks: path.dirname(file) === path.join(APP_HOME, 'backups'), canRestore: !!pickScript('restore') };
  } else {
    // The script's own last words say why (no data folder, disk full).
    const why = String(r.stdout || '').split(/\r?\n/).map(s => s.trim()).filter(s => s && !backupStepFromLine(s)).pop();
    result = { ok: false, at, error: r.error || why || String(r.stderr || '').trim().split(/\r?\n/)[0] || 'The backup could not be made.' };
  }
  zipBackup = { running: false, result };
  return result;
}
app.get('/api/control-panel/backup-progress', (req, res) => res.json(zipBackup));
app.post('/api/control-panel/backup', async (req, res) => {
  zipBackupRun ||= makeBackupZip()
    .catch((e) => { const result = { ok: false, at: new Date().toISOString(), error: e.message }; zipBackup = { running: false, result }; return result; })
    .finally(() => { zipBackupRun = null; });
  res.json(await zipBackupRun);
});

// v1.10.84 - a Windows Setup copy is removed like other programs: this opens
// Windows' Settings -> Apps -> Installed apps (the Control Panel's Remove card).
app.post('/api/control-panel/open-apps-settings', (req, res) => {
  if (!isWindows) return res.json({ ok: false, error: 'Only on Windows.' });
  try {
    spawn('explorer.exe', ['ms-settings:appsfeatures'], { detached: true }).unref();
    res.json({ ok: true });
  } catch (e) { res.json({ ok: false, error: e.message }); }
});

app.post('/api/control-panel/open-data-folder', (req, res) => {
  try {
    if (isWindows) spawn('explorer.exe', [DATA_DIR], { detached: true }).unref();
    else if (isMac) spawn('open', [DATA_DIR], { detached: true }).unref();
    else spawn('xdg-open', [DATA_DIR], { detached: true }).unref();
    res.json({ ok: true });
  } catch (e) { res.json({ ok: false, error: e.message }); }
});

app.post('/api/control-panel/open-backups-folder', (req, res) => {
  // v1.10.90 (ERR-120) - where the last ZIP really is; Documents before the first one.
  const last = lastBackupZip();
  const backupsHome = last ? path.dirname(last.file) : path.join(process.env.USERPROFILE || process.env.HOME || '', 'Documents', 'FreeGSTBill Backups');
  try {
    if (!fs.existsSync(backupsHome)) makeDir(backupsHome);
    if (isWindows && last) spawn('explorer.exe', [`/select,"${last.file}"`], { detached: true, windowsVerbatimArguments: true }).unref();
    else if (isWindows) spawn('explorer.exe', [backupsHome], { detached: true }).unref();
    else if (isMac) spawn('open', [backupsHome], { detached: true }).unref();
    else spawn('xdg-open', [backupsHome], { detached: true }).unref();
    res.json({ ok: true, path: backupsHome });
  } catch (e) { res.json({ ok: false, error: e.message }); }
});

// v1.10.86 - WhatsApp on the PC: the page sends the PDF here; it is written to
// a share folder in the system temp folder and the FILE is put on the
// clipboard, so the user presses Ctrl+V in the WhatsApp chat (a web page can
// only hand WhatsApp text). PC-only: it lives under /api/control-panel/.
// Never takes a path from the page; only the file just written is copied.
const SHARE_TMP = path.join(os.tmpdir(), 'free-gst-billing-share');
// v1.10.90 - at every start (so after every update): what the app left behind
// and nothing reads any more (leftovers.js), and old copied PDFs.
setTimeout(() => {
  try {
    tidyLeftovers({ tmpDir: os.tmpdir(), dataDir: DATA_DIR });
    if (fs.existsSync(SHARE_TMP)) cleanShareTmp(SHARE_TMP);
  } catch { /* never stop the app for a clean-up */ }
}, 30_000).unref();
function runClipboard({ cmd, args, env, input }) {
  return new Promise((resolve) => {
    let child;
    try {
      child = spawn(cmd, args, { env: { ...process.env, ...env }, windowsHide: true, stdio: [input ? 'pipe' : 'ignore', 'ignore', 'ignore'] });
    } catch (e) { resolve(e.message); return; }
    const timer = setTimeout(() => { try { child.kill(); } catch { /* gone */ } resolve('timed out'); }, 15000);
    child.on('error', (e) => { clearTimeout(timer); resolve(e.code === 'ENOENT' ? 'not-supported' : e.message); });
    child.on('exit', (code) => { clearTimeout(timer); resolve(code === 0 ? '' : `exit code ${code}`); });
    if (input) child.stdin.end(input);
  });
}
app.post('/api/control-panel/copy-pdf', express.raw({ type: 'application/pdf', limit: PDF_CLIP_MAX }), async (req, res) => {
  if (!isPdfBytes(req.body)) return res.status(400).json({ ok: false, error: 'not-a-pdf' });
  try {
    if (!fs.existsSync(SHARE_TMP)) makeDir(SHARE_TMP);
    cleanShareTmp(SHARE_TMP);
    const fileName = sanitizePdfName(req.query.name);
    // v1.10.90 (#313) - each copy in a folder of its own: the same invoice sent
    // again used to be written over the file WhatsApp was still sending.
    const file = path.join(fs.mkdtempSync(path.join(SHARE_TMP, 's-')), fileName);
    fs.writeFileSync(file, req.body);
    const error = await runClipboard(clipboardCommand(process.platform, file));
    res.json(error ? { ok: false, error } : { ok: true, fileName });
  } catch (e) { res.json({ ok: false, error: e.message }); }
});

// v1.10.84 - a copy installed by the Windows Setup updates like other
// programs: the new Setup is downloaded from the GitHub release and run
// silently. It stops this server, replaces the program files (home.txt and
// the books are not among them) and starts the app again; the page waits for
// the new version and reloads (runUpdateNow in src/store.js). If the Setup
// fails, it starts the version that was there again and the page says so,
// with the Setup's log. The ZIP's
// update-windows.ps1 is never used for an installed copy (it is not even
// installed), and this is never used for a ZIP copy (no installed.txt).
// Follows redirects by hand so that every hop is https and on GitHub's
// release hosts (src/utils/setupDownload.js), never anywhere else.
async function fetchFromGitHub(url, timeoutMs) {
  const signal = AbortSignal.timeout(timeoutMs);
  for (let hop = 0; hop < 6; hop += 1) {
    if (!allowedDownloadUrl(url)) throw new Error('The download was sent to a site that is not GitHub. Nothing was run.');
    const res = await fetch(url, { redirect: 'manual', signal, headers: { 'User-Agent': 'FreeGSTBill-updater' } });
    if (res.status < 300 || res.status >= 400) return res;
    url = new URL(res.headers.get('location') || '', url).href;
  }
  throw new Error('Too many redirects.');
}

// v1.10.90 (#292) - local: the Setup's bytes from "Update from a file",
// already checked (updateFile.js); nothing is downloaded then.
async function updateWithSetup(local = null) {
  // The Setup of the last update cannot delete itself: tidy those up first.
  for (const old of fs.readdirSync(os.tmpdir()).filter((n) => n.startsWith('fgsb-update-'))) {
    try { fs.rmSync(path.join(os.tmpdir(), old), { recursive: true, force: true }); } catch { /* in use */ }
  }
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fgsb-update-'));
  const exe = path.join(dir, SETUP_NAME);
  let checked = 'test mode (a local file)';
  if (!local) setUpdateStep('Checking GitHub for the new version...', 5);
  if (local) {
    checked = 'a file picked on this PC (not checked against GitHub)';
    fs.writeFileSync(exe, local);
  } else if (INSTALL_TEST_ROOT) {
    // The Setup's test mode: the new Setup is a file in the test folder, so the
    // whole update can be tried without publishing a release.
    fs.copyFileSync(path.join(INSTALL_TEST_ROOT, SETUP_NAME), exe);
  } else {
    let asset;
    try {
      const rel = await fetch('https://api.github.com/repos/IamRamgarhia/Free-GST-Billing-Software/releases/latest', {
        signal: AbortSignal.timeout(20000), headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'FreeGSTBill-updater' },
      });
      asset = rel.ok ? setupAssetFrom(await rel.json()) : null;
    } catch {
      throw new Error('GitHub could not be reached. Check the internet connection and try again.');
    }
    if (!asset) throw new Error(`The new version's Setup is not on GitHub yet. Try again later, or download ${SETUP_NAME} from the Releases page.`);
    let res;
    try { res = await fetchFromGitHub(asset.url, 15 * 60 * 1000); } catch (e) {
      throw new Error(e.message.startsWith('The download') ? e.message : 'The new version could not be downloaded. Check the internet connection and try again.');
    }
    if (!res.ok) throw new Error(`The download failed (${res.status}). Try again later.`);
    // v1.10.86 - read in pieces, so the page's bar shows how much has arrived.
    const total = asset.size || Number(res.headers.get('content-length')) || 0;
    const parts = [];
    let got = 0;
    for await (const part of res.body) {
      parts.push(part);
      got += part.length;
      setUpdateStep(total ? `Downloading the new version... ${Math.round(got / 1048576)} of ${Math.round(total / 1048576)} MB` : 'Downloading the new version...',
        total ? 10 + Math.floor(70 * Math.min(got / total, 1)) : 10);
    }
    const buf = Buffer.concat(parts);
    setUpdateStep('Checking the download...', 82);
    const check = checkSetupBytes(buf, asset);
    if (!check.ok) throw new Error(`${check.problem} Nothing was run; try again later.`);
    checked = check.checked;
    fs.writeFileSync(exe, buf);
  }
  const log = path.join(dir, 'setup.log');
  fs.writeFileSync(path.join(dir, 'checked.txt'), `Checked before running: ${checked}\r\n`);
  const args = ['/VERYSILENT', '/SUPPRESSMSGBOXES', '/NORESTART', `/LOG=${log}`];
  if (INSTALL_TEST_ROOT) args.push(`/TESTROOT=${INSTALL_TEST_ROOT}`);
  setUpdateStep('Starting the Setup...', 88);
  // Detached: the Setup stops this server and must carry on without it.
  spawn(exe, args, { detached: true, stdio: 'ignore', windowsHide: true }).unref();
  return { log, checked };
}

app.post('/api/control-panel/launch-script', async (req, res) => {
  // Whitelisted script actions the Control Panel exposes.
  const allowed = new Set(['update', 'restore', 'move', 'stop']);
  const action = String(req.body?.action || '');
  if (!allowed.has(action)) { res.status(400).json({ ok: false, error: 'Unknown action' }); return; }
  if (action === 'stop' && !isWindows) {
    // Answer first, then exit, so the page can say it stopped.
    res.json({ ok: true, stdout: 'Stopped. Open the app again from its icon or launcher.' });
    setTimeout(() => process.exit(0), 400);
    return;
  }
  if (action === 'update') updateProgress = {};
  if (action === 'update' && INSTALLED) {
    try {
      const { log, checked } = await updateWithSetup();
      res.json({ ok: true, installer: true, version: pkg.version, log, checked, stdout: 'The new version is installing. The app restarts by itself in about a minute.' });
    } catch (e) {
      res.json({ ok: false, error: e.message });
    }
    return;
  }
  // v1.10.86 - hint: this copy cannot update itself (the page keeps its own message).
  if (action === 'update' && updateHint()) { res.json({ ok: false, hint: true, error: updateHint(), downloadUrl: UPDATE_DOWNLOAD_URL }); return; }
  const script = pickScript(action);
  const onLine = action === 'update' ? (line) => { const s = updateStepFromLine(line); if (s) setUpdateStep(s.step, s.pct); } : undefined;
  const result = await runControlScript(script, onLine);
  res.json(result);
});

app.get('/api/control-panel/update-progress', (req, res) => res.json(updateProgress));

// ============================================================
// v1.10.90 (support) - Report a problem, and Update from a file.
// ============================================================
// GET /api/report-details: what the gear menu's "Report a problem" adds to
// a report: version, install type, Windows version, and the last lines of
// errors.log, startup-problem.txt and startup-errors.log (the Windows launcher
// writes those two when the engine stops while starting, #292). Every line is
// scrubbed (src/utils/reportScrub.js): the books, app and home folders, the
// computer and user names, GSTIN, PAN, phone, email, account numbers. A paired
// phone may read it too: nothing in it names a folder.
const reportUser = (() => { try { return os.userInfo().username; } catch { return ''; } })();
const scrubReport = makeScrubber({
  paths: [[APP_HOME, '<books>'], [__dirname, '<app>'], [path.dirname(__dirname), '<app>'], [os.homedir(), '<user>']],
  words: [[os.hostname(), '<pc>'], [reportUser, '<user>']],
});
// The last n lines of a text file (reads at most its last 64 KB), or [].
function tailLines(file, n) {
  try {
    const size = fs.statSync(file).size;
    const len = Math.min(size, 64 * 1024);
    const buf = Buffer.alloc(len);
    const fd = fs.openSync(file, 'r');
    try { fs.readSync(fd, buf, 0, len, size - len); } finally { fs.closeSync(fd); }
    let lines = buf.toString('utf-8').replace(/^\uFEFF/, '').split(/\r?\n/);
    if (len < size) lines = lines.slice(1); // cut in half
    return lines.filter((l) => l.trim()).slice(-n);
  } catch { return []; }
}
const scrubbedTail = (file, n) => tailLines(file, n).map((l) => scrubReport(l).slice(0, 500));
app.get('/api/report-details', (req, res) => {
  const installType = INSTALLED ? 'Windows Setup'
    : ({ deb: 'Linux .deb', appimage: 'Linux AppImage', docker: 'Docker', macapp: 'Mac app' })[INSTALL_KIND]
      || (path.basename(__dirname) === '_system' ? 'ZIP' : 'Source code');
  const osName = isWindows ? `${windowsName(os.release())} (${os.release()})` : `${isMac ? 'macOS' : os.type()} ${os.release()}`;
  res.json({
    version: pkg.version,
    installType,
    platform: process.platform,
    os: `${osName}, ${process.arch}, Node.js ${process.version}`,
    errors: tidyErrorLog(tailLines(ERRORS_LOG, 2000).join('\n'), { max: 30 }).map((l) => scrubReport(l).slice(0, 500)),
    startupProblem: scrubbedTail(path.join(DATA_DIR, 'startup-problem.txt'), 40),
    startupErrors: scrubbedTail(path.join(DATA_DIR, 'startup-errors.log'), 30),
  });
});

// POST /api/control-panel/update-from-file (PC-only: under /api/control-panel/).
// A PC with no internet (#292): the Setup or ZIP downloaded on another PC.
// The body is the file. It is checked again here (updateFile.js: the right
// kind for this copy, not older, a sane size), then goes the online update's
// own way: the Setup through updateWithSetup, the ZIP through the update
// script with FGSB_UPDATE_ZIP (the script skips its download then). The page
// then waits and reloads exactly as for the online update (store.js).
// Security review: the checks prove the right KIND of file, not that it is
// genuine (the Setup is not signed yet), and any local program can post here.
// So nothing runs until the user says Yes in a window this server opens on
// the PC's desktop (confirmDialog.js), and the file is written to a fresh
// temp folder only after that. The client never names a path.
const CONFIRM_TIMEOUT_MS = 2 * 60 * 1000;
// -> true (Yes), false (No, closed, timed out) or null (no window possible here).
async function confirmOnDesktop(text) {
  if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) return null;
  for (const { cmd, args } of confirmCommands(process.platform, text)) {
    const answer = await new Promise((resolve) => {
      let out = '';
      let child;
      try {
        child = spawn(cmd, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, FGSB_CONFIRM_TEXT: text } });
      } catch { resolve(null); return; }
      const timer = setTimeout(() => { try { child.kill(); } catch { /* gone */ } }, CONFIRM_TIMEOUT_MS);
      child.stdout.setEncoding('utf8');
      child.stdout.on('data', (d) => { out += d; });
      child.on('error', (e) => { clearTimeout(timer); resolve(e.code === 'ENOENT' ? null : false); });
      child.on('close', (code) => { clearTimeout(timer); resolve(saidYes(process.platform, code, out)); });
    });
    if (answer !== null) return answer;
  }
  return null;
}
const sentName = (req) => { try { return decodeURIComponent(String(req.headers['x-file-name'] || '')); } catch { return ''; } };
let fileUpdateRunning = false;
app.post('/api/control-panel/update-from-file', express.raw({ type: 'application/octet-stream', limit: UPDATE_FILE_MAX }), async (req, res) => {
  const kind = updateFileKind({ installed: INSTALLED, installKind: INSTALL_KIND });
  if (!kind) return res.json({ ok: false, hint: true, error: updateHint() || 'This copy is not updated from a file.' });
  if (!Buffer.isBuffer(req.body)) return res.json({ ok: false, error: 'No file arrived. Pick the file again.' });
  const check = checkUpdateFile({
    kind, bytes: kind === 'exe' ? req.body.subarray(0, EXE_HEAD_BYTES) : req.body, size: req.body.length, current: pkg.version, allowSame: kind === 'exe' || isWindows,
  });
  if (!check.ok) return res.json({ ok: false, error: `${check.problem} Nothing was changed.` });
  if (fileUpdateRunning) return res.json({ ok: false, error: 'An update is already running.' });
  fileUpdateRunning = true;
  updateProgress = {};
  setUpdateStep(`Version ${check.version}: say Yes in the window that opened on this PC to install it.`, 5);
  try {
    const sha256 = crypto.createHash('sha256').update(req.body).digest('hex');
    const yes = await confirmOnDesktop(confirmText({ version: check.version, name: sentName(req), sha256 }));
    if (yes === null) {
      return res.json({ ok: false, error: kind === 'exe'
        ? 'No confirmation window could be shown on this PC. Run the Setup file yourself to update. Nothing was changed.'
        : 'No confirmation window could be shown on this PC. Update with the ZIP by hand (see the guide). Nothing was changed.' });
    }
    if (!yes) return res.json({ ok: false, error: 'Update cancelled. Nothing was changed.' });
    setUpdateStep(`Installing version ${check.version}...`, 8);
    if (kind === 'exe') {
      const { log, checked } = await updateWithSetup(req.body);
      return res.json({ ok: true, installer: true, version: pkg.version, log, checked, stdout: 'The new version is installing. The app restarts by itself in about a minute.' });
    }
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'fgsb-update-file-'));
    try {
      const zip = path.join(dir, 'Free-GST-Billing.zip');
      fs.writeFileSync(zip, req.body);
      const onLine = (line) => { const s = updateStepFromLine(line); if (s) setUpdateStep(s.step, s.pct); };
      return res.json(await runControlScript(pickScript('update'), onLine, { FGSB_UPDATE_ZIP: zip }));
    } finally {
      try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* in use: the next one tidies */ }
    }
  } catch (e) {
    return res.json({ ok: false, error: e.message });
  } finally {
    fileUpdateRunning = false;
  }
});
// ============================ end v1.10.90 (support) ============================

// v1.10.83 - Restart from the Control Panel ("if something is not working").
// A new copy is started with --after-pid and waits for this one to exit, so
// it gets the same port back. On Windows it is started through WMI, so it is
// not inside this process's job and survives this process exiting.
app.post('/api/control-panel/restart', (req, res) => {
  const serverJs = path.join(__dirname, 'server.js');
  try {
    if (isWindows) {
      const q = (v) => `'${String(v).replace(/'/g, "''")}'`;
      const cmd = `"${process.execPath}" "${serverJs}" --after-pid ${process.pid}`;
      const ps = `$si = New-CimInstance -ClassName Win32_ProcessStartup -ClientOnly -Property @{ ShowWindow = [uint16]0 }; `
        + `$r = Invoke-CimMethod -ClassName Win32_Process -MethodName Create -Arguments @{ CommandLine = ${q(cmd)}; CurrentDirectory = ${q(__dirname)}; ProcessStartupInformation = $si }; `
        + `exit $r.ReturnValue`;
      const child = spawn('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-Command', ps], { windowsHide: true, stdio: 'ignore' });
      child.on('error', e => { if (!res.headersSent) res.json({ ok: false, error: e.message }); });
      child.on('exit', code => {
        if (res.headersSent) return;
        if (code !== 0) { res.json({ ok: false, error: `Could not start a new copy (code ${code}). Close the app and open it again from its icon.` }); return; }
        res.json({ ok: true });
        setTimeout(() => process.exit(0), 400);
      });
    } else {
      spawn(process.execPath, [serverJs, '--after-pid', String(process.pid)], { cwd: __dirname, detached: true, stdio: 'ignore' }).unref();
      res.json({ ok: true });
      setTimeout(() => process.exit(0), 400);
    }
  } catch (e) { res.json({ ok: false, error: e.message }); }
});

// v1.10.83 - Remove the app, with the user choosing what goes. The program
// and its icons always go; data, saved PDFs and the backups folder only when
// ticked. The script runs from a temp copy, waits for this server to exit
// (node.exe locks its own folder on Windows), then deletes. Only an installed
// copy (_system/) can be removed: in the source repo this would delete the repo.
app.post('/api/control-panel/uninstall', async (req, res) => {
  const { data, pdfs, backups, confirm } = req.body || {};
  if (confirm !== 'REMOVE') { res.status(400).json({ ok: false, error: 'Not confirmed' }); return; }
  const script = pickScript('uninstall');
  if (path.basename(__dirname) !== '_system' || !script) {
    res.json({ ok: false, error: 'Remove works only in the installed app (the folder with _system in it).' });
    return;
  }
  try {
    const tmp = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fgsb-remove-')), path.basename(script));
    fs.copyFileSync(script, tmp);
    const [cmd, args] = isWindows
      ? ['powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', tmp,
        '-Sys', __dirname, '-ServerPid', String(process.pid),
        ...(data ? ['-Data'] : []), ...(pdfs ? ['-Pdfs'] : []), ...(backups ? ['-Backups'] : [])]]
      : ['sh', [tmp, __dirname, String(process.pid), data ? 'data' : '', pdfs ? 'pdfs' : '', backups ? 'backups' : '']];
    // Windows: the script hands itself to WMI and exits, so wait for that and
    // stay running if it failed. Unix: a detached child outlives the server.
    const child = spawn(cmd, args, { detached: !isWindows, stdio: 'ignore', windowsHide: true });
    if (isWindows) {
      const code = await new Promise(resolve => { child.on('exit', resolve); child.on('error', () => resolve(-1)); });
      if (code !== 0) { res.json({ ok: false, error: `Could not start the remove step (code ${code}). Nothing was removed.` }); return; }
    } else child.unref();
  } catch (e) {
    res.json({ ok: false, error: e.message });
    return;
  }
  res.json({ ok: true, kept: !data || !pdfs ? __dirname : null });
  setTimeout(() => process.exit(0), 400);
});

// ========================
// Serve production build
// ========================
// We register BOTH the static middleware and the SPA catch-all unconditionally.
// The static middleware silently no-ops when dist/ doesn't exist; the catch-all
// then checks per-request and serves either index.html (build ready) or the
// friendly "still building" page (build not ready). This means the server can
// start before `vite build` finishes — common in StackBlitz, Codespaces, or
// when a user accidentally runs `node server.js` directly — and seamlessly
// flips to serving the app the moment dist/ appears.
const distPath = path.join(__dirname, 'dist');
const indexPath = path.join(distPath, 'index.html');
// v1.10.85 - on a phone the page's address is https://<this PC>:47443, so the
// page's CSP names it next to localhost (ERR-007: 'self' does not reach the
// copy html2canvas makes, and Firefox made PDFs without their styles). The
// gate lets only an IP address or this PC's name through as the Host.
function sendPhoneIndex(req, res) {
  const html = fs.readFileSync(indexPath, 'utf8').replace(/http:\/\/localhost:\*/g, (m) => `${m} https://${req.headers.host}`);
  res.setHeader('Cache-Control', 'no-cache');
  return res.type('html').send(html);
}
app.use((req, res, next) => (req.socket.encrypted && req.method === 'GET' && (req.path === '/' || req.path === '/index.html') && fs.existsSync(indexPath)
  ? sendPhoneIndex(req, res) : next()));
app.use(express.static(distPath, { fallthrough: true })); // fallthrough = ok if dist doesn't exist

// ============================================================
// v1.9.5 — Automatic daily backup + retention (keep last 30 days).
// MUST be registered BEFORE the SPA catch-all below, otherwise
// GET /api/backups and GET /api/trash get swallowed by the catch-all
// and return 404. Bug discovered by smoke test after v1.9.5 shipped.
// ============================================================
const BACKUPS_DIR = path.join(DATA_DIR, 'backups');
const BILL_TRASH_DIR = path.join(DATA_DIR, 'trash');
// Never copied into a backup (or the pre-restore snapshot), so a restore never
// touches them either. v1.10.85 - phone-access: the HTTPS private key and the
// paired devices stay on this PC (a backup can travel: a USB drive, Drive).
// v1.10.90 (#292) - and the start-up logs (start-windows.ps1): node.exe holds them open.
const NOT_BACKED_UP = new Set(['backups', 'errors.log', 'port.txt', LOCK_NAME, 'phone-access', 'startup.log', 'startup-errors.log', 'startup-problem.txt']);
function ensureDir(p) { if (!fs.existsSync(p)) makeDir(p); }

function copyDirRecursive(src, dst) {
  if (!fs.existsSync(dst)) makeDir(dst);
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) copyDirRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
}

// v1.10.0 — Local-timezone date, not UTC. Previous code used
// `new Date().toISOString().split('T')[0]` which flips at midnight UTC
// (05:30 IST) — an IST reboot at 05:29 vs 05:31 IST computed different
// "today" values → duplicate backup dirs or a skipped calendar day.
// Uses the sv-SE locale hack for guaranteed YYYY-MM-DD output.
function todayLocalIso() {
  return new Date().toLocaleDateString('sv-SE');
}

// v1.10.80 (#99) - a second copy of every daily backup in a folder the user
// picks (another drive, a USB disk, a synced folder), so a failed C: drive does
// not take the backups with it. Stored in meta.json as `backupFolder`; the
// copies go in "<folder>/FreeGSTBill Backups/<date>", 30 days kept, and are
// listed and restorable like the ones in data/backups.
const BACKUP_FOLDER_KEY = 'backupFolder';
// v1.10.90 - and a backup folder for each company: { [business key]: folder }.
// Set only through /api/control-panel/company-backup-folder (PC-only), kept
// out of imports and restores as backupFolder is.
const COMPANY_FOLDERS_KEY = 'companyBackupFolders';
const EXTRA_BACKUP_SUBDIR = 'FreeGSTBill Backups';
const DATE_DIR = /^\d{4}-\d{2}-\d{2}$/;
const extraBackupsDir = () => {
  const folder = readJSON(META_PATH, {})[BACKUP_FOLDER_KEY];
  return typeof folder === 'string' && folder.trim() && path.isAbsolute(folder.trim())
    ? path.join(folder.trim(), EXTRA_BACKUP_SUBDIR) : null;
};
let lastExtraBackupError = '';
// v1.10.81 - which install made each copy: "<date>.from" next to it holds this
// install's id (beside, not inside: a restore copies everything inside a
// dated folder into data/). Two PCs pointed at one synced folder used to skip
// each other's dates silently, so one PC was never backed up and a restore
// could bring back the other PC's books. Now that is reported instead.
const installId = () => {
  const meta = readJSON(META_PATH, {});
  if (typeof meta.installId === 'string' && meta.installId) return meta.installId;
  const id = crypto.randomUUID();
  writeJSON(META_PATH, { ...meta, installId: id });
  return id;
};
const exists = (p) => fs.promises.access(p).then(() => true, () => false);
async function copyDirAsync(src, dst) {
  await makeDirAsync(dst);
  for (const entry of await fs.promises.readdir(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dst, entry.name);
    if (entry.isDirectory()) await copyDirAsync(s, d);
    else await fs.promises.copyFile(s, d);
  }
}
// Async on purpose: the folder can be a network or USB drive, and a
// disconnected one made the synchronous calls hang the whole server.
let extraCopyRunning = false;
async function copyBackupToExtraFolder(date) {
  const dir = extraBackupsDir();
  if (!dir || extraCopyRunning) return;
  extraCopyRunning = true;
  try {
    const src = path.join(BACKUPS_DIR, date);
    const dst = path.join(dir, date);
    const fromFile = path.join(dir, `${date}.from`);
    if (!(await exists(src))) return;
    const me = installId();
    if (await exists(dst)) {
      const owner = (await fs.promises.readFile(fromFile, 'utf8').catch(() => '')).trim();
      // No owner: a copy from v1.10.80, made by this install.
      lastExtraBackupError = !owner || owner === me ? ''
        : 'This folder also gets backups from another computer. Give each computer its own backup folder, or their backups mix.';
      return;
    }
    await makeDirAsync(dir);
    // Copied under a temporary name and renamed, so a half-copied folder (disk
    // removed mid-copy) never looks like a complete backup.
    const tmp = `${dst}.partial`;
    await fs.promises.rm(tmp, { recursive: true, force: true });
    await copyDirAsync(src, tmp);
    await fs.promises.rename(tmp, dst);
    await fs.promises.writeFile(fromFile, me);
    const all = (await fs.promises.readdir(dir)).filter(n => DATE_DIR.test(n));
    for (const old of backupsToDelete(all)) {
      await fs.promises.rm(path.join(dir, old), { recursive: true, force: true });
      await fs.promises.rm(path.join(dir, `${old}.from`), { force: true });
    }
    lastExtraBackupError = '';
    console.log(`[backup] Copy saved: ${dst}`);
  } catch (err) {
    // Shown as is in Settings, so a whole sentence.
    lastExtraBackupError = `The last copy to the backup folder failed (${err.code || err.message}). Is the drive connected and not full?`;
    console.warn('[backup] Copy to the backup folder failed:', err.message || err);
  } finally {
    extraCopyRunning = false;
  }
}
// Where a dated backup is: data/backups, else the extra folder (e.g. after a
// reinstall, when only the copy on D: is left).
function backupSourceDir(date) {
  const local = path.join(BACKUPS_DIR, date);
  if (fs.existsSync(local)) return local;
  const dir = extraBackupsDir();
  const extra = dir ? path.join(dir, date) : null;
  return extra && fs.existsSync(extra) ? extra : local;
}

// v1.10.88 (maintainer: "for some users it stuck on this screen") - the daily
// snapshot copies the data folder WITHOUT blocking the server. It used to copy
// every file synchronously 5 seconds after start-up; with big books, a slow
// disk or an antivirus checking each file, the server answered nothing for that
// long, and the app window (which asks /api/lock before drawing) stayed blank
// on the first start of each day. Copied under a temporary name and renamed,
// so a half-done copy is never taken for a backup. One run at a time.
let dailyBackupRun = null;
function runDailyBackup() {
  if (dailyBackupRun) return dailyBackupRun;
  dailyBackupRun = (async () => {
    try {
      await picturesMoved;
      ensureDir(BACKUPS_DIR);
      const today = todayLocalIso();
      const target = path.join(BACKUPS_DIR, today);
      // Returns the copy's promise, so POST /api/backup-folder can report it.
      // v1.10.90 - each company with a backup folder gets its file too (once a day).
      if (fs.existsSync(target)) { backUpCompanies(today); return copyBackupToExtraFolder(today); }
      const tmp = `${target}.partial`;
      await fs.promises.rm(tmp, { recursive: true, force: true });
      await makeDirAsync(tmp);
      // ERR-122 - pictures/ last: a record saved meanwhile with a new picture
      // then finds it in the copy.
      const entries = (await fs.promises.readdir(DATA_DIR, { withFileTypes: true }))
        .sort((a, b) => (a.name === 'pictures') - (b.name === 'pictures'));
      for (const entry of entries) {
        // v1.10.31 — Data-F7.1: `trash` is now INCLUDED in daily backups.
        // Previously excluded → users restoring last week's backup lost every
        // bill they'd trashed since, breaking the 30-day soft-delete promise.
        // We still skip `backups` (no recursion) and log files.
        if (NOT_BACKED_UP.has(entry.name)) continue;
        const src = path.join(DATA_DIR, entry.name);
        const dst = path.join(tmp, entry.name);
        // v1.10.90 (#288, review) - without the PIN and staff PIN hashes (a
        // restore keeps this PC's own); copied as is when it cannot be read.
        const meta = entry.name === 'meta.json' ? readJSON(src, null) : null;
        if (meta) await fs.promises.writeFile(dst, JSON.stringify(withoutLock(meta), null, 2));
        else if (entry.isDirectory()) await copyDirAsync(src, dst);
        else await fs.promises.copyFile(src, dst);
      }
      await fs.promises.rename(tmp, target);
      console.log(`[backup] Daily snapshot saved: ${target}`);
      const copied = copyBackupToExtraFolder(today);
      backUpCompanies(today);
      const all = fs.readdirSync(BACKUPS_DIR).filter(n => /^\d{4}-\d{2}-\d{2}$/.test(n));
      for (const oldest of backupsToDelete(all)) {
        const oldestPath = path.join(BACKUPS_DIR, oldest);
        try { await fs.promises.rm(oldestPath, { recursive: true, force: true }); } catch { /* ignore */ }
      }
      return copied;
    } catch (err) {
      console.warn('[backup] Daily backup failed:', err.message);
    }
  })().finally(() => { dailyBackupRun = null; });
  return dailyBackupRun;
}

// ERR-122 - the daily copies made before v1.10.90 hold a full copy of every
// picture in every invoice too (30 copies of a big book filled the disk).
// Each is slimmed the same careful way, after the books themselves and after
// the first daily backup has dropped the copies it no longer keeps.
setTimeout(() => runDailyBackup().then(async () => {
  let names = [];
  try { names = fs.readdirSync(BACKUPS_DIR).filter(n => DATE_DIR.test(n)); } catch { return; }
  for (const name of names) {
    const dir = path.join(BACKUPS_DIR, name);
    if (picturesDone(dir)) continue; // v1.10.91 (#332) - looked through before
    const n = await movePicturesOut(dir, (m) => console.warn(`[pictures] backup ${name}: ${m}`)).then((k) => { markPicturesDone(dir); return k; }).catch(() => 0);
    if (n) console.log(`[pictures] backup ${name}: ${n} records slimmed`);
  }
}), 5000);
// Checked every hour (it does nothing once today's backup exists), so a PC
// left on overnight gets the new day's backup soon after midnight rather
// than up to 24 hours later.
setInterval(runDailyBackup, 60 * 60 * 1000);

// Backup management endpoints
app.get('/api/backups', (req, res) => {
  try {
    ensureDir(BACKUPS_DIR);
    const dates = new Set(fs.readdirSync(BACKUPS_DIR).filter(n => DATE_DIR.test(n)));
    // Backups that exist only in the extra folder are listed too (marked).
    const extra = extraBackupsDir();
    const extraDates = new Set();
    try { if (extra && fs.existsSync(extra)) for (const n of fs.readdirSync(extra)) if (DATE_DIR.test(n)) extraDates.add(n); } catch { /* folder offline */ }
    const list = [...new Set([...dates, ...extraDates])]
      .sort().reverse()
      .map(name => {
        const stat = fs.statSync(backupSourceDir(name));
        return { date: name, createdAt: stat.mtime.toISOString(), inBackupFolder: extraDates.has(name), onlyInBackupFolder: !dates.has(name) };
      });
    res.json(list);
  } catch (err) { errRes(res, 500, 'server-error', err); }
});

// v1.10.22 — Manual delete of a specific dated backup. Reported: "add
// here delete option i know u added 30 days auto delete but manual delete
// also u add". Guarded by the same path-inside + calendar-date checks the
// restore endpoint uses so a crafted `:date` cannot escape BACKUPS_DIR.
app.delete('/api/backups/:date', (req, res) => {
  try {
    const date = req.params.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return errRes(res, 400, 'bad-request');
    const [y, m, d] = date.split('-').map(Number);
    if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) {
      return errRes(res, 400, 'bad-request');
    }
    const backupDir = path.join(BACKUPS_DIR, date);
    if (!isPathInside(backupDir, BACKUPS_DIR)) return errRes(res, 400, 'invalid-path');
    if (!fs.existsSync(backupDir)) return errRes(res, 404, 'not-found');
    fs.rmSync(backupDir, { recursive: true, force: true });
    res.json({ success: true, date });
  } catch (err) { errRes(res, 500, 'server-error', err); }
});

app.post('/api/backups/:date/restore', (req, res) => {
  // v1.10.0 — Transactional restore. Prior implementation
  // `fs.rmSync(dst)` -> `copyDirRecursive(src, dst)`. If copy threw
  // partway (ENOSPC, EACCES, half-corrupted backup), the user's live
  // data was already gone and only a partial restore existed. Now: we
  // rename the current directories to a "pre-restore-<timestamp>"
  // snapshot inside BACKUPS_DIR, do the copy, and only rmSync the
  // snapshot on success. If anything throws, we rename the snapshot
  // back — user is back where they started.
  let snapshotDir = null;
  const restoredDirs = [];
  try {
    const date = req.params.date;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return errRes(res, 400, 'bad-request');
    const backupDir = backupSourceDir(date);
    if (!isPathInside(path.join(BACKUPS_DIR, date), BACKUPS_DIR)) return errRes(res, 400, 'invalid-path');
    if (!fs.existsSync(backupDir)) return errRes(res, 404, 'not-found');

    // Additional date sanity — a directory can exist with an unrealistic
    // date planted before hardening. Reject impossible calendar dates.
    const [y, m, d] = date.split('-').map(Number);
    if (m < 1 || m > 12 || d < 1 || d > 31 || y < 2000 || y > 2100) {
      return errRes(res, 400, 'bad-request');
    }

    // The PIN on this PC survives the restore (see withLock), and so does the
    // backup folder setting (the backup may be older than it).
    const lockBefore = readJSON(META_PATH, {})[LOCK_KEY];
    const staffBefore = readJSON(META_PATH, {})[STAFF_KEY]; // v1.10.90 (#288)
    const backupFolderBefore = readJSON(META_PATH, {})[BACKUP_FOLDER_KEY];
    const companyFoldersBefore = readJSON(META_PATH, {})[COMPANY_FOLDERS_KEY]; // v1.10.90
    const periodLockBefore = readJSON(META_PATH, {})[PERIOD_LOCK_KEY]; // v1.10.85

    // Make a snapshot of live data before touching anything.
    snapshotDir = path.join(BACKUPS_DIR, `pre-restore-${Date.now()}`);
    ensureDir(snapshotDir);
    const liveEntries = fs.readdirSync(DATA_DIR, { withFileTypes: true });
    for (const entry of liveEntries) {
      if (NOT_BACKED_UP.has(entry.name)) continue;
      const src = path.join(DATA_DIR, entry.name);
      const dst = path.join(snapshotDir, entry.name);
      if (entry.isDirectory()) copyDirRecursive(src, dst);
      else fs.copyFileSync(src, dst);
    }

    // Now do the restore. Track what we replaced so rollback knows
    // which dirs to nuke first.
    const backupEntries = fs.readdirSync(backupDir, { withFileTypes: true });
    for (const entry of backupEntries) {
      const src = path.join(backupDir, entry.name);
      const dst = path.join(DATA_DIR, entry.name);
      if (!isPathInside(dst, DATA_DIR)) continue;
      if (NOT_BACKED_UP.has(entry.name)) continue;
      // v1.10.85 - this PC's edit history is never replaced by an older one.
      if (entry.name === 'edit-history') continue;
      if (entry.isDirectory()) {
        // ERR-122 - pictures are added, never replaced: a folder the backup does
        // not have (trash/) still points at the pictures here. Named by their
        // contents, so the same name is the same picture.
        if (entry.name !== 'pictures' && fs.existsSync(dst)) fs.rmSync(dst, { recursive: true, force: true });
        copyDirRecursive(src, dst);
      } else {
        fs.copyFileSync(src, dst);
      }
      restoredDirs.push(entry.name);
    }
    {
      const restoredMeta = withLock(readJSON(META_PATH, {}), lockBefore, staffBefore);
      if (backupFolderBefore) restoredMeta[BACKUP_FOLDER_KEY] = backupFolderBefore;
      else delete restoredMeta[BACKUP_FOLDER_KEY];
      if (companyFoldersBefore) restoredMeta[COMPANY_FOLDERS_KEY] = companyFoldersBefore;
      else delete restoredMeta[COMPANY_FOLDERS_KEY];
      if (periodLockBefore) restoredMeta[PERIOD_LOCK_KEY] = periodLockBefore;
      else delete restoredMeta[PERIOD_LOCK_KEY];
      writeJSON(META_PATH, restoredMeta);
    }
    writeHistory({ at: new Date().toISOString(), kind: 'books', action: 'backup-restored', id: '', number: '', date: String(date).slice(0, 10), from: req.socket.encrypted ? 'phone' : 'pc' });
    for (const dir of DIRS) invalidateCache(dir);

    // Success. The pre-restore snapshot is KEPT: it is the only copy of the
    // data as it was a moment ago (today's daily backup was taken at
    // start-up, before today's work), and the app promises it can be rolled
    // back. Only the 5 newest snapshots are kept.
    try {
      const snaps = fs.readdirSync(BACKUPS_DIR).filter(n => /^pre-restore-\d+$/.test(n)).sort((x, y) => Number(x.slice(12)) - Number(y.slice(12)));
      while (snaps.length > 5) fs.rmSync(path.join(BACKUPS_DIR, snaps.shift()), { recursive: true, force: true });
    } catch { /* pruning is best-effort */ }
    movePicturesNow(); // a backup from before v1.10.90 has them inside each invoice
    res.json({ success: true, restored: date, snapshot: path.basename(snapshotDir) });
  } catch (err) {
    // Rollback: put the snapshot back over whatever the restore
    // half-did. This preserves user data at the cost of losing the
    // partial restore (which was probably corrupt anyway).
    if (snapshotDir && fs.existsSync(snapshotDir)) {
      try {
        for (const name of restoredDirs) {
          const dst = path.join(DATA_DIR, name);
          if (!isPathInside(dst, DATA_DIR)) continue;
          if (fs.existsSync(dst)) fs.rmSync(dst, { recursive: true, force: true });
          const snap = path.join(snapshotDir, name);
          if (fs.existsSync(snap)) {
            if (fs.statSync(snap).isDirectory()) copyDirRecursive(snap, dst);
            else fs.copyFileSync(snap, dst);
          }
        }
      } catch { /* if rollback fails, snapshot stays on disk for manual recovery */ }
    }
    for (const dir of DIRS) invalidateCache(dir);
    errRes(res, 500, 'server-error', err);
  }
});

// v1.10.6 — audit L11: throttle. Prior code let any caller spam this
// endpoint and each hit walked the whole data tree + 30-day pruning.
// The `if (fs.existsSync(target)) return` inside runDailyBackup makes
// this idempotent per day, but the fs walks still happen. Now: at most
// one call per 5 seconds; excess return 429 with a hint.
// v1.10.80 (#99) - the extra backup folder. GET says where it is and whether
// the last copy worked; POST { path } sets it ('' turns it off). The folder
// is created and test-written before it is accepted.
app.get('/api/backup-folder', (req, res) => {
  const folder = readJSON(META_PATH, {})[BACKUP_FOLDER_KEY] || '';
  res.json({ path: folder, copiesIn: extraBackupsDir(), error: lastExtraBackupError });
});
app.post('/api/backup-folder', async (req, res) => {
  const raw = String(req.body?.path ?? '').trim();
  const meta = readJSON(META_PATH, {});
  if (!raw) {
    delete meta[BACKUP_FOLDER_KEY];
    writeJSON(META_PATH, meta);
    lastExtraBackupError = '';
    return res.json({ ok: true, path: '' });
  }
  const dir = path.join(raw, EXTRA_BACKUP_SUBDIR);
  const problem = backupFolderProblem(raw, dir);
  if (problem) return res.status(400).json({ ok: false, error: problem });
  meta[BACKUP_FOLDER_KEY] = raw;
  writeJSON(META_PATH, meta);
  await runDailyBackup(); // copies today's backup there now
  return res.json({ ok: !lastExtraBackupError, path: raw, copiesIn: dir, error: lastExtraBackupError });
});

// ============================================================
// v1.10.90 - the data folders (asked: "an option to choose which folder to use
// as backup, so data is not saved in a temp folder"):
//   - a folder that Windows can empty (Temp, a ZIP opened without extracting,
//     the Recycle Bin) is refused for backups, and the books in one get a red
//     banner on every screen (GET /api/folder-safety, utils/safeFolder.js);
//   - Browse: the system's folder window, opened on the PC;
//   - a backup folder per company: each day a one-company backup file, the
//     same as Settings -> One company -> Back up this company;
//   - Settings -> Where your data is (GET /api/control-panel/data-folders).
// Everything that sets or opens a folder is under /api/control-panel/, so
// PC-only (phoneAccess.js isPcOnly).
// ============================================================

// Why a folder cannot take backups, or '' (it is made and test-written).
// dir: the folder the backups go in, inside the chosen one.
function backupFolderProblem(raw, dir) {
  if (!path.isAbsolute(raw)) return 'Give the full folder path, for example D:\\Backups';
  if (isPathInside(dir, DATA_DIR)) return 'Choose a folder outside the app\'s data folder.';
  const unsafe = unsafeReason(raw);
  if (unsafe) return `That folder is ${UNSAFE_TEXT[unsafe]}, which Windows can empty without asking. Choose a folder in Documents or on another drive.`;
  try {
    ensureDir(dir);
    const probe = path.join(dir, `.write-test-${Date.now()}`);
    fs.writeFileSync(probe, 'ok');
    fs.unlinkSync(probe);
  } catch (err) {
    return `Cannot write to that folder: ${err.code || err.message}`;
  }
  return '';
}

// The books folder. Not checked when FGSB_HOME names it: the Linux packages,
// the NAS image and the tests choose it on purpose.
const booksReason = () => (process.env[HOME_ENV] ? '' : unsafeReason(APP_HOME));
{
  const r = booksReason();
  if (r) console.warn(`\n  [folders] Your books are ${UNSAFE_TEXT[r]}: ${APP_HOME}\n  Windows can empty it. The app shows how to move them.\n`);
}

const companyFolders = () => {
  const v = readJSON(META_PATH, {})[COMPANY_FOLDERS_KEY];
  return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
};
// Your businesses, and the business on screen (after the first-run setup it
// is only in profile.json).
const allCompanies = () => {
  const list = readAllFromDir('profiles').filter((p) => businessKeyOf(p));
  const current = readJSON(PROFILE_PATH, null);
  return current && businessKeyOf(current) && !list.some((p) => businessKeyOf(p) === businessKeyOf(current)) ? [...list, current] : list;
};
const companyName = (c) => c?.businessName || c?.gstin || 'Company';
// "<folder>\<Company name>": the company's own folder inside the one chosen.
const companyDirOf = (folder, company) => path.join(folder, companySafeName(companyName(company)));
// The company's backup files in its folder: Map date -> [paths]. Filed in
// <YYYY>\<MM Month> folders from v1.10.90; files written loose before are found too.
const companyBackupFiles = (dir, company) => datedFiles(dir, `${companySafeName(companyName(company))} backup `, fs.promises.readdir, path.join);

// The last run for each company: { at, error } (shown in Where your data is).
const companyResults = new Map();
const companyError = (err) => (err.plain ? err.message
  : `The last backup of this company failed (${err.code || err.message}). Is the drive connected and not full?`);
async function backUpOneCompany(key, folder, company, today, made) {
  if (!company) throw Object.assign(new Error('This company is no longer in Your businesses, so it is not backed up.'), { plain: true });
  if (typeof folder !== 'string' || !path.isAbsolute(folder)) throw Object.assign(new Error('The folder is not a full path. Choose it again.'), { plain: true });
  const dir = companyDirOf(folder, company);
  const file = path.join(dir, ...yearMonthFolders(today), companyFileName(companyName(company), today));
  if ((await companyBackupFiles(dir, company)).has(today)) return;
  // Read once for all companies, and only when one needs a new file.
  made.all ||= exportAll();
  made.prefs ||= readJSON(LOCAL_PREFS_PATH, {});
  const body = JSON.stringify(pickCompany(made.all, company, made.prefs, { exportedAt: new Date().toISOString(), version: pkg.version }), null, 2);
  await makeDirAsync(path.dirname(file));
  // Written under a temporary name and renamed: a half-written file (disk
  // removed) never looks like a backup.
  const tmp = `${file}.partial`;
  await fs.promises.writeFile(tmp, body);
  await fs.promises.rename(tmp, file);
  const files = await companyBackupFiles(dir, company);
  for (const old of backupsToDelete([...files.keys()])) {
    for (const f of files.get(old)) {
      await fs.promises.rm(f, { force: true });
      // A month folder, then its year folder, left empty goes too (rmdir refuses a full one).
      for (const d of [path.dirname(f), path.dirname(path.dirname(f))]) {
        if (d !== dir && isPathInside(d, dir)) await fs.promises.rmdir(d).catch(() => {});
      }
    }
  }
  console.log(`[backup] Company backup saved: ${file}`);
}
// Async (the folder can be a USB or network drive); one run at a time. A
// company that fails is recorded and the others still run; the daily backup
// never waits on this.
let companyRun = null;
function backUpCompanies(today) {
  companyRun ||= (async () => {
    const folders = companyFolders();
    if (!Object.keys(folders).length) return;
    const companies = allCompanies();
    const made = {};
    for (const [key, folder] of Object.entries(folders)) {
      try {
        await backUpOneCompany(key, folder, companies.find((c) => businessKeyOf(c) === key), today, made);
        companyResults.set(key, { at: new Date().toISOString(), error: '' });
      } catch (err) {
        companyResults.set(key, { at: new Date().toISOString(), error: companyError(err) });
        console.warn(`[backup] Company backup failed (${key}):`, err.message || err);
      }
    }
  })().catch((err) => console.warn('[backup] Company backups failed:', err.message || err))
    .finally(() => { companyRun = null; });
  return companyRun;
}

// POST { key, path }: the company's backup folder ('' turns it off). Checked
// as the backup copy folder is; today's file is made at once.
app.post('/api/control-panel/company-backup-folder', async (req, res) => {
  const key = String(req.body?.key ?? '');
  const raw = String(req.body?.path ?? '').trim();
  const company = key ? allCompanies().find((c) => businessKeyOf(c) === key) : null;
  if (!company) return res.status(400).json({ ok: false, error: 'That company is not in Your businesses. Save its business details first.' });
  const meta = readJSON(META_PATH, {});
  const { [key]: _old, ...others } = companyFolders();
  companyResults.delete(key);
  if (!raw) {
    writeJSON(META_PATH, { ...meta, [COMPANY_FOLDERS_KEY]: others });
    return res.json({ ok: true, path: '' });
  }
  const dir = companyDirOf(raw, company);
  const problem = backupFolderProblem(raw, dir);
  if (problem) return res.status(400).json({ ok: false, error: problem });
  writeJSON(META_PATH, { ...meta, [COMPANY_FOLDERS_KEY]: { ...others, [key]: raw } });
  const today = todayLocalIso();
  await backUpCompanies(today);
  if (!companyResults.has(key)) await backUpCompanies(today); // a run had started before
  const error = companyResults.get(key)?.error || '';
  return res.json({ ok: !error, path: raw, copiesIn: dir, error });
});

// Every folder on the card, by name: a path from the page is never opened.
const knownFolder = async (which, key) => {
  if (which === 'books') return DATA_DIR;
  if (which === 'daily') return BACKUPS_DIR;
  if (which === 'invoices') return INVOICES_DIR;
  if (which === 'extra') {
    const dir = extraBackupsDir();
    return dir && (await exists(dir)) ? dir : readJSON(META_PATH, {})[BACKUP_FOLDER_KEY] || '';
  }
  if (which === 'company') {
    const folder = companyFolders()[key];
    const company = allCompanies().find((c) => businessKeyOf(c) === key);
    if (typeof folder !== 'string' || !folder) return '';
    const dir = company ? companyDirOf(folder, company) : folder;
    return (await exists(dir)) ? dir : folder;
  }
  return '';
};
app.post('/api/control-panel/open-folder', async (req, res) => {
  const folder = await knownFolder(String(req.body?.which || ''), String(req.body?.key || ''));
  if (!folder || !path.isAbsolute(folder)) return res.status(400).json({ ok: false, error: 'There is no such folder.' });
  // A folder only: explorer.exe would open (run) a file.
  const isDir = await fs.promises.stat(folder).then((st) => st.isDirectory(), () => false);
  if (!isDir) return res.json({ ok: false, error: `The folder is not there now: ${folder}. If it is on a USB or network drive, connect it.` });
  try {
    spawn(isWindows ? 'explorer.exe' : isMac ? 'open' : 'xdg-open', [folder], { detached: true, stdio: 'ignore' }).unref();
    res.json({ ok: true, path: folder });
  } catch (e) { res.json({ ok: false, error: e.message }); }
});

// The size of a folder (minus one subfolder), without blocking the server.
async function folderBytes(dir, skip = '') {
  let total = 0;
  for (const e of await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    if (e.name === skip) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) total += await folderBytes(p);
    else if (e.isFile()) total += (await fs.promises.stat(p).catch(() => ({ size: 0 }))).size;
  }
  return total;
}
// Kept 10 minutes: big books take a while to add up.
let sizes = { at: 0, value: null, run: null };
function folderSizes() {
  if (sizes.value && Date.now() - sizes.at < 10 * 60 * 1000) return Promise.resolve(sizes.value);
  sizes.run ||= Promise.all([folderBytes(DATA_DIR, 'backups'), folderBytes(BACKUPS_DIR)])
    .then(([books, daily]) => { sizes = { at: Date.now(), value: { books, daily }, run: null }; return sizes.value; },
      () => { sizes = { ...sizes, run: null }; return { books: null, daily: null }; });
  return sizes.run;
}
const problemOf = (folder) => { const r = folder ? unsafeReason(folder) : ''; return r ? UNSAFE_TEXT[r] : ''; };

app.get('/api/control-panel/data-folders', async (req, res) => {
  try {
    const meta = readJSON(META_PATH, {});
    const extra = typeof meta[BACKUP_FOLDER_KEY] === 'string' ? meta[BACKUP_FOLDER_KEY] : '';
    const folders = companyFolders();
    const { books, daily } = await folderSizes();
    const dailyCount = (await fs.promises.readdir(BACKUPS_DIR).catch(() => [])).filter((n) => DATE_DIR.test(n)).length;
    const companies = await Promise.all(allCompanies().map(async (c) => {
      const key = businessKeyOf(c);
      const folder = typeof folders[key] === 'string' ? folders[key] : '';
      const dir = folder ? companyDirOf(folder, c) : '';
      const dates = dir ? [...(await companyBackupFiles(dir, c)).keys()] : [];
      return { key, name: companyName(c), hidden: !!c.hidden, path: folder, copiesIn: dir, lastDate: dates.sort().pop() || '', error: companyResults.get(key)?.error || '', problem: problemOf(folder) };
    }));
    res.json({
      books: { path: DATA_DIR, sizeBytes: books, problem: booksReason() ? UNSAFE_TEXT[booksReason()] : '' },
      daily: { path: BACKUPS_DIR, sizeBytes: daily, count: dailyCount },
      invoices: { path: INVOICES_DIR },
      extra: extra ? { path: extra, copiesIn: extraBackupsDir(), error: lastExtraBackupError, problem: problemOf(extra) } : null,
      companies,
      suggested: path.join(os.homedir(), 'Documents', 'Free GST Billing Backups'),
      installed: INSTALLED,
    });
  } catch (err) { errRes(res, 500, 'server-error', err); }
});

// For the red banner on every screen. A paired phone gets no paths.
app.get('/api/folder-safety', (req, res) => {
  const pc = !req.socket.encrypted;
  const r = booksReason();
  const extra = readJSON(META_PATH, {})[BACKUP_FOLDER_KEY];
  const folders = companyFolders();
  const companies = allCompanies();
  const backups = [
    ...(typeof extra === 'string' && problemOf(extra) ? [{ name: 'The backup copy folder', problem: problemOf(extra), ...(pc ? { path: extra } : {}) }] : []),
    ...Object.entries(folders).filter(([, f]) => typeof f === 'string' && problemOf(f)).map(([key, f]) => ({
      name: `The backup folder of ${companyName(companies.find((c) => businessKeyOf(c) === key))}`, problem: problemOf(f), ...(pc ? { path: f } : {}),
    })),
  ];
  res.json({
    books: r ? { reason: r, problem: UNSAFE_TEXT[r], ...(pc ? { path: APP_HOME } : {}) } : null,
    backups, installed: INSTALLED, platform: process.platform,
  });
});

// Browse: the system's folder window on the PC -> { path } or { cancelled: true };
// 501 where there is none (the page keeps the typed box). One window at a time.
const PICK_TIMEOUT_MS = 5 * 60 * 1000;
let picking = false;
function runPicker(cmd, args, start) {
  // -> what it printed, '' (cancelled or closed), or null (not installed here).
  return new Promise((resolve) => {
    let out = '';
    let child;
    try {
      child = spawn(cmd, args, { windowsHide: true, stdio: ['ignore', 'pipe', 'ignore'], env: { ...process.env, FGSB_PICK_START: start } });
    } catch { resolve(null); return; }
    const timer = setTimeout(() => { try { child.kill(); } catch { /* gone */ } }, PICK_TIMEOUT_MS);
    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (d) => { out += d; });
    child.on('error', (e) => { clearTimeout(timer); resolve(e.code === 'ENOENT' ? null : ''); });
    child.on('close', (code) => { clearTimeout(timer); resolve(code === 0 ? out : ''); });
  });
}
app.post('/api/control-panel/pick-folder', async (req, res) => {
  const none = 'No folder window is available on this computer. Type the folder path in the box.';
  if (picking) return res.status(409).json({ error: 'A folder window is already open. Look for it on the taskbar.' });
  if (process.platform === 'linux' && !process.env.DISPLAY && !process.env.WAYLAND_DISPLAY) return res.status(501).json({ error: none });
  const start = String(req.body?.start || '').trim();
  picking = true;
  try {
    for (const { cmd, args } of folderPickerCommands(process.platform, os.homedir())) {
      const printed = await runPicker(cmd, args, path.isAbsolute(start) ? start : '');
      if (printed === null) continue;
      const folder = pickedFolder(printed);
      return res.json(folder ? { path: folder } : { cancelled: true });
    }
    return res.status(501).json({ error: none });
  } finally {
    picking = false;
  }
});

let __lastBackupNowMs = 0;
app.post('/api/backups/now', (req, res) => {
  const now = Date.now();
  if (now - __lastBackupNowMs < 5000) {
    return errRes(res, 429, 'server-error');
  }
  __lastBackupNowMs = now;
  runDailyBackup();
  res.json({ success: true });
});

// ---- Trash bin (soft delete for invoices) ---------------------------------
ensureDir(BILL_TRASH_DIR);

app.get('/api/trash', (req, res) => {
  try {
    ensureDir(BILL_TRASH_DIR);
    const files = fs.readdirSync(BILL_TRASH_DIR)
      .filter(n => n.endsWith('.json'))
      .map(name => {
        try {
          const p = path.join(BILL_TRASH_DIR, name);
          const bill = readJSON(p, null);
          const stat = fs.statSync(p);
          return bill ? { ...bill, _trashedAt: stat.mtime.toISOString() } : null;
        } catch { return null; }
      })
      .filter(Boolean);
    res.json(mineOnly(files));
  } catch (err) { errRes(res, 500, 'server-error', err); }
});

app.post('/api/trash/:id/restore', (req, res) => {
  try {
    const fname = safeFileName(req.params.id) + '.json';
    const trashPath = path.join(BILL_TRASH_DIR, fname);
    const billsPath = path.join(DATA_DIR, 'bills', fname);
    if (!fs.existsSync(trashPath)) return res.status(404).json({ error: 'Not in trash' });
    // A new bill may have taken this number since: never replace it.
    if (fs.existsSync(billsPath)) return res.status(409).json({ error: 'An invoice with this number exists again. Rename or delete it first.' });
    fs.renameSync(trashPath, billsPath);
    invalidateCache('bills');
    res.json({ success: true });
  } catch (err) { errRes(res, 500, 'server-error', err); }
});

app.delete('/api/trash/:id', (req, res) => {
  try {
    const fname = safeFileName(req.params.id) + '.json';
    const trashPath = path.join(BILL_TRASH_DIR, fname);
    if (fs.existsSync(trashPath)) fs.unlinkSync(trashPath);
    res.json({ success: true });
  } catch (err) { errRes(res, 500, 'server-error', err); }
});

function purgeOldTrash() {
  try {
    ensureDir(BILL_TRASH_DIR);
    const now = Date.now();
    const thirtyDays = 30 * 24 * 60 * 60 * 1000;
    for (const name of fs.readdirSync(BILL_TRASH_DIR)) {
      const p = path.join(BILL_TRASH_DIR, name);
      const stat = fs.statSync(p);
      if (now - stat.mtime.getTime() > thirtyDays) {
        try { fs.unlinkSync(p); } catch { /* ignore */ }
      }
    }
  } catch { /* ignore */ }
}
// Also once at start-up: the server usually runs only while the PC is on, so
// a 24-hour timer alone never fired and the trash was never emptied.
setTimeout(purgeOldTrash, 10000);
setInterval(purgeOldTrash, 24 * 60 * 60 * 1000);

// v1.10.0 — Health-check endpoint moved here (was registered AFTER the
// SPA catch-all → every GET /api/health returned "No such endpoint" →
// the UI's health-banner was permanently broken). Now registered
// before the catch-all so it actually serves.
app.get('/api/health', (req, res) => {
  let errorsTail = '';
  try {
    if (fs.existsSync(ERRORS_LOG)) {
      const stat = fs.statSync(ERRORS_LOG);
      // Read the last 4KB only so a runaway log file can't OOM the response.
      const fd = fs.openSync(ERRORS_LOG, 'r');
      const len = Math.min(stat.size, 4096);
      const buf = Buffer.alloc(len);
      fs.readSync(fd, buf, 0, len, Math.max(0, stat.size - len));
      fs.closeSync(fd);
      errorsTail = buf.toString('utf-8');
    }
  } catch { /* ignore */ }
  res.json({
    ok: true,
    version: process.env.npm_package_version || 'unknown',
    uptimeSec: Math.round(process.uptime()),
    pid: process.pid,
    hasRecentErrors: !!errorsTail.trim(),
    errorsTail,
  });
});

app.get('{*path}', (req, res) => {
  if (req.path.startsWith('/api')) return res.status(404).json({ error: 'No such endpoint' });
  // v1.10.83 - a code or style file that is not here (an old version's, still
  // asked for by a page from before an update) is a 404, not the app's page:
  // the page sent as "JavaScript" broke the app with a blank screen, and the
  // offline cache could keep that page under the code file's name.
  if (req.path.startsWith('/assets/') || /\.(m?js|css|map|wasm|json|png|svg|ico|woff2?)$/i.test(req.path)) {
    return res.status(404).type('text/plain').send('Not found');
  }
  if (fs.existsSync(indexPath)) {
    return req.socket.encrypted ? sendPhoneIndex(req, res) : res.sendFile(indexPath);
  }
  // Build not ready yet — serve friendly waiting page (auto-refreshes every 3s).
  return servePlaceholder(req, res);
});

function servePlaceholder(req, res) {
    if (req.path.startsWith('/api')) return res.status(404).json({ error: 'No such endpoint' });
    res.status(503).send(`<!doctype html>
<html><head><meta charset="utf-8"><title>Free GST Billing Software — building…</title>
<meta http-equiv="refresh" content="3">
<style>
  body { font-family: -apple-system, Segoe UI, Inter, sans-serif; max-width: 560px;
         margin: 6rem auto; padding: 2rem; color: #1e293b; line-height: 1.55; }
  h1 { color: #1e40af; margin: 0 0 0.5rem; }
  code { background: #f1f5f9; padding: 2px 6px; border-radius: 4px; font-size: 0.9em; }
  .spinner { display: inline-block; width: 14px; height: 14px; border: 2px solid #cbd5e1;
             border-top-color: #1e40af; border-radius: 50%; animation: spin 1s linear infinite;
             vertical-align: middle; margin-right: 6px; }
  @keyframes spin { to { transform: rotate(360deg); } }
  .muted { color: #64748b; font-size: 0.9em; }
  .box { background: #f8fafc; border: 1px solid #e2e8f0; padding: 0.85rem 1rem; border-radius: 8px; margin-top: 1rem; }
</style></head>
<body>
  <h1>Free GST Billing Software</h1>
  <p><span class="spinner"></span> The app is still building. This page refreshes every 3 seconds.</p>
  <div class="box">
    <p style="margin:0 0 0.5rem"><strong>Local install?</strong></p>
    <p style="margin:0">If you started the server but never built the frontend, run:</p>
    <p style="margin:0.5rem 0 0"><code>npm run build</code></p>
    <p class="muted" style="margin:0.5rem 0 0">…then reload this page.</p>
  </div>
  <div class="box">
    <p style="margin:0 0 0.5rem"><strong>StackBlitz / Codespaces?</strong></p>
    <p style="margin:0">First-time build takes ~30 seconds inside browser sandboxes. Sit tight.</p>
  </div>
  <p class="muted" style="margin-top:1.5rem">Server is running on port ${req.socket.localPort} · API health: <a href="/api/version">/api/version</a></p>
</body></html>`);
}

// v1.10.0 — Global error handler. Registered LAST so all preceding
// route handlers can forward errors to it. Express 5 auto-catches
// synchronous throws and async rejections from route handlers, so we
// no longer need try/catch around every writeJSON call. Server-side
// logs full detail; client sees a generic JSON error with a stable
// code — no leaked stack traces or absolute filesystem paths.
// Preserves upstream status codes from body-parser (413 payload too
// large, 400 malformed JSON) so clients can differentiate.
// 4-arg signature is required by Express
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  const status = Number(err && (err.status || err.statusCode)) || 500;
  let code = 'server-error';
  if (status === 413) code = 'payload-too-large';
  else if (status === 400) code = 'bad-request';
  else if (status === 404) code = 'not-found';
  errRes(res, status, code, err);
});

// ============================================================
// Error log + graceful shutdown
// ============================================================
// ERRORS_LOG was declared once at the top of this file (v1.10.0)
// where errRes() needs it. See line ~145.

// v1.10.0 — log rotation. Previously `data/errors.log` grew unbounded;
// a tight failure loop (e.g. daily backup hitting a corrupted template)
// would fill the disk. Now we keep only the last ~200KB. Called
// opportunistically from logFatal — no separate timer.
const ERRORS_LOG_MAX = 200 * 1024;
function rotateErrorsIfLarge() {
  try {
    if (!fs.existsSync(ERRORS_LOG)) return;
    const stat = fs.statSync(ERRORS_LOG);
    if (stat.size <= ERRORS_LOG_MAX) return;
    // Read the tail we want to keep, then rewrite atomically.
    const fd = fs.openSync(ERRORS_LOG, 'r');
    const keep = Buffer.alloc(ERRORS_LOG_MAX);
    fs.readSync(fd, keep, 0, ERRORS_LOG_MAX, stat.size - ERRORS_LOG_MAX);
    fs.closeSync(fd);
    // Trim to next newline so we don't leave a half-line at the top.
    const s = keep.toString('utf-8');
    const nl = s.indexOf('\n');
    writeFileAtomic(ERRORS_LOG, (nl >= 0 ? s.slice(nl + 1) : s));
  } catch { /* ignore */ }
}

function logFatal(err, source = 'fatal') {
  try {
    rotateErrorsIfLarge();
    const ts = new Date().toISOString();
    const msg = err && err.stack ? err.stack : String(err);
    fs.appendFileSync(ERRORS_LOG, `[${ts}] [${source}] ${msg}\n`, 'utf-8');
  } catch { /* nothing we can do if even appending fails */ }
}

// Last-resort handlers — log the error but do NOT call process.exit so the
// running server keeps serving healthy requests. Per Node best-practice,
// uncaughtException leaves the process in an unknown state, so we write the
// log and let the OS / a wrapper script decide whether to restart.
// v1.10.83 - and say so in the console window, not only in the file.
process.on('uncaughtException', (err) => { console.error(`  Unexpected error (the app keeps running): ${err?.message || err}`); logFatal(err, 'uncaughtException'); });
process.on('unhandledRejection', (err) => { console.error(`  Unexpected error (the app keeps running): ${err?.message || err}`); logFatal(err, 'unhandledRejection'); });

// Note: /api/health used to live below the SPA catch-all here, so the
// catch-all was swallowing every request to it and returning "No such
// endpoint". Moved above the catch-all in v1.10.0. See earlier in file.

// Try ports starting from STARTING_PORT (persisted preference) until one is available.
// Bound to 127.0.0.1 explicitly so the server can NEVER be reached from the LAN —
// every byte stays on the user's machine, which the privacy promise depends on.
// v1.10.85 - always, Docker too: FGSB_ALLOW_UNSAFE_LAN (every address, no
// login) is gone. Other devices reach the app only through phone access
// (PHONE / TABLET ACCESS above: HTTPS, pairing, PIN).
const LISTEN_HOST = '127.0.0.1';
if (process.env.FGSB_ALLOW_UNSAFE_LAN) {
  console.warn('  FGSB_ALLOW_UNSAFE_LAN is no longer used: the app answers 127.0.0.1 only. For phones and other PCs set FGSB_PHONE_ACCESS=1 and FGSB_PIN (see docker-compose.yml).');
}
// FGSB_PIN (a server with no screen): the app's PIN, used only while none is set.
if (PHONE_HEADLESS && process.env.FGSB_PIN && !currentLock()) {
  const pin = String(process.env.FGSB_PIN).trim();
  if (PIN_RE.test(pin) && staffList().some((x) => pinMatches(x, pin))) {
    console.warn('  FGSB_PIN is the PIN of a staff login; no PIN was set. Pick another one.');
  } else if (PIN_RE.test(pin)) {
    const salt = crypto.randomBytes(16).toString('hex');
    writeJSON(META_PATH, { ...readJSON(META_PATH, {}), [LOCK_KEY]: { salt, hash: pinHash(pin, salt), length: pin.length } });
    console.log('  PIN set from FGSB_PIN. You can now delete that line: the PIN is kept with the books.');
  } else console.warn('  FGSB_PIN must be 6 or 8 digits; no PIN was set.');
}
let activeServer = null;
function startServer(port) {
  // v1.10.84 - Express 5 calls this callback with the error too (a busy
  // port): then it is not listening, and the 'error' handler below moves on
  // to the next port. Before, the busy port was written to port.txt first.
  const server = app.listen(port, LISTEN_HOST, (listenErr) => {
    if (listenErr) return;
    activeServer = server;
    // Persist the chosen port — the .bat launcher reads this for the browser URL.
    // Writing on EVERY successful boot means: if our preferred 47371 was busy and
    // we landed on 47372 instead, next launch tries 47372 first (cuts collision
    // scans in half on repeated reboots of whatever was holding 47371).
    try { fs.writeFileSync(PORT_FILE, String(port), 'utf-8'); } catch { /* ignore */ }
    // v1.10.84 - the lock now says where this server answers.
    writeLock(LOCK_FILE, { pid: process.pid, port: server.address().port, at: Date.now(), host: LOCK_HOST, id: LOCK_ID });
    // v1.10.86 (#207) - in Docker that address works only inside the container;
    // say how to open the app instead (Docker Desktop's Run button skips the
    // settings in docker-compose.yml, and then nothing is reachable).
    if (INSTALL_KIND === 'docker') {
      console.log('\n  Free GST Billing Software is running in Docker.');
      if (!PHONE_HEADLESS) console.warn("  It cannot be opened yet: start it with docker-compose.yml (docker compose up -d), not with Docker Desktop's Run button. The compose file opens port 47443 and sets your PIN.");
      else if (!currentLock()) console.warn('  It cannot be opened yet: set FGSB_PIN in docker-compose.yml to 6 or 8 digits (not CHANGE-ME), then run docker compose up -d again.');
      else console.log(`  Open https://127.0.0.1:${PHONE_PORT} on this computer, or https://<this computer's address>:${PHONE_PORT} on another device (https, not http). The browser warns once that the connection is not private: choose Advanced, then Continue.`);
    } else console.log(`\n  Free GST Billing Software running at http://localhost:${port}`);
    console.log(`  Data stored in: ${DATA_DIR}\n`);
    // v1.10.85 - and the phone listener, when it was left on.
    if (PHONE_HEADLESS || phoneState.enabled) startPhoneListener();
  });
  server.on('error', (err) => {
    // v1.10.83 - EACCES too: Windows reserves port ranges for Hyper-V / WSL
    // and refuses them with "access denied" rather than "in use".
    if ((err.code === 'EADDRINUSE' || err.code === 'EACCES') && port !== 0 && port < STARTING_PORT + MAX_PORT_SCAN) {
      console.log(`  Port ${port} is busy, trying ${port + 1}...`);
      startServer(port + 1);
    } else if ((err.code === 'EADDRINUSE' || err.code === 'EACCES') && port !== 0) {
      // We've exhausted the scan range. Tell the OS to pick anything free — at
      // this point the user has 50+ apps fighting for the 47371-47421 range,
      // which we treat as "do whatever works" rather than failing to start.
      console.warn(`  Scanned ${MAX_PORT_SCAN} ports from ${STARTING_PORT} — letting OS assign a free one.`);
      startServer(0);
    } else {
      console.error(`  Failed to start server: ${err.message}`);
      // Persist the failure so the user has a breadcrumb when the silent
      // launcher exits without any visible window.
      logFatal(err, 'startup');
      process.exit(1);
    }
  });
}

// Graceful shutdown — the launcher's Stop Server runs taskkill /f, which can
// interrupt a sync write mid-flight. SIGINT (Ctrl+C in foreground) and SIGTERM
// (clean kill) get a 3-second window to flush.
function gracefulShutdown(signal) {
  console.log(`\n  Received ${signal}, closing connections...`);
  stopPhoneListener();
  if (!activeServer) { process.exit(0); return; }
  const force = setTimeout(() => {
    console.warn('  Force-exiting after 3s grace period');
    process.exit(1);
  }, 3000);
  force.unref();
  activeServer.close(() => {
    clearTimeout(force);
    console.log('  Server closed cleanly.');
    process.exit(0);
  });
}
process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));

// =====================================================
// Recurring invoices — auto-fire on boot + daily interval
// =====================================================
// For every recurring template with `nextDate <= today` and `active === true`,
// generate a new invoice (with a fresh sequential number for the matching
// type prefix and today's date) and advance the template's `nextDate` by its
// frequency. Honours `endMode` so weekly-for-12-weeks contracts stop themselves.
//
// Why server-side (and not in the React app): if the user opens the app on
// the 5th but the template was due on the 1st, the missed-cycle invoice still
// fires here. The frontend would only see it if the user happened to open the
// app between firings — fragile.
//
// Why no Windows scheduled task (yet): the server starts on every Windows
// login via the Startup-folder shortcut, so booting your PC = a check.
// Long-uptime users get a daily `setInterval` below as a backstop.
// Calendar arithmetic on YYYY-MM-DD, done in UTC so the machine's time zone
// can never move the date. (It used to parse the date as UTC, step it in
// local time and print it as UTC again: a day off west of Greenwich.)
const isoDay = (d) => d.toISOString().split('T')[0];
function parseIsoDay(dateStr) {
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(dateStr || ''));
  return m ? new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]))) : null;
}
function addDays(dateStr, days) {
  const d = parseIsoDay(dateStr);
  if (!d) return '';
  d.setUTCDate(d.getUTCDate() + days);
  return isoDay(d);
}
// Monthly / quarterly / yearly steps keep the day of month the schedule
// started on (`anchorDay`), clamped to short months: 31 Jan -> 28 Feb ->
// 31 Mar. setMonth() overflowed instead (31 Jan + 1 month = 3 Mar, so
// February was skipped and every later date drifted).
function advanceDate(dateStr, frequency, interval, anchorDay) {
  const d = parseIsoDay(dateStr);
  if (!d) return dateStr;
  const n = Math.max(1, parseInt(interval, 10) || 1);
  if (frequency === 'weekly') {
    d.setUTCDate(d.getUTCDate() + 7 * n);
    return isoDay(d);
  }
  const months = frequency === 'quarterly' ? 3 * n : frequency === 'yearly' ? 12 * n : n; // default: monthly
  const day = Math.min(31, Math.max(1, parseInt(anchorDay, 10) || d.getUTCDate()));
  const target = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + months, 1));
  const lastDay = new Date(Date.UTC(target.getUTCFullYear(), target.getUTCMonth() + 1, 0)).getUTCDate();
  target.setUTCDate(Math.min(day, lastDay));
  return isoDay(target);
}

function nextInvoiceNumber(prefix, invoiceType = 'tax-invoice', businessKey = '') {
  // The same rules as the app's getNextInvoiceNumber (src/utils.js): the
  // business's own series when it has one (v1.10.79, #95), else the shared
  // one; atomic counter in meta; brand-TYPE prefixes; India's FY label.
  const meta = readJSON(META_PATH, {});
  const series = numberSeriesFor(meta.invoiceNumberSettings, meta.invoiceNumberSeries, businessKey);
  const key = counterKeyFor(prefix, series, businessKey);
  const next = nextCounterValue(meta[key], startFor(invoiceType, series));
  meta[key] = next;
  writeJSON(META_PATH, meta);
  return formatDocNumber({ settings: series, typePrefix: prefix, next, fyLabel: getFinancialYearLabel() });
}

// v1.10.6 — audit L19: made async and yields between templates via
// setImmediate. Prior code was one uninterrupted sync loop over every
// recurring template with sync FS writes; N templates × K items
// blocked the event loop → HTTP handlers froze until it finished.
// Now: single-template body is unchanged, but each iteration awaits
// setImmediate() so pending fetches / API calls get a slot.
// Today as YYYY-MM-DD in the computer's own time zone. toISOString() is UTC,
// which in India is still "yesterday" until 05:30.
function localToday() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

// A template made on the Recurring screen before it stored `active` has no
// flag at all; the screen shows those as Active, so treat them as active.
const templateIsActive = (tpl) => tpl.active !== false;
const templateHasEnded = (tpl, today) =>
  (tpl.endMode === 'onDate' && tpl.endDate && today > tpl.endDate)
  || (tpl.endMode === 'afterN' && tpl.maxOccurrences && (tpl.occurrencesCreated || 0) >= tpl.maxOccurrences);

// Makes ONE invoice from a template and moves the template on. Used by the
// daily auto-fire and by the app's "Generate Now", so both produce the same
// invoice (Generate Now used to do its own simplified maths in the browser:
// no CGST/SGST/IGST split, no end conditions, interval ignored).
// The business a template bills for: the one it was assigned to (ownerGstin),
// else its saved profile id / name, else the active one.
// (security review) Names compared as business keys are; with separate books
// a template naming a business no longer saved bills none (null), never the
// one that happens to be open.
function templateBusiness(tpl) {
  const profiles = allCompanies().map(publicProfile); // never the hide PIN's hash
  const g = (x) => String(x || '').trim().toUpperCase();
  const n = (x) => (String(x || '').trim() ? businessKeyOf({ businessName: x }) : '');
  const found = profiles.find(p => g(p.gstin) && g(p.gstin) === g(tpl.ownerGstin))
    || profiles.find(p => p.id && tpl.profileId && p.id === tpl.profileId)
    || profiles.find(p => n(p.businessName) && n(p.businessName) === n(tpl.profileBusinessName || tpl.ownerName))
    // v1.10.91 (#328) - or a name or GSTIN its business had before.
    || profiles.find(p => wasFormerly({ ownerGstin: tpl.ownerGstin, ownerName: tpl.profileBusinessName || tpl.ownerName }, p));
  if (found) return found;
  const namesOne = tpl.ownerGstin || tpl.ownerName || tpl.profileId || tpl.profileBusinessName;
  return namesOne && separateBooks() ? null : readJSON(PROFILE_PATH, {});
}
// A template is the open business's only when both its seller and the
// business it will bill say so (security review).
const templateIsMine = (tpl, open) => belongsToProfile(tpl, open) && businessKeyOf(templateBusiness(tpl)) === businessKeyOf(open);
// billsNow: the invoices already read, when many templates are due at once.
function generateFromTemplate(tpl, today, billsNow = null) {
      const profile = templateBusiness(tpl);
      // (security review) Its own GSTIN / name must agree with the business found;
      // the message names only the template (logs are pasted into bug reports).
      if (!profile || (separateBooks() && !belongsToProfile(tpl, profile))) {
        throw new Error(`Recurring invoice (template ${tpl.id}) not made: the business it bills is no longer saved. Open the template and save it again.`);
      }

      const prefix = (tpl.invoiceType === 'proforma' ? 'EST'
                   : tpl.invoiceType === 'quotation' ? 'QUO'
                   : tpl.invoiceType === 'credit-note' ? 'CN'
                   : tpl.invoiceType === 'bill-of-supply' ? 'BOS'
                   : tpl.invoiceType === 'composition' ? 'COMP'
                   : tpl.invoiceType === 'delivery-challan' ? 'DC'
                   : 'INV');
      // Never overwrite an existing invoice: if the counter lags behind the
      // bills on disk (restored backup, hand-typed numbers), take the next one.
      const bizKey = businessKeyOf(profile);
      let invoiceNumber = nextInvoiceNumber(prefix, tpl.invoiceType, bizKey);
      for (let i = 0; i < 50 && fs.existsSync(path.join(DATA_DIR, 'bills', safeFileName(invoiceNumber) + '.json')); i++) {
        invoiceNumber = nextInvoiceNumber(prefix, tpl.invoiceType, bizKey);
      }
      const invoiceDate = today;

      // v1.10.31 — Data-F3.1: use shared computeInvoiceTotals so every math
      // fix (UTGST, cess, RCM, TDS/TCS ₹50L threshold, discount modes,
      // tax-inclusive, invoice-level discount, round-off) applies here too.
      // Prior inline math didn't recognise ANY of those and silently produced
      // wrong tax buckets for recurring bills. All the v1.10.1 audit fixes
      // were being reintroduced here.
      // v1.10.66 (#61) — the client's country decides whether the supply is
      // an export (IGST); place of supply and SEZ decide the split as on the
      // invoice screen. templateTotals (src/utils.js) is shared with the
      // Recurring screen, so the amount it shows is the amount billed.
      // The client's sales so far this year, for the ₹50L TCS/TDS threshold.
      // v1.10.90 (#326, audit) - this business's sales only: the limit is per seller.
      const ytd = clientYearToDate((billsNow || readAllFromDir('bills')).filter((b) => belongsToProfile(b, profile)), tpl.clientName, today);
      // v1.10.85 (#180) - a template made before 1 April 2026 bills under the 2025 Act's sections.
      // v1.10.88 - a new invoice: CGST + SGST add up to its tax exactly (GST_SPLIT_EXACT).
      const opts = { ...withNewActSections(tpl.invoiceOptions || {}, invoiceDate), gstSplit: GST_SPLIT_EXACT };
      const totals = templateTotals({ ...tpl, invoiceOptions: opts }, profile, { tcsCumulativeThisYear: ytd, tdsCumulativeThisYear: ytd });
      const totalAmount = totals.total;
      const taxTotal = totals.totalTaxAmount;
      // Due date: the same number of days after the invoice date as on the
      // invoice the template was made from (none when it had no due date).
      const dueDays = Number(tpl.dueDays);
      const dueDate = Number.isFinite(dueDays) && dueDays >= 0 && tpl.dueDays !== '' && tpl.dueDays !== null
        ? addDays(invoiceDate, dueDays) : '';

      const bill = {
        id: invoiceNumber,
        clientName: tpl.clientName,
        invoiceNumber,
        invoiceDate,
        invoiceType: tpl.invoiceType || 'tax-invoice',
        currency: (tpl.invoiceOptions && tpl.invoiceOptions.currency) || 'INR',
        totalAmount,
        totalTaxAmount: taxTotal,
        status: 'unpaid',
        paidAmount: 0,
        payments: [],
        generatedFrom: tpl.id,
        autoGenerated: true,
        autoGeneratedAt: new Date().toISOString(),
        createdAt: new Date().toISOString(), // v1.10.87 (#230) - for Date & time on the invoice
        data: {
          profile,
          client: {
            name: tpl.clientName, state: tpl.clientState, gstin: tpl.clientGstin,
            address: tpl.clientAddress, country: tpl.clientCountry, city: tpl.clientCity,
            pin: tpl.clientPin, email: tpl.clientEmail, phone: tpl.clientPhone,
            isSEZ: tpl.isSEZ,
          },
          // The place of supply the totals were worked out with: left blank,
          // GSTR-1 and the printed invoice fell back to the client's state.
          details: { invoiceNumber, invoiceDate, dueDate, placeOfSupply: tpl.placeOfSupply || '' },
          // Normalize item.name from legacy description field (v1.6.7-and-earlier
          // templates used `description` — auto-fired bills rendered blank rows).
          // v1.10.85 (#190) - with their part of a before-GST bill discount.
          items: templateItems({ ...tpl, invoiceOptions: opts }).map(i => ({
            ...i,
            name: i.name || i.description || '',
          })),
          totals,
          invoiceType: tpl.invoiceType || 'tax-invoice',
          customTerms: tpl.customTerms || '',
          customNotes: tpl.customNotes || '',
          extraSections: tpl.extraSections || [],
          invoiceOptions: opts,
          taxInclusive: !!tpl.taxInclusive,
        },
      };

      writeJSON(path.join(DATA_DIR, 'bills', safeFileName(invoiceNumber) + '.json'), bill);

      // Advance the template. The day of month it started on is remembered,
      // so a schedule on the 31st comes back to the 31st after February.
      const from = tpl.nextDate || today;
      if (!tpl.anchorDay && tpl.frequency !== 'weekly') tpl.anchorDay = Number(from.slice(8, 10)) || undefined;
      tpl.nextDate = advanceDate(from, tpl.frequency, tpl.interval, tpl.anchorDay);
      tpl.lastGenerated = today;
      tpl.occurrencesCreated = (tpl.occurrencesCreated || 0) + 1;
      writeJSON(path.join(DATA_DIR, 'recurring', safeFileName(tpl.id) + '.json'), tpl);
      return invoiceNumber;
}

async function processDueRecurring() {
  await booksSeparated; // v1.10.90 (#326) - never on books being separated (review)
  const today = localToday();
  const templates = readAllFromDir('recurring');
  let fired = 0;
  const yieldToLoop = () => new Promise(r => setImmediate(r));
  // v1.10.91 (#332) - every new invoice cleared the list, so each due template
  // read every invoice again (after a long break: dozens of times at start).
  // Read once, in the background, and the new ones added as they are made.
  let billsNow = null;
  for (const tpl of templates) {
    await yieldToLoop();
    if (!tpl || !templateIsActive(tpl)) continue;
    if (!tpl.nextDate || tpl.nextDate > today) continue;
    if (templateHasEnded(tpl, today)) continue;
    try {
      if (!billsNow) { await warmDir('bills'); billsNow = [...readAllFromDir('bills')]; }
      const made = generateFromTemplate(tpl, today, billsNow);
      const saved = made && readJSON(path.join(DATA_DIR, 'bills', safeFileName(made) + '.json'), null);
      if (saved) billsNow.push(saved);
      fired += 1;
    } catch (err) {
      logFatal(err, 'recurring');
    }
  }
  if (fired > 0) {
    console.log(`  Auto-generated ${fired} recurring invoice${fired !== 1 ? 's' : ''}.`);
    // Surface the count so the frontend notification centre can pick it up.
    const meta = readJSON(META_PATH, {});
    meta.lastRecurringAutoFire = { date: today, count: fired, at: new Date().toISOString() };
    writeJSON(META_PATH, meta);
  }
}

// "Generate Now" on the Recurring screen: one invoice from one template, now,
// even if it is paused or not yet due (the user asked for it), but not after
// the template has ended.
app.post('/api/recurring/:id/generate', (req, res) => {
  try {
    const tpl = readAllFromDir('recurring').find(t => t && t.id === req.params.id);
    // Checked with the business the invoice will be made for (security review).
    if (!tpl || (separateBooks() && !templateIsMine(tpl, openBusiness()))) return res.status(404).json({ error: 'Recurring template not found' });
    const today = localToday();
    if (templateHasEnded(tpl, today)) {
      return res.status(409).json({ error: 'This template has reached its end date or number of invoices' });
    }
    const invoiceNumber = generateFromTemplate(tpl, today);
    res.json({ success: true, invoiceNumber });
  } catch (err) {
    logFatal(err, 'recurring-generate');
    res.status(500).json({ error: err.message || 'Could not generate the invoice' });
  }
});

// (--after-pid, the wait for the old copy on Restart, is at the top: before the lock.)
// ========================
// EACH BUSINESS ITS OWN BOOKS: books made before v1.10.90 (#326)
// ========================
// With two or more businesses, clients, products and suppliers no business owns
// yet are given to the business that uses them, with a copy for each other
// business that uses them too, and each copy's stock is worked out from that
// business's own bills and purchases (src/utils/separateBooks.js; it refuses,
// changing nothing, unless the stock of the copies adds up to today's). Today's
// daily backup is made first and is the way back. Then each business on the
// shared invoice numbering, but one, gets its own (src/utils/autoSeries.js).
// One business: nothing is read or written.
const SEPARATE_FOLDERS = {
  products: 'products', clients: 'clients', suppliers: 'suppliers', stockAdjustments: 'stock-adjustments',
  bills: 'bills', purchases: 'purchases', purchaseOrders: 'purchase-orders', recurring: 'recurring',
  debitNotes: 'debit-notes', productions: 'productions', clientMaterial: 'client-material', jobWork: 'job-work',
  trash: 'trash', // invoices in the Trash: pointed at their business's copies, never counted
  receipts: 'receipts', // old receipts with no business: given the one they belong to
  templates: 'templates', // a saved template goes to the business whose products it uses
};
const SEPARATE_REPORT = path.join(DATA_DIR, 'separate-books-report.json');
// v1.10.91 (#332) - the records with no owner, and a short mark of them and of
// the businesses: the same mark at the next start means nothing new to plan.
const OWNERLESS_FOLDERS = ['clients', 'products', 'suppliers', 'stock-adjustments', 'receipts'];
function ownerlessNow(companies) {
  const list = OWNERLESS_FOLDERS.flatMap((f) => readAllFromDir(f).filter((r) => r?.id && !hasOwner(r)).map((r) => `${f}/${r.id}`));
  const mark = crypto.createHash('sha256').update(`${list.sort().join('\n')}|${companies.map(businessKeyOf).sort().join(',')}`).digest('hex').slice(0, 16);
  return { list, mark };
}
async function separateOwnRecords(why) {
  // Plan and write with no wait in between, so nothing saved meanwhile is
  // written over by an older plan (reviews). Every file is copied as it was to
  // backups/before-separate-<time> first: the way back. (Not waiting for the
  // daily backup: its copy to an extra folder can take long, review.)
  // Nothing without an owner: nothing to plan (each later start is quick).
  // v1.10.91 (#332) - the folders are read first in the background (warmDir),
  // so the server keeps answering; the plan below then reads them from memory.
  for (const f of OWNERLESS_FOLDERS) await warmDir(f);
  const companies = allCompanies();
  const { list: ownerless, mark } = ownerlessNow(companies);
  if (!ownerless.length) return;
  // v1.10.91 (#332) - a run that left records without an owner (on purpose, as
  // stock adjustments, or because the plan was refused) read every folder of
  // the books again at EVERY start, and the server answered nobody meanwhile:
  // "stuck at starting screen". At start it runs again only when those records
  // or the businesses have changed since.
  const lastReport = readJSON(SEPARATE_REPORT, {}) || {};
  if (why === 'start' && lastReport.ownerlessMark === mark) return;
  const remember = (report) => writeJSON(SEPARATE_REPORT, { ...report, ownerlessMark: mark });
  for (const f of new Set(Object.values(SEPARATE_FOLDERS))) await warmDir(f);
  const all = Object.fromEntries(Object.entries(SEPARATE_FOLDERS).map(([key, folder]) => [key, readAllFromDir(folder)]));
  const { writes, report } = planSeparation(all, companies, readJSON(PROFILE_PATH, null));
  if (!report.ok) {
    remember({ ...report, at: new Date().toISOString(), why });
    console.warn(`[separate] the businesses were not separated, nothing changed: ${report.reason}`);
    return;
  }
  if (!writes.length) { remember(lastReport); return; }
  // The files as they were just before, exactly: the way back for this change.
  const before = path.join(BACKUPS_DIR, `before-separate-${Date.now()}`);
  const targets = writes.map((w) => {
    const dir = path.join(DATA_DIR, w.folder);
    return { ...w, dir, file: path.join(dir, safeFileName(w.id) + '.json') };
  }).filter((t) => isPathInside(t.file, t.dir) && t.record && typeof t.record === 'object');
  for (const t of targets) {
    if (!fs.existsSync(t.file)) continue;
    fs.mkdirSync(path.join(before, t.folder), { recursive: true });
    fs.copyFileSync(t.file, path.join(before, t.folder, path.basename(t.file)));
  }
  for (const t of targets) {
    // A trashed invoice keeps its date: the Trash is emptied 30 days after it (ERR-084).
    const when = t.folder === 'trash' && fs.existsSync(t.file) ? fs.statSync(t.file).mtime : null;
    writeJSON(t.file, t.record);
    if (when) { try { fs.utimesSync(t.file, when, when); } catch { /* the date only */ } }
  }
  for (const folder of new Set(targets.map((t) => t.folder))) invalidateCache(folder);
  // The mark of what is left without an owner now, so the next start can skip.
  writeJSON(SEPARATE_REPORT, { ...report, at: new Date().toISOString(), why, before: path.basename(before), ownerlessMark: ownerlessNow(companies).mark });
  console.log(`[separate] each business now has its own clients, products and suppliers (${targets.length} files; the files before are in backups/${path.basename(before)})`);
}
function assignOwnSeries() {
  const meta = readJSON(META_PATH, {});
  // v1.10.91 (#332) - every bill was read at every start; only needed to pick
  // which business keeps the shared numbering, which is rarely asked.
  let bills = null;
  const { owner, add, notice } = planOwnSeries({
    companies: allCompanies(), seriesMap: meta.invoiceNumberSeries || {}, shared: meta.invoiceNumberSettings || {},
    billsOf: (key) => (bills ||= readAllFromDir('bills')).filter((b) => businessKeyOf(b?.data?.profile) === key).length,
    ownerKey: meta.numberSeriesOwner || '', activeKey: businessKeyOf(readJSON(PROFILE_PATH, null)),
  });
  if (!Object.keys(add).length && (meta.numberSeriesOwner || '') === owner) return;
  const next = readJSON(META_PATH, {});
  next.invoiceNumberSeries = { ...(next.invoiceNumberSeries || {}), ...add };
  next.numberSeriesOwner = owner;
  next.autoPrefixNotice = { ...(next.autoPrefixNotice || {}), ...notice };
  writeJSON(META_PATH, next);
  for (const [key, prefix] of Object.entries(notice)) console.log(`[separate] ${key} now numbers on its own, prefix ${prefix}`);
}
// Runs again after an import or a restore, and when a business is added (not
// on a save of its details, a corrected GSTIN or name - the same number of
// businesses - nor to switch business). At most one run waits (reviews).
let separationQueued = false;
let separatedCount = 0;
function separateBooksNow(why) {
  if (/profiles/.test(why) && allCompanies().length <= separatedCount) return booksSeparated;
  if (separationQueued) return booksSeparated;
  separationQueued = true;
  booksSeparated = booksSeparated
    .then(async () => {
      separationQueued = false;
      separatedCount = allCompanies().length;
      if (allCompanies().length < 2 || readJSON(META_PATH, {}).separateBooksPaused) return;
      await separateOwnRecords(why);
      assignOwnSeries();
    })
    .catch((err) => { separationQueued = false; console.warn('[separate] could not separate the businesses:', err.message); });
  return booksSeparated;
}
separateBooksNow('start');

startServer(STARTING_PORT);
// v1.10.91 (#332) - and the big lists are read ahead (see warmLists).
warmLists();
// Fire once after a short delay so the listener is up first; then once a day
// for users whose server stays up >24h.
// v1.10.6 — audit L19: async caller. Uncaught rejections logged via
// the top-level unhandledRejection handler installed above.
setTimeout(() => { processDueRecurring().catch(err => logFatal(err, 'recurring')); }, 3000);
// Hourly: a template only fires once its nextDate has come, so checking more
// often never makes extra invoices - it just stops a template due today from
// waiting until the same time tomorrow on a PC that stays on.
setInterval(() => { processDueRecurring().catch(err => logFatal(err, 'recurring')); }, 60 * 60 * 1000);
