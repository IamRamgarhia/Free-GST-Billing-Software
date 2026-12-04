import { useMemo, useState, useEffect } from 'react';
import { AlertTriangle } from 'lucide-react';
import { formatCurrency, SALES_INVOICE_TYPES } from '../utils';
import { clientAccount, creditLimitCheck, thisInvoiceDue, missingRateNote, openingOf, openingDue } from '../utils/clientLedger';
import { getAllReceipts } from '../store';
import { baseCurrencyOf } from '../utils/fx';
import HelpButton from './HelpButton';

// v1.10.85 - New Invoice: a warning (never a block) when what the client
// already owes this business plus what is still due on this invoice goes over
// their credit limit (Client form -> Credit limit). Nothing shows for a client
// without a limit, or for a quotation, challan or credit note.
// `paid`: already paid on the invoice being edited; `creditApplied`: the
// client credit being used on it. Amounts in another currency are converted at
// each invoice's saved exchange rate; one without a rate is left out and named.
export default function CreditLimitWarning({ savedClient, bills, profile, excludeId, invoiceType, totals, currency, exchangeRate, paid = 0, creditApplied = 0 }) {
  const limit = Number(savedClient?.creditLimit) || 0;
  const isSale = SALES_INVOICE_TYPES.includes(invoiceType || 'tax-invoice');
  const name = savedClient?.name || '';
  // v1.10.86 (#214) - their opening balance counts too, less what they paid
  // against it (receipts on no invoice), so the receipts are read when needed.
  const hasOpening = limit > 0 && isSale && openingOf(savedClient, profile) > 0;
  const [receipts, setReceipts] = useState([]);
  useEffect(() => {
    if (hasOpening) getAllReceipts().then((r) => setReceipts(r || [])).catch(() => {});
  }, [hasOpening]);
  const account = useMemo(
    () => (limit > 0 && isSale ? clientAccount(name, bills, profile, excludeId, openingDue(savedClient, bills, receipts, profile).due) : null),
    [limit, isSale, name, bills, profile, excludeId, savedClient, receipts],
  );
  const overdue = useMemo(() => {
    if (!isSale || !name || !Array.isArray(bills)) return { count: 0, amount: 0 };
    const today = new Date().toISOString().slice(0, 10);
    let count = 0;
    let amount = 0;
    for (const b of bills) {
      if (!b || b.id === excludeId || b.cancelled) continue;
      if (!SALES_INVOICE_TYPES.includes(b.invoiceType || 'tax-invoice')) continue;
      if ((b.client?.name || '').trim() !== name.trim()) continue;
      if (!b.dueDate || b.dueDate >= today) continue;
      const total = Number(b.totals?.grandTotal ?? b.grandTotal ?? 0);
      const bPaid = Number(b.paidAmount ?? b.paid ?? 0);
      const due = total - bPaid;
      if (due > 0.01) {
        count += 1;
        amount += due;
      }
    }
    return { count, amount };
  }, [isSale, name, bills, excludeId]);

  const thisOne = account ? thisInvoiceDue({ totals, currency, exchangeRate, paid, creditApplied }, profile) : null;
  const check = account ? creditLimitCheck(limit, account.owed, thisOne.amount) : { over: false };
  if (!check.over && overdue.count === 0) return null;
  const fmt = (n) => formatCurrency(n, baseCurrencyOf(profile));
  const leftOut = account ? missingRateNote([...account.missing, ...(thisOne.missing ? [thisOne.missing] : [])]) : '';
  return (
    <div className="notice notice-warn" role="alert" data-testid="credit-limit-warning"
      style={{ marginTop: '0.75rem', fontSize: '0.82rem', display: 'flex', gap: '0.5rem', alignItems: 'flex-start' }}>
      <AlertTriangle size={16} style={{ flexShrink: 0, marginTop: 2 }} />
      <div>
        {check.over && (
          <div>
            <strong>Over the credit limit by {fmt(check.by)}.</strong>{' '}
            {name} owes {fmt(account.owed)}; with this invoice it is {fmt(check.after)}, and their limit is {fmt(limit)}.
            {' '}You can still save it. <HelpButton title="Credit limit" doc="clients#credit-limit" size={14} />
            {leftOut && <div style={{ fontSize: '0.75rem', marginTop: 2 }}>({leftOut}.)</div>}
          </div>
        )}
        {overdue.count > 0 && (
          <div style={check.over ? { marginTop: 4 } : undefined}>
            <strong>Overdue bills:</strong> {name} has {overdue.count} unpaid bill(s) past due date ({fmt(overdue.amount)}).
          </div>
        )}
      </div>
    </div>
  );
}
