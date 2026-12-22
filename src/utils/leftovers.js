// v1.10.90 - files the app itself left behind that nothing reads any more,
// removed when the server starts (so after every update too):
//   * temp folders of an update download, an "Update from a file" or a
//     removal script (fgsb-update-*, fgsb-remove-*) in the system temp folder;
//   * half-written "<file>.tmp" files in the books (a power cut during a save;
//     the file itself is the one beside it, without .tmp).
// Only these names, and only when older than a day, so a save or an update
// running right now is never touched. Never the books, backups or PDFs.
import fs from 'fs';
import path from 'path';

export const LEFTOVER_AGE = 24 * 60 * 60 * 1000;
const TEMP_NAME = /^fgsb-(update|remove)-/;

const oldEnough = (file, now) => {
  try { return now - fs.statSync(file).mtimeMs > LEFTOVER_AGE; } catch { return false; }
};
const list = (dir) => { try { return fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; } };

// -> the paths it removed.
export function tidyLeftovers({ tmpDir, dataDir, now = Date.now() }) {
  const removed = [];
  const drop = (p) => { try { fs.rmSync(p, { recursive: true, force: true }); removed.push(p); } catch { /* in use: next start */ } };
  for (const e of list(tmpDir)) {
    const p = path.join(tmpDir, e.name);
    if (TEMP_NAME.test(e.name) && oldEnough(p, now)) drop(p);
  }
  // The books folder and its record folders, one level deep (data/<folder>/x.json).
  const dirs = [dataDir, ...list(dataDir).filter((e) => e.isDirectory() && e.name !== 'backups').map((e) => path.join(dataDir, e.name))];
  for (const dir of dirs) {
    for (const e of list(dir)) {
      const p = path.join(dir, e.name);
      if (e.isFile() && e.name.endsWith('.tmp') && oldEnough(p, now)) drop(p);
    }
  }
  return removed;
}

// The newest `keep` files in `dir` whose names start with `prefix` stay; the
// rest go (pre-update backups: one per update, each a full copy of the books).
// Names carry the date (prefix-YYYY-MM-DD_HH-MM-SS), so name order is age order.
export function keepNewest(dir, prefix, keep = 3) {
  const names = list(dir).filter((e) => e.isFile() && e.name.startsWith(prefix)).map((e) => e.name).sort();
  const gone = names.slice(0, Math.max(0, names.length - keep));
  for (const n of gone) { try { fs.unlinkSync(path.join(dir, n)); } catch { /* in use */ } }
  return gone;
}
