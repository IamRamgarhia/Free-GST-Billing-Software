import { useState, useEffect } from 'react';
import { RefreshCw, Plus, Edit3, Trash2, Play, Pause, X, Save, PlayCircle, Printer, MessageCircle } from 'lucide-react';
import { getAllRecurring, saveRecurring, deleteRecurring, getAllClients, getProfile, generateRecurringNow, getAllBills } from '../store';
// v1.10.88 - Generate all due, then Print or WhatsApp each one made.
import { invoiceShareMessage, sendPdfOnWhatsApp } from '../utils/share';
import { billPdfBlob, billPdfName } from '../utils/billPdf';
import { keepPdfCopy } from './PdfCopies';
import { formatCurrency, INVOICE_TYPES, belongsToProfile, isUnassignedToBusiness, templateTotals, localToday, toLocalIsoDate, parseLocalDate } from '../utils';
import UnassignedBanner from './UnassignedBanner';
import { toast } from './Toast';
import { confirmAction } from './ConfirmModal';
import HelpButton from './HelpButton';
import PageHeader from './PageHeader';

const FREQUENCIES = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'monthly', label: 'Monthly' },
  { value: 'quarterly', label: 'Quarterly' },
  { value: 'yearly', label: 'Yearly' },
];

const emptyForm = {
  clientName: '', clientState: '', clientGstin: '', clientAddress: '',
  frequency: 'monthly', invoiceType: 'tax-invoice',
  items: [{ name: '', hsn: '', quantity: 1, rate: '', taxPercent: 18, discount: 0 }],
  notes: '', nextDate: '', active: true,
  interval: 1, endMode: 'never', endDate: '', maxOccurrences: '',
};

const UNIT_PLURAL = { weekly: 'weeks', monthly: 'months', quarterly: 'quarters', yearly: 'years' };
const frequencyLabel = (tpl) => {
  const n = Math.max(1, parseInt(tpl.interval, 10) || 1);
  if (n === 1) return FREQUENCIES.find(f => f.value === tpl.frequency)?.label || 'Monthly';
  return `Every ${n} ${UNIT_PLURAL[tpl.frequency] || 'months'}`;
};

export default function RecurringInvoices() {
  const [templates, setTemplates] = useState([]);
  // v1.10.65 (#58 item 3) — the business these templates belong to.
  const [ownerProfile, setOwnerProfile] = useState(null);
  const [clients, setClients] = useState([]);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  // The whole template being edited. Saving replaces the record on the
  // server, so anything this form does not show (invoice options, terms,
  // tax-inclusive, business, client country, SEZ, occurrence count...) must
  // be carried over from here, or an edit silently wipes it.
  const [editingTpl, setEditingTpl] = useState(null);
  const [form, setForm] = useState({ ...emptyForm });


  // v1.10.65 (#58 item 3) — assign records saved before businesses were kept
  // separate. Never automatic: only the user knows which business an old
  // record belonged to, so guessing would file it into the wrong books.
  const unassignedTemplates = templates.filter(isUnassignedToBusiness);
  const assignUnassignedTemplates = async () => {
    await Promise.all(unassignedTemplates.map(r => saveRecurring({
      ...r,
      ownerGstin: ownerProfile?.gstin || '',
      ownerName: ownerProfile?.businessName || '',
    })));
    load();
  };

  const load = async () => {
    try {
      const [recs, cls, prof] = await Promise.all([
        getAllRecurring(), getAllClients(), getProfile().catch(() => null),
      ]);
      setOwnerProfile(prof);
      // v1.10.65 (#58 item 3) — show only this business's records. Anything
      // saved before businesses were separated has no owner recorded and is
      // always shown, so nothing disappears from an existing ledger.
      setTemplates((recs || []).filter(r => belongsToProfile(r, prof)));
      setClients(cls);
    } catch {
      toast('Failed to load data', 'error');
    }
  };

  useEffect(() => { load(); }, []);

  const openAdd = () => {
    // The 1st of next month, as a local date. (setMonth on the 31st skipped a
    // month, and toISOString() gave the last day of THIS month in India.)
    const now = new Date();
    const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
    setForm({ ...emptyForm, nextDate: toLocalIsoDate(nextMonth) });
    setEditingId(null);
    setShowForm(true);
  };

  const openEdit = (tpl) => {
    setForm({
      clientName: tpl.clientName || '',
      clientState: tpl.clientState || '',
      clientGstin: tpl.clientGstin || '',
      clientAddress: tpl.clientAddress || '',
      frequency: tpl.frequency || 'monthly',
      invoiceType: tpl.invoiceType || 'tax-invoice',
      // Migrate v1.6.7-and-earlier templates that used `description` — the
       // server-side auto-fire reads `name`, so a template with description
       // fired blank rows. Normalize on load.
      items: (tpl.items && tpl.items.length > 0)
        ? tpl.items.map(i => ({ ...i, name: i.name || i.description || '' }))
        : [{ name: '', hsn: '', quantity: 1, rate: '', taxPercent: 18, discount: 0 }],
      notes: tpl.notes || '',
      nextDate: tpl.nextDate || '',
      active: tpl.active !== false,
      interval: tpl.interval || 1,
      endMode: tpl.endMode || 'never',
      endDate: tpl.endDate || '',
      maxOccurrences: tpl.maxOccurrences || '',
    });
    setEditingTpl(tpl);
    setEditingId(tpl.id);
    setShowForm(true);
  };

  const closeForm = () => { setShowForm(false); setEditingId(null); setEditingTpl(null); setClientExtras(null); };

  const updateField = (field, value) => setForm(prev => ({ ...prev, [field]: value }));

  const updateItem = (idx, field, value) => {
    setForm(prev => {
      const items = [...prev.items];
      items[idx] = { ...items[idx], [field]: value };
      return { ...prev, items };
    });
  };

  const addItem = () => {
    setForm(prev => ({
      ...prev,
      items: [...prev.items, { name: '', hsn: '', quantity: 1, rate: '', taxPercent: 18, discount: 0 }],
    }));
  };

  const removeItem = (idx) => {
    if (form.items.length <= 1) return;
    setForm(prev => ({ ...prev, items: prev.items.filter((_, i) => i !== idx) }));
  };

  // The client's other details are kept too: country and SEZ decide IGST vs
  // CGST + SGST on the generated invoices, and the rest prints on them. Only
  // name, state, GSTIN and address were taken, so a client abroad or in an
  // SEZ was billed as an ordinary local sale.
  const [clientExtras, setClientExtras] = useState(null);
  const selectClient = (cli) => {
    setForm(prev => ({
      ...prev,
      clientName: cli.name || '',
      clientState: cli.state || '',
      clientGstin: cli.gstin || '',
      clientAddress: cli.address || '',
    }));
    setClientExtras({
      clientCountry: cli.country || '', clientCity: cli.city || '', clientPin: cli.pin || '',
      clientEmail: cli.email || '', clientPhone: cli.phone || '', isSEZ: !!cli.isSEZ,
    });
  };

  const handleSave = async () => {
    if (!form.clientName.trim()) { toast('Client name required', 'warning'); return; }
    if (!form.items.some(i => i.name && i.rate)) { toast('Add at least one item with description and rate', 'warning'); return; }
    try {
      await saveRecurring({
        ...(editingId && editingTpl ? editingTpl : {}),
        ...(editingId ? { id: editingId } : {}),
        ...form,
        ...(clientExtras || {}),
        // A new next date restarts the schedule's day of month (see the
        // server's advanceDate).
        ...(editingTpl && editingTpl.nextDate !== form.nextDate ? { anchorDay: null } : {}),
        interval: Math.min(12, Math.max(1, parseInt(form.interval, 10) || 1)),
        endDate: form.endMode === 'onDate' ? form.endDate : '',
        maxOccurrences: form.endMode === 'afterN' ? (parseInt(form.maxOccurrences, 10) || null) : null,
        items: form.items.filter(i => i.name),
        // v1.10.65 (#58 item 3) — which business this template bills for.
        ownerGstin: ownerProfile?.gstin || '',
        ownerName: ownerProfile?.businessName || '',
      });
      toast(editingId ? 'Template updated' : 'Recurring invoice created', 'success');
      closeForm();
      load();
    } catch {
      toast('Failed to save', 'error');
    }
  };

  const handleDelete = async (id) => {
    if (await confirmAction({
      title: 'Delete this recurring invoice?',
      message: 'The template will stop generating new invoices. Existing generated invoices stay in your dashboard untouched.',
      confirmLabel: 'Delete template',
      tone: 'danger',
    })) {
      try { await deleteRecurring(id); toast('Deleted', 'success'); load(); }
      catch { toast('Failed to delete', 'error'); }
    }
  };

  const toggleActive = async (tpl) => {
    const on = tpl.active !== false; // no flag = active, as the list shows it
    await saveRecurring({ ...tpl, active: !on });
    toast(on ? 'Paused' : 'Activated', 'info');
    load();
  };

  const generateNow = async (tpl) => {
    try {
      const { invoiceNumber } = await generateRecurringNow(tpl.id);
      toast(`Invoice ${invoiceNumber} generated for ${tpl.clientName}`, 'success');
      load();
    } catch (err) {
      toast('Failed to generate: ' + (err?.message || 'please try again'), 'error');
    }
  };

  // v1.10.88 - every due template in one go, each the same way as its own
  // Generate button. Then the invoices made, to print or send: one in the
  // message, more in a small window.
  const [made, setMade] = useState(null); // null, or [{ invoiceNumber, clientName }]
  const [generating, setGenerating] = useState(false);
  const generateAllDue = async () => {
    const due = getDueTemplates();
    if (!due.length || generating) return;
    setGenerating(true);
    const ok = [];
    let failed = 0, firstError = '';
    for (const tpl of due) {
      try {
        const { invoiceNumber } = await generateRecurringNow(tpl.id);
        ok.push({ invoiceNumber, clientName: tpl.clientName });
      } catch (err) {
        failed += 1;
        firstError = firstError || err?.message || '';
      }
    }
    setGenerating(false);
    load();
    if (failed) toast(`${failed} could not be made${firstError ? `: ${firstError}` : ''}`, 'error', 10000);
    if (ok.length === 1) {
      const [one] = ok;
      toast(`Invoice ${one.invoiceNumber} generated for ${one.clientName}`, 'success', 8000, [
        { label: 'Print', onClick: () => printMade(one) },
        { label: 'WhatsApp', onClick: () => whatsAppMade(one) },
      ]);
    } else if (ok.length > 1) {
      setMade(ok);
    }
  };
  // The invoice as saved (its id is its number).
  const madeBill = async (m) => {
    const bill = (await getAllBills()).find(b => b.id === m.invoiceNumber || b.invoiceNumber === m.invoiceNumber);
    if (!bill) throw new Error(`Invoice ${m.invoiceNumber} was not found`);
    return bill;
  };
  // The PDF opens in a new tab to print (opened at the click: a tab opened
  // after the PDF is made is blocked as a pop-up), so this list stays open.
  const printMade = async (m) => {
    const w = window.open('', '_blank');
    if (!w) { toast('Allow pop-ups for this page to print the invoice', 'error'); return; }
    w.document.write('<p style="font:14px sans-serif">Making the PDF…</p>');
    try {
      const bill = await madeBill(m);
      const blob = await billPdfBlob(bill);
      keepPdfCopy(blob, bill, { ask: false });
      const url = URL.createObjectURL(blob);
      w.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (err) {
      w.close();
      toast(err?.message || 'Could not make the PDF', 'error');
    }
  };
  const whatsAppMade = (m) => {
    const saved = clients.find(c => String(c.name || '').trim().toLowerCase() === String(m.clientName || '').trim().toLowerCase());
    sendPdfOnWhatsApp({
      phone: saved?.phone || '', toast,
      prepare: async () => {
        const bill = await madeBill(m);
        const blob = await billPdfBlob(bill);
        keepPdfCopy(blob, bill); // v1.10.90 - a copy in Saved Invoices, if Invoice PDFs says so
        return { blob, fileName: billPdfName(bill), message: invoiceShareMessage(bill, ownerProfile) };
      },
    });
  };

  const getDueTemplates = () => {
    const today = localToday();
    return templates.filter(t => t.active !== false && t.nextDate && t.nextDate <= today);
  };

  const dueTemplates = getDueTemplates();

  return (
    <div className="dashboard-container">
      <PageHeader
        title="Recurring Invoices"
        help={{ title: 'Recurring invoices — how to use', doc: 'recurring' }}
        subtitle="Auto-generate invoices for retainer clients"
        primary={<button title="Make a new recurring invoice template" className="btn btn-primary" onClick={openAdd}><Plus size={18} /> New Template</button>}
      />

      {/* Due Now Alert */}
      <UnassignedBanner
        count={unassignedTemplates.length}
        businessName={ownerProfile?.businessName}
        noun="recurring template"
        onAssign={assignUnassignedTemplates}
      />

      {dueTemplates.length > 0 && (
        <div className="glass-panel p-4 mb-6" style={{ borderLeft: '4px solid #f59e0b', background: 'var(--warn-bg)', color: 'var(--warn-text)' }}>
          <h4 style={{ marginBottom: '0.5rem', color: 'var(--warn-text)' }}>{dueTemplates.length} invoice{dueTemplates.length > 1 ? 's' : ''} due for generation<HelpButton title="Invoices due for generation" doc="recurring#due-banner" size={16} /></h4>
          <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
            {dueTemplates.length > 1 && (
              <button type="button" className="btn btn-primary" style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem' }} disabled={generating}
                onClick={generateAllDue} title="Make every due invoice now, one after the other">
                <PlayCircle size={14} /> {generating ? 'Generating…' : `Generate all due (${dueTemplates.length})`}
              </button>
            )}
            {dueTemplates.map(tpl => (
              <button title={`Make the due invoice for ${tpl.clientName} now`} key={tpl.id} className="btn btn-primary" style={{ fontSize: '0.8rem', padding: '0.4rem 0.75rem' }}
                onClick={() => generateNow(tpl)}>
                <Play size={14} /> {tpl.clientName} — {FREQUENCIES.find(f => f.value === tpl.frequency)?.label}
              </button>
            ))}
          </div>
        </div>
      )}

      {made && <MadeList made={made} onClose={() => setMade(null)} onPrint={printMade} onWhatsApp={whatsAppMade} />}

      {/* Add/Edit Modal */}
      {showForm && (
        <div className="modal-overlay" onClick={closeForm}>
          <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '680px', maxHeight: 'calc(90vh / var(--ui-zoom, 1))' }}>
            <h3 className="section-title">
              {editingId ? 'Edit Template' : 'New Recurring Invoice'}
              <HelpButton title={editingId ? 'Edit Template' : 'New Recurring Invoice'} doc={editingId ? 'recurring#edit-template' : 'recurring#template-form'} size={16} />
            </h3>

            {/* Client picker */}
            {!editingId && clients.length > 0 && !form.clientName && (
              <div style={{ marginBottom: '1rem' }}>
                <label className="form-label">Quick Select Client<HelpButton title="Quick Select Client" doc="recurring#quick-select-client" size={14} /></label>
                <div className="client-picker">
                  {clients.map(cli => (
                    <button title={`Use ${cli.name} for this template`} key={cli.id} className="client-picker-item" onClick={() => selectClient(cli)}>
                      <strong>{cli.name}</strong>
                      <span>{cli.state}{cli.gstin ? ` | ${cli.gstin}` : ''}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-4">
              <div className="form-group">
                <label className="form-label">Client Name *</label>
                <input type="text" className="form-input" value={form.clientName} onChange={e => updateField('clientName', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Client GSTIN</label>
                <input type="text" className="form-input" value={form.clientGstin} onChange={e => updateField('clientGstin', e.target.value)} maxLength={15} />
              </div>
              <div className="form-group">
                <label className="form-label">Frequency</label>
                <select className="form-input" value={form.frequency} onChange={e => updateField('frequency', e.target.value)}>
                  {FREQUENCIES.map(f => <option key={f.value} value={f.value}>{f.label}</option>)}
                </select>
              </div>
              <div className="form-group">
                <label className="form-label">Every</label>
                <input type="number" min="1" max="12" className="form-input" value={form.interval}
                  onChange={e => updateField('interval', e.target.value)}
                  title="1 = every period. Monthly with 3 = every three months." />
              </div>
              <div className="form-group">
                <label className="form-label">Next Due Date</label>
                <input type="date" className="form-input" value={form.nextDate} onChange={e => updateField('nextDate', e.target.value)} />
              </div>
              <div className="form-group">
                <label className="form-label">Stop</label>
                <select className="form-input" value={form.endMode} onChange={e => updateField('endMode', e.target.value)}>
                  <option value="never">Never (until I stop it)</option>
                  <option value="onDate">On a specific date</option>
                  <option value="afterN">After N invoices</option>
                </select>
              </div>
              {form.endMode === 'onDate' && (
                <div className="form-group">
                  <label className="form-label">Stop after this date</label>
                  <input type="date" className="form-input" value={form.endDate} onChange={e => updateField('endDate', e.target.value)} />
                </div>
              )}
              {form.endMode === 'afterN' && (
                <div className="form-group">
                  <label className="form-label">Number of invoices</label>
                  <input type="number" min="1" className="form-input" value={form.maxOccurrences} placeholder="e.g. 12"
                    onChange={e => updateField('maxOccurrences', e.target.value)} />
                </div>
              )}
              <div className="form-group">
                <label className="form-label">Invoice Type</label>
                <select className="form-input" value={form.invoiceType} onChange={e => updateField('invoiceType', e.target.value)}>
                  {Object.entries(INVOICE_TYPES).filter(([k]) => k !== 'sales-order').map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
                </select>
              </div>
            </div>

            {/* Line Items */}
            <h4 style={{ marginTop: '1rem', marginBottom: '0.5rem', fontSize: '0.85rem', fontWeight: 600 }}>Line Items<HelpButton title="Line Items" doc="recurring#line-items" size={14} /></h4>
            {form.items.map((item, idx) => (
              <div key={idx} className="line-item-row" style={{ alignItems: 'flex-end' }}>
                <div className="line-item-field" style={{ flex: 2 }}>
                  <label className="form-label">Description</label>
                  <input type="text" className="form-input" value={item.name} onChange={e => updateItem(idx, 'name', e.target.value)} />
                </div>
                <div className="line-item-field" style={{ width: 80 }}>
                  <label className="form-label">Qty</label>
                  <input type="number" className="form-input" value={item.quantity} onChange={e => updateItem(idx, 'quantity', e.target.value)} min="1" />
                </div>
                <div className="line-item-field" style={{ width: 100 }}>
                  <label className="form-label">Rate</label>
                  <input type="number" className="form-input" value={item.rate} onChange={e => updateItem(idx, 'rate', e.target.value)} min="0" />
                </div>
                <div className="line-item-field" style={{ width: 70 }}>
                  <label className="form-label">GST%</label>
                  <input type="number" className="form-input" value={item.taxPercent} onChange={e => updateItem(idx, 'taxPercent', e.target.value)} min="0" />
                </div>
                <div className="line-item-delete">
                  {form.items.length > 1 && (
                    <button className="icon-btn icon-btn-red" onClick={() => removeItem(idx)} title="Remove item" aria-label="Remove item"><X size={14} /></button>
                  )}
                </div>
              </div>
            ))}
            <button title="Add another item line to this template" className="btn btn-secondary" onClick={addItem} style={{ fontSize: '0.8rem', marginBottom: '1rem' }}>
              <Plus size={14} /> Add Item
            </button>

            <div className="flex gap-2 justify-end mt-4">
              <button title="Close without saving the template" className="btn btn-secondary" onClick={closeForm}>Cancel</button>
              <button title={editingId ? 'Save the changes to this template' : 'Save this recurring template'} className="btn btn-primary" onClick={handleSave}><Save size={16} /> {editingId ? 'Update' : 'Save'}</button>
            </div>
          </div>
        </div>
      )}

      {/* Templates List */}
      <div className="glass-panel">
        <div className="table-header"><h3>Recurring Templates<HelpButton title="Recurring Templates" doc="recurring#list" size={16} /></h3></div>
        {templates.length === 0 ? (
          <div className="empty-state">
            <RefreshCw size={48} />
            <p>No recurring invoices set up yet.</p>
            <button title="Make your first recurring invoice template" className="btn btn-primary" onClick={openAdd}><Plus size={18} /> Create Template</button>
          </div>
        ) : (
          <div className="table-scroll">
            <table className="data-table" style={{ minWidth: '700px' }}>
              <thead>
                <tr>
                  <th>Client</th>
                  <th>Frequency</th>
                  <th>Type</th>
                  <th style={{ textAlign: 'right' }}>Amount</th>
                  <th>Next Due</th>
                  <th>Status</th>
                  <th className="col-center">Actions</th>
                </tr>
              </thead>
              <tbody>
                {templates.map(tpl => {
                  // The same calculation the server makes the invoice with.
                  const total = templateTotals(tpl, ownerProfile).total;
                  const isDue = tpl.active !== false && tpl.nextDate && tpl.nextDate <= localToday();
                  return (
                    <tr key={tpl.id} className={isDue ? 'row-warning' : ''}>
                      <td className="font-medium">{tpl.clientName}</td>
                      <td><span className="type-badge">{frequencyLabel(tpl)}</span></td>
                      <td className="text-muted">{INVOICE_TYPES[tpl.invoiceType || 'tax-invoice']?.label}</td>
                      <td style={{ textAlign: 'right' }} className="font-bold">{formatCurrency(total, tpl.invoiceOptions?.currency || 'INR')}</td>
                      <td className={isDue ? 'font-bold' : 'text-muted'} style={isDue ? { color: '#d97706' } : {}}>
                        {tpl.nextDate ? parseLocalDate(tpl.nextDate).toLocaleDateString('en-IN') : '-'}
                      </td>
                      <td>
                        <span className="status-badge" style={{
                          background: tpl.active !== false ? '#ecfdf5' : '#f3f4f6',
                          color: tpl.active !== false ? '#059669' : '#6b7280',
                        }}>
                          {tpl.active !== false ? 'Active' : 'Paused'}
                        </span>
                      </td>
                      <td>
                        <div className="table-actions">
                          <button className="icon-btn icon-btn-green" onClick={() => generateNow(tpl)} title="Generate Now"><Play size={15} /></button>
                          <button className="icon-btn icon-btn-blue" onClick={() => toggleActive(tpl)} title={tpl.active !== false ? 'Pause' : 'Activate'}>
                            {tpl.active !== false ? <Pause size={15} /> : <Play size={15} />}
                          </button>
                          <button className="icon-btn icon-btn-blue" onClick={() => openEdit(tpl)} title="Edit"><Edit3 size={15} /></button>
                          <button className="icon-btn icon-btn-red" onClick={() => handleDelete(tpl.id)} title="Delete"><Trash2 size={15} /></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}

// v1.10.88 - the invoices "Generate all due" made, each with Print and
// WhatsApp. Esc or a click outside closes it (App's Esc clicks the overlay).
function MadeList({ made, onClose, onPrint, onWhatsApp }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal-content" role="dialog" aria-modal="true" aria-labelledby="recurring-made-title"
        onClick={e => e.stopPropagation()} style={{ maxWidth: '520px' }}>
        <h3 className="section-title" id="recurring-made-title">{made.length} invoices generated</h3>
        <table className="data-table">
          <tbody>
            {made.map(m => (
              <tr key={m.invoiceNumber}>
                <td><span className="invoice-badge">{m.invoiceNumber}</span></td>
                <td className="font-medium">{m.clientName}</td>
                <td>
                  <div className="table-actions">
                    <button type="button" className="icon-btn icon-btn-blue" onClick={() => onPrint(m)} title={`Print ${m.invoiceNumber} (opens its PDF in a new tab)`} aria-label={`Print ${m.invoiceNumber}`}><Printer size={15} /></button>
                    <button type="button" className="icon-btn icon-btn-green" onClick={() => onWhatsApp(m)} title={`Send ${m.invoiceNumber} on WhatsApp`} aria-label={`Send ${m.invoiceNumber} on WhatsApp`}><MessageCircle size={15} /></button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="flex gap-2 justify-end mt-4">
          <button type="button" className="btn btn-secondary" onClick={onClose} title="Close this list">Close</button>
        </div>
      </div>
    </div>
  );
}
