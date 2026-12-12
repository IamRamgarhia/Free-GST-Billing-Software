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

const filled = (details, key) => !!String(details?.[key] || '').trim();

// Boxes filled on any of these bills: what this business really uses.
export const usedDetailFields = (bills) => ALL.filter((k) => (bills || []).some((b) => filled(b?.data?.details, k)));

// The boxes to show, in the usual order. `own` is the choice made in Settings
// (an array), else the business type's boxes and the ones used before.
export function shownDetailFields({ own, typeId, services, used = [], details }) {
  const base = Array.isArray(own) ? own : [...detailFieldsForType(typeId, services), ...used.filter((k) => !services || !GOODS_ONLY.includes(k))];
  return ALL.filter((k) => base.includes(k) || filled(details, k));
}
