// v1.10.88 (#245, #148, #189) - Reports -> Balance sheet: what the business
// owns and owes as on a date, and the owner's capital, worked out from the
// books (not an audited statement). Each line is explained in
// utils/balanceSheet.js; stock is the Stock report's closing stock.
import { useState, useEffect } from 'react';
import { getAllProducts, getAllProductions, getAllDebitNotes, getAllStockAdjustments, getAllClients } from '../store';
import { formatCurrency, localToday, parseLocalDate } from '../utils';
import { balanceSheet } from '../utils/balanceSheet';
import { useMoneyBook } from './useMoneyBook';
import TableExport from './TableExport';
import HelpButton from './HelpButton';

const showDate = (d) => (d ? parseLocalDate(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const money = (v) => (Math.abs(v) < 0.005 ? formatCurrency(0) : v < 0 ? `-${formatCurrency(-v)}` : formatCurrency(v));

function Section({ title, rows, total, totalLabel }) {
  return (
    <>
      <div className="pl-section">{title}</div>
      {rows.map((r) => <div className="pl-row" key={r.label}><span>{r.label}</span><span className={r.amount < 0 ? 'pl-debit' : ''}>{money(r.amount)}</span></div>)}
      <div className="pl-row pl-sub"><span>{totalLabel}</span><span>{money(total)}</span></div>
    </>
  );
}

export default function BalanceSheetReport({ businessName }) {
  const { book, lines } = useMoneyBook();
  const [stock, setStock] = useState(null);
  const [asOn, setAsOn] = useState(localToday);
  useEffect(() => {
    Promise.all([getAllProducts().catch(() => []), getAllProductions().catch(() => []), getAllDebitNotes().catch(() => []), getAllStockAdjustments().catch(() => []), getAllClients().catch(() => [])])
      .then(([products, productions, debitNotes, adjustments, clients]) => setStock({ products: products || [], productions: productions || [], debitNotes: debitNotes || [], adjustments: adjustments || [], clients: clients || [] }));
  }, []);
  if (!book || !stock) return <div className="glass-panel" style={{ padding: '1.25rem' }}>Loading balance sheet…</div>;

  const date = /^\d{4}-\d{2}-\d{2}$/.test(asOn) ? asOn : localToday();
  const bs = balanceSheet({
    ...stock, bills: book.records.bills, purchases: book.records.purchases,
    expenses: book.records.expenses, receipts: book.records.receipts, suppliers: book.records.suppliers,
    lines, accounts: book.accounts, profile: book.profile, asOn: date,
  });
  const laterOpening = book.records.transfers.some((t) => t.kind === 'opening' && t.date > date);
  const asOnLabel = showDate(date);
  const exportRows = [
    ['What you own', ''], ...bs.assets.map((r) => [r.label, r.amount]), ['Total of what you own', bs.totalAssets],
    ['What you owe', ''], ...bs.liabilities.map((r) => [r.label, r.amount]), ['Total of what you owe', bs.totalLiabilities],
    ["Owner's capital (what you own less what you owe)", bs.capital],
    ['How your records explain it', ''], ...bs.fromRecords.map((r) => [r.label, r.amount]), ['Capital from your records', bs.recordsTotal],
    ['Not explained by the records', bs.difference],
  ];

  return (
    <div className="glass-panel">
      <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3>Balance sheet as on {asOnLabel}<HelpButton title="Balance sheet" doc="reports#balance-sheet" size={16} /></h3>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input type="date" className="form-input" style={{ width: 'auto' }} value={asOn} onChange={(e) => setAsOn(e.target.value)} aria-label="As on" title="The date of the balance sheet" />
          <TableExport title="Balance sheet" filename={`Balance-sheet-${date}`} headers={['', 'Amount']} rows={exportRows}
            subtitle={[businessName, `as on ${asOnLabel}`, 'worked out from the books, not audited'].filter(Boolean).join(', ')} />
        </div>
      </div>
      <div className="pl-wrap">
        <div className="pl-statement">
          <Section title="What you own" rows={bs.assets} total={bs.totalAssets} totalLabel="Total of what you own" />
          <Section title="What you owe" rows={bs.liabilities} total={bs.totalLiabilities} totalLabel="Total of what you owe" />
          <div className={`pl-result ${bs.capital >= 0 ? 'pl-result-profit' : 'pl-result-loss'}`}>
            <span>Owner&apos;s capital<small> · what you own less what you owe</small></span>
            <span>{money(bs.capital)}</span>
          </div>
          <Section title="How your records explain it" rows={bs.fromRecords} total={bs.recordsTotal} totalLabel="Capital from your records" />
          <div className="pl-row"><span>Not explained by the records</span><span className={Math.abs(bs.difference) >= 0.005 ? 'pl-debit' : ''}>{money(bs.difference)}</span></div>
        </div>
        <aside className="pl-notes" aria-label="How this is worked out">
          <h4>Worked out from your books</h4>
          <p>This is not an audited statement. Cash and bank are the balances on Cash &amp; bank. What clients owe and what you owe suppliers count the payments made up to this date. Stock is at purchase price, as the Stock report shows it.</p>
          <p>Profit so far is your sales before GST, less the cost of goods sold and your expenses, from your first bill to this date. Expenses in GST Paid, Personal / Drawings and Asset Purchase are not costs here: they lower GST to pay, count as money the owner took out, or as something the business owns.</p>
          <p>Not explained by the records is usually purchases of things that are not products, or entries never made. Opening balances on Cash &amp; bank, Accounts close most of it.</p>
          {laterOpening && <div className="notice notice-warn pl-note"><span>An opening balance on Cash &amp; bank is dated after {asOnLabel}. Choose a date on or after it for correct balances.</span></div>}
          {bs.cogsMissing.length > 0 && <div className="notice notice-warn pl-note"><span>{bs.cogsMissing.length} item{bs.cogsMissing.length !== 1 ? 's' : ''} sold with no purchase price count at ₹0 cost: {bs.cogsMissing.slice(0, 3).join(', ')}{bs.cogsMissing.length > 3 ? ` and ${bs.cogsMissing.length - 3} more` : ''}.</span></div>}
          {bs.noRate > 0 && <div className="notice notice-warn pl-note"><span>{bs.noRate} foreign-currency invoice{bs.noRate !== 1 ? 's have' : ' has'} no exchange rate and {bs.noRate !== 1 ? 'are' : 'is'} left out.</span></div>}
        </aside>
      </div>
    </div>
  );
}
