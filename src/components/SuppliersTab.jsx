// v1.10.87 (#194) - Purchases -> Suppliers: suppliers saved by hand (name,
// GSTIN, address, phone, email, state), listed first in a purchase bill's
// Supplier box. Kept per business, as purchase bills are. A bill keeps its own
// copy of the supplier's details, so editing or deleting one here changes no
// saved bill.
// v1.10.88 (#238) - an opening balance (what you owed them, or they owed you,
// when you started), paid off with "Pay opening balance" on the row: a
// payment on no bill, kept on the supplier (utils/purchasePayments.js).
// v1.10.90 (#318, #320) - a Balance column (bills, payments, returns and the
// opening balance: the supplier statement's closing balance; it showed the
// opening balance only, so a purchase seemed not to change it), a Statement
// button, and "Pay on account" on every supplier: a payment on no bill.
// v1.10.90 (CSV) - a search box (name, GSTIN, phone, address, Your fields),
// Import CSV (CsvListImport: found by GSTIN, then name, never added twice)
// and export (CSV, Excel, print) in the import's own columns.
import { useMemo, useState } from 'react';
import { Users, Plus, Edit3, Trash2, Save, IndianRupee, X, FileText, Search, Upload } from 'lucide-react';
import HelpButton from './HelpButton';
import AccountPicker from './AccountPicker';
import { toast } from './Toast';
import { confirmAction } from './ConfirmModal';
import { saveSupplier, deleteSupplier } from '../store';
import { INDIAN_STATES, decodeGstin, formatCurrency, localToday, businessKeyOf } from '../utils';
import { PURCHASE_PAYMENT_MODES, purchasePaymentModeName, newPurchasePaymentId, supplierOpeningOf, supplierOpeningDue, supplierOpeningFields, validateSupplierOpening } from '../utils/purchasePayments';
import { supplierStatement, balanceWords } from '../utils/supplierStatement';
// v1.10.90 - Your fields for suppliers: on the form, and "Show in list" ones as columns.
import CustomFieldInputs from './CustomFieldInputs';
import { useFieldDefs } from './useFieldDefs';
import { fieldsFor, firstProblem, formatValue, searchText, csvHeaders } from '../utils/customFields';
import CsvListImport from './CsvListImport';
import TableExport from './TableExport';
import { suppliersCsvToList, supplierCsvRow, SUPPLIER_COLUMNS, SUPPLIERS_SAMPLE, sampleWithFields } from '../utils/listCsv';
import { mergeValues } from '../utils/lineFields';
import { liveBusiness } from '../utils/bizKeys';

const fyStart = () => supplierOpeningFields({ openingBalance: 1 }, localToday()).openingBalanceDate;
const EMPTY = { name: '', gstin: '', address: '', phone: '', email: '', state: '', drugLicence: '', openingBalance: '', openingBalanceType: 'payable' };
const blankForm = (s = {}) => ({ ...EMPTY, ...s, openingBalanceDate: s.openingBalanceDate || fyStart(), openingBalanceType: s.openingBalanceType || 'payable' });
const showDate = (d) => (d ? new Date(`${d}T00:00:00`).toLocaleDateString('en-IN') : '');

// The state a GSTIN is registered in, or '' (short, mistyped or unknown code).
export const gstinState = (gstin) => {
  const d = decodeGstin(gstin);
  return d?.checksumOk && d.state ? d.state : '';
};

// purchases / debitNotes: this business's, as the Purchases screen loads them.
export default function SuppliersTab({ suppliers, ownerProfile, onChanged, fromBills = 0, onAddFromBills, purchases = [], debitNotes = [], onStatement }) {
  const [form, setForm] = useState(null); // null: closed; else the supplier being added / edited
  const [pay, setPay] = useState(null); // null: closed; else { supplier, amount, date, mode, reference }
  const fieldDefs = fieldsFor(useFieldDefs(), 'supplier', { businessKey: businessKeyOf(ownerProfile) || liveBusiness() });
  const listFields = fieldDefs.filter((f) => f.inList);
  const [search, setSearch] = useState('');
  const [showImport, setShowImport] = useState(false);
  const needle = search.trim().toLowerCase();
  const shown = needle ? suppliers.filter((s) => [s.name, s.gstin, s.phone, s.email, s.address, s.state, s.drugLicence, searchText(fieldDefs, s.custom)]
    .some((v) => String(v || '').toLowerCase().includes(needle))) : suppliers;
  const set = (field, value) => setForm(prev => ({ ...prev, [field]: value }));
  const setGstin = (value) => setForm(prev => {
    const gstin = value.toUpperCase();
    const state = gstinState(gstin);
    return state ? { ...prev, gstin, state } : { ...prev, gstin };
  });

  const save = async () => {
    const name = form.name.trim();
    const gstin = form.gstin.trim().toUpperCase();
    const email = form.email.trim();
    if (!name) { toast('Supplier name is required', 'warning'); return; }
    if (gstin && !decodeGstin(gstin)?.checksumOk) { toast('This GSTIN does not look right (15 characters, the last one a check character). Look for a typo.', 'warning'); return; }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { toast('This email address does not look right', 'warning'); return; }
    if (suppliers.some(s => s.id !== form.id && String(s.name || '').trim().toLowerCase() === name.toLowerCase())) {
      toast(`${name} is already saved`, 'warning');
      return;
    }
    const fieldProblem = firstProblem(fieldDefs, form.custom);
    if (fieldProblem) { toast(fieldProblem, 'warning'); return; }
    const record = {
      ...form,
      name, gstin, email,
      address: form.address.trim(),
      phone: form.phone.trim(),
      drugLicence: form.drugLicence.trim(),
      state: gstinState(gstin) || form.state,
      ...supplierOpeningFields(form, localToday()),
      custom: mergeValues(fieldDefs, form.custom),
      // A new supplier belongs to this business; an edited one keeps its own.
      ownerGstin: form.id ? (form.ownerGstin || '') : (ownerProfile?.gstin || ''),
      ownerName: form.id ? (form.ownerName || '') : (ownerProfile?.businessName || ''),
    };
    const problem = validateSupplierOpening(record);
    if (problem) { toast(problem, 'warning'); return; }
    try {
      await saveSupplier(record);
      toast(form.id ? `${name} updated` : `${name} saved`, 'success');
      setForm(null);
      onChanged();
    } catch {
      toast('Could not save the supplier', 'error');
    }
  };

  const remove = async (s) => {
    if (!await confirmAction({
      title: `Delete ${s.name}?`,
      message: 'Purchase bills already saved keep this supplier\'s name, GSTIN and address as they are.',
      confirmLabel: 'Delete',
      tone: 'danger',
    })) return;
    try {
      await deleteSupplier(s.id);
      toast(`${s.name} deleted`, 'success');
      onChanged();
    } catch {
      toast('Could not delete the supplier', 'error');
    }
  };

  const gstinLocked = !!gstinState(form?.gstin);
  const hasOpening = suppliers.some(s => supplierOpeningOf(s) !== 0);
  // What you owe each supplier now, all dates (minus: they owe you).
  const balances = useMemo(() => new Map(suppliers.map(s => [s.id, supplierStatement(purchases, debitNotes, s.name, { saved: s }).closing])), [suppliers, purchases, debitNotes]);

  // Pay opening balance: a payment on no bill, saved on the supplier.
  const openPay = (s) => setPay({ supplier: s, amount: supplierOpeningDue(s) > 0 ? String(supplierOpeningDue(s)) : '', date: localToday(), mode: 'cash', reference: '', accountId: '' });
  const savePayments = async (s, openingPayments, done) => {
    const record = { ...s, openingPayments };
    const problem = validateSupplierOpening(record);
    if (problem) { toast(problem, 'warning'); return false; }
    try {
      await saveSupplier(record);
      toast(done, 'success');
      onChanged();
      return true;
    } catch {
      toast('Could not save the payment', 'error');
      return false;
    }
  };
  const savePay = async () => {
    const s = pay.supplier;
    const x = { id: newPurchasePaymentId(), amount: Math.round(Number(pay.amount) * 100) / 100, date: pay.date, mode: pay.mode, reference: pay.reference.trim(), note: '', recordedAt: new Date().toISOString(),
      // v1.10.88 (#245) - the bank account it was paid from, when one was chosen.
      ...(pay.accountId ? { accountId: pay.accountId } : {}) };
    if (await savePayments(s, [...(s.openingPayments || []), x], `Payment to ${s.name} saved`)) setPay(null);
  };
  const removePay = async (s, x) => {
    if (!await confirmAction({ title: 'Delete this payment?', message: `${formatCurrency(x.amount)} paid on ${showDate(x.date)} goes back into what you owe ${s.name}.`, confirmLabel: 'Delete', tone: 'danger' })) return;
    const rest = (s.openingPayments || []).filter(p => p.id !== x.id);
    if (await savePayments(s, rest, 'Payment deleted')) setPay(prev => (prev ? { ...prev, supplier: { ...s, openingPayments: rest } } : prev));
  };
  // "Rs 5,000 you owe" / "Rs 800 they owe you" / '-'.
  const openingText = (s) => {
    if (supplierOpeningOf(s) === 0) return '-';
    const due = supplierOpeningDue(s);
    return due > 0.005 ? `${formatCurrency(due)} you owe` : due < -0.005 ? `${formatCurrency(-due)} they owe you` : 'Paid';
  };

  return (
    <div className="glass-panel">
      <div className="table-header" style={{ flexWrap: 'wrap', gap: '0.5rem' }}>
        <h3>Suppliers <HelpButton title="Suppliers" doc="purchases#suppliers" size={16} /></h3>
        {/* v1.10.89 (#272) - a bill saves its supplier; this adds those from older bills. */}
        {fromBills > 0 && (
          <button type="button" className="btn btn-secondary" style={{ marginLeft: 'auto' }} onClick={onAddFromBills}
            title="Add every supplier named on your purchase bills that is not in this list, with the GSTIN and address from the latest bill">Add {fromBills} from your bills</button>
        )}
        <button type="button" className="btn btn-secondary" style={fromBills > 0 ? undefined : { marginLeft: 'auto' }} onClick={() => setShowImport(true)}
          title="Import suppliers from a CSV or Excel file (.xlsx). Download the sample file there."><Upload size={15} /> Import CSV</button>
        <button className="btn btn-primary" onClick={() => setForm(blankForm())} title="Save a new supplier's name, GSTIN and contact details"><Plus size={16} /> Add supplier</button>
      </div>
      {suppliers.length > 0 && (
        <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center', margin: '0 0 0.75rem' }}>
          <div className="search-box" style={{ maxWidth: '400px', flex: '1 1 260px' }}>
            <Search size={16} className="search-icon" />
            <input type="text" placeholder="Search name, GSTIN, phone, city..." value={search} aria-label="Search suppliers"
              onChange={(e) => setSearch(e.target.value)} className="search-input" />
            {search && <button type="button" title="Clear the search" aria-label="Clear the search" className="icon-btn" onClick={() => setSearch('')}><X size={14} /></button>}
          </div>
          <span style={{ marginLeft: 'auto' }}>
            <TableExport title="Suppliers" filename="Suppliers" headers={[...SUPPLIER_COLUMNS, ...csvHeaders(fieldDefs)]} rows={shown.map((s) => supplierCsvRow(s, fieldDefs))} />
          </span>
        </div>
      )}
      {showImport && (
        <CsvListImport what="suppliers" sample={sampleWithFields(SUPPLIERS_SAMPLE, fieldDefs)} sampleName="Suppliers-sample.csv" doc="purchases#suppliers-csv"
          intro={`One supplier per row: Name (required), GSTIN, Phone, Email, Address, State, Drug Licence No., Opening Balance (what you owed them; a minus amount: they owed you) and Opening Balance Date (optional)${fieldDefs.length ? `, and your fields: ${csvHeaders(fieldDefs).join(', ')}` : ''}. A supplier is found by GSTIN, then by name: for one already saved, empty details are filled in and nothing filled is changed.`}
          parse={(rows) => {
            const r = suppliersCsvToList(rows, suppliers, localToday(), fieldDefs);
            // A new supplier belongs to this business, as when added by hand.
            const owner = { ownerGstin: ownerProfile?.gstin || '', ownerName: ownerProfile?.businessName || '' };
            return { list: r.suppliers.map((x) => ({ ...x, ...owner })), updates: r.updates, skipped: r.skipped, errors: r.errors };
          }}
          save={saveSupplier} onClose={() => setShowImport(false)} onDone={() => { setShowImport(false); onChanged(); }} />
      )}
      {suppliers.length === 0 ? (
        <div className="empty-state">
          <Users size={48} />
          <p>No suppliers saved yet. A supplier is added when you save a purchase bill, or add one here: their GSTIN and address then fill in on a purchase bill when you pick the name.</p>
        </div>
      ) : (
        <div className="table-scroll">
          <table className="data-table" style={{ minWidth: '640px' }}>
            <thead>
              <tr><th>Name</th><th>GSTIN</th><th>State</th><th>Phone</th><th>Email</th>{listFields.map(f => <th key={f.id}>{f.label}</th>)}{hasOpening && <th title="What is left of the opening balance">Opening balance</th>}<th title="What you owe them now: the opening balance and bills, less payments and goods returned">Balance</th><th className="col-center">Actions</th></tr>
            </thead>
            <tbody>
              {shown.length === 0 && (
                <tr><td colSpan={7 + listFields.length + (hasOpening ? 1 : 0)} className="text-muted" style={{ textAlign: 'center' }}>No supplier matches your search.</td></tr>
              )}
              {shown.map(s => (
                <tr key={s.id}>
                  <td className="font-medium" style={{ whiteSpace: 'normal', minWidth: 170, overflowWrap: 'anywhere' }}>{s.name}
                    {s.address && <div className="text-muted" style={{ fontSize: '0.75rem', fontWeight: 400 }}>{s.address}</div>}</td>
                  <td className="text-muted" style={{ fontSize: '0.78rem' }}>{s.gstin || '-'}</td>
                  <td className="text-muted">{s.state || '-'}</td>
                  <td className="text-muted">{s.phone || '-'}</td>
                  <td className="text-muted" style={{ wordBreak: 'break-all' }}>{s.email || '-'}</td>
                  {listFields.map(f => <td key={f.id} className="text-muted">{formatValue(f, s.custom?.[f.id]) || '-'}</td>)}
                  {hasOpening && <td style={{ whiteSpace: 'nowrap' }}>{openingText(s)}</td>}
                  <td style={{ whiteSpace: 'nowrap', fontWeight: 600, color: balances.get(s.id) > 0.005 ? 'var(--danger)' : undefined }}>{balanceWords(balances.get(s.id) || 0)}</td>
                  <td>
                    <div className="table-actions" style={{ justifyContent: 'center' }}>
                      {onStatement && (
                        <button className="icon-btn icon-btn-blue" onClick={() => onStatement(s.name)} title="Statement: every bill, payment and return with a running balance, as a PDF too" aria-label={`Statement of ${s.name}`}><FileText size={15} /></button>
                      )}
                      <button className="icon-btn icon-btn-green" onClick={() => openPay(s)}
                        title={supplierOpeningDue(s) > 0.005 ? 'Pay opening balance: record a payment against what you owed them when you started' : 'Pay on account: a payment on no bill (an advance, or towards their bills as a whole)'}
                        aria-label={`Pay ${s.name}`}><IndianRupee size={15} /></button>
                      <button className="icon-btn icon-btn-blue" onClick={() => setForm(blankForm(s))} title="Edit" aria-label={`Edit supplier ${s.name}`}><Edit3 size={15} /></button>
                      <button className="icon-btn icon-btn-red" onClick={() => remove(s)} title="Delete" aria-label={`Delete supplier ${s.name}`}><Trash2 size={15} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {form && (
        <div className="modal-overlay" onClick={() => setForm(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '560px' }}>
            <h3 className="section-title">{form.id ? 'Edit supplier' : 'Add supplier'}</h3>
            {/* Four columns, one on a phone (.form-fit). */}
            <div className="grid form-fit gap-4">
              <div className="form-group form-half">
                <label className="form-label" htmlFor="sup-name">Supplier name *</label>
                <input id="sup-name" type="text" className="form-input" value={form.name} onChange={e => set('name', e.target.value)} autoFocus />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sup-gstin">GSTIN</label>
                <input id="sup-gstin" type="text" className="form-input" value={form.gstin} maxLength={15}
                  onChange={e => setGstin(e.target.value)} placeholder="15-digit GSTIN (optional)" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sup-state">State</label>
                <select id="sup-state" className="form-input" value={form.state} disabled={gstinLocked}
                  title={gstinLocked ? 'From the GSTIN' : undefined} onChange={e => set('state', e.target.value)}>
                  <option value="">-</option>
                  {INDIAN_STATES.map(st => <option key={st} value={st}>{st}</option>)}
                </select>
              </div>
              <div className="form-group form-half">
                <label className="form-label" htmlFor="sup-address">Address</label>
                <input id="sup-address" type="text" className="form-input" value={form.address} onChange={e => set('address', e.target.value)} placeholder="Street, City" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sup-phone">Phone</label>
                <input id="sup-phone" type="tel" className="form-input" value={form.phone} onChange={e => set('phone', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sup-email">Email</label>
                <input id="sup-email" type="email" className="form-input" value={form.email} onChange={e => set('email', e.target.value)} />
              </div>
              {/* v1.10.89 (#277) */}
              <div className="form-group">
                <label className="form-label" htmlFor="sup-dl">Drug licence no.</label>
                <input id="sup-dl" type="text" className="form-input" value={form.drugLicence} maxLength={80} onChange={e => set('drugLicence', e.target.value)}
                  placeholder="e.g. 20B/1234, 21B/1235" title="For medicines: this supplier's drug licence number" />
              </div>
              {/* v1.10.88 (#238) - opening balance, optional. */}
              <div className="form-group">
                <label className="form-label" htmlFor="sup-opening">Opening balance <HelpButton title="Supplier opening balance" doc="purchases#supplier-opening-balance" size={14} /></label>
                <input id="sup-opening" type="number" min="0" step="any" className="form-input" value={form.openingBalance} placeholder="0"
                  onChange={e => set('openingBalance', e.target.value)} title="What you owed this supplier, or they owed you, when you started using this app" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sup-opening-date">As on</label>
                <input id="sup-opening-date" type="date" className="form-input" value={form.openingBalanceDate}
                  onChange={e => set('openingBalanceDate', e.target.value)} title="The date of that balance" />
              </div>
              <div className="form-group">
                <label className="form-label" htmlFor="sup-opening-type">It is</label>
                <select id="sup-opening-type" className="form-input" value={form.openingBalanceType}
                  onChange={e => set('openingBalanceType', e.target.value)} title="Who owes whom">
                  <option value="payable">You owe them</option>
                  <option value="receivable">They owe you</option>
                </select>
              </div>
              <CustomFieldInputs defs={fieldDefs} values={form.custom} idPrefix="sup-cf" onChange={(custom) => set('custom', custom)} />
            </div>
            <div className="flex gap-2 justify-end mt-4">
              <button className="btn btn-secondary" onClick={() => setForm(null)} title="Close without saving">Cancel</button>
              <button className="btn btn-primary" onClick={save} title={form.id ? 'Save the changes to this supplier' : 'Save this supplier'}><Save size={16} /> {form.id ? 'Update' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}

      {pay && (
        <div className="modal-overlay" onClick={() => setPay(null)}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '480px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.5rem' }}>
              <h3 className="section-title" style={{ margin: 0 }}>{supplierOpeningDue(pay.supplier) > 0.005 ? 'Pay opening balance' : 'Pay on account'} <HelpButton title="Supplier opening balance" doc="purchases#supplier-opening-balance" size={16} /></h3>
              <button type="button" className="icon-btn" onClick={() => setPay(null)} title="Close" aria-label="Close"><X size={18} /></button>
            </div>
            <p className="text-muted" style={{ fontSize: '0.85rem' }}>
              {supplierOpeningOf(pay.supplier) > 0
                ? <>{pay.supplier.name}: opening balance {formatCurrency(supplierOpeningOf(pay.supplier))} as on {showDate(pay.supplier.openingBalanceDate)}, still to pay <strong>{formatCurrency(supplierOpeningDue(pay.supplier))}</strong>. </>
                : <>{pay.supplier.name}: balance <strong>{balanceWords(balances.get(pay.supplier.id) || 0)}</strong>. </>}
              A payment here is on no bill: more than the opening balance is paid on account. To pay one bill, use the ₹ button on it in Purchase bills.
            </p>
            {(pay.supplier.openingPayments || []).length > 0 && (
              <ul style={{ listStyle: 'none', padding: 0, margin: '0 0 0.75rem', fontSize: '0.85rem' }}>
                {pay.supplier.openingPayments.map(x => (
                  <li key={x.id} style={{ display: 'flex', gap: '0.5rem', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span>{showDate(x.date)} · {formatCurrency(x.amount)} · {purchasePaymentModeName(x.mode)}{x.reference ? ` ${x.reference}` : ''}</span>
                    <button className="icon-btn icon-btn-red" onClick={() => removePay(pay.supplier, x)} title="Delete this payment" aria-label="Delete this payment"><Trash2 size={14} /></button>
                  </li>
                ))}
              </ul>
            )}
            {(<>
              <div className="grid gap-4" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
                <div className="form-group">
                  <label className="form-label" htmlFor="sup-pay-amount">Amount</label>
                  <input id="sup-pay-amount" type="number" min="0" step="any" className="form-input" value={pay.amount} onChange={e => setPay(p => ({ ...p, amount: e.target.value }))} title="How much you paid" />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="sup-pay-date">Date</label>
                  <input id="sup-pay-date" type="date" className="form-input" value={pay.date} onChange={e => setPay(p => ({ ...p, date: e.target.value }))} title="The day you paid" />
                </div>
                <div className="form-group">
                  <label className="form-label" htmlFor="sup-pay-mode">Paid by</label>
                  <select id="sup-pay-mode" className="form-input" value={pay.mode} onChange={e => setPay(p => ({ ...p, mode: e.target.value }))} title="A cash payment also shows in the Cash book">
                    {PURCHASE_PAYMENT_MODES.map(([v, label]) => <option key={v} value={v}>{label}</option>)}
                  </select>
                </div>
                <AccountPicker mode={pay.mode} value={pay.accountId} onChange={(v) => setPay(p => ({ ...p, accountId: v }))} id="sup-pay-account" label="From account" />
                <div className="form-group">
                  <label className="form-label" htmlFor="sup-pay-ref">Reference / cheque no.</label>
                  <input id="sup-pay-ref" type="text" className="form-input" maxLength={60} value={pay.reference} onChange={e => setPay(p => ({ ...p, reference: e.target.value }))} title="Optional: UTR, cheque number or a note" />
                </div>
              </div>
              <div className="flex gap-2 justify-end mt-4">
                <button className="btn btn-secondary" onClick={() => setPay(null)} title="Close without saving">Cancel</button>
                <button className="btn btn-primary" onClick={savePay} title="Save this payment to the supplier, on no bill"><Save size={16} /> Save payment</button>
              </div>
            </>)}
          </div>
        </div>
      )}
    </div>
  );
}
