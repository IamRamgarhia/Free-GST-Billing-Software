import { useState, useEffect } from 'react';
import { X } from 'lucide-react';
import { getCountryConfig, getStatesForCountry, validateTaxId, detectCountryFromBrowser, getCountriesForRegion, PAPER_SIZES, decodeGstin, COUNTRIES, localToday, isModuleEnabled } from '../utils';
import { fyStartDate, openingFields } from '../utils/clientLedger';
import { getRegionMode, activePriceLevels, getEnabledModules } from '../store';
import { PriceLevelSelect } from './PriceLevelFields';
import HelpButton from './HelpButton';
import ComboInput from './ComboInput';
import { groupOptions } from '../utils/clientGroups';
import { agentFieldsOf } from '../utils/agents';
// v1.10.90 - Your fields for clients (Settings -> Your fields).
import CustomFieldInputs from './CustomFieldInputs';
import { useFieldDefs } from './useFieldDefs';
import { fieldsFor, firstProblem } from '../utils/customFields';
import { mergeValues } from '../utils/lineFields';
import { liveBusiness } from '../utils/bizKeys';
import { toast } from './Toast';
import { currentStaff } from '../utils/appLock';
import { can } from '../utils/staffAccess';

// v1.10.88 - how many of the less-used fields (under "Advanced options") are set.
const advancedCount = (f) => [f.isSEZ, f.isDeemedExport, Number(f.creditLimit) > 0, Number(f.creditDays) > 0, f.priceLevel, f.agentName,
  Number(f.openingBalance) > 0, f.pan, f.drugLicence, String(f.group || '').trim(), f.preferredPaperSize, f.preferredCurrency, f.autoPrint].filter(Boolean).length;

// v1.10.86 (#214) - businessKey: the business an opening balance typed here is with.
// (#300) - clients: the saved clients, so the Group box can offer the groups
// already used (as the product form offers brands).
export default function ClientModal({ show, onClose, onSave, client, isEditing, defaultCountry, businessKey = '', clients = [] }) {
  // Country defaults: explicit prop (active business profile) → browser locale → 'India'.
  const fallbackCountry = defaultCountry || detectCountryFromBrowser();
  const emptyForm = {
    name: '', address: '', city: '', pin: '', state: '', gstin: '', email: '', phone: '', pan: '', drugLicence: '',
    // (#300) - optional: the group this client belongs to (a brand
    // dealership, Dealer / Retail...), for filtering lists and reports.
    group: '',
    country: fallbackCountry, isSEZ: false, isDeemedExport: false,
    // v1.9.1 — per-client print preferences. When set, they auto-populate
    // invoiceOptions when the user creates a new invoice for this client.
    // Left blank = use app-wide defaults.
    preferredPaperSize: '',   // '' | 'a4' | 'a5' | 'thermal80' | ...
    preferredCurrency: '',    // '' | 'INR' | 'USD' | ...
    autoPrint: false,          // per-client auto-print override
    // v1.10.85 - optional: a warning on New Invoice above this outstanding,
    // and the price level (Settings -> Features -> Price levels).
    creditLimit: '',
    priceLevel: '',
    // v1.10.88 - optional: a new invoice for them is due this many days after its date.
    creditDays: '',
    // v1.10.86 (#214) - optional: what they owed you (or paid in advance)
    // when you started; as on 1 April of this financial year unless changed.
    openingBalance: '',
    openingBalanceDate: fyStartDate(localToday()),
    openingBalanceType: 'receivable',
    openingBalanceBusiness: '',
    // v1.10.90 (#265) - optional agent / executive (Settings -> Features -> Agents and commission).
    agentName: '', agentPhone: '', agentCommission: '',
    custom: {}, // v1.10.90 - Your fields: { [fieldId]: value }
  };
  const [form, setForm] = useState({ ...emptyForm });
  // v1.10.90 (#288) - the opening balance and credit limit are the Clients' balances tick (the server checks it too).
  const lockMoney = !can(currentStaff(), 'balances');
  const [taxIdWarning, setTaxIdWarning] = useState('');
  // v1.10.88 - closed for a new client; open when editing one that has any of them set.
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const fieldDefs = fieldsFor(useFieldDefs(), 'client', { businessKey: businessKey || liveBusiness() });

  useEffect(() => {
    if (show && client) {
      setForm({
        name: client.name || '', address: client.address || '', city: client.city || '',
        pin: client.pin || '', state: client.state || '', gstin: client.gstin || '',
        email: client.email || '', phone: client.phone || '', country: client.country || fallbackCountry,
        group: client.group || '',
        pan: client.pan || '', drugLicence: client.drugLicence || '',
        isSEZ: !!client.isSEZ,
        isDeemedExport: !!client.isDeemedExport,
        preferredPaperSize: client.preferredPaperSize || '',
        preferredCurrency: client.preferredCurrency || '',
        autoPrint: !!client.autoPrint,
        creditLimit: client.creditLimit || '',
        creditDays: client.creditDays || '',
        priceLevel: client.priceLevel || '',
        openingBalance: client.openingBalance || '',
        openingBalanceDate: client.openingBalanceDate || fyStartDate(localToday()),
        openingBalanceType: client.openingBalanceType === 'advance' ? 'advance' : 'receivable',
        openingBalanceBusiness: client.openingBalanceBusiness || '',
        ...agentFieldsOf(client),
        custom: client.custom || {},
      });
      setAdvancedOpen(advancedCount(client) > 0);
    } else if (show) {
      setForm({ ...emptyForm });
      setAdvancedOpen(false);
    }
    setTaxIdWarning('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [show, client]);

  if (!show) return null;

  const cc = getCountryConfig(form.country);
  const stateOptions = getStatesForCountry(form.country);
  // v1.10.83 - a client in another country than the business.
  const abroad = !!form.country && form.country !== (defaultCountry || 'India');
  const currencyCodes = [...new Set(COUNTRIES.map(c => c.currency))];

  // v1.10.68 (#68, idea from @deppen12) — a GSTIN already says which state the
  // client is registered in and carries a checksum, so fill the state in and
  // catch a typo here, offline. The state drives place of supply, so a wrong
  // one silently swaps CGST + SGST for IGST on every invoice to this client.
  const handleTaxIdBlur = () => {
    const result = validateTaxId(form.country, form.gstin);
    setTaxIdWarning(result.ok ? '' : result.message);
    if (form.country !== 'India') return;
    const decoded = decodeGstin(form.gstin);
    if (!decoded) return;
    if (!decoded.checksumOk) {
      setTaxIdWarning('This GSTIN fails its own checksum — check for a typo.');
      return;
    }
    if (!decoded.state) return;
    if (!form.state?.trim()) {
      setForm(prev => ({ ...prev, state: decoded.state }));
    } else if (form.state.trim().toLowerCase() !== decoded.state.toLowerCase()) {
      setTaxIdWarning(`This GSTIN is registered in ${decoded.state}, but the state says ${form.state}.`);
    }
  };

  const handleSave = () => {
    if (!form.name.trim()) return;
    const fieldProblem = firstProblem(fieldDefs, form.custom);
    if (fieldProblem) { toast(fieldProblem, 'warning'); return; }
    const limit = Number(form.creditLimit);
    const days = Math.floor(Number(form.creditDays));
    onSave({ ...form, ...agentFieldsOf(form), group: form.group.trim().replace(/\s+/g, ' '), creditLimit: Number.isFinite(limit) && limit > 0 ? Math.round(limit * 100) / 100 : '',
      creditDays: days > 0 ? Math.min(days, 365) : '', ...openingFields(form, businessKey, localToday()), custom: mergeValues(fieldDefs, form.custom) });
  };
  const levels = activePriceLevels();

  return (
    <div className="modal-overlay">
      <div className="modal-content" style={{ maxWidth: '520px' }}>
        <div className="flex justify-between items-center mb-4">
          <h3 className="section-title" style={{ margin: 0 }}>{isEditing ? 'Edit Client' : 'Add New Client'} <HelpButton title="Adding and editing a client" doc="clients#client-form" size={16} /></h3>
          <button type="button" className="icon-btn" onClick={onClose} title="Close"><X size={18} /></button>
        </div>
        <div className="grid grid-cols-2 gap-4">
          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label">Client / Business Name *</label>
            <input type="text" className="form-input" value={form.name} onChange={e => setForm(prev => ({ ...prev, name: e.target.value }))} placeholder="e.g. Acme Corp" />
          </div>
          <div className="form-group" style={{ gridColumn: 'span 2' }}>
            <label className="form-label">Address</label>
            <input type="text" className="form-input" value={form.address} onChange={e => setForm(prev => ({ ...prev, address: e.target.value }))} placeholder="Street address, locality" />
          </div>
          <div className="form-group">
            <label className="form-label">Country</label>
            <select className="form-input" value={form.country} onChange={e => setForm(prev => ({ ...prev, country: e.target.value, state: '' }))}>
              {(() => {
                const visible = getCountriesForRegion(getRegionMode());
                const out = [];
                if (form.country && !visible.some(c => c.name === form.country)) {
                  out.push(<option key={form.country} value={form.country}>{form.country}</option>);
                }
                return out.concat(visible.map(c => <option key={c.code} value={c.name}>{c.name}</option>));
              })()}
            </select>
          </div>
          <div className="form-group">
            <label className="form-label">City</label>
            <input type="text" className="form-input" value={form.city} onChange={e => setForm(prev => ({ ...prev, city: e.target.value }))} placeholder={abroad ? 'City' : 'e.g. Mumbai'} />
          </div>
          <div className="form-group">
            <label className="form-label">{cc.postalLabel}</label>
            <input type="text" className="form-input" value={form.pin} onChange={e => setForm(prev => ({ ...prev, pin: e.target.value }))} placeholder={cc.postalLabel} />
          </div>
          <div className="form-group">
            <label className="form-label">{cc.stateLabel}{abroad ? ' (optional)' : ''}</label>
            {stateOptions.length > 0 ? (
              <select className="form-input" value={form.state} onChange={e => setForm(prev => ({ ...prev, state: e.target.value }))}>
                <option value="">Select {cc.stateLabel}</option>
                {stateOptions.map(s => <option key={s} value={s}>{s}</option>)}
              </select>
            ) : (
              <input type="text" className="form-input" value={form.state} onChange={e => setForm(prev => ({ ...prev, state: e.target.value }))} placeholder={cc.stateLabel} />
            )}
          </div>
          <div className="form-group">
            <label className="form-label">{abroad ? `${cc.taxIdLabel} (optional)` : cc.taxIdLabel}</label>
            <input type="text" className="form-input"
              style={taxIdWarning ? { borderColor: '#f59e0b' } : undefined}
              value={form.gstin}
              onChange={e => { setForm(prev => ({ ...prev, gstin: e.target.value.toUpperCase() })); if (taxIdWarning) setTaxIdWarning(''); }}
              onBlur={handleTaxIdBlur}
              placeholder={cc.taxIdPlaceholder} maxLength={20} />
            {taxIdWarning && <small style={{ color: '#d97706', fontSize: '0.7rem', display: 'block', marginTop: '0.2rem' }}>⚠ {taxIdWarning}</small>}
          </div>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input type="email" className="form-input" value={form.email} onChange={e => setForm(prev => ({ ...prev, email: e.target.value }))} placeholder="client@example.com" />
          </div>
          <div className="form-group">
            <label className="form-label">Phone</label>
            <input type="tel" className="form-input" value={form.phone} onChange={e => setForm(prev => ({ ...prev, phone: e.target.value }))} placeholder={abroad ? 'With country code, e.g. +1 415 555 0100' : '+91 98765 43210'} />
          </div>
          <CustomFieldInputs defs={fieldDefs} values={form.custom} idPrefix="client-cf"
            onChange={(custom) => setForm(prev => ({ ...prev, custom }))} />
          {abroad && (defaultCountry || 'India') === 'India' && (
            <div className="form-group notice notice-info" style={{ gridColumn: 'span 2', display: 'block', fontSize: '0.78rem', lineHeight: 1.5, padding: '0.5rem 0.75rem', borderRadius: 6 }}>
              Client outside India: no GSTIN or state is needed. Their tax ID (if they have one) and country print on the invoice, and the place of supply prints as &quot;Outside India&quot;. Invoices to them are exports: with a LUT, no IGST is charged.
              <HelpButton title="Billing clients abroad (exports)" doc="gst-basics#exports" size={14} />
            </div>
          )}
          {/* v1.10.88 - the less-used fields, folded away (closed for a new client). */}
          <details className="fold-section" open={advancedOpen} data-testid="client-advanced"
            style={{ gridColumn: 'span 2' }}
            onToggle={(e) => setAdvancedOpen(e.currentTarget.open)}>
            <summary title={advancedOpen ? 'Hide the advanced options' : 'Show SEZ, credit limit and days, opening balance, PAN, drug licence number, group and print preferences'}>
              <span className="fold-title">Advanced options{!advancedOpen && advancedCount(form) > 0 ? ` · ${advancedCount(form)} set` : ''}</span>
              <span className="fold-summary">SEZ / deemed export, credit limit and days, opening balance, PAN, drug licence, group, print preferences</span>
            </summary>
            <div className="fold-body">
              {form.country === 'India' && (
                <div className="form-group" style={{ gridColumn: 'span 2' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer' }}>
                    <input type="checkbox" checked={!!form.isSEZ}
                      onChange={e => setForm(prev => ({ ...prev, isSEZ: e.target.checked }))}
                      style={{ width: 16, height: 16, accentColor: 'var(--primary)' }} />
                    <span><strong>SEZ unit / Developer</strong> — supplies will be charged IGST regardless of state (Section 16, IGST Act).</span>
                  </label>
                  {/* v1.10.84 - GSTR-1 files their invoices as deemed exports (DE). */}
                  <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.85rem', cursor: 'pointer', marginTop: '0.4rem' }}>
                    <input type="checkbox" checked={!!form.isDeemedExport}
                      onChange={e => setForm(prev => ({ ...prev, isDeemedExport: e.target.checked }))}
                      style={{ width: 16, height: 16, accentColor: 'var(--primary)' }} />
                    <span><strong>Deemed export</strong> — for example an EOU, or supplies against Advance Authorisation. GST is charged as usual; GSTR-1 files them as deemed exports.</span>
                  </label>
                </div>
              )}

              {/* v1.10.85 - credit limit and price level, both optional. v1.10.88 - and credit days. */}
              <div className="form-group" style={{ gridColumn: 'span 2', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', alignItems: 'end', gap: '0.6rem', marginTop: 0 }}>
                <div>
                  <label htmlFor="client-credit-limit" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>
                    Credit limit <HelpButton title="Credit limit" doc="clients#credit-limit" size={14} />
                  </label>
                  <input id="client-credit-limit" disabled={lockMoney} type="number" min="0" step="any" className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }}
                    value={form.creditLimit} placeholder="No limit"
                    onChange={e => setForm(prev => ({ ...prev, creditLimit: e.target.value }))}
                    title="New Invoice warns when what they owe plus the new invoice goes over this. It never stops you." />
                </div>
                <div>
                  <label htmlFor="client-credit-days" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>
                    Credit days <HelpButton title="Credit days" doc="clients#credit-days" size={14} />
                  </label>
                  <input id="client-credit-days" disabled={lockMoney} type="number" min="0" max="365" step="1" className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }}
                    value={form.creditDays} placeholder="None"
                    onChange={e => setForm(prev => ({ ...prev, creditDays: e.target.value }))}
                    title="A new invoice for this client is due this many days after the invoice date. Blank: the usual due date." />
                </div>
                <PriceLevelSelect levels={levels} value={form.priceLevel} onChange={(v) => setForm(prev => ({ ...prev, priceLevel: v }))} />
              </div>

              {/* v1.10.90 (#265) - agent / executive: with the feature on, or when already set. */}
              {(form.agentName || isModuleEnabled('agents', getEnabledModules())) && (
                <div className="form-group" style={{ gridColumn: 'span 2', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', alignItems: 'end', gap: '0.6rem', marginTop: 0 }}>
                  <div>
                    <label htmlFor="client-agent" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>
                      Agent <HelpButton title="Agents and commission" doc="clients#agents" size={14} />
                    </label>
                    <input id="client-agent" type="text" className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }} maxLength={80}
                      value={form.agentName} placeholder="None" title="Their invoices start with this agent, printed on the invoice."
                      onChange={e => setForm(prev => ({ ...prev, agentName: e.target.value }))} />
                  </div>
                  <div>
                    <label htmlFor="client-agent-phone" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>Agent phone</label>
                    <input id="client-agent-phone" type="tel" className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }} maxLength={20}
                      value={form.agentPhone} onChange={e => setForm(prev => ({ ...prev, agentPhone: e.target.value }))} />
                  </div>
                  <div>
                    <label htmlFor="client-agent-commission" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>Commission %</label>
                    <input id="client-agent-commission" type="number" min="0" max="100" step="any" className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }}
                      value={form.agentCommission} placeholder="None" title="Of the sales value before GST. Not printed."
                      onChange={e => setForm(prev => ({ ...prev, agentCommission: e.target.value }))} />
                  </div>
                </div>
              )}

              {/* v1.10.86 (#214) - opening balance, optional. v1.10.88 - the three
                  boxes on one line (alignItems end), whatever their labels wrap to. */}
              <div className="form-group" style={{ gridColumn: 'span 2', display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(130px, 1fr))', alignItems: 'end', gap: '0.6rem' }}>
                <div>
                  <label htmlFor="client-opening" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>
                    Opening balance <HelpButton title="Opening balance" doc="clients#opening-balance" size={14} />
                  </label>
                  <input id="client-opening" disabled={lockMoney} type="number" min="0" step="any" className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }}
                    value={form.openingBalance} placeholder="0 (optional)"
                    onChange={e => setForm(prev => ({ ...prev, openingBalance: e.target.value }))}
                    title="What this client owed you, or had paid you in advance, when you started using this app." />
                </div>
                <div>
                  <label htmlFor="client-opening-date" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>As on</label>
                  <input id="client-opening-date" disabled={lockMoney} type="date" className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }}
                    value={form.openingBalanceDate}
                    onChange={e => setForm(prev => ({ ...prev, openingBalanceDate: e.target.value }))} />
                </div>
                <div>
                  <label htmlFor="client-opening-type" style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>It is</label>
                  <select id="client-opening-type" disabled={lockMoney} className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }}
                    value={form.openingBalanceType}
                    onChange={e => setForm(prev => ({ ...prev, openingBalanceType: e.target.value }))}>
                    <option value="receivable">Owed to you</option>
                    <option value="advance">Their advance</option>
                  </select>
                </div>
                {lockMoney && <p className="field-hint" style={{ gridColumn: '1 / -1', margin: 0 }}>Your login can't set the opening balance or credit limit: ask the owner.</p>}
              </div>

              {/* v1.10.88 (#180) - for a buyer without a GSTIN: TCS without a PAN is at a higher rate (s.397(2)).
                  Shown with TDS & TCS on (Settings -> Features), or when a PAN is already saved. */}
              {form.country === 'India' && (form.pan || isModuleEnabled('tdsTcs', getEnabledModules())) && (
                <div className="form-group" style={{ maxWidth: 260 }}>
                  <label className="form-label" htmlFor="client-pan">PAN (optional)</label>
                  <input id="client-pan" type="text" className="form-input" value={form.pan || ''} maxLength={10} placeholder="e.g. AAAAA1234A"
                    title="The buyer's PAN. Needed only when you collect TCS from a buyer without a GSTIN: without a PAN the TCS rate is higher."
                    onChange={e => setForm(prev => ({ ...prev, pan: e.target.value.toUpperCase().trim() }))} />
                </div>
              )}

              {/* v1.10.89 (#277) - for medicine dealers; prints under their GSTIN when filled. */}
              {form.country === 'India' && (
                <div className="form-group" style={{ maxWidth: 360 }}>
                  <label className="form-label" htmlFor="client-dl">Drug licence no. (optional)</label>
                  <input id="client-dl" type="text" className="form-input" value={form.drugLicence} maxLength={80} placeholder="e.g. 20B/1234, 21B/1235"
                    title="For medical shops and distributors. Prints under their GSTIN on the invoice when filled in."
                    onChange={e => setForm(prev => ({ ...prev, drugLicence: e.target.value }))} />
                </div>
              )}

              {/* (#300) - the client's group, typed freely with the ones already used.
                  v1.10.90 (#300) - under Advanced options: most clients have none. */}
              <div className="form-group" style={{ maxWidth: 360 }}>
                <label className="form-label" htmlFor="client-group">Group (optional)</label>
                <ComboInput id="client-group" type="text" className="form-input" options={groupOptions(clients)} listLabel="Groups used before"
                  value={form.group} onChange={e => setForm(prev => ({ ...prev, group: e.target.value }))} placeholder="e.g. Dealer, Retail, or a brand name"
                  title="Clients in the same group can be filtered together in the Clients list and in Reports, for example Dealer / Retail, or the brand they are a dealer for." />
              </div>

              {/* v1.9.1 — per-client print preferences. All optional; leave blank
                  to use the app-wide defaults from Settings. When set, they
                  auto-apply the next time an invoice is created for this client. */}
              <div className="form-group" style={{ gridColumn: 'span 2', paddingTop: '0.5rem', borderTop: '1px solid var(--border)', marginTop: '0.5rem' }}>
                <div style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: '0.35rem' }}>
                  Print preferences (optional) <HelpButton title="Client print preferences" doc="clients#client-print-prefs" size={16} />
                </div>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', margin: '0 0 0.5rem' }}>
                  Auto-applied when you create a new invoice for this client. Leave blank to use app-wide defaults.
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.6rem' }}>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>Preferred paper size</label>
                    <select className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }}
                      value={form.preferredPaperSize}
                      onChange={e => setForm(prev => ({ ...prev, preferredPaperSize: e.target.value }))}>
                      <option value="">Use app default</option>
                      {Object.entries(PAPER_SIZES).map(([key, ps]) => (
                        <option key={key} value={key}>{ps.label}</option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: 3 }}>Preferred currency</label>
                    <select className="form-input" style={{ fontSize: '0.8rem', padding: '0.35rem' }}
                      value={form.preferredCurrency}
                      onChange={e => setForm(prev => ({ ...prev, preferredCurrency: e.target.value }))}>
                      <option value="">{abroad ? "Their country's currency" : 'Use invoice default'}</option>
                      {/* v1.10.83 - every currency the app knows (was seven). */}
                      {currencyCodes.map(c => <option key={c} value={c}>{c}</option>)}
                    </select>
                  </div>
                  <label style={{ gridColumn: 'span 2', display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem', cursor: 'pointer', marginTop: '0.2rem' }}>
                    <input type="checkbox" checked={!!form.autoPrint}
                      onChange={e => setForm(prev => ({ ...prev, autoPrint: e.target.checked }))}
                      style={{ width: 15, height: 15, accentColor: 'var(--primary)' }} />
                    <span><strong>Auto-print on save for this client</strong> — overrides global setting</span>
                  </label>
                </div>
              </div>
            </div>
          </details>
        </div>
        <div className="flex gap-2 justify-end mt-4">
          <button title="Close without saving the client" type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
          <button title={isEditing ? 'Save the changes to this client' : 'Save this client to your saved clients'} type="button" className="btn btn-primary" onClick={handleSave}>{isEditing ? 'Update Client' : 'Save Client'}</button>
        </div>
      </div>
    </div>
  );
}
