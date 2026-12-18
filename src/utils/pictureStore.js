// ERR-122 (v1.10.90) - every saved invoice used to carry its own full copy of
// the business logo, signature and stamp. A big picture times hundreds of
// invoices made the invoice list longer than one string can be, and the app
// stopped opening its lists. Now a picture is kept once, in <books>/pictures,
// named by its own contents, and a saved record holds only its address
// (/api/pictures/<name>), which the screens show like any picture.
// Server only (uses fs and crypto).
import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { Buffer } from 'buffer';
import { setImmediate } from 'timers';

export const PICTURE_URL = '/api/pictures/';
export const PICTURE_NAME = /^[a-f0-9]{32}\.(png|jpg|gif|webp|svg)$/;
export const PICTURE_TYPE = { png: 'image/png', jpg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', svg: 'image/svg+xml' };
const EXT = { png: 'png', jpeg: 'jpg', gif: 'gif', webp: 'webp', 'svg+xml': 'svg' };
const KEYS = new Set(['logo', 'signature', 'stamp']);
const HEAD = /^data:image\/(png|jpeg|gif|webp|svg\+xml);base64,/;
// Folders whose records snapshot the business (and so its pictures). Not
// profiles/ or profile.json: those are the live business, one copy each.
export const PICTURE_DIRS = new Set(['bills', 'recurring', 'trash', 'clients', 'templates', 'products', 'expenses', 'receipts', 'purchases', 'productions', 'purchase-orders', 'cash-book', 'debit-notes', 'bank-statements', 'stock-adjustments', 'suppliers', 'transfers']);

export const pictureNameOf = (bytes, ext) => `${crypto.createHash('sha256').update(bytes).digest('hex').slice(0, 32)}.${ext}`;

// A picture worth moving: a data URL a browser made (canonical base64).
// Anything else stays as it is, so putting it back gives the same text.
function parsePicture(value) {
  if (typeof value !== 'string' || value.length < 1024) return null;
  const m = HEAD.exec(value.slice(0, 40));
  if (!m) return null;
  const b64 = value.slice(m[0].length);
  const bytes = Buffer.from(b64, 'base64');
  if (!bytes.length || bytes.toString('base64') !== b64) return null;
  return { name: pictureNameOf(bytes, EXT[m[1]]), bytes };
}

// Walks a record; returns it unchanged (same object) when nothing moved.
function walk(value, swap) {
  if (Array.isArray(value)) {
    const out = value.map(v => walk(v, swap));
    return out.some((v, i) => v !== value[i]) ? out : value;
  }
  if (!value || typeof value !== 'object') return value;
  let out = value;
  for (const [k, v] of Object.entries(value)) {
    const next = KEYS.has(k) ? swap(v) : walk(v, swap);
    if (next !== v) {
      if (out === value) out = { ...value };
      out[k] = next;
    }
  }
  return out;
}

// Pictures out: save(name, bytes) must have the file safely on disk on return.
export const pullPictures = (record, save) => walk(record, (v) => {
  const pic = parsePicture(v);
  if (!pic) return v;
  save(pic.name, pic.bytes);
  return PICTURE_URL + pic.name;
});

// Pictures back in (used to prove a moved record lost nothing).
export const putPicturesBack = (record, read) => walk(record, (v) => {
  if (typeof v !== 'string' || !v.startsWith(PICTURE_URL)) return v;
  const name = v.slice(PICTURE_URL.length);
  const bytes = PICTURE_NAME.test(name) ? read(name) : null;
  return bytes ? `data:${PICTURE_TYPE[name.split('.')[1]]};base64,${bytes.toString('base64')}` : v;
});

// One books folder's picture shelf.
export function pictureShelf(root) {
  const dir = path.join(root, 'pictures');
  const file = (name) => path.join(dir, name);
  const read = (name) => { try { return fs.readFileSync(file(name)); } catch { return null; } };
  const save = (name, bytes) => {
    if (!PICTURE_NAME.test(name)) throw new Error(`Not a picture name: ${name}`);
    if (read(name)?.equals(bytes)) return;
    fs.mkdirSync(dir, { recursive: true });
    const tmp = `${file(name)}.tmp`;
    fs.writeFileSync(tmp, bytes);
    fs.renameSync(tmp, file(name));
    if (!read(name)?.equals(bytes)) throw new Error(`Picture ${name} did not save correctly`);
  };
  // Every picture, for an export file: { name: base64 }.
  const all = () => {
    let names = [];
    try { names = fs.readdirSync(dir).filter(n => PICTURE_NAME.test(n)); } catch { /* none yet */ }
    return Object.fromEntries(names.map(n => [n, read(n)?.toString('base64')]).filter(([, b]) => b));
  };
  // From an export file: only a picture whose name matches its contents.
  const take = (pictures) => {
    let count = 0;
    for (const [name, b64] of Object.entries(pictures && typeof pictures === 'object' ? pictures : {})) {
      if (!PICTURE_NAME.test(name) || typeof b64 !== 'string') continue;
      const bytes = Buffer.from(b64, 'base64');
      if (pictureNameOf(bytes, name.split('.')[1]) !== name) continue;
      save(name, bytes);
      count++;
    }
    return count;
  };
  return { dir, read, save, all, take };
}

// Moves the pictures out of every saved record under root, one file at a
// time. A file is rewritten only after its pictures are on disk and putting
// them back gives exactly the record it was; otherwise it is left as it is.
export async function movePicturesOut(root, log = () => {}) {
  const shelf = pictureShelf(root);
  let moved = 0;
  for (const dir of PICTURE_DIRS) {
    let names = [];
    try { names = fs.readdirSync(path.join(root, dir)).filter(n => n.endsWith('.json')); } catch { continue; }
    for (const name of names) {
      if (!fs.existsSync(path.join(root, dir))) break; // a backup copy deleted meanwhile
      const file = path.join(root, dir, name);
      try {
        const text = fs.readFileSync(file, 'utf-8');
        if (!text.includes('"data:image/')) continue;
        const before = JSON.parse(text.replace(/^\uFEFF/, ''));
        const after = pullPictures(before, shelf.save);
        if (after === before) continue;
        if (JSON.stringify(putPicturesBack(after, shelf.read)) !== JSON.stringify(before)) {
          log(`left ${dir}/${name} as it was (its pictures did not check out)`);
          continue;
        }
        const tmp = `${file}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(after, null, 2), 'utf-8');
        fs.renameSync(tmp, file);
        moved++;
      } catch (err) {
        // ENOENT: deleted or moved to the Trash meanwhile - nothing to keep.
        if (err.code !== 'ENOENT') log(`left ${dir}/${name} as it was (${err.code || err.message})`);
      }
      await new Promise(r => setImmediate(r)); // let the app answer between files
    }
  }
  return moved;
}
