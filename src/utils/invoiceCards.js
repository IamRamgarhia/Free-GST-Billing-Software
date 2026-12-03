// v1.10.86 - New Invoice: the order of its cards and which are closed, kept
// per browser (mirrored to the data folder by utils/prefsMirror.js). Screen
// only: the invoice, its numbers and the PDF never depend on it.
// Shape: { order: [card ids, top to bottom], closed: [card ids] }.
export const CARD_IDS = ['type', 'client', 'items', 'details', 'terms'];
export const CARD_LAYOUT_KEY = 'fgsb_invoiceCards';
export const DEFAULT_CARD_LAYOUT = { order: CARD_IDS, closed: [] };

const known = (list) => (Array.isArray(list) ? list : []).filter((id, i, a) => CARD_IDS.includes(id) && a.indexOf(id) === i);

// Whatever was saved, made whole: unknown ids dropped, a card added in a later
// version put back where it sits by default.
export function normaliseCardLayout(saved) {
  const order = known(saved?.order);
  CARD_IDS.forEach((id, i) => { if (!order.includes(id)) order.splice(Math.min(i, order.length), 0, id); });
  return { order, closed: known(saved?.closed) };
}

// Move list[from] to just before the entry now at `slot` (0..length; length =
// at the end). The same array when nothing moves. v1.10.88 - also the order
// of an invoice's lines (dragged by their grip).
export function placeAt(list, from, slot) {
  if (from < 0 || from >= list.length || slot < 0 || slot > list.length || slot === from || slot === from + 1) return list;
  const rest = [...list.slice(0, from), ...list.slice(from + 1)];
  const at = slot > from ? slot - 1 : slot;
  return [...rest.slice(0, at), list[from], ...rest.slice(at)];
}

// Drop `id` before the card now at `slot` (0..length; length = at the end).
export function placeCard(layout, id, slot) {
  const order = placeAt(layout.order, layout.order.indexOf(id), slot);
  return order === layout.order ? layout : { ...layout, order };
}

export const moveCardBy = (layout, id, step) => {
  const from = layout.order.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= layout.order.length) return layout;
  return placeCard(layout, id, step > 0 ? to + 1 : to);
};

export const setCardOpen = (layout, id, open) => ({
  ...layout,
  closed: open ? layout.closed.filter((x) => x !== id) : [...layout.closed.filter((x) => x !== id), id],
});

// Where a card dragged to height `y` lands: before the first card whose middle
// is below `y`. `mids` are the cards' middles, top to bottom.
export const slotAt = (mids, y) => {
  const i = mids.findIndex((m) => y < m);
  return i < 0 ? mids.length : i;
};

// A drop that would leave the card where it is shows no line.
export const isSameSlot = (order, id, slot) => {
  const from = order.indexOf(id);
  return slot === from || slot === from + 1;
};

export function readCardLayout() {
  try { return normaliseCardLayout(JSON.parse(localStorage.getItem(CARD_LAYOUT_KEY) || 'null')); } catch { return normaliseCardLayout(null); }
}

export function saveCardLayout(layout) {
  try { localStorage.setItem(CARD_LAYOUT_KEY, JSON.stringify(layout)); } catch { /* storage blocked: kept for this visit only */ }
}
