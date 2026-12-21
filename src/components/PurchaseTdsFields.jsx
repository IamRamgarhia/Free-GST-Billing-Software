// v1.10.88 (#180 part 2) - the TDS boxes of a purchase bill, shown once
// "TDS deducted" is ticked. "Payment for" and the supplier's PAN pick the
// section and rate (utils/tdsRules.js); the section, rate and amount can still
// be changed by hand (a lower-deduction certificate, an odd case).
import { useEffect, useRef } from 'react';
import { formatCurrency, tdsSectionsFor, sectionOptionLabel, TDS_SECTIONS_2025, NEW_ACT_FROM } from '../utils';
import { TDS_KINDS, pickTds, payeeTypeOf, panOfForm, validPan, purchaseTdsFor, payeeKey } from '../utils/tdsRules';

const small = { fontSize: '0.75rem', margin: 0 };

export default function PurchaseTdsFields({ form, setForm, taxable, purchases, editingId }) {
  const pan = panOfForm(form);
  const list = tdsSectionsFor(form.date);

  // A new "Payment for", supplier type or PAN picks the section and rate again.
  const choose = (patch) => setForm((prev) => {
    const next = { ...prev, ...patch };
    const pick = pickTds({ kind: next.tdsKind, payeeType: next.tdsPayee, pan: panOfForm(next), date: next.date });
    return pick ? { ...next, tdsSection: pick.section, tdsRate: pick.rate, tdsAmountManual: '' } : next;
  });

  // A new bill from a supplier paid before starts with the same "Payment for".
  useEffect(() => {
    if (form.tdsKind || editingId) return;
    const key = payeeKey({ pan, gstin: form.supplierGstin, name: form.supplierName });
    if (!key) return;
    const last = (purchases || [])
      .filter((p) => p.tdsKind && payeeKey({ pan: p.supplierPan, gstin: p.supplierGstin, name: p.supplierName }) === key)
      .sort((a, b) => String(b.date || '').localeCompare(String(a.date || '')))[0];
    if (last) choose({ tdsKind: last.tdsKind, ...(last.tdsPayee ? { tdsPayee: last.tdsPayee } : {}) });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // A GSTIN typed or changed after "Payment for" brings a PAN: pick again.
  const seenPan = useRef(pan);
  useEffect(() => {
    if (pan === seenPan.current) return;
    seenPan.current = pan;
    if (form.tdsKind) choose({});
  }, [pan]); // eslint-disable-line react-hooks/exhaustive-deps

  const tds = purchaseTdsFor(form, taxable, purchases, editingId);
  const row = TDS_SECTIONS_2025.find((s) => s.code === form.tdsSection);
  const noPan = form.tdsKind && form.tdsKind !== 'non-resident' && !validPan(pan);
  const oldAct = form.tdsKind && String(form.date || '') < NEW_ACT_FROM;

  return (
    <div style={{ display: 'grid', gap: '0.45rem', marginTop: '0.4rem' }}>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.5rem' }}>
        <select className="form-input" aria-label="Payment for" title="What you pay this supplier for: it picks the TDS section and rate"
          value={form.tdsKind || ''} onChange={(e) => choose({ tdsKind: e.target.value })}>
          <option value="">Payment for: choose…</option>
          {TDS_KINDS.map((k) => <option key={k.kind} value={k.kind}>{k.label}</option>)}
        </select>
        {form.tdsKind === 'contractor' && (
          <select className="form-input" aria-label="Supplier is" title="Contractors: 1% for an individual or HUF, 2% for anyone else"
            value={form.tdsPayee || payeeTypeOf(pan) || 'other'} onChange={(e) => choose({ tdsPayee: e.target.value })}>
            <option value="ind">Supplier is an individual or HUF</option>
            <option value="other">Supplier is a company, firm or other</option>
          </select>
        )}
        <input type="text" className="form-input" aria-label="Supplier's PAN" title="The supplier's PAN. Read from the GSTIN when there is one"
          maxLength={10} value={form.supplierPan || ''} placeholder={pan ? `PAN ${pan} (from GSTIN)` : "Supplier's PAN"}
          onChange={(e) => choose({ supplierPan: e.target.value.toUpperCase().trim() })} />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))', gap: '0.5rem' }}>
        <select className="form-input" aria-label="TDS section" title="The section the TDS is under; change it if the suggestion does not fit" value={form.tdsSection}
          onChange={(e) => {
            const code = e.target.value;
            const sec = list.find((x) => x.code === code);
            setForm((prev) => ({ ...prev, tdsSection: code, tdsRate: code === 'custom' ? prev.tdsRate : (sec?.rate ?? prev.tdsRate), tdsAmountManual: '' }));
          }}>
          {form.tdsSection && !list.some((x) => x.code === form.tdsSection) && (
            <option value={form.tdsSection} disabled>{sectionOptionLabel(form.tdsSection)}</option>
          )}
          {list.map((x) => <option key={x.code} value={x.code}>{x.label}</option>)}
        </select>
        <input type="number" step="any" min="0" max="100" className="form-input" aria-label="TDS rate %" placeholder="Rate %" title="TDS rate in %. Change it for a lower-deduction certificate"
          value={form.tdsRate} onChange={(e) => setForm((prev) => ({ ...prev, tdsRate: e.target.value, tdsAmountManual: '' }))} />
        <input type="number" step="any" min="0" className="form-input" aria-label="TDS amount" title="Leave empty to use the worked-out amount, or type an exact figure"
          placeholder={`Amount (${formatCurrency(tds.manual ? 0 : tds.amount)})`}
          value={form.tdsAmountManual} onChange={(e) => setForm((prev) => ({ ...prev, tdsAmountManual: e.target.value }))} />
      </div>
      {row && <p className="text-muted" style={small}>Income-tax Act, 2025: section {row.short} (was {String(row.old || '').replace(/-(co|tech|pm)$/, '')} in the 1961 Act).</p>}
      {noPan && (
        <p className="notice notice-warn" style={{ ...small, display: 'block' }}>
          No valid PAN for this supplier, so TDS is at the higher rate of {Number(form.tdsRate) || 0}% (section 397(2) of the 2025 Act, old 206AA). Type their PAN above when they give it.
        </p>
      )}
      {tds.note && <p className="notice notice-info" style={{ ...small, display: 'block' }}>{tds.note}</p>}
      {oldAct && <p className="text-muted" style={small}>This bill is dated before 1 April 2026, so it uses the 1961 Act's sections and the yearly limits are not checked.</p>}
    </div>
  );
}
