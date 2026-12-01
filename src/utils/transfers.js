/*
 * v1.10.88 (#245, #148, #189) - money moved between your own accounts, and
 * the owner's money in and out (data/transfers, one file per entry):
 *   - 'transfer': from one account to another (cash to bank, bank to cash,
 *     bank to bank);
 *   - 'capital':  the owner put money in (into `to`);
 *   - 'drawings': the owner took money out (out of `from`);
 *   - 'opening':  an account's balance as on a date (`to`, the amount may be
 *     below 0 for an overdrawn bank account). Money of that account dated
 *     before it is taken as already inside this balance.
 * An account is 'cash' (cash in hand) or the id of a payment account in
 * Settings (profile.paymentAccounts). Kept per business (ownerGstin /
 * ownerName, as cash book entries are).
 *
 * Standalone (imports nothing), so the server checks entries with the same rules.
 */
export const CASH = 'cash';
export const TRANSFER_KINDS = ['transfer', 'capital', 'drawings', 'opening'];

const MAX_AMOUNT = 1e11;
const r2 = (n) => Math.round((Number(n) || 0) * 100) / 100;
const str = (v) => (typeof v === 'string' ? v.trim() : '');
const isIsoDate = (d) => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(d || ''));
  if (!m) return false;
  const dt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return dt.getMonth() === Number(m[2]) - 1 && dt.getDate() === Number(m[3]);
};
const LIMITS = { id: 80, from: 80, to: 80, note: 300, ownerGstin: 30, ownerName: 200, createdAt: 40, updatedAt: 40 };

// '' when the entry can be saved, else what to fix, in words for the user.
export function validateTransfer(t) {
  if (!t || typeof t !== 'object' || Array.isArray(t)) return 'Invalid entry';
  // Ids are only letters, digits, _ and - (the server makes them: trf_...), so the
  // Close-the-books check and the file it writes use the very same name: an id
  // with spaces or other signs could be checked as one record and saved as another.
  if (t.id !== undefined && (typeof t.id !== 'string' || !/^[A-Za-z0-9_-]{1,80}$/.test(t.id))) return 'Invalid entry';
  if (!TRANSFER_KINDS.includes(t.kind)) return 'Choose what kind of entry this is';
  for (const [k, max] of Object.entries(LIMITS)) {
    if (t[k] !== undefined && t[k] !== null && typeof t[k] !== 'string') return 'Invalid entry';
    if (str(t[k]).length > max) return k === 'note' ? `The note is too long (${max} letters at most)` : 'Invalid entry';
  }
  const amount = typeof t.amount === 'string' && t.amount.trim() ? Number(t.amount) : t.amount;
  if (typeof amount !== 'number' || !Number.isFinite(amount)) return 'Enter an amount';
  if (Math.abs(amount) > MAX_AMOUNT) return 'The amount is too large';
  if (t.kind !== 'opening' && r2(amount) <= 0) return 'Enter an amount more than 0';
  if (!isIsoDate(t.date)) return 'Enter a date';
  const from = str(t.from), to = str(t.to);
  if ((t.kind === 'transfer' || t.kind === 'drawings') && !from) return 'Choose the account the money comes out of';
  if (t.kind !== 'drawings' && !to) return 'Choose the account the money goes into';
  if (t.kind === 'transfer' && from === to) return 'Choose two different accounts';
  return '';
}

// The record as stored: only known fields, trimmed, amount to the paisa.
// Call validateTransfer first.
export function cleanTransfer(t) {
  return {
    ...(t.id ? { id: str(t.id) } : {}),
    kind: t.kind,
    date: t.date,
    amount: r2(t.amount),
    from: t.kind === 'transfer' || t.kind === 'drawings' ? str(t.from) : '',
    to: t.kind === 'drawings' ? '' : str(t.to),
    note: str(t.note),
    ownerGstin: str(t.ownerGstin),
    ownerName: str(t.ownerName),
    createdAt: str(t.createdAt) || new Date().toISOString(),
    ...(t.updatedAt ? { updatedAt: str(t.updatedAt) } : {}),
  };
}
