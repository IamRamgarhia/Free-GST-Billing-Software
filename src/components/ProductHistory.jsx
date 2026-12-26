// v1.10.90 (#283, #318 point 6) - Product history: pick a product and dates;
// every purchase, sale, return, production and stock adjustment of it in date
// order, with the stock after each, its value and the average cost per unit.
// The maths is utils/productHistory.js. Shown in Reports and from the History
// button on each product (Products). Only the open business's moves count:
// each business keeps its own products and stock.
import { useEffect, useMemo, useState } from 'react';
import { History } from 'lucide-react';
import { getAllBills, getAllProducts, getAllPurchases, getAllProductions, getAllDebitNotes, getAllStockAdjustments, getProfile } from '../store';
import { formatCurrency, parseLocalDate, isServiceProduct } from '../utils';
import { periodRange } from '../utils/cashBook';
import { baseCurrencyOf } from '../utils/fx';
import { productHistory } from '../utils/productHistory';
import { toast } from './Toast';
import TableExport from './TableExport';
import HelpButton from './HelpButton';

const showDate = (d) => (d ? parseLocalDate(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');

export default function ProductHistory({ productId = '', businessName = '' }) {
  const [data, setData] = useState(null);
  const [picked, setPicked] = useState(productId);
  const [range, setRange] = useState(() => periodRange('fy'));

  useEffect(() => {
    Promise.all([getAllProducts(), getAllBills(), getAllPurchases(), getAllProductions().catch(() => []), getAllDebitNotes().catch(() => []),
      getAllStockAdjustments().catch(() => []), getProfile().catch(() => null)])
      .then(([products, bills, purchases, productions, debitNotes, adjustments, profile]) => setData({
        records: { products: products || [], bills: bills || [], purchases: purchases || [], productions: productions || [], debitNotes: debitNotes || [], adjustments: adjustments || [] },
        currency: baseCurrencyOf(profile),
        profile,
      }))
      .catch(() => toast('Could not load the product history', 'error'));
  }, []);

  const goods = useMemo(() => (data ? data.records.products.filter((p) => !isServiceProduct(p) && !p.kit)
    .sort((a, b) => String(a.name || '').localeCompare(String(b.name || ''))) : []), [data]);
  const h = useMemo(() => (data && picked ? productHistory(data.records, picked, { ...range, base: data.currency, profile: data.profile }) : null), [data, picked, range]);

  if (!data) return <div className="glass-panel" style={{ padding: '1.25rem' }}>Loading product history…</div>;

  const money = (v) => (v === null || v === undefined ? '-' : formatCurrency(v, data.currency));
  const unit = h?.product.unit || 'Nos';
  const num = { textAlign: 'right', whiteSpace: 'nowrap' };
  const periodLabel = [range.from && `from ${showDate(range.from)}`, range.to && `to ${showDate(range.to)}`].filter(Boolean).join(' ') || 'all dates';
  const headers = ['Date', 'Type', 'No.', 'Party', `In (${unit})`, `Out (${unit})`, 'Price', 'Stock', 'Stock value', 'Average cost'];
  const exportRows = h ? [
    ['', 'Opening stock', '', '', '', '', '', h.opening.qty, h.opening.value, h.opening.avg],
    ...h.rows.map((r) => [r.date, r.type, r.ref, r.party, r.qty > 0 ? r.qty : '', r.qty < 0 ? -r.qty : '', r.price ?? '', r.stock, r.value, r.avg]),
    ['', 'Total', '', '', h.totals.qtyIn, h.totals.qtyOut, '', h.closing.qty, h.closing.value, h.closing.avg],
  ] : [];

  return (
    <div className="glass-panel">
      <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3>Product history<HelpButton title="Product history" doc="reports#product-history" size={16} /></h3>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <select className="form-input" style={{ width: 'auto', maxWidth: 260 }} value={picked} aria-label="Product" onChange={(e) => setPicked(e.target.value)}>
            <option value="">Choose a product</option>
            {goods.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input type="date" className="form-input" style={{ width: 'auto' }} value={range.from} aria-label="From" title="From"
            onChange={(e) => setRange((r) => ({ ...r, from: e.target.value }))} />
          <input type="date" className="form-input" style={{ width: 'auto' }} value={range.to} aria-label="To" title="To"
            onChange={(e) => setRange((r) => ({ ...r, to: e.target.value }))} />
          <TableExport title={`Product history: ${h?.product.name || ''}`} filename={`Product-history-${h?.product.name || ''}`}
            subtitle={[businessName, h?.product.name, periodLabel].filter(Boolean).join(', ')} headers={headers} rows={exportRows} landscape />
        </div>
      </div>
      {!h ? (
        <div className="empty-state"><History size={48} /><p>Choose a product to see its purchases, sales and other stock moves.</p></div>
      ) : (
        <div className="table-scroll">
          <table className="data-table" style={{ minWidth: 900 }} aria-label={`History of ${h.product.name}`}>
            <thead>
              <tr>
                <th>Date</th><th>Type</th><th>No.</th><th>Party</th>
                <th style={num}>In</th><th style={num}>Out</th><th style={num}>Price</th>
                <th style={num}>Stock ({unit})</th><th style={num}>Stock value</th><th style={num} title="Moving average purchase cost of one unit">Average cost</th>
              </tr>
            </thead>
            <tbody>
              <tr style={{ fontWeight: 600 }}>
                <td>{range.from ? showDate(range.from) : ''}</td><td colSpan={6}>Opening stock</td>
                <td style={num}>{h.opening.qty}</td><td style={num}>{money(h.opening.value)}</td><td style={num}>{money(h.opening.avg)}</td>
              </tr>
              {h.rows.map((r, i) => (
                <tr key={`${r.date}-${r.ref}-${i}`}>
                  <td>{showDate(r.date)}</td>
                  <td>{r.type}</td>
                  <td>{r.ref || '-'}</td>
                  <td>{r.party || '-'}</td>
                  <td style={{ ...num, color: 'var(--success)' }}>{r.qty > 0 ? r.qty : ''}</td>
                  <td style={{ ...num, color: 'var(--danger)' }}>{r.qty < 0 ? -r.qty : ''}</td>
                  <td style={num}>{money(r.price)}</td>
                  <td style={{ ...num, color: r.stock < 0 ? 'var(--danger)' : undefined }}>{r.stock}</td>
                  <td style={num}>{money(r.value)}</td>
                  <td style={num}>{money(r.avg)}</td>
                </tr>
              ))}
              {h.rows.length === 0 && <tr><td colSpan={10} className="text-muted">No stock moves between these dates.</td></tr>}
              <tr style={{ fontWeight: 700, background: 'var(--bg-secondary)' }}>
                <td colSpan={4}>Total</td>
                <td style={num}>{h.totals.qtyIn}</td><td style={num}>{h.totals.qtyOut}</td><td />
                <td style={num}>{h.closing.qty}</td><td style={num}>{money(h.closing.value)}</td><td style={num}>{money(h.closing.avg)}</td>
              </tr>
            </tbody>
          </table>
          <p className="text-muted" style={{ fontSize: '0.8rem', padding: '0.75rem 1.25rem', margin: 0 }}>
            Bought {money(h.totals.bought)} · Sold {money(h.totals.sold)} (before tax). Average cost mixes in each purchase price; sales and other moves keep it.
            Stock typed in by hand on Products has no date, so it counts in the opening stock.
          </p>
        </div>
      )}
    </div>
  );
}
