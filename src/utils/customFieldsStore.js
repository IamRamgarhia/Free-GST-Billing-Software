// v1.10.90 - Your fields: the definitions, kept in the books (meta.json), with
// one copy in memory. The rules are in customFields.js.
import { getMeta, setMeta } from '../store';
import { FIELD_DEFS_KEY, FIELDS_EVENT, cleanFields, fromOldLabels } from './customFields';

// v1.10.84 (#126) invoice field names, kept in this browser. Moved into the
// list once, the first time it loads; then left as [] so a field deleted
// later does not come back.
const OLD_LABELS_KEY = 'fgsb_customFieldLabels';
const oldLabels = () => {
  try {
    const v = JSON.parse(localStorage.getItem(OLD_LABELS_KEY) || '[]');
    return Array.isArray(v) ? v.filter((x) => typeof x === 'string' && x.trim()) : [];
  } catch { return []; }
};

let cache = null;
// Throws when the books cannot be read: nothing is kept then, so a save made
// after a failed load can never replace the real list with an empty one.
export async function loadFields({ fresh = false } = {}) {
  if (cache && !fresh) return cache;
  cache = cleanFields(await getMeta(FIELD_DEFS_KEY));
  const old = oldLabels();
  if (old.length) {
    await saveFields(fromOldLabels(cache, old));
    try { localStorage.setItem(OLD_LABELS_KEY, '[]'); } catch { /* sandboxed */ }
  }
  return cache;
}
export const cachedFields = () => cache || [];
export async function saveFields(list) {
  const next = cleanFields(list);
  await setMeta(FIELD_DEFS_KEY, next);
  cache = next;
  window.dispatchEvent(new Event(FIELDS_EVENT));
  return next;
}
