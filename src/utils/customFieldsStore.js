// v1.10.90 - Your fields: the definitions, kept in the books (meta.json), with
// one copy in memory. The rules are in customFields.js.
import { getMeta, setMeta } from '../store';
import { FIELD_DEFS_KEY, FIELDS_EVENT, cleanFields } from './customFields';

let cache = null;
export async function loadFields({ fresh = false } = {}) {
  if (cache && !fresh) return cache;
  cache = cleanFields(await getMeta(FIELD_DEFS_KEY).catch(() => null));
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
