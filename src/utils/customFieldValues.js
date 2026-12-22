// v1.10.90 - Your fields on invoices: the invoice details' values, and the
// fields from before (v1.10.84 #126: details.customFields [{ label, value }]).
// Pure (Node tests import it). The rules are in customFields.js.
import { printSnapshot } from './customFields.js';
import { mergeValues } from './lineFields.js';
import { customFieldsOf } from '../utils.js';

const nameKey = (s) => String(s || '').trim().toLowerCase();

// An invoice's values for its fields: an old row named like a field fills
// that field until the field is changed (details.custom wins).
export function invoiceValues(defs, details) {
  const old = Object.fromEntries(customFieldsOf(details).filter((r) => r.value).map((r) => [nameKey(r.label), r.value]));
  const fromOld = Object.fromEntries((defs || []).map((f) => [f.id, old[nameKey(f.label)]]).filter(([, v]) => v));
  return { ...fromOld, ...(details?.custom || {}) };
}

// The old rows no field is named like: they stay on the invoice and print as before.
export function oldRowsLeft(defs, details) {
  const names = new Set((defs || []).map((f) => nameKey(f.label)));
  return customFieldsOf(details).filter((r) => (r.label || r.value) && !names.has(nameKey(r.label)));
}

// What an invoice keeps: its values, the snapshot it prints (printFields) and
// the old rows left. defs: the invoice fields that apply to it.
export function invoiceFieldsPatch(defs, details) {
  const values = invoiceValues(defs, details);
  return {
    custom: mergeValues(defs, values),
    printFields: printSnapshot(defs, values),
    ...(Array.isArray(details?.customFields) ? { customFields: oldRowsLeft(defs, details) } : {}),
  };
}
