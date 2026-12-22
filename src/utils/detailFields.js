// v1.10.89 - New Invoice -> More invoice details: which boxes a kind of
// business sees (asked for by the maintainer, 12 Dec 2026: "all these fields
// should show according to business, not for all"). Only what is shown changes:
// a filled box always shows, prints and is saved, and the choice in Settings
// (invoiceOptions.detailFields) wins over the business type. Pure: no storage.
import { ORDER_DETAIL_FIELDS } from '../utils.js';

// Not printed, so not one of ORDER_DETAIL_FIELDS.
export const ECO_FIELD = { key: 'ecoGstin', label: 'E-commerce operator GSTIN' };
export const DETAIL_CHOICES = [...ORDER_DETAIL_FIELDS.map(({ key, label }) => ({ key, label })), ECO_FIELD];
const ALL = DETAIL_CHOICES.map((f) => f.key);

// A services invoice sends no goods.
const GOODS_ONLY = ['vehicleNo', 'deliveryNote', 'deliveryNoteDate', 'dispatchDocNo', 'dispatchedThrough', 'destination', 'deliveryTerms'];
const ORDER = ['buyerOrderNo', 'buyerOrderDate', 'referenceNo', 'paymentTerms'];
const WORK = ['workDetails', 'periodFrom', 'periodTo', ...ORDER];
const TRADE = [...ORDER, 'otherReferences', ...GOODS_ONLY, 'ecoGstin'];
const BY_TYPE = {
  retail_shop: ['referenceNo', 'paymentTerms', 'vehicleNo', 'ecoGstin'],
  freelancer: WORK,
  restaurant: ['referenceNo', 'ecoGstin'],
  wholesale: TRADE,
  manufacturer: [...TRADE, 'workDetails', 'revisionNo'],
  service: [...WORK, 'vehicleNo'],
};

// The boxes a business type starts with ('everything' or none chosen: all).
export const detailFieldsForType = (typeId, services = false) => {
  const list = BY_TYPE[typeId] || ALL;
  // A repair shop notes the vehicle it worked on, so its list stays as it is.
  return services && typeId !== 'service' ? list.filter((k) => !GOODS_ONLY.includes(k)) : list;
};

// Line Items: what can be added under the lines. A freelancer delivers no goods
// and is paid later; a repair shop has no delivery either. `own` (Settings on
// the card) wins, then the type; one used on an earlier bill stays.
// v1.10.90 (#319) - serial: "+ Serial / IMEI" under each line, off for every
// type until ticked here (or used on an earlier bill).
export const LINE_EXTRAS = [['delivery', 'Delivery charges button'], ['receivedNow', 'Received now box'], ['serial', 'Serial no. / IMEI on each line']];
const LINE_HIDDEN = { freelancer: ['delivery', 'receivedNow', 'taxInclusive'], service: ['delivery'] };
const LINE_OFF = ['serial'];
const USED_ON = {
  delivery: (d) => (d.items || []).some((i) => i.isCharge),
  taxInclusive: (d) => !!d.taxInclusive,
  receivedNow: (d, b) => (b.payments || []).some((p) => p.note === 'Received with the invoice'),
  serial: (d) => (d.items || []).some((i) => String(i?.serialNo || '').trim()),
};
export const usedLineExtras = (bills) => Object.keys(USED_ON).filter((k) => (bills || []).some((b) => USED_ON[k](b?.data || {}, b || {})));
export function lineExtraShown(key, { own, typeId, services, used = [] }) {
  if (typeof own?.[key] === 'boolean') return own[key];
  if ((key === 'delivery' || key === 'serial') && services) return false;
  return used.includes(key) || (!LINE_OFF.includes(key) && !LINE_HIDDEN[typeId]?.includes(key));
}

const filled = (details, key) => !!String(details?.[key] || '').trim();

// Boxes filled on any of these bills: what this business really uses.
export const usedDetailFields = (bills) => ALL.filter((k) => (bills || []).some((b) => filled(b?.data?.details, k)));

// The boxes to show, in the usual order. `own` is the choice made in Settings
// (an array), else the business type's boxes and the ones used before.
export function shownDetailFields({ own, typeId, services, used = [], details }) {
  const base = Array.isArray(own) ? own : [...detailFieldsForType(typeId, services), ...used.filter((k) => !services || !GOODS_ONLY.includes(k))];
  return ALL.filter((k) => base.includes(k) || filled(details, k));
}
