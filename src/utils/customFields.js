// v1.10.90 - Your fields: the user builds the fields their business needs
// (an FSSAI no. on clients, a pack size on products, a vehicle no. on
// invoices, size and colour on invoice lines), instead of us adding fields for
// each kind of business. Ready-made sets fill in the usual ones in one click.
//
// Rules (read before changing):
// - Definitions are kept in the books (meta.json `customFieldDefs`), so they
//   are in every backup, export and copy. One list for all companies (clients
//   and products are shared); a field can be limited to some companies.
// - Values: `custom: { [fieldId]: value }` on a client, supplier, product,
//   purchase bill (`custom`), an invoice (`details.custom`) and an invoice line
//   (`item.custom`). Raw values as typed: strings, numbers, 'yes' / 'no'.
// - Printing reads a snapshot taken when the invoice is saved (`printFields`:
//   [{ id, label, value }]), so renaming or deleting a field never changes a
//   saved invoice. Old invoices' details.customFields ([{ label, value }]) keep
//   printing as before.
// - Your fields only record and print. GST, totals and stock never read them.
// Pure (Node tests import it); loading and saving: customFieldsStore.js.
import { formatShortDate } from '../utils.js';

export const FIELD_DEFS_KEY = 'customFieldDefs';
export const FIELDS_EVENT = 'fgsb:custom-fields';

export const FIELD_PLACES = [
  { id: 'client', label: 'Clients', hint: 'On the client form; printed under Bill to.' },
  { id: 'supplier', label: 'Suppliers', hint: 'On the supplier form.' },
  { id: 'product', label: 'Products', hint: 'On the product form.' },
  { id: 'invoice', label: 'Invoice details', hint: 'Once per invoice, with the order details.' },
  { id: 'line', label: 'Invoice lines', hint: 'On each item line of an invoice, for example size or colour.' },
  { id: 'purchase', label: 'Purchase bills', hint: 'Once per purchase bill.' },
];
export const PLACE_IDS = FIELD_PLACES.map((p) => p.id);

export const FIELD_TYPES = [
  { id: 'text', label: 'Text' },
  { id: 'longtext', label: 'Long text' },
  { id: 'number', label: 'Number' },
  { id: 'date', label: 'Date' },
  { id: 'choice', label: 'Pick from a list' },
  { id: 'yesno', label: 'Yes / No' },
];
const TYPE_IDS = FIELD_TYPES.map((t) => t.id);

const MAX_FIELDS = 60;
const MAX_LABEL = 40;
const MAX_VALUE = 500;
const MAX_OPTIONS = 30;

const str = (v, max) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, max);
const strList = (v, max, n) => (Array.isArray(v) ? v : String(v || '').split(','))
  .map((x) => str(x, max)).filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).slice(0, n);

export const newFieldId = () => `f_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

// One field, cleaned: anything missing or odd gets a safe value.
//   place, label, type, options (choice), print (on invoices / PDFs),
//   required, inList (a column in that list), fromProduct (a line field that
//   products carry too; picking the product fills it in), docTypes (invoice
//   types it shows on; none = all), companies (business keys; none = all).
export function cleanField(f = {}) {
  const type = TYPE_IDS.includes(f.type) ? f.type : 'text';
  const place = PLACE_IDS.includes(f.place) ? f.place : 'invoice';
  return {
    id: /^[a-z0-9_]{3,40}$/i.test(String(f.id || '')) ? String(f.id) : newFieldId(),
    place,
    label: str(f.label, MAX_LABEL),
    type,
    options: type === 'choice' ? strList(f.options, MAX_LABEL, MAX_OPTIONS) : [],
    print: f.print !== false,
    required: !!f.required,
    inList: !!f.inList,
    fromProduct: place === 'line' && !!f.fromProduct,
    docTypes: place === 'invoice' || place === 'line' ? strList(f.docTypes, 40, 20) : [],
    companies: strList(f.companies, 80, 50),
  };
}

// The whole list, cleaned: no blank names, no repeated ids, at most 60.
export function cleanFields(list) {
  const seen = new Set();
  return (Array.isArray(list) ? list : []).map(cleanField)
    .filter((f) => f.label && !seen.has(f.id) && seen.add(f.id))
    .slice(0, MAX_FIELDS);
}

// ---- Which fields show where -------------------------------------------
// ctx: { businessKey, docType } - the open company and the invoice type.
export const appliesTo = (f, { businessKey = '', docType = '' } = {}) =>
  (!f.companies.length || !businessKey || f.companies.includes(businessKey))
  && (!f.docTypes.length || !docType || f.docTypes.includes(docType));
export const fieldsFor = (defs, place, ctx = {}) => (defs || []).filter((f) => f.place === place && appliesTo(f, ctx));
// The line fields products carry too (shown on the product form).
export const productLineFields = (defs) => (defs || []).filter((f) => f.place === 'line' && f.fromProduct);

// ---- Values ------------------------------------------------------------
export const isEmptyValue = (v) => v === undefined || v === null || String(v).trim() === '';

// A value as typed, cleaned for its field (kept as a string; '' when empty).
export function cleanValue(f, v) {
  if (isEmptyValue(v)) return '';
  if (f.type === 'yesno') return v === true || /^(yes|y|true|1)$/i.test(String(v).trim()) ? 'yes' : 'no';
  if (f.type === 'number') { const n = Number(String(v).replace(/,/g, '')); return Number.isFinite(n) ? String(n) : ''; }
  if (f.type === 'date') return /^\d{4}-\d{2}-\d{2}$/.test(String(v).trim()) ? String(v).trim() : '';
  if (f.type === 'longtext') return String(v).trim().slice(0, MAX_VALUE * 4);
  return str(v, MAX_VALUE);
}
// All values of a record for these fields, cleaned; empty ones left out.
export function cleanValues(defs, values) {
  const out = {};
  for (const f of defs || []) {
    const v = cleanValue(f, values?.[f.id]);
    if (v !== '') out[f.id] = v;
  }
  return out;
}

// How a value reads on screen and on paper ('' when empty).
export function formatValue(f, v) {
  if (isEmptyValue(v)) return '';
  if (f.type === 'yesno') return cleanValue(f, v) === 'yes' ? 'Yes' : 'No';
  if (f.type === 'date') return formatShortDate(v);
  return String(v).trim();
}

// The message for a required field left empty or a value that does not fit;
// '' when it is fine.
export function checkValue(f, v) {
  if (isEmptyValue(v)) return f.required ? `Fill in ${f.label}` : '';
  if (f.type === 'number' && cleanValue(f, v) === '') return `${f.label}: type a number`;
  if (f.type === 'date' && cleanValue(f, v) === '') return `${f.label}: pick a date`;
  if (f.type === 'choice' && f.options.length && !f.options.includes(String(v).trim())) return `${f.label}: pick one from the list`;
  return '';
}
export const firstProblem = (defs, values) => (defs || []).map((f) => checkValue(f, values?.[f.id])).find(Boolean) || '';

// What an invoice keeps to print: [{ id, label, value }] for the fields to
// print that have a value, in the order of the list.
export const printSnapshot = (defs, values) => (defs || [])
  .filter((f) => f.print)
  .map((f) => ({ id: f.id, label: f.label, value: formatValue(f, values?.[f.id]) }))
  .filter((x) => x.value);

// Search: every value of a record as text (for the list search boxes).
export const searchText = (defs, values) => (defs || []).map((f) => formatValue(f, values?.[f.id])).filter(Boolean).join(' ');

// ---- CSV ---------------------------------------------------------------
// Column names for a place's fields, and a record's cells / values from a row.
export const csvHeaders = (defs) => (defs || []).map((f) => f.label);
export const csvCells = (defs, values) => (defs || []).map((f) => (isEmptyValue(values?.[f.id]) ? '' : String(values[f.id])));
// row: { [header]: cell } (headers compared without case or spaces).
export function valuesFromCsv(defs, row) {
  const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  const byHead = Object.fromEntries(Object.entries(row || {}).map(([k, v]) => [norm(k), v]));
  return cleanValues(defs, Object.fromEntries((defs || []).map((f) => [f.id, byHead[norm(f.label)]])));
}

// ---- Ready-made sets ---------------------------------------------------
// Built from what users asked for on GitHub (`asked`), leaving out what the app
// already has (MRP, batch and expiry, vehicle no., e-way bill, transport, L.R.
// no., drug licence no., IEC, shipping bill, serial no. / IMEI, agent, ship to).
// Ids are fixed (set_<set>_<place>_<name>), so adding a set twice adds nothing
// twice. `types`: the business types (businessTypes.js) it is shown first for.
// `sample`: what the preview fills in (never saved).
export const FIELD_SETS = [
  { id: 'pharma', label: 'Pharma / medical', hint: 'Medicine wholesale and chemists', asked: [310, 192, 277], types: ['wholesale', 'retail_shop'], fields: [
    { place: 'client', label: 'FSSAI no.', sample: '10019022004567' },
    { place: 'client', label: 'Client code', sample: 'C-0142', inList: true },
    { place: 'client', label: 'Narcotics licence no.', print: false, sample: 'NDPS/PB/0231' },
    { place: 'supplier', label: 'FSSAI no.', sample: '10019022009876' },
    { place: 'supplier', label: 'CIN', sample: 'U24230PB2015PTC039123' },
    { place: 'product', label: 'Manufacturer', sample: 'DiceCodes Pharma', inList: true },
    { place: 'product', label: 'Marketed by', sample: 'DiceCodes Life' },
    { place: 'product', label: 'Composition', sample: 'Paracetamol 650 mg' },
    { place: 'product', label: 'PTR', type: 'number', print: false, sample: '18.50' },
    { place: 'product', label: 'PTS', type: 'number', print: false, sample: '16.20' },
    { place: 'line', label: 'Pack', fromProduct: true, sample: '10 x 15' },
    { place: 'invoice', label: 'No. of cases', type: 'number', sample: '4' },
    { place: 'invoice', label: 'Weight (kg)', type: 'number', sample: '12.5' },
    { place: 'invoice', label: 'Billed by', sample: 'Ravi' },
  ] },
  { id: 'optician', label: 'Optician', hint: 'Spectacles and lenses with the prescription', asked: [126], types: ['retail_shop'], fields: [
    { place: 'invoice', label: 'Patient name', sample: 'Asha Verma' },
    { place: 'invoice', label: 'Age', type: 'number', sample: '42' },
    { place: 'invoice', label: 'Doctor', sample: 'Dr. Mehta' },
    { place: 'invoice', label: 'R SPH', sample: '-1.25' }, { place: 'invoice', label: 'R CYL', sample: '-0.50' },
    { place: 'invoice', label: 'R AXIS', sample: '180' }, { place: 'invoice', label: 'L SPH', sample: '-1.00' },
    { place: 'invoice', label: 'L CYL', sample: '-0.25' }, { place: 'invoice', label: 'L AXIS', sample: '170' },
    { place: 'invoice', label: 'ADD', sample: '+1.50' }, { place: 'invoice', label: 'PD', sample: '62' },
    { place: 'invoice', label: 'Delivery date', type: 'date', sample: '2026-12-30' },
    { place: 'line', label: 'Lens type', type: 'choice', options: ['Single vision', 'Bifocal', 'Progressive'], sample: 'Progressive' },
  ] },
  { id: 'mobile', label: 'Mobile / electronics', hint: 'Phones, laptops, appliances with warranty', asked: [311, 122], types: ['retail_shop'], fields: [
    { place: 'product', label: 'Model', sample: 'DC-X12', inList: true },
    { place: 'line', label: 'Colour', fromProduct: true, sample: 'Black' },
    { place: 'line', label: 'Storage', fromProduct: true, sample: '128 GB' },
    { place: 'line', label: 'Warranty (months)', type: 'number', fromProduct: true, sample: '12' },
    { place: 'line', label: 'Seal', type: 'choice', options: ['Intact', 'Broken'], print: false, sample: 'Intact' },
  ] },
  { id: 'garments', label: 'Garments / footwear', hint: 'Size and colour on each line', asked: [158], types: ['retail_shop', 'wholesale'], fields: [
    { place: 'line', label: 'Size', sample: 'M' },
    { place: 'line', label: 'Colour', sample: 'Navy' },
    { place: 'product', label: 'Style no.', sample: 'ST-2207', inList: true },
    { place: 'product', label: 'Fabric', sample: 'Cotton' },
  ] },
  { id: 'repair', label: 'Repair / service', hint: 'A job card from device received to billed', asked: [286], types: ['service'], fields: [
    { place: 'invoice', label: 'Device / model', sample: 'DiceBook 14' },
    { place: 'invoice', label: 'Serial no.', sample: 'DB14-88213' },
    { place: 'invoice', label: 'Charger received', type: 'yesno', print: false, sample: 'yes' },
    { place: 'invoice', label: 'Accessories received', type: 'longtext', print: false, sample: 'Bag, mouse' },
    { place: 'invoice', label: 'Problem reported', type: 'longtext', sample: 'Does not start' },
    { place: 'invoice', label: 'Technician', print: false, sample: 'Imran' },
    { place: 'invoice', label: 'Job status', type: 'choice', options: ['Received', 'In progress', 'Ready', 'Delivered'], print: false, sample: 'Ready' },
    { place: 'invoice', label: 'Delivery date', type: 'date', sample: '2026-12-28' },
  ] },
  { id: 'ecommerce', label: 'E-commerce seller', hint: 'Marketplace orders and couriers', asked: [172, 179, 181], types: ['retail_shop', 'wholesale'], fields: [
    { place: 'invoice', label: 'Marketplace', type: 'choice', options: ['Amazon', 'Flipkart', 'Meesho', 'Myntra', 'JioMart', 'Website', 'Other'], sample: 'Flipkart' },
    { place: 'invoice', label: 'Order ID', sample: 'OD4312987654' },
    { place: 'invoice', label: 'AWB / tracking no.', sample: 'FMPC2345678' },
    { place: 'invoice', label: 'Courier', sample: 'Ekart' },
  ] },
  { id: 'cha', label: 'Clearing agent (CHA)', hint: 'Customs clearing and forwarding', asked: [193], types: ['service'], fields: [
    { place: 'client', label: 'Extended name', sample: 'DiceCodes Exports' },
    { place: 'client', label: 'Exporter type', type: 'choice', options: ['Merchant exporter', 'Manufacturer exporter'], sample: 'Merchant exporter' },
    { place: 'client', label: 'IEC no.', sample: '0315012345' },
    { place: 'client', label: 'Constitution', type: 'choice', options: ['Proprietorship', 'Partnership', 'LLP', 'Private limited', 'Public limited'], print: false, sample: 'Private limited' },
    { place: 'invoice', label: 'Job no.', sample: 'JOB/26/0412' },
    { place: 'invoice', label: 'B/E or S/B no.', sample: '7712345' },
    { place: 'invoice', label: 'Container no.', sample: 'MSKU1234567' },
    { place: 'invoice', label: 'BL / AWB no.', sample: 'MAEU2401234' },
  ] },
  { id: 'transport', label: 'Transport / logistics', hint: 'Trips, drivers and routes', asked: [310], types: ['service', 'wholesale', 'manufacturer'], fields: [
    { place: 'invoice', label: 'Driver name', sample: 'Gurpreet' },
    { place: 'invoice', label: 'Driver phone', sample: '98xxxxxx10' },
    { place: 'invoice', label: 'From', sample: 'Ludhiana' },
    { place: 'invoice', label: 'To', sample: 'Delhi' },
  ] },
  { id: 'hotel', label: 'Hotel / guest house', hint: 'Rooms and stay dates', asked: [], types: ['service', 'restaurant'], fields: [
    { place: 'invoice', label: 'Room no.', sample: '204' },
    { place: 'invoice', label: 'Check-in', type: 'date', sample: '2026-12-24' },
    { place: 'invoice', label: 'Check-out', type: 'date', sample: '2026-12-26' },
    { place: 'invoice', label: 'Guests', type: 'number', sample: '2' },
  ] },
  { id: 'construction', label: 'Construction / contractor', hint: 'Sites and running bills', asked: [], types: ['service', 'manufacturer'], fields: [
    { place: 'invoice', label: 'Site / project', sample: 'Block C, Sector 9' },
    { place: 'invoice', label: 'Work order no.', sample: 'WO-118' },
    { place: 'invoice', label: 'Running bill no.', sample: 'RA-3' },
    { place: 'client', label: 'Site address', type: 'longtext', sample: 'Plot 14, Sector 9' },
  ] },
];

const slug = (s) => String(s).toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 20);
// A set's fields, cleaned, each with its preview `sample` (dropped on save).
export const setFields = (set) => set.fields.map((f) => ({ ...cleanField({ ...f, id: `set_${set.id}_${f.place}_${slug(f.label)}` }), sample: f.sample ?? '' }));
// The list with a set's fields added (all, or only the ids in `only`); the
// ones already there are kept as they are.
export function addSet(defs, setId, only = null) {
  const set = FIELD_SETS.find((s) => s.id === setId);
  if (!set) return cleanFields(defs);
  const have = new Set((defs || []).map((f) => f.id));
  const pick = only ? new Set(only) : null;
  return cleanFields([...(defs || []), ...setFields(set).filter((f) => !have.has(f.id) && (!pick || pick.has(f.id)))]);
}
// A sample value for a field the user is making (for the preview).
export const sampleValue = (f) => ({ number: '12', date: '2026-12-26', yesno: 'yes', choice: f.options?.[0] || 'Option', longtext: 'A longer note' }[f.type] || 'Sample');

// v1.10.84 (#126) invoice "Your own fields" names (fgsb_customFieldLabels) as
// invoice fields: added once, the first time the list is opened.
export function fromOldLabels(defs, labels) {
  const have = new Set((defs || []).filter((f) => f.place === 'invoice').map((f) => f.label.toLowerCase()));
  const add = (labels || []).map((l) => str(l, MAX_LABEL)).filter((l) => l && !have.has(l.toLowerCase()))
    .map((label) => cleanField({ id: `old_${slug(label)}`, place: 'invoice', label }));
  return cleanFields([...(defs || []), ...add]);
}
