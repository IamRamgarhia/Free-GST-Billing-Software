// ERR-122 guard: a saved record keeps a picture's address, not the picture;
// existing books are moved over without losing a byte; backups are kept as
// 14 days + one a month. Run: node --test scripts/picture-store-test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import os from 'os';
import path from 'path';
import crypto from 'crypto';
import { pullPictures, putPicturesBack, pictureShelf, movePicturesOut, PICTURE_URL, pictureNameOf } from '../src/utils/pictureStore.js';
import { backupsToDelete } from '../src/utils/backupKeep.js';

const png = (n) => `data:image/png;base64,${crypto.randomBytes(n).toString('base64')}`;
const tmpBooks = () => fs.mkdtempSync(path.join(os.tmpdir(), 'fgsb-pictures-'));
const bill = (id, profile) => ({ id, invoiceNumber: id, data: { profile: { businessName: 'DiceCodes', ...profile }, items: [{ name: 'कलम', qty: 1 }] } });

test('a picture is saved once and the record keeps its address', () => {
  const root = tmpBooks();
  const shelf = pictureShelf(root);
  const stamp = png(50_000);
  const a = pullPictures(bill('A', { stamp, logo: stamp }), shelf.save);
  const b = pullPictures(bill('B', { stamp }), shelf.save);
  assert.ok(a.data.profile.stamp.startsWith(PICTURE_URL));
  assert.equal(a.data.profile.stamp, b.data.profile.stamp);
  assert.equal(fs.readdirSync(shelf.dir).length, 1);
  assert.deepEqual(putPicturesBack(a, shelf.read), bill('A', { stamp, logo: stamp }));
  assert.equal(a.data.items[0].name, 'कलम');
});

test('nothing to move: the same object back; small or odd pictures stay', () => {
  const shelf = pictureShelf(tmpBooks());
  const plain = bill('C', { logo: '' });
  assert.equal(pullPictures(plain, shelf.save), plain);
  const tiny = bill('D', { logo: 'data:image/png;base64,iVBORw0KGgo=' });
  assert.equal(pullPictures(tiny, shelf.save), tiny);
  const odd = bill('E', { logo: `data:image/jpg;base64,${'A'.repeat(4000)}` });
  assert.equal(pullPictures(odd, shelf.save), odd);
  const other = { id: 'F', image: png(5000) }; // not a logo, signature or stamp
  assert.equal(pullPictures(other, shelf.save), other);
});

test('old books: every invoice moved over, exactly, and a second run does nothing', async () => {
  const root = tmpBooks();
  fs.mkdirSync(path.join(root, 'bills'));
  fs.mkdirSync(path.join(root, 'trash'));
  fs.mkdirSync(path.join(root, 'profiles'));
  const sig = png(200_000), stamp = png(300_000);
  const originals = {};
  for (let i = 0; i < 20; i++) {
    const b = bill(`INV-${i}`, { signature: sig, stamp });
    originals[b.id] = b;
    fs.writeFileSync(path.join(root, 'bills', `${b.id}.json`), (i === 3 ? '﻿' : '') + JSON.stringify(b, null, 2));
  }
  fs.writeFileSync(path.join(root, 'trash', 'OLD.json'), JSON.stringify(bill('OLD', { logo: sig })));
  fs.writeFileSync(path.join(root, 'bills', 'broken.json'), '{ "id": "x", "logo": "data:image/png;base64,');
  const live = { businessName: 'DiceCodes', logo: sig };
  fs.writeFileSync(path.join(root, 'profiles', 'p1.json'), JSON.stringify(live));
  const notes = [];
  assert.equal(await movePicturesOut(root, (m) => notes.push(m)), 21);
  const shelf = pictureShelf(root);
  assert.equal(fs.readdirSync(shelf.dir).length, 2);
  for (const [id, b] of Object.entries(originals)) {
    const text = fs.readFileSync(path.join(root, 'bills', `${id}.json`), 'utf-8');
    assert.ok(text.length < 2000, `${id} is small now`);
    assert.deepEqual(putPicturesBack(JSON.parse(text), shelf.read), b);
  }
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(root, 'profiles', 'p1.json'), 'utf-8')), live, 'the live business keeps its pictures');
  assert.ok(fs.readFileSync(path.join(root, 'bills', 'broken.json'), 'utf-8').endsWith('base64,'), 'a damaged file is left alone');
  assert.equal(notes.length, 1);
  assert.equal(await movePicturesOut(root), 0);
});

// ERR-134: files with no picture (nearly all) skipped the wait between files,
// so 5,000 bills were read in one block and the server answered nobody.
test('the move lets the server answer between files, also files with no picture', async () => {
  const root = tmpBooks();
  fs.mkdirSync(path.join(root, 'bills'));
  for (let i = 0; i < 40; i++) fs.writeFileSync(path.join(root, 'bills', `b${i}.json`), JSON.stringify(bill(`b${i}`, {})));
  let turns = 0;
  let on = true;
  const tick = () => { turns++; if (on) setImmediate(tick); };
  setImmediate(tick);
  assert.equal(await movePicturesOut(root), 0);
  on = false;
  assert.ok(turns >= 40, `the server got ${turns} turns while 40 files were read`);
});

test('an export file brings only pictures whose name matches their contents', () => {
  const from = pictureShelf(tmpBooks());
  pullPictures(bill('A', { stamp: png(5000) }), from.save);
  const all = from.all();
  const to = pictureShelf(tmpBooks());
  const bad = Buffer.from('not the picture').toString('base64');
  assert.equal(to.take({ ...all, [`${'0'.repeat(32)}.png`]: bad, '../evil.png': bad, x: 5 }), 1);
  assert.deepEqual(to.all(), all);
  assert.equal(to.take(null), 0);
  const [name, b64] = Object.entries(all)[0];
  assert.equal(pictureNameOf(Buffer.from(b64, 'base64'), 'png'), name);
});

test('backups: the last 14 days, then the last copy of each of 12 months', () => {
  const days = [];
  for (let d = new Date('2025-06-01'); d <= new Date('2026-12-15'); d.setDate(d.getDate() + 1)) days.push(d.toISOString().slice(0, 10));
  const gone = new Set(backupsToDelete(days));
  const kept = days.filter(n => !gone.has(n)).sort();
  assert.equal(kept.length, 26);
  assert.deepEqual(kept.slice(-14), days.slice(-14));
  assert.deepEqual(kept.slice(0, 12), ['2025-12-31', '2026-01-31', '2026-02-28', '2026-03-31', '2026-04-30', '2026-05-31', '2026-06-30', '2026-07-31', '2026-08-31', '2026-09-30', '2026-10-31', '2026-11-30']);
  assert.deepEqual(backupsToDelete(['2026-12-01', '2026-12-02']), []);
});

// v1.10.90 - an older, too big picture made smaller (the shrink-invoice-pictures
// fix, now in the app): kept under its name, never swapped back for the big one.
test('a slimmed picture stays, travels in an export, and old records still move', async () => {
  const root = tmpBooks();
  const shelf = pictureShelf(root);
  const big = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), crypto.randomBytes(600_000)]);
  const bigUrl = `data:image/png;base64,${big.toString('base64')}`;
  pullPictures(bill('A', { stamp: bigUrl }), shelf.save);
  const name = pictureNameOf(big, 'png');
  assert.deepEqual(shelf.big(), [name]);
  const small = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47]), crypto.randomBytes(20_000)]);
  assert.throws(() => shelf.slim(name, Buffer.from('not a png at all')));
  assert.equal(shelf.slim(name, big), false, 'never bigger');
  assert.equal(shelf.slim(name, small), true);
  assert.deepEqual(shelf.big(), []);
  pullPictures(bill('B', { stamp: bigUrl }), shelf.save);
  assert.ok(shelf.read(name).equals(small), 'a record with the big one does not put it back');
  // a backup from before: its record still moves out
  fs.mkdirSync(path.join(root, 'bills'), { recursive: true });
  fs.writeFileSync(path.join(root, 'bills', 'C.json'), JSON.stringify(bill('C', { stamp: bigUrl })));
  assert.equal(await movePicturesOut(root), 1);
  assert.ok(fs.readFileSync(path.join(root, 'bills', 'C.json'), 'utf-8').length < 2000);
  // an export carries the small one, and other books take it
  const to = pictureShelf(tmpBooks());
  assert.equal(to.take(shelf.all()), 1);
  assert.ok(to.read(name).equals(small));
});
