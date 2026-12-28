// v1.10.90 (#288 counter) - the Counter: a full-screen billing view for
// walk-in sales. One box takes a scan or a typed name / code (Enter adds the
// item; the same item again adds 1), a big cart, the total, Cash / UPI / Card,
// and Save and print: a normal paid invoice to "Cash Sale" (components/
// counterSave.js), its thermal receipt, then an empty cart for the next customer.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Minus, Plus, Search, Trash2 } from 'lucide-react';
import { getAllProducts, getAllClients, getAllBills, getInvoiceDisplayOptions, getTermsTemplates, getDefaultTermsId, getLastTermsPreset, getEnabledModules, setEnabledModules, getBusinessType, activePriceLevels } from '../store';
import { currentStaff } from '../utils/appLock';
import { can } from '../utils/staffAccess';
import { findByBarcode } from '../utils/barcode';
import { isModuleEnabled, businessKeyOf, formatCurrency, localToday, getPaperSize, amountDue, clientYearToDate, trackedStock, TERMS_PRESETS, belongsToProfile } from '../utils';
import { priceForLevel } from '../utils/priceLevels';
import { buildProductLine } from '../utils/productLine';
import { printReceiptHtml } from '../utils/thermalPrint';
import { batchMoves, productBatches, tracksBatches } from '../utils/batches';
import { fieldsFor, firstProblem } from '../utils/customFields';
import { invoiceValues } from '../utils/customFieldValues';
import { linesProblem } from '../utils/lineFields';
import { findSavedClient } from '../utils/clientLedger';
import { startTermsOf } from '../utils/termsDefaults';
import { START_KEY, lastInvoiceType, startDueDate, startTaxRate } from '../utils/invoiceStart';
import { getPrintSettings } from '../utils/printSettings';
import { CASH_SALE_CLIENT, COUNTER_MODES, counterMatches, blankCartLine, cartAdd, stepQty, setQty, removeLine, saleLines, itemCount, cashShort, counterInvoiceType, counterOptions, counterTotals, sellerTaxRates, upiQrOn } from '../utils/counter';
import { useFieldDefs } from './useFieldDefs';
import { useBatchDocs } from './useBatchStock';
import { saveCounterSale } from './counterSave';
import CounterPanel from './CounterPanel';
import InvoicePreview from './InvoicePreview';
import { confirmAction } from './ConfirmModal';
import { toast } from './Toast';
import '../styles/counter.css';

const localOptions = () => {
  try { return JSON.parse(localStorage.getItem('freegstbill_invoiceOptions') || '{}'); } catch { return {}; }
};
const newDetails = (start) => {
  const today = localToday();
  return {
    invoiceNumber: '', invoiceDate: today, dueDate: startDueDate(today, start, getBusinessType()),
    placeOfSupply: '', originalInvoiceRef: '', shipToSameAsBilling: true,
    shippingAddress: '', shippingCity: '', shippingPin: '', shippingState: '',
  };
};

// A line's quantity, kept as typed until Enter or leaving the box. A barcode
// scanned into it by mistake adds that product instead of a huge quantity.
function QtyBox({ item, products, onQty, onScan, onDone }) {
  const [text, setText] = useState(null); // null = not being typed in
  const commit = () => {
    if (text === null) return;
    // Over 6 characters is a code, never a quantity.
    if (text.trim().length <= 6) onQty(text);
    else if (findByBarcode(products, text)) onScan(findByBarcode(products, text));
    else toast(`No product has the barcode ${text.trim()}`, 'warning');
    setText(null);
  };
  return (
    <input type="text" inputMode="decimal" value={text ?? String(item.quantity)} aria-label={`Quantity of ${item.name}`}
      onChange={(e) => setText(e.target.value)} onBlur={commit}
      onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commit(); onDone(); } }} />
  );
}

export default function CounterBilling({ profile, onExit }) {
  const [setup, setSetup] = useState(null); // { options, invoiceType, terms, start, bills }
  const [products, setProducts] = useState([]);
  const [savedClients, setSavedClients] = useState([]);
  const [cart, setCart] = useState([]);
  const [query, setQuery] = useState('');
  const [hi, setHi] = useState(0);
  const [mode, setMode] = useState('cash');
  const [cash, setCash] = useState('');
  const [saving, setSaving] = useState(false);
  const [printBill, setPrintBill] = useState(null);
  const [details, setDetails] = useState(() => newDetails()); // dated afresh for each bill
  const searchRef = useRef(null);
  const cashRef = useRef(null);
  const printRef = useRef(null);
  const fieldDefs = useFieldDefs();
  const { on: batchOn, docs: batchDocs, reload: reloadBatches } = useBatchDocs();
  const modules = getEnabledModules();
  const barcodesOn = isModuleEnabled('barcodes', modules);
  const focusSearch = useCallback(() => requestAnimationFrame(() => searchRef.current?.focus()), []);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        const [saved, prods, clients, templates, defId, last] = await Promise.all([
          getInvoiceDisplayOptions().catch(() => null), getAllProducts(), getAllClients().catch(() => []),
          getTermsTemplates().catch(() => []), getDefaultTermsId().catch(() => null), getLastTermsPreset().catch(() => null),
        ]);
        const defaults = saved || localOptions();
        const start = defaults[START_KEY] || {};
        const invoiceType = counterInvoiceType(start);
        const options = counterOptions(defaults, invoiceType, lastInvoiceType(), getBusinessType());
        // TDS / TCS on new invoices: this client's sales so far this year count (as on New Invoice).
        const bills = options.showTDS || options.showTCS ? await getAllBills().catch(() => []) : [];
        const terms = startTermsOf(templates, defId, last, TERMS_PRESETS);
        if (!live) return;
        setProducts(prods || []);
        setSavedClients(clients || []);
        setSetup({ options, invoiceType, terms, start, bills });
        setDetails(newDetails(start));
      } catch {
        if (live) toast('Could not load your products. Check that the app is running, then open the counter again.', 'error', 8000);
      }
    })();
    return () => { live = false; };
  }, []);

  const savedClient = useMemo(() => findSavedClient(savedClients, null, CASH_SALE_CLIENT.name) || null, [savedClients]);
  const client = useMemo(() => (savedClient ? { ...CASH_SALE_CLIENT, name: savedClient.name } : CASH_SALE_CLIENT), [savedClient]);
  const level = activePriceLevels().some((l) => l.id === savedClient?.priceLevel) ? savedClient.priceLevel : '';
  const options = setup?.options;
  const invoiceType = setup?.invoiceType || 'tax-invoice';
  const ctx = { businessKey: businessKeyOf(profile), docType: invoiceType };
  const lineDefs = (options?.invoiceMode || 'goods') === 'services' ? [] : fieldsFor(fieldDefs, 'line', ctx);
  const taxRate = options ? startTaxRate(options[START_KEY], sellerTaxRates(profile, getPrintSettings().customTaxRates)) : 18;
  const batchRows = useMemo(() => {
    if (!batchOn || !batchDocs) return null;
    const moves = batchMoves({ ...batchDocs, products, excludeBillId: null });
    return new Map(products.filter(tracksBatches).map((p) => [p.id, productBatches(p, moves)]));
  }, [batchOn, batchDocs, products]);

  // v1.10.90 - at this business only: a client of the same name at another does not count.
  const ownBills = useMemo(() => (setup?.bills || []).filter((b) => belongsToProfile(b, profile)), [setup, profile]);
  const clientYtd = ownBills.length ? clientYearToDate(ownBills, client.name, details.invoiceDate) : 0;
  const lines = saleLines(cart);
  const totals = options ? counterTotals({ items: lines, profile, client, details, options, clientYtd }) : null;
  const currency = options?.currency || 'INR';
  const due = totals ? amountDue({ totalAmount: totals.total, data: { totals } }) : 0;
  const matches = counterMatches(products, query, { barcodesOn });
  const money = (n) => formatCurrency(n || 0, currency);

  const blank = (list) => blankCartLine(list, { invoiceMode: options?.invoiceMode, showGST: options?.showGST, taxRate });
  // Size billing is left off here: a Sq.ft line needs its sizes, typed on New Invoice.
  const fill = (product) => (line) => buildProductLine(line, product, { level, defaultTaxRate: taxRate, batchRows, lineDefs, products, sizeOn: false, step: 0 });
  const addProduct = (product) => {
    setCart((prev) => cartAdd(prev, product, fill(product), blank));
    setQuery('');
    setHi(0);
    focusSearch();
  };

  const onSearchKey = (e) => {
    if (e.key === 'ArrowDown' && matches.length) { e.preventDefault(); setHi((h) => (h + 1) % matches.length); return; }
    if (e.key === 'ArrowUp' && matches.length) { e.preventDefault(); setHi((h) => (h - 1 + matches.length) % matches.length); return; }
    if (e.key !== 'Enter') return;
    e.preventDefault();
    const typed = e.currentTarget.value.trim();
    if (!typed) { if (lines.length) save(true); return; }
    const list = counterMatches(products, typed, { barcodesOn });
    const pick = list[Math.min(hi, list.length - 1)];
    if (pick) addProduct(pick);
    else { toast(`No product matches ${typed}`, 'warning'); setQuery(''); }
  };

  const leave = async () => {
    if (lines.length && !await confirmAction({
      title: 'Leave the counter?', message: 'The items in the cart are not saved.',
      confirmLabel: 'Leave', cancelLabel: 'Stay', tone: 'warning',
    })) { focusSearch(); return; }
    onExit();
  };

  const save = async (printed) => {
    if (saving || !totals || !lines.length) return;
    if (!(totals.total > 0)) { toast('The total is zero. Add an item with a price.', 'warning'); return; }
    if (mode === 'cash' && cash !== '' && cashShort(due, cash) > 0) {
      toast(`Cash received is ${money(cashShort(due, cash))} short of the total.`, 'warning'); return;
    }
    const invoiceDefs = fieldsFor(fieldDefs, 'invoice', ctx);
    const problem = firstProblem(invoiceDefs, invoiceValues(invoiceDefs, details)) || linesProblem(lineDefs, lines);
    if (problem) { toast(`${problem}. Make this bill on New Invoice, or change the field in Settings → Your fields.`, 'warning', 8000); return; }
    setSaving(true);
    try {
      const { bill, moved } = await saveCounterSale({
        profile, client, details, items: lines, options, totals, invoiceType, mode, terms: setup.terms, printed,
        fields: { invoiceDefs, lineDefs, clientDefs: fieldsFor(fieldDefs, 'client', { businessKey: ctx.businessKey }), savedClient },
      });
      toast(`${bill.id} saved: ${money(bill.totalAmount)} paid by ${COUNTER_MODES.find(([m]) => m === mode)?.[1] || mode}.`, 'success');
      setDetails(newDetails(setup.start));
      if (printed) setPrintBill(bill);
      setCart([]);
      setCash('');
      setMode('cash');
      if (moved) {
        if (batchOn) reloadBatches();
        getAllProducts().then(setProducts).catch(() => {});
      }
    } catch (err) {
      toast(err?.message ? `Not saved: ${err.message}` : 'Not saved. Check that the app is running and try again.', 'error', 8000);
    } finally {
      setSaving(false);
      focusSearch();
    }
  };

  // The receipt of the bill just saved: printed once it is on the page.
  useEffect(() => {
    if (!printBill) return undefined;
    const o = printBill.data.invoiceOptions;
    const timer = setTimeout(async () => {
      const ok = await printReceiptHtml(printRef.current, getPaperSize(o.paperSize, o).widthMm || 80);
      if (!ok) toast(`${printBill.id} is saved but did not print. Print it from the Dashboard.`, 'warning', 8000);
    }, 60);
    return () => clearTimeout(timer);
  }, [printBill]);

  // Keys: F9 saves and prints; Esc leaves; typing anywhere (a scan) goes to the search box.
  const keyRef = useRef(null);
  const onKey = (e) => {
    if (document.querySelector('.modal-overlay')) return; // a question is open
    if (e.key === 'F9') { e.preventDefault(); save(true); return; }
    if (e.key === 'Escape') {
      e.preventDefault();
      if (query) { setQuery(''); focusSearch(); } else leave();
      return;
    }
    const tag = (e.target?.tagName || '').toLowerCase();
    if (e.key.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey && tag !== 'input' && tag !== 'textarea') searchRef.current?.focus();
  };
  useEffect(() => { keyRef.current = onKey; });
  useEffect(() => {
    const handler = (e) => keyRef.current?.(e);
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);
  useEffect(() => { if (setup) focusSearch(); }, [setup, focusSearch]);

  const turnOff = async () => {
    if (!await confirmAction({
      title: 'Turn off the Counter?',
      message: 'It leaves the menu. Bills already made stay. Switch it on again any time in Settings, Features.',
      confirmLabel: 'Turn off', cancelLabel: 'Keep it',
    })) return;
    setEnabledModules({ ...getEnabledModules(), counter: false });
    toast('Counter is off: it left the menu. Nothing is deleted; switch it on again in Settings, Features.', 'success', 6000);
    onExit();
  };

  return (
    <div className="counter-screen" role="dialog" aria-label="Counter billing">
      <header className="counter-head">
        <button type="button" className="btn btn-secondary" onClick={leave} title="Leave the counter (Esc)">
          <ArrowLeft size={18} aria-hidden="true" /> Back
        </button>
        <h1>Counter</h1>
        <span className="counter-sub">{profile?.businessName || ''} · {client.name} · {details.invoiceDate.split('-').reverse().join('-')}</span>
        <span className="counter-keys">Enter adds · F9 save and print · Esc back</span>
        {/* v1.10.90 - asked for: the counter "should be easy to enable disable". */}
        {can(currentStaff(), 'settings') && (
          <button type="button" className="btn btn-secondary counter-off" onClick={turnOff}
            title="Take the Counter out of the menu. Your sales stay; switch it on again in Settings, Features.">
            Turn off Counter
          </button>
        )}
      </header>

      <main className="counter-body">
        <section className="counter-left">
          <div className="counter-search">
            <Search size={22} aria-hidden="true" />
            <input ref={searchRef} type="text" value={query} autoComplete="off" disabled={!setup}
              placeholder={barcodesOn ? 'Scan a barcode or type a name, then Enter' : 'Type a product name, then Enter'}
              aria-label="Scan or search for a product" aria-controls="counter-matches"
              onChange={(e) => { setQuery(e.target.value); setHi(0); }} onKeyDown={onSearchKey} />
            {query && matches.length > 0 && (
              <ul id="counter-matches" className="counter-matches" role="listbox">
                {matches.map((p, i) => (
                  <li key={p.id} role="option" aria-selected={i === hi}>
                    <button type="button" className={i === hi ? 'on' : ''} onMouseEnter={() => setHi(i)} onClick={() => addProduct(p)}>
                      <span className="counter-match-name">{p.name}</span>
                      <span className="counter-match-meta">{p.barcode ? `${p.barcode} · ` : ''}{trackedStock(p) !== null ? `${trackedStock(p)} in stock · ` : ''}{money(priceForLevel(p, level))}</span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          {!cart.length ? (
            <div className="counter-empty">
              {setup ? (products.length ? 'Scan or type an item to start the bill.' : 'No products yet. Add them in Products, then bill them here.') : 'Loading…'}
            </div>
          ) : (
            <ul className="counter-cart" aria-label="Items in the bill">
              {cart.map((item) => {
                const idx = lines.indexOf(item);
                const amount = idx >= 0 ? totals?.lines?.[idx]?.afterDisc : 0;
                return (
                  <li key={item.id} className="counter-line">
                    <div className="counter-line-name">
                      <strong>{item.name}</strong>
                      <span>{money(item.rate)} × {item.quantity || 0} {item.unit || ''}{item.batch ? ` · Batch ${item.batch}` : ''}</span>
                    </div>
                    <div className="counter-qty">
                      <button type="button" aria-label={`One less ${item.name}`} onClick={() => { setCart((c) => stepQty(c, item.id, -1)); focusSearch(); }}><Minus size={20} /></button>
                      <QtyBox item={item} products={products} onQty={(v) => setCart((c) => setQty(c, item.id, v))} onScan={addProduct} onDone={focusSearch} />
                      <button type="button" aria-label={`One more ${item.name}`} onClick={() => { setCart((c) => stepQty(c, item.id, 1)); focusSearch(); }}><Plus size={20} /></button>
                    </div>
                    <div className="counter-line-amt">{money(amount)}</div>
                    <button type="button" className="counter-remove" aria-label={`Remove ${item.name}`} title="Remove this item"
                      onClick={() => { setCart((c) => removeLine(c, item.id)); focusSearch(); }}><Trash2 size={20} /></button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {totals && (
          <CounterPanel totals={totals} count={itemCount(cart)} due={due} currency={currency}
            mode={mode} setMode={setMode} cash={cash} setCash={setCash} cashRef={cashRef}
            profile={profile} options={options} qrOn={upiQrOn(modules)}
            saving={saving} canSave={lines.length > 0} onSave={save} onBackToSearch={focusSearch} />
        )}
      </main>

      {/* The receipt to print (off screen). */}
      {printBill && (
        <div className="counter-print" ref={printRef} aria-hidden="true">
          <InvoicePreview profile={printBill.data.profile} client={printBill.data.client} details={printBill.data.details}
            items={printBill.data.items} totals={printBill.data.totals} invoiceType={printBill.invoiceType}
            customTerms={printBill.data.customTerms} customNotes="" extraSections={[]} options={printBill.data.invoiceOptions}
            madeAt={printBill.createdAt} payments={printBill.payments} />
        </div>
      )}
    </div>
  );
}
