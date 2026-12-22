// v1.10.88 - Settings -> Invoices: the per-type prefixes, your own tax rates
// and round off, moved here from Print & PDF (PrintSettings.jsx) so everything
// about numbering and the amounts on a new invoice is on one tab. They keep
// the same storage as before: the print settings (gst_printSettings:
// customPrefixes, customTaxRates) and the invoice default showRoundOff.
import { useEffect, useRef, useState } from 'react';
import { getInvoiceDisplayOptions, saveInvoiceDisplayOptions } from '../store';
import { INVOICE_TYPES, formatDocNumber, getFinancialYearLabel, ROUND_OFF_MODES } from '../utils';
import { getPrintSettings, savePrintSettings, PRINT_SETTINGS_EVENT } from '../utils/printSettings';
import HelpButton from './HelpButton';
import SettingsFold from './SettingsFold';
import { toast } from './Toast';

// The print settings, read fresh on every draw (Print & PDF saves without
// telling anyone, and its Reset or a loaded template can change these), and
// drawn again when someone saves here. patch() saves one part and tells
// Print & PDF, which reloads, so its next save does not put the old value back.
export function usePrintSettings() {
  const [, redraw] = useState(0);
  useEffect(() => {
    const on = () => redraw((n) => n + 1);
    window.addEventListener(PRINT_SETTINGS_EVENT, on);
    return () => window.removeEventListener(PRINT_SETTINGS_EVENT, on);
  }, []);
  const patch = (part) => {
    savePrintSettings({ ...getPrintSettings(), ...part });
    window.dispatchEvent(new Event(PRINT_SETTINGS_EVENT));
  };
  return [getPrintSettings(), patch];
}

const PREFIX_TYPES = [
  { key: 'tax-invoice',      label: 'Tax Invoice',         def: 'INV'  },
  { key: 'quotation',        label: 'Quotation',           def: 'QUO'  },
  { key: 'proforma',         label: 'Proforma / Estimate', def: 'EST'  },
  { key: 'bill-of-supply',   label: 'Bill of Supply',      def: 'BOS'  },
  { key: 'composition',      label: 'Composition',         def: 'COMP' },
  { key: 'credit-note',      label: 'Credit Note',         def: 'CN'   },
  { key: 'delivery-challan', label: 'Delivery Challan',    def: 'DC'   },
  { key: 'sales-order',      label: 'Sales Order',         def: 'SO'   },
];

// Inside Invoice Number Format (InvoiceNumberSettings.jsx). `draft` is the
// number format on screen; `own` = this business numbers on its own, and then
// these prefixes are not used (store.js seriesOf).
export function TypePrefixes({ draft, own }) {
  const [ps, patch] = usePrintSettings();
  const prefixes = ps.customPrefixes || {};
  const fy = getFinancialYearLabel();
  const sample = (key, override) => formatDocNumber({
    settings: draft.format === 'random' ? { ...draft, format: 'branded', showFinYear: false } : draft,
    typePrefix: override || INVOICE_TYPES[key]?.prefix || 'INV', explicitPrefix: !!override, next: 1, fyLabel: fy,
  });
  const brand = String(draft.brandPrefix || '').trim();
  return (
    <div id="type-prefixes" className="surface-card" style={{ marginTop: '1rem' }}>
      <h4 style={{ margin: '0 0 0.25rem', fontSize: '0.92rem' }}>
        Prefix per document type <HelpButton title="Prefix per document type" doc="settings#type-prefixes" size={16} style={{ marginLeft: 6 }} />
      </h4>
      <p className="save-note">Saves as you type it.</p>
      <p className="field-hint" style={{ marginTop: 0 }}>
        {own
          ? `This business has its own numbering, so these are not used for it: its own prefix${brand ? ` ${brand}` : ''} is used for every document.`
          : `A prefix typed here is used for that document type instead of the ${brand ? `business prefix ${brand}` : 'built-in one'}. Leave a box empty to keep it. Each prefix keeps its own count, so a new one starts from 1.`}
      </p>
      {/* v1.10.90 - folded: 8 boxes most people never fill (open when one is). */}
      <SettingsFold id="type-prefixes" title="Set a prefix per type" hint={`${PREFIX_TYPES.filter(({ key }) => String(prefixes[key] || '').trim()).length} of ${PREFIX_TYPES.length} set`}
        defaultOpen={PREFIX_TYPES.some(({ key }) => String(prefixes[key] || '').trim())}>
      {PREFIX_TYPES.map(({ key, label, def }) => {
        const mine = String(prefixes[key] || '').trim();
        return (
          <div key={key} style={{ display: 'grid', gridTemplateColumns: 'minmax(120px, 1fr) 130px', gap: '0.5rem', alignItems: 'center', marginBottom: 6 }}>
            <span style={{ fontSize: '0.82rem' }}>
              {label}
              {mine && !own && (
                <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                  {sample(key, mine)} instead of {sample(key, '')}
                </span>
              )}
            </span>
            <input type="text" className="form-input" aria-label={`Prefix for ${label}`}
              value={prefixes[key] || ''}
              onChange={(e) => patch({ customPrefixes: { ...prefixes, [key]: e.target.value.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 8) } })}
              placeholder={def} maxLength={8}
              style={{ fontSize: '0.8rem', padding: '0.3rem 0.5rem' }} />
          </div>
        );
      })}
      </SettingsFold>
    </div>
  );
}

export function TaxRatesSetting() {
  const [ps, patch] = usePrintSettings();
  return (
    <div id="section-taxrates" className="glass-panel p-6 mb-6" style={{ order: 3 }}>
      <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem' }}>
        Your own tax rates <HelpButton title="Your own tax rates" doc="settings#tax-rates" size={16} style={{ marginLeft: 6 }} />
      </h3>
      <p className="save-note">Saves as you change it.</p>
      <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 0 0.6rem' }}>
        Built-in rates: 0% · 0.1% · 0.25% · 1.5% · 3% · 5% · 18% · 40%, then 12% and 28% marked “(old)”. 12% went for goods on 22 Sep 2025 and 28% on 1 Feb 2026; they stay for older bills. Add your own (e.g. 7.5%): they show in the rate list on every invoice.
      </p>
      <CustomListEditor values={ps.customTaxRates || []} onChange={(v) => patch({ customTaxRates: v })} placeholder="e.g. 7.5, 6" />
    </div>
  );
}

// v1.10.75 - requested: "auto round-off option". Rounding was only reachable
// from Customise -> Totals inside an open invoice. This is the same switch
// (the invoice default `showRoundOff`), kept where people look for app-wide
// settings. It writes both stores the invoice screen reads, so the next new
// invoice follows it. Saved invoices keep their own choice.
// v1.10.90 (#317) - and how: nearest rupee, always up or always down
// (roundOffMode, the same default the invoice screen reads).
const readLocalOptions = () => { try { return JSON.parse(localStorage.getItem('freegstbill_invoiceOptions') || '{}') || {}; } catch { return {}; } };
const modeOf = (o) => (ROUND_OFF_MODES.some(([k]) => k === o?.roundOffMode) ? o.roundOffMode : 'nearest');
export function RoundOffSetting() {
  const [on, setOn] = useState(() => readLocalOptions().showRoundOff !== false);
  const [mode, setMode] = useState(() => modeOf(readLocalOptions()));
  const touched = useRef(false); // a click before the load answers must win
  useEffect(() => {
    getInvoiceDisplayOptions().then((o) => {
      if (touched.current || !o) return;
      if (typeof o.showRoundOff === 'boolean') setOn(o.showRoundOff);
      setMode(modeOf(o));
    }).catch(() => {});
  }, []);
  const save = async (patch, done) => {
    touched.current = true;
    try {
      localStorage.setItem('freegstbill_invoiceOptions', JSON.stringify({ ...readLocalOptions(), ...patch }));
    } catch { /* storage blocked: the server copy below still applies */ }
    try {
      const server = await getInvoiceDisplayOptions().catch(() => null);
      await saveInvoiceDisplayOptions({ ...(server || {}), ...patch });
      toast(done, 'success');
    } catch { toast('Could not save the round-off setting', 'error'); }
  };
  const change = (value) => {
    setOn(value);
    save({ showRoundOff: value }, value ? 'New invoices will be rounded off' : 'New invoices will not be rounded off');
  };
  const changeMode = (value) => {
    setMode(value);
    save({ roundOffMode: value }, `New invoices will round: ${ROUND_OFF_MODES.find(([k]) => k === value)[1].toLowerCase()}`);
  };
  return (
    <div id="section-roundoff" className="glass-panel p-6 mb-6" style={{ order: 3 }}>
      <h3 className="section-title" style={{ marginTop: 0, marginBottom: '0.25rem' }}>
        Round off <HelpButton title="Round off invoice totals" doc="settings#round-off" size={16} style={{ marginLeft: 6 }} />
      </h3>
      <p className="save-note">Saves as you change it.</p>
      <label style={{ display: 'flex', alignItems: 'flex-start', gap: '0.5rem', cursor: 'pointer', fontSize: '0.82rem' }}>
        <input type="checkbox" checked={on} onChange={(e) => change(e.target.checked)} style={{ marginTop: 2, accentColor: 'var(--primary)' }} />
        <span style={{ flex: 1 }}>
          <span style={{ fontWeight: 600 }}>Round off invoice totals</span>
          <span style={{ display: 'block', fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>
            Rounds the grand total to a whole rupee and prints the difference as a Round-off line. Applies to new invoices; you can still change it per invoice (or type the amount) under Customise invoice → Items & totals.
          </span>
        </span>
      </label>
      {on && (
        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.82rem', marginTop: '0.6rem', marginLeft: '1.5rem' }}>
          <span>Rounding</span>
          <select className="form-input" style={{ width: 'auto', fontSize: '0.82rem' }} value={mode} onChange={(e) => changeMode(e.target.value)}>
            {ROUND_OFF_MODES.map(([k, l]) => <option key={k} value={k}>{l}</option>)}
          </select>
          <span className="text-muted" style={{ fontSize: '0.72rem' }}>100.21 becomes {mode === 'up' ? '101' : '100'}{mode === 'nearest' ? '; 100.50 becomes 101' : ''}</span>
        </label>
      )}
    </div>
  );
}

// Moved with the tax rates from PrintSettings.jsx.
function CustomListEditor({ values, onChange, placeholder }) {
  const [input, setInput] = useState('');
  const add = () => {
    const parsed = input.split(',').map((s) => parseFloat(s.trim())).filter((n) => Number.isFinite(n) && n >= 0 && n <= 100);
    if (parsed.length === 0) return;
    onChange(Array.from(new Set([...(values || []), ...parsed])).sort((a, b) => a - b));
    setInput('');
  };
  return (
    <div>
      <div style={{ display: 'flex', gap: '0.35rem', flexWrap: 'wrap', marginBottom: '0.5rem' }}>
        {(values || []).map((v, i) => (
          <span key={i} style={{ background: 'var(--primary)', color: '#fff', padding: '0.15rem 0.5rem', borderRadius: 12, fontSize: '0.75rem', display: 'inline-flex', alignItems: 'center', gap: 4 }}>
            {v}%
            <button title={`Remove ${v}% from the list`} type="button" onClick={() => onChange(values.filter((_, j) => j !== i))}
              style={{ background: 'transparent', border: 'none', color: '#fff', cursor: 'pointer', padding: 0, fontSize: '0.85rem', lineHeight: 1 }}>×</button>
          </span>
        ))}
      </div>
      <div style={{ display: 'flex', gap: '0.35rem', maxWidth: 420 }}>
        <input type="text" value={input} onChange={(e) => setInput(e.target.value)} aria-label="Tax rates to add"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } }}
          placeholder={placeholder}
          className="form-input" style={{ fontSize: '0.82rem', padding: '0.35rem 0.55rem', flex: 1 }} />
        <button title="Add these rates to the list" type="button" className="btn btn-secondary" style={{ fontSize: '0.78rem' }} onClick={add}>Add</button>
      </div>
      <p className="field-hint">Numbers between 0 and 100, separated by commas.</p>
    </div>
  );
}
