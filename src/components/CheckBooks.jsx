// v1.10.88 - Reports -> Check my books: a short list of things to fix in the
// books, each with a count and a button to the place that fixes it. The
// checks themselves are in utils/checkBooks.js.
import { useState, useEffect } from 'react';
import { CheckCircle, AlertTriangle } from 'lucide-react';
import { getAllProducts, getAllProductions, getAllDebitNotes, getAllStockAdjustments, getAllClients, getRegionMode } from '../store';
import { formatCurrency, localToday } from '../utils';
import { balanceSheet } from '../utils/balanceSheet';
import { checkBooks } from '../utils/checkBooks';
import { spotlight } from '../utils/spotlight';
import { useMoneyBook } from './useMoneyBook';
import HelpButton from './HelpButton';

const row = { display: 'flex', alignItems: 'center', gap: '0.75rem', padding: '0.7rem 0', borderTop: '1px solid var(--border-color)' };
const muted = { fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '0.15rem' };

export default function CheckBooks({ onOpenView }) {
  const { book, lines } = useMoneyBook();
  const [more, setMore] = useState(null);
  useEffect(() => {
    Promise.all([getAllProducts().catch(() => []), getAllProductions().catch(() => []), getAllDebitNotes().catch(() => []), getAllStockAdjustments().catch(() => []), getAllClients().catch(() => [])])
      .then(([products, productions, debitNotes, adjustments, clients]) => setMore({ products: products || [], productions: productions || [], debitNotes: debitNotes || [], adjustments: adjustments || [], clients: clients || [] }));
  }, []);
  if (!book || !more) return <div className="glass-panel" style={{ padding: '1.25rem' }}>Checking your books…</div>;

  // The balance sheet as on today, as Reports -> Balance sheet shows it.
  const bs = balanceSheet({
    ...more, bills: book.records.bills, purchases: book.records.purchases,
    expenses: book.records.expenses, receipts: book.records.receipts, suppliers: book.records.suppliers,
    lines, accounts: book.accounts, profile: book.profile, asOn: localToday(),
  });
  const list = checkBooks({
    bills: book.records.bills, clients: more.clients, products: more.products, purchases: book.records.purchases,
    lines, accounts: book.accounts, profile: book.profile, difference: bs.difference, india: getRegionMode() !== 'international',
  });
  const open = list.filter((r) => r.count > 0);
  const go = ({ view, click }) => {
    onOpenView?.(view);
    if (click) spotlight({ text: click, click: true });
  };

  return (
    <div className="glass-panel" style={{ padding: '1.25rem' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginBottom: '0.25rem' }}>
        <h3 className="section-title" style={{ margin: 0, flex: 1 }}>Check my books <HelpButton title="Check my books" doc="reports#check-my-books" size={16} /></h3>
        <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
          {open.length ? `${open.length} thing${open.length !== 1 ? 's' : ''} to fix` : 'Nothing to fix'}
        </span>
      </div>
      <p style={{ ...muted, marginBottom: '0.75rem' }}>Small gaps that make GST returns, stock and the balance sheet wrong. Fix them any time; nothing here is changed for you.</p>
      {list.map((r) => (
        <div key={r.id} data-check={r.id} style={row}>
          {r.count > 0
            ? <AlertTriangle size={18} style={{ color: '#d97706', flexShrink: 0 }} aria-hidden="true" />
            : <CheckCircle size={18} style={{ color: '#059669', flexShrink: 0 }} aria-hidden="true" />}
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontWeight: 600, fontSize: '0.88rem', color: r.count ? 'var(--text-primary)' : 'var(--text-muted)' }}>
              {r.title}{r.count > 0 && (r.id === 'difference' ? `: ${formatCurrency(Math.abs(r.amount))}` : ` (${r.count})`)}
            </div>
            {r.count > 0 && (
              <div style={muted}>
                {r.fix}{r.examples.length > 0 && <> For example: {r.examples.join(', ')}{r.count > r.examples.length ? ` and ${r.count - r.examples.length} more` : ''}.</>}
              </div>
            )}
          </div>
          {r.count > 0 && (
            <button type="button" className="btn btn-secondary" style={{ flexShrink: 0, padding: '0.35rem 0.8rem', fontSize: '0.8rem' }}
              onClick={() => go(r.go)} title={`${r.cta}: ${r.title.toLowerCase()}`}>{r.cta}</button>
          )}
        </div>
      ))}
    </div>
  );
}
