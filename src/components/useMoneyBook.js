// v1.10.88 (#245) - the records every Cash & bank screen reads: this
// business's invoices, receipts, expenses, purchase bills, cash book entries
// and transfers, its accounts (utils/accounts.js) and every money line.
// `all` keeps every business's invoices and bills (the balance sheet's stock
// needs them: products are shared). `patch(key, fn)` updates one list after a save.
import { useState, useEffect, useMemo, useCallback } from 'react';
import { getProfile, getAllBills, getAllReceipts, getAllExpenses, getAllPurchases, getAllCashEntries, getAllTransfers, getAllSuppliers } from '../store';
import { belongsToProfile } from '../utils';
import { moneyAccounts, bookLines } from '../utils/accounts';
import { toast } from './Toast';

export function useMoneyBook() {
  const [book, setBook] = useState(null);
  const load = useCallback(async () => {
    try {
      const [profile, bills, receipts, expenses, purchases, cashEntries, transfers, suppliers] = await Promise.all([
        getProfile().catch(() => null), getAllBills(), getAllReceipts(), getAllExpenses(),
        getAllPurchases().catch(() => []), getAllCashEntries().catch(() => []), getAllTransfers().catch(() => []),
        getAllSuppliers().catch(() => []), // v1.10.88 (#238) - opening balances and their payments
      ]);
      const mine = (rows) => (rows || []).filter((r) => belongsToProfile(r, profile));
      setBook({
        profile,
        accounts: moneyAccounts(profile),
        all: { bills: bills || [], purchases: purchases || [] },
        records: { bills: mine(bills), receipts: mine(receipts), expenses: mine(expenses), purchases: mine(purchases), cashEntries: mine(cashEntries), transfers: mine(transfers), suppliers: mine(suppliers) },
      });
    } catch {
      toast('Could not load your cash and bank records', 'error');
    }
  }, []);
  useEffect(() => { load(); }, [load]);
  const patch = useCallback((key, fn) => setBook((b) => (b ? { ...b, records: { ...b.records, [key]: fn(b.records[key]) } } : b)), []);
  const lines = useMemo(() => (book ? bookLines(book.records, book.accounts) : []), [book]);
  return { book, lines, patch, reload: load };
}
