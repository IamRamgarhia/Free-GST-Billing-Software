import { promptAction } from './ConfirmModal';

// v1.10.85 (#184) - "Paid" chosen from a status list records a payment for
// the balance. It used to be recorded as mode "other", so a cash payment never
// reached the Cash book. Now the user says how it was paid (the last answer is
// offered first). null = cancelled: the status is left as it was.
export const PAID_MODES = [
  ['cash', 'Cash'], ['upi', 'UPI'], ['bank-transfer', 'Bank transfer'],
  ['cheque', 'Cheque'], ['card', 'Card'], ['other', 'Other'],
];
const LAST_MODE_KEY = 'fgsb_lastPaidMode';

// v1.10.85 (#185) - the last way paid (offered first), shared with New
// Invoice's "Received now".
export function lastPaidMode() {
  let last = 'cash';
  try { last = localStorage.getItem(LAST_MODE_KEY) || 'cash'; } catch { /* storage blocked */ }
  return PAID_MODES.some(([v]) => v === last) ? last : 'cash';
}
export function rememberPaidMode(mode) {
  if (!PAID_MODES.some(([v]) => v === mode)) return;
  try { localStorage.setItem(LAST_MODE_KEY, mode); } catch { /* storage blocked */ }
}

// v1.10.88 - the same for the forms that keep the mode by name (Receipts,
// Expenses: 'Bank Transfer', 'UPI', 'Cash', 'Cheque', 'Card', 'Other').
const MODE_NAMES = { 'bank-transfer': 'Bank Transfer', upi: 'UPI', cash: 'Cash', cheque: 'Cheque', card: 'Card', other: 'Other' };
export const lastPaidModeName = () => MODE_NAMES[lastPaidMode()];
export const rememberPaidModeName = (name) => rememberPaidMode(Object.keys(MODE_NAMES).find((k) => MODE_NAMES[k] === name));

export async function askPaidMode(title = 'How was it paid?') {
  const mode = await promptAction({
    title,
    message: 'A payment for the balance is recorded with today\'s date. Cash payments also go into the Cash book.',
    options: PAID_MODES,
    defaultValue: lastPaidMode(),
    confirmLabel: 'Mark paid',
  });
  if (!mode) return null;
  rememberPaidMode(mode);
  return mode;
}
