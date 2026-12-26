// v1.10.90 - Your fields on invoice lines (place 'line'): size, colour, pack
// and the like, typed on each item line, printed under the item name. The
// rules for fields and values are in customFields.js. These only record and
// print: GST, totals and stock never read item.custom or item.printFields.
// Pure (scripts/custom-fields-line-test.mjs imports it).
import { cleanValues, firstProblem, printSnapshot, isEmptyValue } from './customFields.js';

const ids = (defs) => new Set((defs || []).map((f) => f.id));
// Values of other fields (not in `defs`) as they are: a field limited to
// other document types, or one deleted since, is not wiped by a save.
const others = (defs, values) => {
  const own = ids(defs);
  return Object.fromEntries(Object.entries(values || {}).filter(([id]) => !own.has(id)));
};

// A record's values: these fields cleaned, every other value kept.
export const mergeValues = (defs, values) => ({ ...others(defs, values), ...cleanValues(defs, values) });

// A product picked on a line: its values fill the line's empty fields (the
// fields marked fromProduct). Values the line took from the product picked
// before (`before`) count as empty, so changing the product changes them;
// values typed on the line stay.
export function fillFromProduct(defs, values, product, before = null) {
  const out = { ...(values || {}) };
  for (const f of defs || []) {
    if (!f.fromProduct) continue;
    const cur = out[f.id];
    const fromBefore = !!before && !isEmptyValue(cur) && String(cur) === String(before.custom?.[f.id] ?? '');
    if (!isEmptyValue(cur) && !fromBefore) continue;
    const v = product?.custom?.[f.id];
    if (isEmptyValue(v)) delete out[f.id];
    else out[f.id] = v;
  }
  return out;
}

// The lines as saved: item.custom cleaned, and item.printFields, the snapshot
// that prints. A line keeps the snapshot it already has (a saved invoice
// prints as it was saved, whatever is renamed later); the editor drops it
// when the line's values change. No fields here: the lines as they are.
// Delivery-charge lines never have fields.
export function withLineFields(items, defs) {
  if (!(defs || []).length) return items;
  return (items || []).map((it) => {
    if (!it || it.isCharge) return it;
    const { custom: raw, printFields: kept, ...rest } = it;
    const custom = mergeValues(defs, raw);
    const printFields = Array.isArray(kept) ? kept : printSnapshot(defs, custom);
    return { ...rest, ...(Object.keys(custom).length ? { custom } : {}), printFields };
  });
}

// The first line with a required field left empty or a value that does not
// fit: "Line 2 (Cotton shirt): Fill in Size". '' when every line is fine.
// Lines without a name and delivery-charge lines are not checked.
export function linesProblem(defs, items) {
  if (!(defs || []).length) return '';
  for (const [i, it] of (items || []).entries()) {
    if (!it || it.isCharge || !String(it.name || '').trim()) continue;
    const problem = firstProblem(defs, it.custom);
    if (problem) return `Line ${i + 1} (${String(it.name).trim()}): ${problem}`;
  }
  return '';
}
