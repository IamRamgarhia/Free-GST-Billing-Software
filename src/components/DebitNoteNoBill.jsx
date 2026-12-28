// v1.10.90 (#274, #304) - a debit note on no bill (Purchases -> Returns ->
// New debit note): pick the supplier, add the products going back, and save.
// Stock goes out and the GST comes off your input tax credit as for a return
// against a bill; until "Adjust on a bill" it is money the supplier owes you
// back. The maths is in utils/debitNotes.js (debitNoteWithoutBill,
// billsToAdjust); saving is DebitNotes.jsx's saveDebitNoteWithStock.
import { Fragment, useEffect, useState } from 'react';
import { Plus, Trash2, X, Save } from 'lucide-react';
import ComboInput from './ComboInput';
import HelpButton from './HelpButton';
import { toast } from './Toast';
import { formatCurrency, localToday, businessKeyOf, isInterstateSupply } from '../utils';
import { debitNoteWithoutBill, withoutBillProblem, debitNoteTotals, freeDnNumber, billsToAdjust } from '../utils/debitNotes';
import { purchaseLineTax } from '../utils/purchaseOrders';
import { purchasePaymentDue } from '../utils/purchasePayments';
import { saveDebitNote, getNextDnNumber, getAllPurchases, getAllBills } from '../store';
import { serialStock, serialIndex, serialChoicesFor, serialCountsOn, withSerialPicked } from '../utils/serialStock';
import { businessMoves } from '../utils/products';

const REASONS = ['Damaged goods', 'Expired / near expiry', 'Wrong item sent', 'Excess quantity', 'Quality not as ordered'];
const blankLine = () => ({ name: '', hsn: '', unit: '', productId: '', quantity: '', rate: '', taxPercent: '', cessPercent: 0, serialNo: '' });
const sameName = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();

// `suppliers`: [{ name, gstin, address, interstate }] (saved first, then from
// bills); `products`: the product list (purchase price, GST, HSN, unit).
export function NewDebitNoteModal({ suppliers = [], products = [], debitNotes, ownerProfile, onClose, onSaved, saveWithStock }) {
  const [supplier, setSupplier] = useState({ name: '', gstin: '', address: '' });
  const [interstate, setInterstate] = useState(false);
  const [lines, setLines] = useState([blankLine()]);
  const [date, setDate] = useState(localToday());
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const owner = { gstin: ownerProfile?.gstin || '', name: ownerProfile?.businessName || '' };
  // v1.10.90 (#311) - serials in stock, offered under a line of that product.
  const [serialIdx, setSerialIdx] = useState(null);
  useEffect(() => {
    let live = true;
    Promise.all([getAllPurchases(), getAllBills()])
      // Only this business's documents: each keeps its own stock.
      .then(([purchases, bills]) => { if (live) setSerialIdx(serialIndex(serialStock(businessMoves({ purchases, bills, debitNotes }, ownerProfile)))); })
      .catch(() => { /* no suggestions; the form works without them */ });
    return () => { live = false; };
  }, [debitNotes, ownerProfile]);
  const serialsUsed = serialCountsOn(lines);
  const draft = debitNoteWithoutBill({ supplier, items: lines, date, interstate, reason, note, owner });
  const t = debitNoteTotals(draft);

  const pickSupplier = (name) => {
    const s = suppliers.find((x) => sameName(x.name, name));
    setSupplier(s ? { name: s.name, gstin: s.gstin || '', address: s.address || '' } : (prev) => ({ ...prev, name }));
    if (s && typeof s.interstate === 'boolean') setInterstate(s.interstate);
  };
  const setGstin = (value) => {
    const g = value.toUpperCase().trim();
    setSupplier((prev) => ({ ...prev, gstin: g }));
    const inter = isInterstateSupply(g, ownerProfile);
    if (inter !== null) setInterstate(inter);
  };
  const setLine = (i, patch) => setLines((prev) => prev.map((l, j) => (j === i ? { ...l, ...patch } : l)));
  const pickItem = (i, name) => {
    const p = products.find((x) => sameName(x.name, name));
    setLine(i, p ? { name: p.name, productId: p.id, hsn: p.hsn || '', unit: p.unit || '', rate: Number(p.purchasePrice) || Number(p.rate) || 0,
      taxPercent: Number(p.taxPercent) || 0, cessPercent: Number(p.cessPercent) || 0 } : { name, productId: '' });
  };

  const save = async () => {
    const problem = withoutBillProblem(draft);
    if (problem) { toast(problem, 'warning'); return; }
    setBusy(true);
    try {
      const dnNumber = await freeDnNumber(() => getNextDnNumber({ businessKey: businessKeyOf(ownerProfile), date }), debitNotes);
      const { saved, stockOk, unmatched } = await saveWithStock({ ...draft, dnNumber, createdAt: new Date().toISOString() });
      if (!stockOk) toast(`${dnNumber} is saved, but the stock could not be changed. Check the stock of the returned items in Products.`, 'warning', 10000);
      else if (unmatched.length) toast(`${dnNumber} saved. No product is named ${unmatched.join(', ')}, so no stock moved for ${unmatched.length === 1 ? 'it' : 'them'}.`, 'warning', 10000);
      else toast(`${dnNumber} saved: ${formatCurrency(t.total)} returned to ${draft.supplierName}`, 'success');
      onSaved(saved);
    } catch (err) {
      console.error('Debit note save failed:', err);
      toast('Could not save the debit note', 'error');
      setBusy(false);
    }
  };

  const productNames = products.map((p) => p.name).filter(Boolean);
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 860 }} role="dialog" aria-label="New debit note">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
          <h3 className="section-title" style={{ margin: 0 }}>New debit note <HelpButton title="Debit note without a bill" doc="purchases#debit-note-no-bill" size={16} style={{ marginLeft: 6 }} /></h3>
          <button className="icon-btn" onClick={onClose} title="Close" aria-label="Close"><X size={18} /></button>
        </div>
        <p className="text-muted" style={{ fontSize: '0.82rem', margin: '0 0 0.75rem' }}>
          For goods going back without their purchase bill. The goods go out of stock, the GST on them comes off your input tax credit, and the supplier owes you the amount until you adjust it on one of their bills.
        </p>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.6rem' }}>
          <div className="form-group"><label className="form-label" htmlFor="dn-supplier">Supplier</label>
            <ComboInput id="dn-supplier" className="form-input" options={suppliers.map((s) => s.name)} listLabel="Suppliers" value={supplier.name}
              onChange={(e) => pickSupplier(e.target.value)} placeholder="Type or pick a supplier" maxLength={120} /></div>
          <div className="form-group"><label className="form-label" htmlFor="dn-gstin">Supplier GSTIN (optional)</label>
            <input id="dn-gstin" className="form-input" value={supplier.gstin} onChange={(e) => setGstin(e.target.value)} maxLength={15} placeholder="e.g. 29AAAAA0000A1Z5" /></div>
          <div className="form-group"><label className="form-label" htmlFor="dn-date">Debit note date</label>
            <input id="dn-date" type="date" className="form-input" value={date} onChange={(e) => setDate(e.target.value)} /></div>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: '0.85rem', margin: '0 0 0.6rem' }}>
          <input type="checkbox" checked={interstate} onChange={(e) => setInterstate(e.target.checked)} /> Supplier is in another state (IGST)
        </label>
        <div className="table-scroll" style={{ marginBottom: '0.5rem' }}>
          <table className="data-table" style={{ fontSize: '0.82rem', minWidth: 680 }}>
            <thead><tr><th>Item</th><th>HSN</th><th style={{ textAlign: 'right' }}>Qty</th><th style={{ textAlign: 'right' }}>Rate</th><th style={{ textAlign: 'right' }}>GST %</th><th style={{ textAlign: 'right' }}>Taxable</th><th /></tr></thead>
            <tbody>
              {lines.map((l, i) => {
                const choices = serialIdx ? serialChoicesFor(serialIdx, l, serialsUsed) : [];
                return (
                <Fragment key={i}>
                <tr>
                  <td style={{ minWidth: 200 }}><ComboInput className="form-input" options={productNames} listLabel="Products" value={l.name} aria-label={`Item ${i + 1}`}
                    onChange={(e) => pickItem(i, e.target.value)} placeholder="Type or pick a product" maxLength={200} /></td>
                  <td><input className="form-input" style={{ width: 90 }} value={l.hsn} maxLength={8} aria-label={`HSN of item ${i + 1}`} onChange={(e) => setLine(i, { hsn: e.target.value })} /></td>
                  <td><input type="number" min="0" step="any" className="form-input" style={{ width: 80, textAlign: 'right' }} value={l.quantity} aria-label={`Quantity of item ${i + 1}`} onChange={(e) => setLine(i, { quantity: e.target.value })} /></td>
                  <td><input type="number" min="0" step="any" className="form-input" style={{ width: 100, textAlign: 'right' }} value={l.rate} aria-label={`Rate of item ${i + 1}`} onChange={(e) => setLine(i, { rate: e.target.value })} /></td>
                  <td><input type="number" min="0" step="any" className="form-input" style={{ width: 70, textAlign: 'right' }} value={l.taxPercent} aria-label={`GST % of item ${i + 1}`} onChange={(e) => setLine(i, { taxPercent: e.target.value })} /></td>
                  <td style={{ textAlign: 'right' }}>{formatCurrency(purchaseLineTax({ ...l, quantity: Number(l.quantity) || 0, rate: Number(l.rate) || 0 }).amount)}</td>
                  <td><button type="button" className="icon-btn" title="Remove this line" aria-label={`Remove item ${i + 1}`} disabled={lines.length === 1}
                    onClick={() => setLines((prev) => prev.filter((_, j) => j !== i))}><Trash2 size={15} /></button></td>
                </tr>
                {(l.serialNo || l.serialOpen || choices.length > 0) && (
                  <tr><td colSpan={7} style={{ paddingTop: 0 }}>
                    {l.serialNo || l.serialOpen ? (
                      <input className="form-input" style={{ fontSize: '0.8rem' }} value={l.serialNo} maxLength={2000} aria-label={`Serial numbers of item ${i + 1}`}
                        placeholder="Serial no. / IMEI going back (comma between them)" onChange={(e) => setLine(i, { serialNo: e.target.value })} />
                    ) : (
                      <button type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '0.2rem 0.5rem' }} onClick={() => setLine(i, { serialOpen: true })}
                        title="Add the serial numbers or IMEI going back. They print under the item.">+ Serial / IMEI ({choices.length} in stock)</button>
                    )}
                    {(l.serialNo || l.serialOpen) && choices.length > 0 && (
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.25rem', alignItems: 'center', marginTop: '0.25rem', fontSize: '0.72rem' }}>
                        <span className="text-muted">In stock:</span>
                        {choices.slice(0, 8).map((s) => (
                          <button key={s} type="button" className="btn btn-secondary" style={{ fontSize: '0.72rem', padding: '0.1rem 0.4rem' }}
                            title="Add this serial no. / IMEI" onClick={() => setLine(i, { serialNo: withSerialPicked(l.serialNo, s) })}>{s}</button>
                        ))}
                        {choices.length > 8 && <span className="text-muted">and {choices.length - 8} more: type a few digits to find one</span>}
                      </div>
                    )}
                  </td></tr>
                )}
                </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
        <button type="button" className="btn btn-secondary" onClick={() => setLines((prev) => [...prev, blankLine()])} style={{ fontSize: '0.8rem', padding: '0.35rem 0.75rem' }}><Plus size={14} /> Add item</button>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '0.6rem', marginTop: '0.6rem' }}>
          <div className="form-group"><label className="form-label">Reason</label>
            <ComboInput className="form-input" options={REASONS} listLabel="Reasons" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. Damaged goods" maxLength={120} /></div>
          <div className="form-group"><label className="form-label">Note (optional)</label>
            <input className="form-input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} placeholder="e.g. collected from 3 shops, sent by VRL" /></div>
        </div>
        <div style={{ display: 'flex', gap: '1rem', flexWrap: 'wrap', justifyContent: 'flex-end', fontSize: '0.88rem', margin: '0.5rem 0' }}>
          <span>Taxable: <strong>{formatCurrency(t.taxable)}</strong></span>
          {interstate ? <span>IGST: <strong>{formatCurrency(t.igst)}</strong></span>
            : <><span>CGST: <strong>{formatCurrency(t.cgst)}</strong></span><span>SGST: <strong>{formatCurrency(t.sgst)}</strong></span></>}
          {t.cess > 0.005 && <span>Cess: <strong>{formatCurrency(t.cess)}</strong></span>}
          <span>Debit note total: <strong>{formatCurrency(t.total)}</strong></span>
        </div>
        <div className="flex gap-2 justify-end mt-4">
          <button className="btn btn-secondary" onClick={onClose} title="Close without saving">Cancel</button>
          <button className="btn btn-primary" onClick={save} disabled={busy} title={busy ? 'Saving…' : 'Save this debit note and take the goods out of stock'}><Save size={16} /> Save debit note</button>
        </div>
      </div>
    </div>
  );
}

// "Adjust on a bill": the supplier's bills with at least the note's total
// still to pay (purchases with their returns, withReturns).
export function AdjustDebitNoteModal({ dn, purchases = [], onClose, onSaved }) {
  const bills = billsToAdjust(dn, purchases);
  const [billId, setBillId] = useState(bills[0]?.id || '');
  const [busy, setBusy] = useState(false);
  const total = debitNoteTotals(dn).total;
  const save = async () => {
    if (!billId) return;
    setBusy(true);
    try {
      await saveDebitNote({ ...dn, adjustedOn: billId });
      const bill = bills.find((b) => b.id === billId);
      toast(`${dn.dnNumber} adjusted: ${formatCurrency(total)} off bill ${bill?.invoiceNumber || ''}`, 'success');
      onSaved();
    } catch {
      toast('Could not adjust the debit note', 'error');
      setBusy(false);
    }
  };
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 520 }} role="dialog" aria-label="Adjust on a bill">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
          <h3 className="section-title" style={{ margin: 0 }}>Adjust {dn.dnNumber} on a bill</h3>
          <button className="icon-btn" onClick={onClose} title="Close" aria-label="Close"><X size={18} /></button>
        </div>
        <p className="text-muted" style={{ fontSize: '0.82rem', margin: '0 0 0.75rem' }}>
          {formatCurrency(total)} comes off what you owe {dn.supplierName} on the bill you pick.
        </p>
        {bills.length === 0 ? (
          <p style={{ fontSize: '0.85rem' }}>No bill from {dn.supplierName} has {formatCurrency(total)} or more left to pay. Add their next bill first, then adjust this debit note on it.</p>
        ) : (
          <div className="form-group"><label className="form-label" htmlFor="dn-adjust-bill">Bill</label>
            <select id="dn-adjust-bill" className="form-input" value={billId} onChange={(e) => setBillId(e.target.value)}>
              {bills.map((b) => <option key={b.id} value={b.id}>{b.invoiceNumber || '-'} · {b.date} · {formatCurrency(purchasePaymentDue(b))} to pay</option>)}
            </select></div>
        )}
        <div className="flex gap-2 justify-end mt-4">
          <button className="btn btn-secondary" onClick={onClose}>Cancel</button>
          {bills.length > 0 && <button className="btn btn-primary" onClick={save} disabled={busy || !billId}>Adjust</button>}
        </div>
      </div>
    </div>
  );
}
