// v1.10.90 (#326) - each business its own books, against a real server: a copy
// of server.js in a throw-away folder, its books in another (FGSB_HOME), on
// test port 47476.
//   1. one business: the update reads and writes nothing (files byte for byte);
//   2. two businesses selling the same product: the other business gets its own
//      copy, the stock of the two adds up to today's, today's backup is made
//      first, the business with fewer invoices numbers on its own, and each
//      business sees only its own products.
//
// Run: `node scripts/separate-books-server-test.mjs`
import fs from 'fs';
import os from 'os';
import path from 'path';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = path.resolve(fileURLToPath(import.meta.url), '..', '..');
const PORT = 47476;
const BASE = `http://127.0.0.1:${PORT}/api`;
let passed = 0, failed = 0;
const ok = (cond, label, extra = '') => { if (cond) { passed++; console.log(`  ok ${label}`); } else { failed++; console.log(`  FAIL ${label} ${extra}`); } };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const A = { businessName: 'DiceCodes', gstin: '29ABCDE1234F1ZW' };
const B = { businessName: 'DiceCodes Retail', gstin: '29ABCDE1234F2ZV' };
const T = fs.mkdtempSync(path.join(os.tmpdir(), 'fgsb-separate-test-'));
const APP = path.join(T, 'app');
for (const f of ['server.js', 'package.json', 'src/utils.js', ...fs.readdirSync(path.join(ROOT, 'src', 'utils')).filter((n) => n.endsWith('.js')).map((n) => `src/utils/${n}`)]) {
  fs.mkdirSync(path.dirname(path.join(APP, f)), { recursive: true });
  fs.copyFileSync(path.join(ROOT, f), path.join(APP, f));
}
fs.symlinkSync(path.join(ROOT, 'node_modules'), path.join(APP, 'node_modules'), 'junction');

const put = (data, rel, value) => {
  fs.mkdirSync(path.dirname(path.join(data, rel)), { recursive: true });
  fs.writeFileSync(path.join(data, rel), JSON.stringify(value, null, 2));
};
const bill = (id, profile, qty) => ({
  id, invoiceNumber: id, invoiceType: 'tax-invoice', invoiceDate: '2026-12-01', clientName: 'DiceCodes Labs', clientId: 'c1', status: 'unpaid', totalAmount: 118 * qty,
  data: { profile, items: [{ productId: 'p1', name: 'DiceCodes Pen', quantity: qty, rate: 100, taxPercent: 18 }], stockApplied: { p1: -qty } },
});
const seed = (name, businesses) => {
  const data = path.join(T, name, 'data');
  fs.mkdirSync(data, { recursive: true });
  fs.writeFileSync(path.join(data, 'port.txt'), String(PORT));
  put(data, 'profile.json', A);
  businesses.forEach((b, i) => put(data, `profiles/biz_${i}.json`, { ...b, id: `biz_${i}` }));
  put(data, 'products/p1.json', { id: 'p1', name: 'DiceCodes Pen', rate: 100, taxPercent: 18, stock: 4 });
  put(data, 'clients/c1.json', { id: 'c1', name: 'DiceCodes Labs' });
  put(data, 'meta.json', { invoiceNumberSettings: { format: 'branded', brandPrefix: 'INV', separator: '-', padDigits: 4, showFinYear: true, fyStyle: 'short' } });
  put(data, 'bills/A-1.json', bill('A-1', A, 2));
  if (businesses.length > 1) { put(data, 'bills/B-1.json', bill('B-1', B, 2)); put(data, 'bills/B-2.json', bill('B-2', B, 0)); }
  return data;
};
const snapshot = (dir) => Object.fromEntries(fs.readdirSync(dir, { recursive: true, withFileTypes: true })
  .filter((d) => d.isFile() && !/port\.txt|server\.lock|backups|logs?[\\/]|\.log$/i.test(path.join(d.parentPath, d.name)))
  .map((d) => [path.relative(dir, path.join(d.parentPath, d.name)), fs.readFileSync(path.join(d.parentPath, d.name), 'utf8')]));

const call = async (method, url, body) => {
  const res = await fetch(BASE + url, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
  let json = null;
  try { json = await res.json(); } catch { /* none */ }
  return { status: res.status, json };
};
const withServer = async (books, run) => {
  const child = spawn(process.execPath, [path.join(APP, 'server.js')], {
    cwd: APP, env: { ...process.env, FGSB_HOME: books, FGSB_PHONE_ACCESS: '', FGSB_PIN: '', FGSB_NO_BROWSER: '1' }, stdio: ['ignore', 'pipe', 'pipe'],
  });
  let out = '';
  child.stdout.on('data', (d) => { out += d; });
  child.stderr.on('data', (d) => { out += d; });
  const exited = new Promise((r) => child.on('exit', r));
  try {
    let up = false;
    for (const end = Date.now() + 20000; Date.now() < end && !up; await sleep(250)) {
      try { up = (await fetch(`${BASE}/version`)).ok; } catch { /* starting */ }
    }
    if (!up) throw new Error(`server did not start:\n${out}`);
    await run(() => out);
  } finally {
    child.kill();
    await Promise.race([exited, sleep(3000)]);
  }
};

try {
  // 1. One business.
  const one = seed('one', [A]);
  const before = snapshot(one);
  await withServer(path.join(T, 'one'), async () => {
    ok((await call('GET', '/products')).json?.length === 1, 'one business: its product is there');
    await sleep(500);
    const after = snapshot(one);
    const changed = Object.keys(before).filter((k) => before[k] !== after[k]);
    ok(!changed.length, 'one business: no file changed', changed.join(', '));
    ok(!fs.existsSync(path.join(one, 'separate-books-report.json')), 'one business: no report');
    await call('POST', '/products', { id: 'p5', name: 'Stapler', rate: 90 });
    await call('POST', '/clients', { id: 'c1', name: 'DiceCodes Labs', phone: '9000000000' });
    const p5 = JSON.parse(fs.readFileSync(path.join(one, 'products', 'p5.json'), 'utf8'));
    const c1 = JSON.parse(fs.readFileSync(path.join(one, 'clients', 'c1.json'), 'utf8'));
    ok(!p5.ownerGstin && !p5.ownerName && !c1.ownerGstin && !c1.ownerName, 'one business: saves add no owner');
    // Settings corrects the GSTIN, in the order it saves: details, its entry, then the series.
    const A2 = { ...A, gstin: '29ABCDE1234F9ZQ' };
    await call('POST', '/profile', A2);
    await call('POST', '/profiles', { ...A2, id: 'biz_0' });
    await call('POST', '/business-owner/rename', { from: A, to: A2 });
    await call('POST', '/number-series/rename', { from: A.gstin, to: A2.gstin });
    await sleep(300);
    ok(((await call('GET', '/products')).json || []).length === 2, 'one business: after a corrected GSTIN its products all show');
    const meta = JSON.parse(fs.readFileSync(path.join(one, 'meta.json'), 'utf8'));
    ok(!meta.invoiceNumberSeries?.[A2.gstin] && !meta.autoPrefixNotice, 'one business: a corrected GSTIN keeps its numbering', JSON.stringify(meta.invoiceNumberSeries));
  });

  // 2. Two businesses, both selling DiceCodes Pen.
  const two = seed('two', [A, B]);
  await withServer(path.join(T, 'two'), async (log) => {
    // The business that sold the pen more keeps it (DiceCodes Retail, 2 invoices); the other gets a copy.
    const files = fs.readdirSync(path.join(two, 'products')).map((f) => JSON.parse(fs.readFileSync(path.join(two, 'products', f), 'utf8')));
    const pa = files.find((p) => p.ownerGstin === A.gstin);
    const pb = files.find((p) => p.ownerGstin === B.gstin);
    ok(files.length === 2 && !!pa && !!pb && [pa, pb].filter((p) => p.copiedFrom === 'p1').length === 1, 'each business has its own pen, one of them a copy', JSON.stringify(files));
    ok(Number(pa?.stock) + Number(pb?.stock) === 4, 'the two stocks add up to today\'s 4', `${pa?.stock} + ${pb?.stock}`);
    const mine = (await call('GET', '/products')).json || [];
    ok(mine.length === 1 && mine[0].id === pa?.id, 'DiceCodes sees only its own pen', JSON.stringify(mine));
    const a1 = JSON.parse(fs.readFileSync(path.join(two, 'bills', 'A-1.json'), 'utf8'));
    const b1 = JSON.parse(fs.readFileSync(path.join(two, 'bills', 'B-1.json'), 'utf8'));
    ok(a1.data.items[0].productId === pa?.id && b1.data.items[0].productId === pb?.id, 'each invoice points at its own business\'s pen');
    const report = JSON.parse(fs.readFileSync(path.join(two, 'separate-books-report.json'), 'utf8'));
    ok(report.ok === true && !!report.before, 'the report says it worked and where the files before are', JSON.stringify(report).slice(0, 300));
    const was = JSON.parse(fs.readFileSync(path.join(two, 'backups', report.before, 'products', 'p1.json'), 'utf8'));
    ok(was.stock === 4 && !was.ownerGstin, 'the pen as it was before is kept in the backups folder');
    const meta = JSON.parse(fs.readFileSync(path.join(two, 'meta.json'), 'utf8'));
    const series = meta.invoiceNumberSeries || {};
    const owner = meta.numberSeriesOwner;
    ok(owner === B.gstin && series[A.gstin]?.brandPrefix === 'DI' && !series[B.gstin], 'DiceCodes Retail (more invoices) keeps the shared numbering; DiceCodes numbers on its own as DI', JSON.stringify({ owner, series }));

    // Open DiceCodes Retail: it sees its copy, and a save there stays its own.
    ok((await call('POST', '/profile', B)).status === 200, 'open DiceCodes Retail');
    const theirs = (await call('GET', '/products')).json || [];
    ok(theirs.length === 1 && theirs[0].id === pb?.id, 'DiceCodes Retail sees only its own pen', JSON.stringify(theirs));
    ok((await call('POST', '/products', { ...pa, rate: 1 })).status === 404, 'it cannot change DiceCodes\'s pen');
    ok((await call('POST', '/products', { id: 'p2', name: 'Notebook', rate: 50 })).status === 200, 'a new product saves');
    const p2 = JSON.parse(fs.readFileSync(path.join(two, 'products', 'p2.json'), 'utf8'));
    ok(p2.ownerGstin === B.gstin, 'and belongs to DiceCodes Retail');
    ok(/each business now has its own/.test(log()), 'the server log says what it did');

    // Correcting DiceCodes Retail's GSTIN the way Settings does it: its own
    // records and its numbering go along; nothing is re-numbered.
    const metaBefore = JSON.parse(fs.readFileSync(path.join(two, 'meta.json'), 'utf8'));
    const B3 = { ...B, gstin: '29ABCDE1234F8ZR' };
    await call('POST', '/profile', B3);
    await call('POST', '/profiles', { ...B3, id: 'biz_1' });
    await call('POST', '/business-owner/rename', { from: B, to: B3 });
    await call('POST', '/number-series/rename', { from: B.gstin, to: B3.gstin });
    await sleep(300);
    const afterFix = (await call('GET', '/products')).json || [];
    ok(afterFix.length === 2 && afterFix.some((p) => p.id === pb?.id) && afterFix.every((p) => p.ownerGstin === B3.gstin), 'after a corrected GSTIN its pen and notebook still show', JSON.stringify(afterFix));
    const metaAfter = JSON.parse(fs.readFileSync(path.join(two, 'meta.json'), 'utf8'));
    ok(metaAfter.numberSeriesOwner === B3.gstin && !metaAfter.invoiceNumberSeries?.[B3.gstin]
      && JSON.stringify(metaAfter.invoiceNumberSeries?.[A.gstin]) === JSON.stringify(metaBefore.invoiceNumberSeries?.[A.gstin]),
      'and it keeps the shared numbering; DiceCodes keeps DI', JSON.stringify({ o: metaAfter.numberSeriesOwner, s: metaAfter.invoiceNumberSeries }));
    await call('POST', '/profile', B);
    await call('POST', '/profiles', { ...B, id: 'biz_1' });
    await call('POST', '/business-owner/rename', { from: B3, to: B });
    await call('POST', '/number-series/rename', { from: B3.gstin, to: B.gstin });

    // Closing DiceCodes Retail's books does not close DiceCodes's.
    ok((await call('POST', '/period-lock', { upTo: '2026-12-31' })).status === 200, 'close DiceCodes Retail\'s books up to 31 Dec');
    ok((await call('POST', '/bills', bill('B-9', B, 1))).status === 423, 'a DiceCodes Retail invoice dated 1 Dec: refused');
    ok((await call('POST', '/bills', bill('A-9', A, 1))).status === 404, 'an invoice for DiceCodes cannot be saved while DiceCodes Retail is open');
    await call('POST', '/profile', A);
    ok((await call('POST', '/bills', bill('A-9', A, 1))).status === 200, 'with DiceCodes open, its invoice dated 1 Dec saves (its books are open)');
    await call('POST', '/profile', B);
    // (security review) Another business's trashed invoice and recurring invoice.
    put(two, 'trash/A-T.json', bill('A-T', A, 1));
    put(two, 'recurring/r-a.json', { id: 'r-a', clientName: 'DiceCodes Labs', frequency: 'monthly', nextDate: '2099-01-01', ownerGstin: A.gstin, ownerName: A.businessName, items: [] });
    ok((await call('POST', '/trash/A-T/restore')).status === 404, 'its trashed DiceCodes invoice cannot be brought back');
    ok((await call('DELETE', '/trash/A-T')).status === 404 && fs.existsSync(path.join(two, 'trash', 'A-T.json')), 'nor deleted for good');
    ok((await call('POST', '/recurring/r-a/generate')).status === 404, 'nor a DiceCodes recurring invoice made');
    ok((await call('POST', '/recurring', { id: 'r-x', clientName: 'DiceCodes Labs', frequency: 'monthly', profileId: 'biz_0', items: [] })).status === 404, 'nor a template saved that would bill DiceCodes');
    ok((await call('POST', '/recurring', { id: 'r-b', clientName: 'DiceCodes Labs', frequency: 'monthly', nextDate: '2099-01-01', items: [] })).status === 200, 'its own template with no business named saves');
    const rb = JSON.parse(fs.readFileSync(path.join(two, 'recurring', 'r-b.json'), 'utf8'));
    ok(rb.ownerGstin === B.gstin && !('profileId' in rb), 'and is stamped as DiceCodes Retail\'s', JSON.stringify(rb));
    // A template naming a business no longer saved: in no list, never made.
    put(two, 'recurring/r-n.json', { id: 'r-n', clientName: 'DiceCodes Labs', frequency: 'monthly', nextDate: '2099-01-01', ownerName: ' dicecodes  retail ', items: [] });
    put(two, 'recurring/r-m.json', { id: 'r-m', clientName: 'DiceCodes Labs', frequency: 'monthly', nextDate: '2099-01-01', ownerGstin: '29ZZZZZ0000Z1Z0', ownerName: 'DiceCodes Retail', items: [] });
    put(two, 'recurring/r-g.json', { id: 'r-g', clientName: 'DiceCodes Labs', frequency: 'monthly', nextDate: '2099-01-01', ownerName: 'Gone Traders', items: [] });
    await sleep(5200);
    const recIds = ((await call('GET', '/recurring')).json || []).map((t) => t.id).sort().join();
    ok(recIds === 'r-b,r-n', 'the recurring list has only its own templates (a name typed in other case and spacing counts)', recIds);
    ok((await call('POST', '/recurring/r-g/generate')).status === 404, 'a template for a business no longer saved makes no invoice');
    ok((await call('POST', '/recurring/r-m/generate')).status === 404, 'nor one whose GSTIN is no saved business, even if its name is');
    ok((await call('DELETE', '/recurring/r-a')).status === 404 && fs.existsSync(path.join(two, 'recurring', 'r-a.json')), 'nor can it delete a DiceCodes template');
    // (security review) A seller that is no saved business fails closed, and a
    // corrected GSTIN keeps the closed books.
    const ghost = { businessName: 'Nobody Traders', gstin: '29ZZZZZ9999Z1Z5' };
    ok([404, 423].includes((await call('POST', '/bills', bill('G-1', ghost, 1))).status), 'an invoice naming no saved business, dated 1 Dec: refused');
    const B4 = { ...B, gstin: '29ABCDE1234F9ZQ' };
    await call('POST', '/profile', B4);
    await call('POST', '/profiles', { ...B4, id: 'biz_1' });
    await call('POST', '/business-owner/rename', { from: B, to: B4 });
    await sleep(300);
    ok((await call('POST', '/bills', bill('B-10', B4, 1))).status === 423, 'after its GSTIN is corrected, its books stay closed');
    await call('POST', '/profile', B);
    await call('POST', '/profiles', { ...B, id: 'biz_1' });
    await call('POST', '/business-owner/rename', { from: B4, to: B });
    await sleep(300);
    await call('POST', '/period-lock', { upTo: '' });

    // Every list is the open business's; another business's invoice cannot be deleted or saved over.
    const ids = ((await call('GET', '/bills')).json || []).map((b) => b.id).sort();
    ok(ids.join() === 'B-1,B-2', 'DiceCodes Retail\'s invoice list has only its own', ids.join());
    ok((await call('DELETE', '/bills/A-1')).status === 404, 'it cannot delete a DiceCodes invoice');
    ok((await call('POST', '/bills?overwrite=1', bill('A-1', A, 5))).status === 404, 'nor save over one');
    ok(fs.existsSync(path.join(two, 'bills', 'A-1.json')), 'the DiceCodes invoice is still there');
    // (security review) A number with "/" in it, sent as %2F, is checked too.
    put(two, 'bills/A_S.json', { ...bill('A/S', A, 1), invoiceDate: '2026-12-02' });
    ok((await call('DELETE', '/bills/A%2FS')).status === 404 && fs.existsSync(path.join(two, 'bills', 'A_S.json')), 'a DiceCodes invoice numbered A/S cannot be deleted either');

    // DiceCodes hidden behind a PIN (not opened): its GSTIN is not in the
    // numbering settings, and a save from the screen keeps its numbering.
    const bizA = path.join(two, 'profiles', 'biz_0.json');
    const plainA = fs.readFileSync(bizA, 'utf8');
    fs.writeFileSync(bizA, JSON.stringify({ ...JSON.parse(plainA), hideLock: { salt: 'x', hash: 'y' } }));
    await sleep(5200); // written behind the server's back: past its 5-second list cache
    const shown = (await call('GET', '/meta/invoiceNumberSeries')).json?.value || {};
    const code = Object.keys(shown).find((k) => k.startsWith('hidden-'));
    ok(!(A.gstin in shown) && !!code && shown[code]?.brandPrefix === 'DI', 'a hidden business shows under a code, with its prefix', JSON.stringify(Object.keys(shown)));
    await call('POST', '/meta/invoiceNumberSeries', { value: { ...shown, [code]: { brandPrefix: 'ZZ' } } });
    await call('POST', '/meta/invoiceNumberSeries', { value: {} });
    const kept = JSON.parse(fs.readFileSync(path.join(two, 'meta.json'), 'utf8')).invoiceNumberSeries || {};
    ok(kept[A.gstin]?.brandPrefix === 'DI' && !Object.keys(kept).some((k) => k.startsWith('hidden-')), 'saving from the screen never changes or drops its numbering', JSON.stringify(kept));
    fs.writeFileSync(bizA, plainA);
    await sleep(5200);

    // A record sent with another business in data.profile still belongs to the one open.
    await call('POST', '/clients', { id: 'c9', name: 'Walk-in', data: { profile: A } });
    ok(((await call('GET', '/clients')).json || []).some((c) => c.id === 'c9'), 'a client sent with another business inside stays with the open one');

    // Renaming moves only this business's own records, never another saved one's.
    ok((await call('POST', '/business-owner/rename', { from: A, to: B })).status === 409, 'another saved business\'s records cannot be pulled in');
    const B2 = { ...B, gstin: '29ABCDE1234F3ZU', formerGstins: [B.gstin] }; // a mistyped GSTIN corrected, as Settings saves it
    await call('POST', '/profile', B2);
    await call('POST', '/profiles', { ...B2, id: 'biz_1' });
    const renamed = await call('POST', '/business-owner/rename', { from: B, to: B2 });
    ok(renamed.status === 200 && renamed.json?.moved >= 2, 'a corrected GSTIN takes its own records along', JSON.stringify(renamed.json));
    ok(((await call('GET', '/products')).json || []).length === 2, 'and they still show');
    const billIds = ((await call('GET', '/bills')).json || []).map((b) => b.id);
    ok(billIds.includes('B-1') && billIds.includes('B-2') && !billIds.includes('A-1'), '#328 its bills made under the old GSTIN still show, never the other business\'s', billIds.join(','));
  });
  // A restart writes nothing more.
  const settled = snapshot(two);
  await withServer(path.join(T, 'two'), async () => { await call('GET', '/products'); await sleep(500); });
  const again = snapshot(two);
  const moved = Object.keys(again).filter((k) => settled[k] !== again[k] && !/separate-books-report|meta\.json/.test(k));
  ok(!moved.length, 'starting again changes nothing', moved.join(', '));

  // 4. #328 - one business with its books closed to 15 December, renamed (no
  // entry in Your businesses): the books stay closed.
  const lk = path.join(T, 'lock', 'data');
  fs.mkdirSync(lk, { recursive: true });
  fs.writeFileSync(path.join(lk, 'port.txt'), String(PORT));
  const L = { businessName: 'DiceCodes Desk', gstin: '' };
  put(lk, 'profile.json', L);
  put(lk, 'meta.json', { periodLock: { upTo: '', by: { 'NAME:dicecodes desk': { upTo: '2026-12-15', at: '2026-12-16' } } } });
  put(lk, 'bills/L-1.json', { ...bill('L-1', L, 1), data: { profile: L, items: [] } });
  await withServer(path.join(T, 'lock'), async () => {
    ok((await call('DELETE', '/bills/L-1')).status === 423, '#328 before: its closed books hold');
    await call('POST', '/profile', { businessName: 'DiceCodes Desk Co', gstin: '', formerNames: ['DiceCodes Desk'] });
    const gone = await call('DELETE', '/bills/L-1');
    ok(gone.status === 423 && fs.existsSync(path.join(lk, 'bills', 'L-1.json')), '#328 renamed: an invoice in its closed books still cannot be deleted', `${gone.status} ${JSON.stringify(gone.json)}`);
    // Its GSTIN added, name kept (as Settings saves it: no new former name).
    const withGstin = { businessName: 'DiceCodes Desk Co', gstin: '29ABCDE1234F1ZW', formerNames: ['DiceCodes Desk'] };
    await call('POST', '/profile', withGstin);
    const late = await call('POST', '/bills', { ...bill('L-2', withGstin, 1), data: { profile: withGstin, items: [] } });
    ok(late.status === 423, '#328 GSTIN added: a new invoice dated in its closed books is refused', `${late.status} ${JSON.stringify(late.json)}`);
    const keptNames = JSON.parse(fs.readFileSync(path.join(lk, 'profile.json'), 'utf8')).formerNames || [];
    ok(keptNames.includes('DiceCodes Desk'), '#328 GSTIN added after a rename: the former name stays (its old invoices stay its own)', JSON.stringify(keptNames));
  });

  // 3. #328 - a business with no GSTIN renamed: its older invoices stay its own.
  const N = { businessName: 'DiceCodes Studio', gstin: '' };
  const N2 = { businessName: 'DiceCodes Studio LLP', gstin: '', formerNames: ['DiceCodes Studio'] }; // as Settings saves it
  const ren = path.join(T, 'rename', 'data');
  fs.mkdirSync(ren, { recursive: true });
  fs.writeFileSync(path.join(ren, 'port.txt'), String(PORT));
  put(ren, 'profile.json', { ...N, id: 'biz_n' });
  put(ren, 'profiles/biz_n.json', { ...N, id: 'biz_n' });
  put(ren, 'profiles/biz_a.json', { ...A, id: 'biz_a' });
  put(ren, 'meta.json', {});
  put(ren, 'bills/N-1.json', { ...bill('N-1', N, 1), data: { profile: N, items: [] } });
  put(ren, 'bills/A-1.json', { ...bill('A-1', A, 1), data: { profile: A, items: [] } });
  await withServer(path.join(T, 'rename'), async () => {
    ok(((await call('GET', '/bills')).json || []).some((b) => b.id === 'N-1'), '#328 before: its invoice shows');
    // In the order Settings saves: details, its entry, its own records.
    await call('POST', '/profile', { ...N2, id: 'biz_n' });
    await call('POST', '/profiles', { ...N2, id: 'biz_n' });
    await call('POST', '/business-owner/rename', { from: N, to: N2 });
    const ids = ((await call('GET', '/bills')).json || []).map((b) => b.id);
    ok(ids.includes('N-1') && !ids.includes('A-1'), '#328 renamed: the invoice made under the old name still shows, the other business\'s does not', ids.join(','));
    const edited = await call('POST', '/bills?overwrite=1', { ...JSON.parse(fs.readFileSync(path.join(ren, 'bills', 'N-1.json'), 'utf8')), notes: 'edited' });
    ok(edited.status === 200, '#328 and it can still be edited and saved', `${edited.status} ${JSON.stringify(edited.json)}`);
    const shown = JSON.parse(fs.readFileSync(path.join(ren, 'bills', 'N-1.json'), 'utf8'));
    ok(shown.data.profile.businessName === 'DiceCodes Studio', '#328 the invoice keeps the name it was made with');
    // A former name may only be one this business had: never another saved business's.
    await call('POST', '/profile', { ...N2, id: 'biz_n', formerNames: ['DiceCodes Studio', 'DiceCodes'] });
    const kept = JSON.parse(fs.readFileSync(path.join(ren, 'profile.json'), 'utf8')).formerNames || [];
    ok(kept.join() === 'DiceCodes Studio', '#328 another business\'s name is not taken as a former one', kept.join());
    ok(!((await call('GET', '/bills')).json || []).some((b) => b.id === 'A-1'), '#328 so its invoices stay out');
    // A new business may not take the old name: its invoices would show in both (security review).
    const taken = await call('POST', '/profiles', { businessName: 'DiceCodes Studio', gstin: '', id: 'biz_new' });
    ok(taken.status === 409 && /DiceCodes Studio LLP/.test(taken.json?.error || ''), '#328 a new business under the old name is refused, naming the business', JSON.stringify(taken.json));
    ok(!fs.existsSync(path.join(ren, 'profiles', 'biz_new.json')), '#328 and nothing is saved');
    // "Add another business", then the old name typed in: the open business is
    // kept in Your businesses first, then the new one saved with no former names.
    await call('POST', '/profiles', { ...N2, id: 'biz_n' });
    const fresh = await call('POST', '/profile', { businessName: 'DiceCodes Studio', gstin: '' });
    ok(fresh.status === 409, '#328 a new business typed in under the open one\'s old name is refused', JSON.stringify(fresh.json));
    ok(JSON.parse(fs.readFileSync(path.join(ren, 'profile.json'), 'utf8')).businessName === 'DiceCodes Studio LLP', '#328 and the open business is unchanged');
    // Its own old name is fine: renaming back.
    const back = await call('POST', '/profile', { ...N, id: 'biz_n', formerNames: ['DiceCodes Studio LLP'] });
    ok(back.status === 200 && ((await call('GET', '/bills')).json || []).some((b) => b.id === 'N-1'), '#328 renaming back to its own old name works and keeps its invoice', JSON.stringify(back.json));
    await call('POST', '/profile', { ...N2, id: 'biz_n' });
    ok(((await call('GET', '/bills')).json || []).some((b) => b.id === 'N-1'), '#328 the renamed business still lists its invoice');
    // Typing a saved business's name over the open one is a switch, never a rename: no former names taken (security review).
    await call('POST', '/profile', { ...A, id: 'biz_a', formerNames: ['DiceCodes Studio LLP'] });
    const typedOver = JSON.parse(fs.readFileSync(path.join(ren, 'profile.json'), 'utf8'));
    ok(!typedOver.formerNames, '#328 another saved business typed over this one gets none of its names', JSON.stringify(typedOver.formerNames));
    ok(!((await call('GET', '/bills')).json || []).some((b) => b.id === 'N-1'), '#328 so it does not list the other\'s invoices');
    await call('POST', '/profile', { ...N2, id: 'biz_n' });
    // A backup with a broken former list: saving still works, and the list is cleaned.
    put(ren, 'profiles/biz_x.json', { id: 'biz_x', businessName: 'DiceCodes Labs', gstin: '', formerNames: 'Old Name', formerGstins: { x: 1 } });
    ok((await call('POST', '/profiles', { ...A, id: 'biz_a' })).status === 200, '#328 a broken former list elsewhere does not stop saving');
    ok((await call('POST', '/import', { profiles: [{ id: 'biz_y', businessName: 'DiceCodes Imports', gstin: '', formerNames: ['DiceCodes Studio LLP', 'DiceCodes Old', 7] }] })).status === 200, '#328 a backup with former names imports');
    const imported = JSON.parse(fs.readFileSync(path.join(ren, 'profiles', 'biz_y.json'), 'utf8'));
    ok((imported.formerNames || []).join() === 'DiceCodes Old', '#328 and keeps none another business uses now', JSON.stringify(imported.formerNames));
    // A name spaced differently is the same name (as records are matched).
    const spaced = await call('POST', '/profiles', { businessName: 'DiceCodes   studio', gstin: '', id: 'biz_sp' });
    ok(spaced.status === 409, '#328 the old name with other spacing or capitals is refused too', JSON.stringify(spaced.json));
    // A backup's open business: its former names are cleaned too.
    await call('POST', '/import?overwrite=1', { profile: { businessName: 'DiceCodes Studio LLP', gstin: '', formerNames: ['DiceCodes Studio', 'DiceCodes Labs', { x: 1 }] } });
    const openNow = JSON.parse(fs.readFileSync(path.join(ren, 'profile.json'), 'utf8'));
    ok((openNow.formerNames || []).join() === 'DiceCodes Studio', '#328 a backup\'s open business keeps no other business\'s name', JSON.stringify(openNow.formerNames));
  });

  // 5. #332 - "stuck at starting screen": a stock adjustment with no business
  // is left so on purpose, and every start read the whole books again for it.
  const startBooks = seed('again', [A, B]);
  put(startBooks, 'stock-adjustments/s1.json', { id: 's1', productId: 'p1', qty: 1, date: '2026-01-01' });
  const reportOf = () => JSON.parse(fs.readFileSync(path.join(startBooks, 'separate-books-report.json'), 'utf8'));
  await withServer(path.join(T, 'again'), async () => {
    await call('GET', '/bills'); // the start's work has run once this answers
    await sleep(500);
  });
  const first = reportOf();
  ok(!!first.ownerlessMark, '#332 the first start remembers what it left without an owner', JSON.stringify(first));
  ok(fs.existsSync(path.join(startBooks, '.pictures-moved')), '#332 the first start marks the pictures as looked through');
  const backupsAfterFirst = fs.readdirSync(path.join(startBooks, 'backups')).filter((n) => n.startsWith('before-separate')).length;
  await sleep(50);
  await withServer(path.join(T, 'again'), async () => {
    const head = await fetch(`${BASE}/profile`, { method: 'HEAD' });
    ok(head.status === 200, '#332 HEAD /api/profile answers');
    const bills = await call('GET', '/bills');
    ok(bills.status === 200 && Array.isArray(bills.json) && bills.json.length === 1, '#332 the invoice list loads (read ahead at start)', String(bills.json?.length));
    await sleep(500);
  });
  ok(reportOf().at === first.at, '#332 a second start with nothing new does not plan the books again', `${first.at} -> ${reportOf().at}`);
  ok(fs.readdirSync(path.join(startBooks, 'backups')).filter((n) => n.startsWith('before-separate')).length === backupsAfterFirst, '#332 and makes no new before-separate copy');
  // A change to what has no owner: planned again at the next start.
  put(startBooks, 'stock-adjustments/s2.json', { id: 's2', productId: 'p1', qty: 2, date: '2026-01-02' });
  await withServer(path.join(T, 'again'), async () => { await call('GET', '/bills'); await sleep(500); });
  ok(reportOf().at !== first.at, '#332 a new record without an owner is planned at the next start');
} catch (e) {
  failed++;
  console.log(`  FAIL the test could not finish: ${e.message}`);
} finally {
  try { fs.rmSync(T, { recursive: true, force: true }); } catch { /* Windows may hold a file a moment */ }
}

console.log(`\nseparate-books-server-test: ${passed} passed, ${failed} failed`);
if (failed) process.exit(1);
