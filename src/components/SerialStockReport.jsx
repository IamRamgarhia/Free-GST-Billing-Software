// v1.10.90 (#311) - IMEI / serial stock: every serial number or IMEI on a
// purchase bill, and whether it is in stock, sold (invoice, client, date,
// price) or returned. The maths is utils/serialStock.js. Only the open
// business's records, like the Stock report: each keeps its own stock.
import { useEffect, useMemo, useState } from 'react';
import { Smartphone } from 'lucide-react';
import { getAllBills, getAllPurchases, getAllDebitNotes, getProfile } from '../store';
import { formatCurrency, parseLocalDate } from '../utils';
import { baseCurrencyOf } from '../utils/fx';
import { serialStock, serialRowMatches, serialCounts, SERIAL_STATUS } from '../utils/serialStock';
import { businessMoves } from '../utils/products';
import { toast } from './Toast';
import TableExport from './TableExport';
import HelpButton from './HelpButton';

const showDate = (d) => (d ? parseLocalDate(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '');
const STATUS_COLOR = { in: 'var(--success)', sold: 'var(--text-muted)', returned: 'var(--warn-text, #b45309)', supplier: 'var(--warn-text, #b45309)' };
const SHOW_MAX = 500; // rows drawn on screen; the export has them all

export default function SerialStockReport({ businessName = '' }) {
  const [data, setData] = useState(null);
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState('in');

  useEffect(() => {
    Promise.all([getAllPurchases(), getAllBills(), getAllDebitNotes().catch(() => []), getProfile().catch(() => null)])
      .then(([purchases, bills, debitNotes, profile]) => setData({
        rows: serialStock(businessMoves({ purchases, bills, debitNotes }, profile)),
        currency: baseCurrencyOf(profile),
      }))
      .catch(() => toast('Could not load the IMEI / serial stock', 'error'));
  }, []);

  const found = useMemo(() => (data ? data.rows.filter((r) => serialRowMatches(r, query)) : []), [data, query]);
  const counts = useMemo(() => serialCounts(found), [found]);
  const rows = useMemo(() => (status === 'all' ? found : found.filter((r) => r.status === status)), [found, status]);

  if (!data) return <div className="glass-panel" style={{ padding: '1.25rem' }}>Loading IMEI / serial stock…</div>;

  const money = (v) => (v === null || v === undefined ? '-' : formatCurrency(v, data.currency));
  const num = { textAlign: 'right', whiteSpace: 'nowrap' };
  const total = (k) => counts.reduce((s, c) => s + c[k], 0);
  const headers = ['Serial no. / IMEI', 'Product', 'Status', 'Supplier', 'Purchase bill', 'Bought on', 'Cost', 'Invoice', 'Client', 'Sold on', 'Sale price', 'Note'];
  const exportRows = rows.map((r) => [r.serial, r.product, SERIAL_STATUS[r.status], r.supplier, r.purchaseNo, r.boughtOn, r.cost ?? '',
    r.sale?.docNo || '', r.sale?.party || '', r.sale?.date || '', r.sale ? r.sale.price : '', r.notes.join('; ')]);

  return (
    <div className="glass-panel">
      <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3>IMEI / serial stock<HelpButton title="IMEI / serial stock" doc="reports#imei-serial-stock" size={16} /></h3>
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
          <input type="text" className="form-input" style={{ width: 220 }} aria-label="Search serial numbers" placeholder="IMEI, product, supplier, client..."
            value={query} onChange={(e) => setQuery(e.target.value)} />
          <select className="form-input" style={{ width: 'auto' }} aria-label="Status" value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="in">In stock</option>
            <option value="sold">Sold</option>
            <option value="returned">Returned by client</option>
            <option value="supplier">Returned to supplier</option>
            <option value="all">All</option>
          </select>
          <TableExport title="IMEI / serial stock" filename={`IMEI-serial-stock-${status}`} landscape
            subtitle={`${businessName ? `${businessName}, ` : ''}${status === 'all' ? 'all serial numbers' : SERIAL_STATUS[status].toLowerCase()}${query.trim() ? `, matching "${query.trim()}"` : ''}`}
            headers={headers} rows={exportRows} />
        </div>
      </div>
      {data.rows.length === 0 ? (
        <div className="empty-state">
          <Smartphone size={48} />
          <p>No serial numbers yet. Type them in the Serial No. / IMEI box of a purchase bill line, and on invoice lines when you sell.</p>
        </div>
      ) : (
        <>
          <div className="table-scroll" style={{ padding: '0 1.25rem' }}>
            <table className="data-table" style={{ minWidth: 0, fontSize: '0.84rem' }} aria-label="Count per product">
              <thead><tr><th>Product</th><th style={num}>In stock</th><th style={num}>Sold</th><th style={num}>Returned by client</th><th style={num}>Returned to supplier</th><th style={num}>Total</th></tr></thead>
              <tbody>
                {counts.map((c) => (
                  <tr key={c.product}>
                    <td>{c.product}</td><td style={num}>{c.in}</td><td style={num}>{c.sold}</td><td style={num}>{c.returned}</td><td style={num}>{c.supplier}</td><td style={num}>{c.total}</td>
                  </tr>
                ))}
                {counts.length > 1 && (
                  <tr style={{ fontWeight: 700, background: 'var(--bg-secondary)' }}>
                    <td>Total</td><td style={num}>{total('in')}</td><td style={num}>{total('sold')}</td><td style={num}>{total('returned')}</td><td style={num}>{total('supplier')}</td><td style={num}>{total('total')}</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {rows.length === 0 ? (
            <p className="text-muted" style={{ padding: '1rem 1.25rem', margin: 0 }}>No serial numbers match.</p>
          ) : (
            <div className="table-scroll">
              <table className="data-table" style={{ minWidth: 980 }}>
                <thead>
                  <tr><th>Serial no. / IMEI</th><th>Product</th><th>Status</th><th>Bought</th><th style={num}>Cost</th><th>Sold</th><th style={num}>Sale price</th></tr>
                </thead>
                <tbody>
                  {rows.slice(0, SHOW_MAX).map((r) => (
                    <tr key={r.key}>
                      <td className="font-medium" style={{ fontFamily: 'monospace' }}>{r.serial}</td>
                      <td>{r.product || '-'}</td>
                      <td>
                        <span style={{ color: STATUS_COLOR[r.status], fontWeight: 600 }}>{SERIAL_STATUS[r.status]}</span>
                        {r.notes.length > 0 && <small className="text-muted" style={{ display: 'block' }}>{r.notes.join('; ')}</small>}
                      </td>
                      <td>{r.bought ? <>{showDate(r.boughtOn)}<small className="text-muted" style={{ display: 'block' }}>{r.supplier || '-'}, bill {r.purchaseNo || '-'}</small></> : '-'}</td>
                      <td style={num}>{money(r.cost)}</td>
                      <td>{r.sale ? <>{showDate(r.sale.date)}<small className="text-muted" style={{ display: 'block' }}>{r.sale.docNo}{r.sale.party ? `, ${r.sale.party}` : ''}</small></> : '-'}</td>
                      <td style={num}>{r.sale ? money(r.sale.price) : '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {rows.length > SHOW_MAX && (
            <p className="text-muted" style={{ padding: '0.5rem 1.25rem', margin: 0, fontSize: '0.8rem' }}>
              Showing the first {SHOW_MAX} of {rows.length}. Search to narrow them, or export them all.
            </p>
          )}
        </>
      )}
      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', padding: '0 1.25rem 1rem', margin: 0 }}>
        From the serial numbers on your purchase bills, invoices, credit notes and debit notes. Prices are before GST, after discount. A client return marked Good is back in stock; any other condition shows as Returned.
      </p>
    </div>
  );
}
