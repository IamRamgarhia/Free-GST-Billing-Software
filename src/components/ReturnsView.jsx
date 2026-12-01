// v1.10.88 (#239) - the Returns tab on the Dashboard (only with Settings ->
// Features -> "Online orders: returns and RTO" on): every RTO and customer
// return (credit notes made from the scan card's Return window), their claims
// with the marketplace or courier, and the Returns & RTO report for a period:
// counts and value, by product, by marketplace / courier, the loss and the
// open claims. The figures come from utils/returns.js.
import { useMemo, useState } from 'react';
import { Eye, FileWarning } from 'lucide-react';
import EditDialog from './EditDialog';
import TableExport from './TableExport';
import HelpButton from './HelpButton';
import { toast } from './Toast';
import { saveBill } from '../store';
import { formatCurrency, formatShortDate, getFYOptions, localToday } from '../utils';
import { periodRange } from '../utils/period';
import { returnsReport, cleanClaim, claimStatusLabel, CLAIM_STATUSES, RETURN_TYPES } from '../utils/returns';

const money = (n) => formatCurrency(Number(n) || 0, 'INR');
const muted = { color: 'var(--text-muted)' };

function ClaimDialog({ row, onClose, onSaved }) {
  const [form, setForm] = useState(() => ({
    status: 'to-file', party: row.party, ticketId: '', amount: row.notGood || '', received: '', filedOn: '', settledOn: '', note: '',
    ...(row.cn.data?.details?.returnClaim || {}),
  }));
  const [saving, setSaving] = useState(false);
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));
  const save = async () => {
    setSaving(true);
    try {
      const { cn } = row;
      // Only the claim changes: items, totals and stock record stay as saved.
      await saveBill({ ...cn, data: { ...cn.data, details: { ...cn.data.details, returnClaim: cleanClaim(form) } } }, { overwrite: true });
      toast('Claim saved', 'success');
      onSaved();
    } catch (err) {
      toast(`Could not save the claim: ${err?.message || 'please try again'}`, 'error');
      setSaving(false);
    }
  };
  const field = (k, label, props = {}, wide = false) => (
    <div className={`form-group${wide ? ' ed-wide' : ''}`}>
      <label className="form-label" htmlFor={`claim-${k}`}>{label}</label>
      <input id={`claim-${k}`} className="form-input" value={form[k] ?? ''} onChange={set(k)} {...props} />
    </div>
  );
  return (
    <EditDialog title={`Claim for ${row.number}`} help="dashboard#returns-and-rto" saving={saving} onSave={save} onClose={onClose}>
      <div className="ed-grid">
        <div className="form-group">
          <label className="form-label" htmlFor="claim-status">Status</label>
          <select id="claim-status" className="form-input" value={form.status} onChange={set('status')} title="Where the claim is: To be filed, Filed, Approved or Rejected">
            {CLAIM_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
        {field('party', 'Marketplace / courier', { maxLength: 80, placeholder: 'e.g. Flipkart, Delhivery', title: 'Who the claim is filed with' })}
        {field('ticketId', 'Ticket ID', { maxLength: 80, placeholder: 'e.g. SPF claim or case number', title: "The marketplace's or courier's ticket, case or claim number" })}
        {field('amount', 'Claim amount (₹)', { type: 'number', min: 0, step: 'any', title: 'What you asked for. To start: the value of the items that did not come back Good' })}
        {field('received', 'Amount received (₹)', { type: 'number', min: 0, step: 'any', title: 'What was paid to you for this claim so far' })}
        {field('filedOn', 'Filed on', { type: 'date', title: 'The day you filed the claim. Days pending count from here' })}
        {field('settledOn', 'Settled on', { type: 'date', title: 'The day it was approved or rejected' })}
        <div className="form-group ed-wide">
          <label className="form-label" htmlFor="claim-note">Note, video or photo links</label>
          <textarea id="claim-note" className="form-input" rows={3} maxLength={1000} value={form.note ?? ''} onChange={set('note')}
            placeholder="e.g. packing video: https://..." title="Anything to remember: the packing or unboxing video link, photos, what support said" />
        </div>
      </div>
      <p style={{ margin: 0, fontSize: '0.78rem', ...muted }}>Saving the claim does not change the credit note, its GST or the stock.</p>
    </EditDialog>
  );
}

const claimText = (r) => (r.claim ? `${claimStatusLabel(r.claim.status)}${r.open && r.days ? ` · ${r.days} day${r.days === 1 ? '' : 's'}` : ''}` : 'Not needed');

export default function ReturnsView({ bills, onOpen, onSaved }) {
  const fyOptions = useMemo(() => getFYOptions(), []);
  const [period, setPeriod] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [claimFilter, setClaimFilter] = useState('all');
  const [editing, setEditing] = useState(null);
  const today = localToday();
  const range = useMemo(() => periodRange(period), [period]);
  const report = useMemo(() => returnsReport(bills, range, today), [bills, range, today]);
  const periodLabel = period === 'all' ? 'All time' : (fyOptions.find((f) => f.value === period)?.label || (period === 'this-month' ? 'This month' : 'Last month'));
  const rows = report.rows
    .filter((r) => typeFilter === 'all' || r.type === typeFilter)
    .filter((r) => claimFilter === 'all' || (claimFilter === 'open' ? r.open : claimFilter === 'none' ? !r.claim : r.claim?.status === claimFilter))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const { types } = report;
  const tiles = [
    ['RTOs', `${types.rto.count} · ${money(types.rto.value)}`, 'Parcels the courier brought back undelivered, and their credit note value'],
    ['Customer returns', `${types.customer.count} · ${money(types.customer.value)}`, 'Parcels customers sent back, and their credit note value'],
    ['Not Good', money(report.notGood), 'Value of items that came back damaged, wrong, used, missing or lost (not back in stock)'],
    ['Claims received', money(report.received), 'Money received on claims'],
    ['Loss', money(report.loss), 'Not Good value less the claim money received'],
    ['Open claims', String(report.openClaims.length), 'Claims to be filed, filed with no answer, or approved but not fully paid'],
  ];

  return (
    <div style={{ padding: '0.5rem 1.25rem 1.25rem' }}>
      <div className="filters-bar" style={{ padding: 0 }}>
        <select className="filter-select" value={period} onChange={(e) => setPeriod(e.target.value)} aria-label="Period" title="The period the figures and the list cover (by credit note date)">
          <option value="all">All time</option>
          <option value="this-month">This month</option>
          <option value="last-month">Last month</option>
          {fyOptions.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
        </select>
        <select className="filter-select" value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} aria-label="Type" title="Show RTOs, customer returns or both">
          <option value="all">RTO and customer returns</option>
          {Object.entries(RETURN_TYPES).map(([v, l]) => <option key={v} value={v}>{l}</option>)}
        </select>
        <select className="filter-select" value={claimFilter} onChange={(e) => setClaimFilter(e.target.value)} aria-label="Claim" title="Show returns by where their claim is">
          <option value="all">Any claim</option>
          <option value="open">Open claims</option>
          {CLAIM_STATUSES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          <option value="none">No claim needed</option>
        </select>
        <HelpButton title="Returns and RTO" doc="dashboard#returns-and-rto" size={16} />
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: '0.6rem', margin: '0.75rem 0' }}>
        {tiles.map(([label, value, tip]) => (
          <div key={label} title={tip} style={{ border: '1px solid var(--border)', borderRadius: 8, padding: '0.5rem 0.7rem' }}>
            <div style={{ fontSize: '0.75rem', ...muted }}>{label}</div>
            <strong style={{ fontSize: '0.95rem' }}>{value}</strong>
          </div>
        ))}
      </div>

      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
        <span style={{ fontSize: '0.8rem', ...muted }}>Returned parcel? Scan its label in the search box above and click <b>RTO / return</b>.</span>
        <TableExport title="Returns and RTO" subtitle={periodLabel} filename={`Returns-${periodLabel}`} landscape
          headers={['Date', 'Credit note', 'Invoice', 'Order ID', 'AWB', 'Type', 'Marketplace / courier', 'Value', 'Not Good', 'Claim', 'Claim amount', 'Received', 'Ticket ID', 'Days pending']}
          rows={rows.map((r) => [r.date, r.number, r.invoiceRef, r.orderNo, r.awb, RETURN_TYPES[r.type], r.party, r.value, r.notGood,
            r.claim ? claimStatusLabel(r.claim.status) : '', Number(r.claim?.amount) || 0, r.received, r.claim?.ticketId || '', r.open ? r.days : ''])} />
      </div>

      {rows.length === 0 ? (
        <div className="empty-state"><FileWarning size={40} /><p>No returns for this period and filter.</p></div>
      ) : (
        <div className="table-scroll">
          <table className="data-table" style={{ minWidth: 0 }}>
            <thead><tr><th>Date</th><th>Credit note</th><th>Invoice / order</th><th>Type</th><th>Marketplace / courier</th><th>Value</th><th>Not Good</th><th>Claim</th><th className="col-center">Actions</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.cn.id || r.number}>
                  <td>{formatShortDate(r.date)}</td>
                  <td>{r.number}</td>
                  <td style={{ whiteSpace: 'normal' }}>{r.invoiceRef}{(r.orderNo || r.awb) && <small style={{ display: 'block', ...muted }}>{[r.orderNo, r.awb].filter(Boolean).join(' · ')}</small>}</td>
                  <td>{RETURN_TYPES[r.type]}</td>
                  <td>{r.party || '-'}</td>
                  <td>{money(r.value)}</td>
                  <td>{r.notGood ? money(r.notGood) : '-'}</td>
                  <td style={{ color: r.open && r.days > 30 ? 'var(--danger, #dc2626)' : undefined }}>{claimText(r)}</td>
                  <td className="col-center" style={{ whiteSpace: 'nowrap' }}>
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => onOpen(r.cn)} title={`Open credit note ${r.number}`}><Eye size={13} /> Open</button>{' '}
                    <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(r)}
                      title="Claim with the marketplace or courier: status, ticket ID, amounts, dates and video links">Claim</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <details style={{ marginTop: '1rem' }}>
        <summary title="Returned quantity and value of each product in this period" style={{ cursor: 'pointer', fontWeight: 600 }}>By product ({report.byProduct.length})</summary>
        <div style={{ margin: '0.5rem 0' }}>
          <TableExport title="Returns by product" subtitle={periodLabel} filename={`Returns-by-product-${periodLabel}`}
            headers={['Product', 'RTO qty', 'Customer return qty', 'Value', 'Not Good']}
            rows={report.byProduct.map((p) => [p.name, p.rto, p.customer, p.value, p.notGood])} />
        </div>
        <div className="table-scroll"><table className="data-table" style={{ minWidth: 0 }}>
          <thead><tr><th>Product</th><th>RTO qty</th><th>Customer return qty</th><th>Value</th><th>Not Good</th></tr></thead>
          <tbody>{report.byProduct.map((p) => <tr key={p.name}><td style={{ whiteSpace: 'normal' }}>{p.name}</td><td>{p.rto}</td><td>{p.customer}</td><td>{money(p.value)}</td><td>{money(p.notGood)}</td></tr>)}</tbody>
        </table></div>
      </details>

      <details style={{ marginTop: '0.75rem' }}>
        <summary title="Returns for each marketplace or courier (the invoice's Dispatched Through), with the loss" style={{ cursor: 'pointer', fontWeight: 600 }}>By marketplace / courier ({report.byParty.length})</summary>
        <div style={{ margin: '0.5rem 0' }}>
          <TableExport title="Returns by marketplace or courier" subtitle={periodLabel} filename={`Returns-by-marketplace-${periodLabel}`}
            headers={['Marketplace / courier', 'RTOs', 'Customer returns', 'Value', 'Not Good', 'Claims received', 'Loss']}
            rows={report.byParty.map((p) => [p.name, p.rto, p.customer, p.value, p.notGood, p.received, p.loss])} />
        </div>
        <div className="table-scroll"><table className="data-table" style={{ minWidth: 0 }}>
          <thead><tr><th>Marketplace / courier</th><th>RTOs</th><th>Customer returns</th><th>Value</th><th>Not Good</th><th>Claims received</th><th>Loss</th></tr></thead>
          <tbody>{report.byParty.map((p) => <tr key={p.name}><td>{p.name}</td><td>{p.rto}</td><td>{p.customer}</td><td>{money(p.value)}</td><td>{money(p.notGood)}</td><td>{money(p.received)}</td><td>{money(p.loss)}</td></tr>)}</tbody>
        </table></div>
      </details>

      <details style={{ marginTop: '0.75rem' }}>
        <summary title="Claims still waiting, the oldest first" style={{ cursor: 'pointer', fontWeight: 600 }}>Open claims ({report.openClaims.length})</summary>
        <div style={{ margin: '0.5rem 0' }}>
          <TableExport title="Open claims" subtitle={periodLabel} filename={`Open-claims-${periodLabel}`}
            headers={['Credit note', 'Date', 'Type', 'Marketplace / courier', 'Status', 'Ticket ID', 'Claim amount', 'Received', 'Days pending']}
            rows={report.openClaims.map((r) => [r.number, r.date, RETURN_TYPES[r.type], r.party, claimStatusLabel(r.claim.status), r.claim.ticketId || '', Number(r.claim.amount) || 0, r.received, r.days])} />
        </div>
        <div className="table-scroll"><table className="data-table" style={{ minWidth: 0 }}>
          <thead><tr><th>Credit note</th><th>Marketplace / courier</th><th>Status</th><th>Ticket ID</th><th>Claim amount</th><th>Received</th><th>Days pending</th></tr></thead>
          <tbody>{report.openClaims.map((r) => <tr key={r.cn.id || r.number}><td>{r.number}</td><td>{r.party || '-'}</td><td>{claimStatusLabel(r.claim.status)}</td><td>{r.claim.ticketId || '-'}</td><td>{money(r.claim.amount)}</td><td>{money(r.received)}</td><td>{r.days}</td></tr>)}</tbody>
        </table></div>
      </details>

      {editing && <ClaimDialog row={editing} onClose={() => setEditing(null)} onSaved={() => { setEditing(null); onSaved(); }} />}
    </div>
  );
}
